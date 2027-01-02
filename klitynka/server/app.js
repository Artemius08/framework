import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';
import { hashPassword, checkPassword, newToken, tokenHash, randomCode, readCode, isWeak, DEMO_PASS } from './auth.js';
import { keepFree } from './space.js';
import { fold } from './db.js';
import { BadInput, cleanContent, cleanText, isType, itemsOf, viewOf, isCorrect, isKid, coverPic, judge, hintFor, onlyItems, partOf, shuffle, seeded, KID_TYPES } from './content.js';
import { BGS, GAMES, cleanLook, suit, isMine, canOrder } from '../public/js/looks.js';
import { cleanHero, priceOf, reward } from '../public/js/heroes.js';
import { inRequest, knowScale } from './lang.js';
import { $, lang, isLang } from '../public/js/i18n.js';
import { scale } from '../public/js/scale.js';
import { mountAccount, dropUser } from './account.js';
import { mountOwner } from './owner.js';
import { mountTrash, sweep } from './trash.js';
import { createMail } from './mail.js';
import { LIMITS, sniff, range, newFileId } from './files.js';
import { voicedOf } from './voice-lines.js';
import { LIBRARY, FRESH } from './library.js';
import { pageOf, robots, sitemap } from './pages.js';
import { asset, release, pack, packOnce, ways, tagOf, MIME } from './assets.js';
import { createGenerator, LEVELS } from './ai.js';
import { inLang } from './lang.js';
import { levelOf as makeLevel } from '../public/js/levels.js';
import { convert, kindsFor } from '../public/js/convert.js';
import { createLive, canLive } from './live.js';
import { createProblems } from './problems.js';
import { award, earned, pathOf, calendarOf } from './path.js';
import { warmupOf, knownOf, recalled, memoryOf, fadingOf, COIN } from './recall.js';
import { mistakesOf, quizOf, canAsk, mixed, summary, drillItem, ENOUGH } from './drill.js';
import { ROSTER, parseNames, loginBase } from '../public/js/roster.js';
import { grade, overview, classReport, assignmentReport, answerSheet, hardItems, studentReport, parentReport, contentAt, levelOf, LEVEL_IDS, byName } from './stats.js';

const SESSION_MS = 30 * 864e5;
const COOKIE = 'klitynka';

class HttpError extends Error { constructor(status, msg) { super(msg); this.status = status; } }
const fail = (status, msg) => { throw new HttpError(status, msg); };
/** Правило «у кожного свій порядок»: номери запитань лишаються, змінюється лише черга. */
const inOrder = (view, look, seed) => (look.order === 'mix' && canOrder(view.type) ? { ...view, items: shuffle(view.items, seeded(seed * 31 + 7)) } : view);
const lookOf = (a) => cleanLook(typeof a.look === 'string' ? JSON.parse(a.look) : a.look, isKid(a.type));
const missing = () => fail(404, $('Не знайдено'));

async function readBody(req, max) {
  const chunks = [];
  let size = 0;
  // Завеликий запит дочитуємо в порожнечу: якщо обірвати з’єднання, браузер покаже «немає зв’язку» замість справжньої причини. Понад 40 МБ не чекаємо.
  for await (const c of req.iterator?.({ destroyOnReturn: false }) ?? req) {
    if ((size += c.length) > max) { req.on?.('data', (x) => { if ((size += x.length) > 4e7) req.destroy(); }); fail(413, $('Файл або запит завеликий')); }
    chunks.push(c);
  }
  return Buffer.concat(chunks);
}
async function readJson(req) {
  if (!/^application\/json/i.test(req.headers['content-type'] ?? '')) fail(415, $('Очікується JSON'));
  const body = await readBody(req, 512 * 1024);
  try {
    // Об’єкт із власним toString ламає будь-яке перетворення на число чи рядок, а сайт таких не надсилає.
    const v = JSON.parse(body.toString() || '{}', (k, x) => (k === 'toString' || k === 'valueOf' ? undefined : x));
    if (v && typeof v === 'object' && !Array.isArray(v)) return v;
  } catch { /* нижче */ }
  fail(400, $('Некоректний JSON'));
}

export function createApp(db, { trustProxy = false, base = null, generator = createGenerator(), mail = base ? createMail() : null, backups = null, voice = null, hosted = false, free = () => Infinity, grace } = {}) {
  const routes = [];
  const on = (role, method, path, fn, { raw = false } = {}) => {
    const rx = new RegExp(`^${path.replace(/:(file|key)\b/g, '([a-f0-9]{32})').replace(':share', '([A-Z2-9]{8})').replace(':name', '([a-z0-9.-]{1,60})').replace(/:\w+/g, '(\\d{1,15})')}$`);
    routes.push({ role, method, rx, fn, raw });
  };

  // ── Обмеження підбору пароля ──
  const fails = new Map();
  const throttle = (key, limit) => {
    const now = Date.now();
    if (fails.size > 5000) for (const [k, f] of fails) if (f.until < now) fails.delete(k);
    const f = fails.get(key);
    if (f && f.until > now && f.n >= limit) fail(429, $('Забагато спроб. Зачекайте 10 хвилин'));
    return () => fails.set(key, f && f.until > now ? { n: f.n + 1, until: f.until } : { n: 1, until: now + 6e5 });
  };
  /** Проходжень за посиланням з однієї адреси за 10 хвилин. Уся школа виходить в інтернет з однієї, тож межа щедра. */
  const SHARE_LIMIT = 900;
  /** Пароль перевіряється довго. Тож спробу рахуємо наперед, а після вдалої повертаємо: інакше сотня одночасних спроб пройшла б повз лічильник. */
  const trial = (key, limit) => { throttle(key, limit)(); return () => { const f = fails.get(key); if (f) f.n--; }; };

  /** За Cloudflare справжню адресу дає її власний заголовок: перший запис x-forwarded-for відвідувач може підробити, а останній там один на всіх. */
  const edgeIp = (req) => process.env.BEHIND_CLOUDFLARE === '1' && req.headers['cf-connecting-ip'];
  const ipOf = (req) => (trustProxy && (edgeIp(req) || req.headers['x-forwarded-for']?.split(',').at(-1).trim())) || req.socket.remoteAddress;
  const live = createLive(fail, grace), problems = createProblems(db);

  // ── Облікові записи ──
  const list = (v) => (v ? JSON.parse(v) : []);
  const purse = (u) => { const owned = list(u.owned); return { coins: u.coins ?? 0, owned, hero: cleanHero(u.hero ? JSON.parse(u.hero) : null, owned) }; };
  const publicUser = (u) => ({ id: u.id, name: u.name, login: u.login, role: u.role, lang: u.lang ?? 'uk', scale: scaleOf(u), ...(u.owner && { owner: true }), ...(u.role === 'student' && { ...purse(u) }) });
  /** Учень бачить оцінки в шкалі свого вчителя. */
  const scaleOf = (u) => (u.role === 'teacher' ? u.scale : db.get('SELECT t.scale FROM members m JOIN classes c ON c.id = m.class_id JOIN users t ON t.id = c.teacher_id WHERE m.user_id = ? ORDER BY m.joined DESC LIMIT 1', u.id)?.scale) ?? '12';
  const teacherScale = (id) => db.get('SELECT scale FROM users WHERE id = ?', id)?.scale ?? '12';
  const secure = (req) => (trustProxy && req.headers['x-forwarded-proto'] === 'https') || (hosted && !!base?.startsWith('https:'));
  const startSession = (ctx, userId) => {
    const token = newToken();
    db.run('DELETE FROM sessions WHERE expires < ?', Date.now()); sweep(db);
    db.run('INSERT INTO sessions VALUES (?,?,?)', tokenHash(token), userId, Date.now() + SESSION_MS);
    ctx.res.setHeader('Set-Cookie', `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_MS / 1000}${secure(ctx.req) ? '; Secure' : ''}`);
  };
  /** Дитині набрати довгий пароль важко, а кабінет учителя відкриває дані цілого класу, тож вимоги різні. */
  const password = (p, { role, login }) => {
    if (role === 'teacher' && !(p?.length >= 8)) fail(400, $('Пароль учителя: щонайменше 8 символів'));
    if (typeof p !== 'string' || p.length < 6 || p.length > 100) fail(400, $('Пароль: від 6 до 100 символів'));
    if (role === 'teacher' ? isWeak(p, login) : p === DEMO_PASS) fail(400, $('Цей пароль надто легко вгадати. Придумайте інший'));
    return p;
  };

  const newCode = () => { let code; do code = randomCode(6); while (db.get('SELECT 1 FROM classes WHERE code = ?', code)); return code; };
  const { room, emailInput } = mountAccount({ on, db, fail, throttle, trial, ipOf, password, publicUser: (u) => publicUser(u), mail, base });
  const toTrash = mountTrash({ on, db, fail, missing, room, newCode });

  on(null, 'POST', '/api/register', async (ctx) => {
    const { role, name, login, password: p } = ctx.body;
    // Цілий клас може реєструватися з однієї адреси, а от сотні кабінетів за десять хвилин створює лише програма.
    throttle(`new|${ipOf(ctx.req)}`, 150)();
    if (role !== 'teacher' && role !== 'student') fail(400, $('Оберіть роль'));
    if (role === 'student' && ctx.body.agree !== true) fail(400, $('Позначте, що батьки згодні або тобі вже є 18'));
    const n = cleanText(name, $('Ім’я'), 80);
    const l = String(login ?? '').trim().toLowerCase();
    if (!/^[a-z0-9._@-]{3,60}$/.test(l)) fail(400, $('Логін: 3–60 латинських літер, цифр або знаків . _ - @'));
    const email = role === 'teacher' ? emailInput(ctx.body.email) : null;
    const hash = await hashPassword(password(p, { role, login: l }));
    if (db.get('SELECT 1 FROM users WHERE login = ?', l)) fail(409, $('Такий логін уже зайнятий'));
    const id = db.insert('INSERT INTO users (role,name,login,pass,created,email,lang,scale,consent) VALUES (?,?,?,?,?,?,?,?,?)', role, n, l, hash, Date.now(), email, lang(), role === 'teacher' && lang() !== 'uk' ? '100' : null, role === 'student' ? Date.now() : null);
    startSession(ctx, id);
    return publicUser(db.get('SELECT * FROM users WHERE id = ?', id));
  });
  on(null, 'POST', '/api/login', async (ctx) => {
    const l = String(ctx.body.login ?? '').trim().toLowerCase().slice(0, 60);
    const back = [trial(`${ipOf(ctx.req)}|${l}`, 10), trial(`login|${ipOf(ctx.req)}`, 200)];
    const u = db.get('SELECT * FROM users WHERE login = ?', l);
    if (!(await checkPassword(String(ctx.body.password ?? '').slice(0, 100), u?.pass))) fail(401, $('Неправильний логін або пароль'));
    for (const f of back) f();
    if (u.blocked) fail(403, $('Цей обліковий запис заблоковано'));
    if (hosted && ctx.body.password === DEMO_PASS) fail(403, $('Це демонстраційний пароль, його знають усі, тож на цьому сайті він не діє. Учневі новий пароль видає вчитель, а вчителеві власник сайту'));
    startSession(ctx, u.id);
    return publicUser(u);
  });
  on(null, 'POST', '/api/logout', (ctx) => {
    if (ctx.token) db.run('DELETE FROM sessions WHERE token = ?', ctx.token);
    ctx.res.setHeader('Set-Cookie', `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`);
    return {};
  });
  on(null, 'GET', '/api/me', (ctx) => (ctx.user ? publicUser(ctx.user) : null));
  mountOwner({ on, db, fail, free, backups, base, mail, voice, problems, maxReports: 3 });
  on(null, 'POST', '/api/oops', (ctx) => { throttle(`oops|${ipOf(ctx.req)}`, 30)(); problems.note('browser', ctx.body.text, ctx.body.place, ctx.req.headers['user-agent']); return {}; });
  // Для хостингу: чи живий сайт і чи відповідає база.
  on(null, 'GET', '/api/health', () => ({ ok: db.get('SELECT 1 ok').ok === 1 }));

  // ── Учитель: класи ──
  const ownClass = (ctx, id) => db.get('SELECT * FROM classes WHERE id = ? AND teacher_id = ?', Number(id), ctx.user.id) ?? missing();
  on('teacher', 'GET', '/api/classes', (ctx) => db.all(`SELECT c.id, c.name, c.code,
    (SELECT COUNT(*) FROM members WHERE class_id = c.id) students,
    (SELECT COUNT(*) FROM assignments WHERE class_id = c.id) assignments
    FROM classes c WHERE teacher_id = ?`, ctx.user.id).sort(byName).map((c) => ({ ...c, faces: db.all('SELECT u.hero, u.owned FROM members m JOIN users u ON u.id = m.user_id WHERE m.class_id = ? ORDER BY u.name LIMIT 7', c.id).map((u) => purse(u).hero) })));
  on('teacher', 'POST', '/api/classes', (ctx) => {
    const name = cleanText(ctx.body.name, $('Назва класу'), 60);
    room(ctx, 'classes');
    const code = newCode();
    return { id: db.insert('INSERT INTO classes (teacher_id,name,code,created) VALUES (?,?,?,?)', ctx.user.id, name, code, Date.now()), name, code };
  });
  on('teacher', 'GET', '/api/classes/:id', (ctx, id) => { const day = (k, or) => (/^\d{1,15}$/.test(ctx.query.get(k) ?? '') ? Number(ctx.query.get(k)) : or); return classReport(db, ownClass(ctx, id), [day('from', 0), day('to', Infinity)]); });
  on('teacher', 'PATCH', '/api/classes/:id', (ctx, id) => {
    db.run('UPDATE classes SET name = ? WHERE id = ?', cleanText(ctx.body.name, $('Назва класу'), 60), ownClass(ctx, id).id);
    return {};
  });
  on('teacher', 'DELETE', '/api/classes/:id', (ctx, id) => { const c = ownClass(ctx, id); return toTrash(ctx, 'class', c, { students: db.get('SELECT COUNT(*) n FROM members WHERE class_id = ?', c.id).n, tasks: db.get('SELECT COUNT(*) n FROM assignments WHERE class_id = ?', c.id).n }); });
  const memberOf = (ctx, cid, uid) => db.get('SELECT * FROM members WHERE class_id = ? AND user_id = ?', ownClass(ctx, cid).id, Number(uid)) ?? missing();
  on('teacher', 'DELETE', '/api/classes/:id/students/:uid', (ctx, cid, uid) => {
    const m = memberOf(ctx, cid, uid);
    db.run('DELETE FROM members WHERE class_id = ? AND user_id = ?', m.class_id, m.user_id);
    return {};
  });
  // Кабінет, який учитель створив зі списку, може видалити лише він: сама дитина цього не робить.
  on('teacher', 'POST', '/api/classes/:id/students/:uid/delete', (ctx, cid, uid) => {
    const m = memberOf(ctx, cid, uid), u = db.get('SELECT * FROM users WHERE id = ? AND made_by = ?', m.user_id, ctx.user.id) ?? fail(403, $('Цей учень зареєструвався сам, тож видалити свій кабінет може лише він'));
    dropUser(db, u);
    return {};
  });
  // Учні реєструються без пошти, тож забутий пароль відновлює вчитель.
  on('teacher', 'POST', '/api/classes/:id/students/:uid/password', async (ctx, cid, uid) => {
    const m = memberOf(ctx, cid, uid);
    const p = randomCode(8);
    const hash = await hashPassword(p);
    db.run('UPDATE users SET pass = ? WHERE id = ?', hash, m.user_id);
    db.run('DELETE FROM sessions WHERE user_id = ?', m.user_id);
    return { password: p };
  });

  // ── Список класу: учитель вставляє прізвища, сайт створює облікові записи й один раз показує паролі ──
  // Маленькі літери: на телефоні їх набирати найпростіше.
  const easyPassword = () => randomCode(6).toLowerCase();
  on('teacher', 'POST', '/api/classes/:id/students', async (ctx, id) => {
    const c = ownClass(ctx, id), names = parseNames(Array.isArray(ctx.body.names) ? ctx.body.names.slice(0, ROSTER.once + 1).join('\n') : '');
    if (!names.length) fail(400, $('Впишіть хоча б одного учня'));
    if (ctx.body.agree !== true) fail(400, $('Позначте, що маєте згоду батьків або вписали ініціали'));
    if (names.length > ROSTER.once) fail(400, $`За один раз можна додати не більше ${ROSTER.once} учнів`);
    const long = names.find((n) => n.length > ROSTER.name); if (long) fail(400, $`Задовге ім’я: «${long.slice(0, 40)}…»`);
    const room = () => { if (db.get('SELECT COUNT(*) n FROM members WHERE class_id = ?', c.id).n + names.length > ROSTER.total) fail(409, $`У класі може бути не більше ${ROSTER.total} учнів`); };
    room();
    const made = []; for (const name of names) { const password = easyPassword(); made.push({ name, password, hash: await hashPassword(password) }); }
    return { cards: db.whole(() => { room(); return made.map(({ name, password, hash }) => {
      const base = loginBase(name); let login = base;
      for (let k = 2; db.get('SELECT 1 FROM users WHERE login = ?', login); k++) login = `${base}${k}`;
      const uid = db.insert("INSERT INTO users (role,name,login,pass,created,made_by,lang,consent) VALUES ('student',?,?,?,?,?,?,?)", name, login, hash, Date.now(), ctx.user.id, ctx.user.lang, Date.now());
      db.run('INSERT INTO members VALUES (?,?,?)', ownClass(ctx, c.id).id, uid, Date.now());
      return { id: uid, name, login, password };
    }); }) };
  });
  /** Нові картки для вже наявних учнів. Старі паролі сайт не зберігає, тож видає нові. */
  on('teacher', 'POST', '/api/classes/:id/cards', async (ctx, id) => {
    const c = ownClass(ctx, id), ids = Array.isArray(ctx.body.students) ? [...new Set(ctx.body.students.map(Number))] : [];
    if (!ids.length || ids.length > ROSTER.total) fail(400, $('Оберіть учнів'));
    const cards = []; for (const uid of ids) {
      const u = db.get('SELECT u.id, u.name, u.login FROM users u JOIN members m ON m.user_id = u.id WHERE m.class_id = ? AND u.id = ?', c.id, uid) ?? missing(), password = easyPassword();
      cards.push({ ...u, password, hash: await hashPassword(password) });
    }
    db.whole(() => { for (const u of cards) { db.run('UPDATE users SET pass = ? WHERE id = ?', u.hash, u.id); db.run('DELETE FROM sessions WHERE user_id = ?', u.id); } });
    return { cards: cards.map(({ hash, ...u }) => u).sort((a, b) => a.name.localeCompare(b.name, 'uk')) };
  });
  on('teacher', 'PATCH', '/api/classes/:id/students/:uid', (ctx, cid, uid) => {
    const m = memberOf(ctx, cid, uid), name = cleanText(ctx.body.name, $('Ім’я'), ROSTER.name);
    if (!db.run('UPDATE users SET name = ? WHERE id = ? AND made_by = ?', name, m.user_id, ctx.user.id).changes) fail(403, $('Цей учень зареєструвався сам, тож ім’я змінити не можна'));
    return {};
  });

  // ── Учитель: вправи ──
  const ADD_ACTIVITY = 'INSERT INTO activities (title,subject,type,content,look,variants,lang,teacher_id,updated) VALUES (?,?,?,?,?,?,?,?,?)';
  const ownActivity = (ctx, id) => db.get('SELECT * FROM activities WHERE id = ? AND teacher_id = ?', Number(id), ctx.user.id) ?? missing();
  /** Перевіряє, що власні картинки належать учителю, і додає їхні назви: їх озвучують і читають програми екранного доступу. */
  const withNames = (content, userId) => {
    const ids = [...new Set(JSON.stringify(content).match(/my:[a-f0-9]{32}/g) ?? [])];
    if (!ids.length) return content;
    return { ...content, names: Object.fromEntries(ids.map((v) => [v, db.get("SELECT name FROM files WHERE id = ? AND teacher_id = ? AND kind = 'pic'", v.slice(3), userId)?.name ?? fail(400, $('Однієї з картинок уже немає. Оберіть іншу'))])) };
  };
  // ── Пункт вправи: перевірка й підказка однакові для перегляду, спроби й посилання ──
  const answerOf = (b) => (typeof b.answer === 'string' && b.answer.trim() && b.answer.length <= 400 ? b.answer.trim() : fail(400, $('Дайте відповідь')));
  const judged = (type, content, b, show) => {
    if (!Number.isInteger(b.item) || !itemsOf(type, content)[b.item]) missing();
    return judge(type, content, b.item, String(b.answer ?? ''), show);
  };
  const hinted = (type, content, b) => (Number.isInteger(b.item) && itemsOf(type, content)[b.item] ? hintFor(type, content, b.item, b.options) : missing());
  const LEVEL_NAMES = { easy: $('Легший рівень'), hard: $('Складніший рівень') };
  /** Мова вправи: нею озвучуються завдання й підписані картинки. Українська — звичайна, тож її не зберігаємо. */
  const spoken = (content, b) => { const l = isLang(b.lang) ? b.lang : lang(); return l === 'uk' ? content : { ...content, lang: l }; };
  /** Записи вчителя, які справді належать йому й потрібні цим завданням. Зниклий запис не заважає зберегти: фразу прочитає голос сайту. */
  const withVoices = (type, content, b, userId) => {
    const got = b.voices && typeof b.voices === 'object' ? b.voices : {}, out = {};
    if (Object.keys(got).length) for (const { id } of voicedOf(type, content).slice(0, 100)) if (Object.hasOwn(got, id) && isMine(got[id]) && db.get("SELECT 1 FROM files WHERE id = ? AND teacher_id = ? AND kind = 'voice'", got[id].slice(3), userId)) out[id] = got[id];
    return Object.keys(out).length ? { ...content, voices: out } : content;
  };
  const filled = (b, content, userId) => withVoices(b.type, spoken(withNames(cleanContent(b.type, content), userId), b), b, userId);
  const variantsInput = (b, userId) => {
    const out = {};
    for (const l of LEVEL_IDS) if (b.variants?.[l]) {
      try { out[l] = filled(b, b.variants[l], userId); } catch (e) { if (e instanceof BadInput) throw new BadInput(`${LEVEL_NAMES[l]}. ${e.message}`); throw e; }
    }
    return Object.keys(out).length ? JSON.stringify(out) : null;
  };
  const activityInput = (ctx) => {
    const b = ctx.body;
    if (!isType(b.type)) fail(400, $('Невідомий шаблон'));
    for (const kind of ['bg', 'music']) {
      const v = b.look?.[kind];
      if (isMine(v) && !db.get('SELECT 1 FROM files WHERE id = ? AND teacher_id = ? AND kind = ?', v.slice(3), ctx.user.id, kind)) fail(400, kind === 'bg' ? $('Цього фону вже немає. Оберіть інший') : $('Цієї мелодії вже немає. Оберіть іншу'));
    }
    return [cleanText(b.title, $('Назва'), 120), cleanText(b.subject, $('Предмет'), 60), b.type, JSON.stringify(filled(b, b.content, ctx.user.id)), JSON.stringify(cleanLook(b.look, isKid(b.type))), variantsInput(b, ctx.user.id), isLang(b.lang) ? b.lang : lang()];
  };
  on('teacher', 'GET', '/api/activities', (ctx) => db.all(`SELECT a.*, (SELECT COUNT(*) FROM assignments WHERE activity_id = a.id) used, (SELECT COUNT(*) FROM reports WHERE activity_id = a.id) reports
    FROM activities a WHERE teacher_id = ? ORDER BY updated DESC, id DESC`, ctx.user.id)
    .map(({ content, teacher_id, variants, reports, ...a }) => ({ ...a, hidden: reports >= MAX_REPORTS && !a.vetted, levels: variants ? Object.keys(JSON.parse(variants)) : [], look: lookOf(a), live: canLive(a.type), items: itemsOf(a.type, JSON.parse(content)).length, pic: coverPic(a.type, JSON.parse(content), a) })));
  const ownFolder = (ctx, id) => db.get('SELECT * FROM folders WHERE id = ? AND teacher_id = ?', Number(id), ctx.user.id) ?? fail(404, $('Такої папки вже немає'));
  const folderInput = (ctx, v) => (v === null || v === undefined || v === '' ? null : ownFolder(ctx, v).id);
  const toFolder = (id, folder) => { if (folder) db.run('UPDATE activities SET folder = ? WHERE id = ?', folder, id); return { id }; };
  on('teacher', 'POST', '/api/activities', (ctx) => {
    const folder = folderInput(ctx, ctx.body.folder); room(ctx, 'activities');
    const next = activityInput(ctx); voice?.want(next); return toFolder(db.insert(ADD_ACTIVITY, ...next, ctx.user.id, Date.now()), folder);
  });

  // ── Папки ──
  const folderName = (ctx, except = 0) => {
    const name = cleanText(ctx.body.name, $('Назва папки'), 60);
    if (db.all('SELECT id, name FROM folders WHERE teacher_id = ?', ctx.user.id).some((f) => f.id !== except && f.name.toLowerCase() === name.toLowerCase())) fail(409, $('Папка з такою назвою вже є'));
    return name;
  };
  on('teacher', 'GET', '/api/folders', (ctx) => db.all('SELECT id, name, code FROM folders WHERE teacher_id = ?', ctx.user.id).sort(byName));
  on('teacher', 'POST', '/api/folders', (ctx) => {
    if (db.get('SELECT COUNT(*) n FROM folders WHERE teacher_id = ?', ctx.user.id).n >= 100) fail(409, $('Можна створити не більше 100 папок'));
    const name = folderName(ctx);
    return { id: db.insert('INSERT INTO folders (teacher_id,name,created) VALUES (?,?,?)', ctx.user.id, name, Date.now()), name };
  });
  on('teacher', 'PATCH', '/api/folders/:id', (ctx, id) => { const f = ownFolder(ctx, id); db.run('UPDATE folders SET name = ? WHERE id = ?', folderName(ctx, f.id), f.id); return {}; });
  // Вправи з видаленої папки лишаються, просто без папки.
  on('teacher', 'DELETE', '/api/folders/:id', (ctx, id) => { db.run('DELETE FROM folders WHERE id = ?', ownFolder(ctx, id).id); return {}; });
  on('teacher', 'POST', '/api/activities/move', (ctx) => {
    const folder = folderInput(ctx, ctx.body.folder), ids = Array.isArray(ctx.body.ids) ? ctx.body.ids : [];
    if (!ids.length || ids.length > 2000) fail(400, $('Оберіть вправи'));
    db.whole(() => { for (const id of ids) db.run('UPDATE activities SET folder = ? WHERE id = ?', folder, ownActivity(ctx, id).id); });
    return {};
  });
  on('teacher', 'GET', '/api/activities/:id', (ctx, id) => { const a = ownActivity(ctx, id); return { ...a, look: lookOf(a), content: JSON.parse(a.content), variants: a.variants ? JSON.parse(a.variants) : {} }; });
  on('teacher', 'PUT', '/api/activities/:id', (ctx, id) => {
    const a = ownActivity(ctx, id), next = activityInput(ctx);
    // Конструктор був відкритий іще з учора, а вправу тим часом змінили вдома: не затираємо ті зміни мовчки.
    if (a.updated > Number(ctx.body.seen || Infinity)) fail(409, $('Цю вправу вже зберегли в іншій вкладці або на іншому пристрої. Якщо зберегти вашу версію, ті зміни зникнуть.'));
    // Готова вправа стає власною, щойно змінено її вміст.
    const own = a.lib && (next[3] !== a.content || next[5] !== a.variants); if (own) room(ctx, 'activities');
    voice?.want(next);
    db.run('UPDATE activities SET title=?, subject=?, type=?, content=?, look=?, variants=?, lang=?, updated=?, lib=? WHERE id=?', ...next, Date.now(), a.lib && !own ? 1 : 0, a.id);
    return { id: a.id };
  });
  on('teacher', 'DELETE', '/api/activities/:id', (ctx, id) => { const a = ownActivity(ctx, id); return toTrash(ctx, 'activity', a, { type: a.type, subject: a.subject }); });
  on('teacher', 'POST', '/api/activities/:id/copy', (ctx, id) => {
    const a = ownActivity(ctx, id); room(ctx, 'activities');
    return toFolder(db.insert(ADD_ACTIVITY, $`${a.title} (копія)`.slice(0, 120), a.subject, a.type, a.content, a.look, a.variants, a.lang, ctx.user.id, Date.now()), a.folder);
  });
  // Та сама вправа іншого виду: ?as=crossword. Зміст перекладається щоразу однаково, тож номери пунктів збігаються.
  const recast = (type, content, to) => {
    const r = isType(to) ? convert(type, content, to, content.lang ?? 'uk') : null; if (!r) fail(404, $('Зміст цієї вправи не підходить для такого виду'));
    return { ...inLang(content.lang, () => cleanContent(to, r.content)), lang: content.lang, ...(content.names && { names: content.names }), ...(content.voices && { voices: content.voices }) };
  };
  const asked = (ctx, a, content) => { const to = ctx.query.get('as'); return to && to !== a.type ? { ...a, type: to, content: recast(a.type, content, to) } : { ...a, content }; };
  /** Види, у яких можна пройти цей зміст: [вид, скільки пунктів перенеслося, скільки було]. */
  const kindsOf = (type, content) => kindsFor(type, content, content.lang ?? 'uk').filter(([to]) => { try { recast(type, content, to); return true; } catch (e) { if (e instanceof BadInput) return false; throw e; } }).map(([to, r]) => [to, r.n, r.of]);
  const seen = (ctx, a, content) => { const x = asked(ctx, a, content), look = lookOf(a); return { title: a.title, look: ctx.query.get('as') ? suit(look, x.type, isKid(x.type)) : look, ...viewOf(x.type, x.content, Date.now() % 1e6), ...(!ctx.query.get('as') && { kinds: kindsOf(a.type, content) }) }; };
  /** Зберегти вправу в іншому виді: новою копією або замість теперішньої. Рівні складності складалися під старий вид, тож не переносяться. */
  on('teacher', 'POST', '/api/activities/:id/recast', (ctx, id) => {
    const a = ownActivity(ctx, id), to = ctx.body.to, c = recast(a.type, JSON.parse(a.content), to), was = lookOf(a), look = JSON.stringify(cleanLook(suit(was, to, isKid(to)), isKid(to))), content = JSON.stringify(c);
    voice?.want([a.title, a.subject, to, content, look, null, a.lang]);
    if (ctx.body.replace === true) { if (a.lib) room(ctx, 'activities'); db.run('UPDATE activities SET type = ?, content = ?, look = ?, variants = NULL, updated = ?, lib = 0 WHERE id = ?', to, content, look, Date.now(), a.id); return { id: a.id }; }
    room(ctx, 'activities');
    return toFolder(db.insert(ADD_ACTIVITY, cleanText(ctx.body.title || a.title, $('Назва'), 120), a.subject, to, content, look, null, a.lang, ctx.user.id, Date.now()), a.folder);
  });
  on('teacher', 'GET', '/api/activities/:id/preview', (ctx, id) => {
    const a = ownActivity(ctx, id);
    return seen(ctx, a, JSON.parse(a.content));
  });
  on('teacher', 'POST', '/api/activities/:id/check', (ctx, id) => {
    const own = ownActivity(ctx, id), a = asked(ctx, own, JSON.parse(own.content));
    return judged(a.type, a.content, ctx.body);
  });
  on('teacher', 'POST', '/api/activities/:id/hint', (ctx, id) => { const own = ownActivity(ctx, id), a = asked(ctx, own, JSON.parse(own.content)); return hinted(a.type, a.content, ctx.body); });
  // Для друку: вправа та правильні відповіді.
  const printed = ({ title, subject, type }, content, seed) => {
    const view = viewOf(type, content, seed), first = String(view.items?.map((x) => x.i));
    // Другий варіант аркуша: ті самі запитання в іншому порядку, варіанти відповідей теж переставлено.
    let second; for (let k = 1; canOrder(type) && view.items.length > 1 && !second && k < 50; k++) { const v = inOrder(viewOf(type, content, seed + k * 1000), { order: 'mix' }, seed + k); if (String(v.items.map((x) => x.i)) !== first) second = v; }
    return { title, subject, view, items: itemsOf(type, content), ...(second && { second }) };
  };
  on('teacher', 'GET', '/api/activities/:id/print', (ctx, id) => { const a = ownActivity(ctx, id); return { ...printed(a, JSON.parse(a.content), a.id), share: a.share ?? null }; });
  // Робочий зошит: уся папка в тому порядку, який учитель задав для добірки.
  on('teacher', 'GET', '/api/folders/:id/print', (ctx, id) => {
    const f = ownFolder(ctx, id);
    return { name: f.name, list: kitItems(f).slice(0, 60).map((x) => { const a = ownActivity(ctx, x.id); return { ...printed(a, JSON.parse(a.content), a.id), share: a.share ?? null }; }) };
  });
  // Аркуш готової вправи містить відповіді, тож шкільні бачать лише вчителі. Дошкільні друкують і батьки, кабінет для цього не потрібен.
  on(null, 'GET', '/api/library/:id/print', (ctx, id) => {
    const a = fromLibrary(id);
    if (!isKid(a.type) && ctx.user?.role !== 'teacher') fail(ctx.user ? 403 : 401, ctx.user ? $('Немає доступу') : $('Увійдіть, щоб продовжити'));
    return printed(a, a.content, Number(id) + 1);
  });

  // ── Спільна бібліотека вчителів ──
  // Після скарг трьох різних учителів вправа зникає з бібліотеки, доки її не перегляне власник сайту.
  const KIDS = Object.keys(KID_TYPES).map((t) => `'${t}'`).join(',');
  const MAX_REPORTS = 3, VISIBLE = `(a.vetted = 1 OR (SELECT COUNT(*) FROM reports WHERE activity_id = a.id) < ${MAX_REPORTS})`;
  const common = (ctx, id) => db.get(`SELECT a.*, u.name author FROM activities a JOIN users u ON u.id = a.teacher_id
    WHERE a.id = ? AND a.published IS NOT NULL AND (a.teacher_id = ? OR ${VISIBLE})`, Number(id), ctx.user.id) ?? fail(404, $('Автор прибрав цю вправу зі спільної бібліотеки'));
  on('teacher', 'POST', '/api/activities/:id/publish', (ctx, id) => {
    const a = ownActivity(ctx, id);
    if (ctx.body.on === false) { db.run('UPDATE activities SET published = NULL WHERE id = ?', a.id); return {}; }
    if (a.published) return {};
    if (a.banned) fail(403, $('Власник сайту прибрав цю вправу зі спільної бібліотеки'));
    if (LIBRARY.some((x) => x.type === a.type && JSON.stringify(x.content) === a.content)) fail(409, $('Ця вправа вже є в готових. Поділитися можна власною або зміненою'));
    if (db.get('SELECT 1 FROM activities WHERE published IS NOT NULL AND teacher_id <> ? AND type = ? AND content = ?', ctx.user.id, a.type, a.content)) fail(409, $('Така сама вправа вже є у спільній бібліотеці'));
    db.run('UPDATE activities SET published = ? WHERE id = ?', Date.now(), a.id);
    return {};
  });
  const PAGE = 24, SORTS = { popular: 'a.taken DESC, a.published DESC', fresh: 'a.published DESC, a.id DESC' };
  /** Пошук у бібліотеці: слова в назві, предметі чи імені автора, а також вид, мова й порядок. */
  on('teacher', 'GET', '/api/shared', (ctx) => {
    const q = (k) => String(ctx.query.get(k) ?? '').trim().slice(0, 100), where = [`a.published IS NOT NULL AND u.blocked = 0 AND ${VISIBLE} AND NOT EXISTS (SELECT 1 FROM reports WHERE activity_id = a.id AND user_id = ?)`], args = [ctx.user.id];
    const and = (sql, ...v) => { where.push(sql); args.push(...v); };
    for (const w of fold(q('q')).split(/\s+/).filter(Boolean).slice(0, 6)) and("fold(a.title || ' ' || a.subject || ' ' || u.name) LIKE ? ESCAPE '\\'", `%${w.replace(/[\\%_]/g, '\\$&')}%`);
    if (isType(q('type'))) and('a.type = ?', q('type'));
    if (['kid', 'school'].includes(q('who'))) and(`a.type ${q('who') === 'kid' ? '' : 'NOT '}IN (${KIDS})`);
    if (isLang(q('lang'))) and('a.lang = ?', q('lang'));
    if (q('subject')) and('fold(a.subject) = ?', fold(q('subject')));
    const from = `FROM activities a JOIN users u ON u.id = a.teacher_id WHERE ${where.join(' AND ')}`, total = db.get(`SELECT COUNT(*) n ${from}`, ...args).n, pages = Math.max(1, Math.ceil(total / PAGE));
    const page = Math.min(pages, Math.max(1, Math.floor(Number(q('page'))) || 1));
    const rows = db.all(`SELECT a.id, a.title, a.subject, a.type, a.content, a.look, a.variants, a.taken, a.lang, a.teacher_id, u.name author ${from} ORDER BY ${SORTS[q('sort')] ?? SORTS.popular} LIMIT ${PAGE} OFFSET ?`, ...args, (page - 1) * PAGE)
      .map(({ content, variants, teacher_id, ...a }) => { const c = JSON.parse(content); return { ...a, mine: teacher_id === ctx.user.id, levels: variants ? Object.keys(JSON.parse(variants)).length : 0, look: lookOf(a), items: itemsOf(a.type, c).length, pic: coverPic(a.type, c, a) }; });
    const subjects = db.all(`SELECT a.subject name, COUNT(*) n FROM activities a WHERE a.published IS NOT NULL AND a.type NOT IN (${KIDS}) GROUP BY fold(a.subject) ORDER BY n DESC LIMIT 30`);
    return { rows, total, page, pages, subjects };
  });
  on('teacher', 'GET', '/api/shared/:id/preview', (ctx, id) => { const a = common(ctx, id); return { title: a.title, author: a.author, mine: a.teacher_id === ctx.user.id, ...seen(ctx, a, JSON.parse(a.content)) }; });
  on('teacher', 'POST', '/api/shared/:id/check', (ctx, id) => { const it = common(ctx, id), a = asked(ctx, it, JSON.parse(it.content)); return judged(a.type, a.content, ctx.body); });
  on('teacher', 'POST', '/api/shared/:id/hint', (ctx, id) => { const it = common(ctx, id), a = asked(ctx, it, JSON.parse(it.content)); return hinted(a.type, a.content, ctx.body); });
  /** Копія належить тому, хто її взяв: разом із нею копіюються картинки, фон і музика, тож автор може видалити свої. */
  on('teacher', 'POST', '/api/shared/:id/add', (ctx, id) => db.whole(() => {
    room(ctx, 'activities');
    const a = common(ctx, id), me = ctx.user.id, mine = a.teacher_id === me, texts = [a.content, a.look, a.variants];
    const swap = new Map(); let size = db.get('SELECT COALESCE(SUM(size), 0) n FROM files WHERE teacher_id = ?', me).n, all = db.get('SELECT COALESCE(SUM(size), 0) n FROM files').n;
    if (!mine) for (const fid of new Set(Array.from(texts.join(' ').matchAll(/my:([a-f0-9]{32})/g), (m) => m[1]))) {
      const f = db.get('SELECT * FROM files WHERE id = ? AND teacher_id = ?', fid, a.teacher_id); if (!f) continue;
      const same = db.get('SELECT id FROM files WHERE teacher_id = ? AND kind = ? AND size = ? AND data = ?', me, f.kind, f.size, f.data);
      if (same) { swap.set(fid, same.id); continue; }
      size += f.size; all += f.size;
      if (size > LIMITS.teacher) fail(413, $('Для картинок і музики цієї вправи бракує місця (150 МБ). Видаліть непотрібні файли'));
      if (all > filesLimit() || free() - f.size < keepFree()) fail(507, $('На сайті закінчилося місце для файлів. Зверніться до адміністратора'));
      const nid = newFileId(); swap.set(fid, nid);
      db.run('INSERT INTO files VALUES (?,?,?,?,?,?,?,?)', nid, me, f.kind, f.name, f.mime, f.size, Date.now(), f.data);
    }
    const own = texts.map((t) => t && t.replace(/my:([a-f0-9]{32})/g, (x, f) => `my:${swap.get(f) ?? f}`));
    if (!mine) db.run('UPDATE activities SET taken = taken + 1 WHERE id = ?', a.id);
    return { id: db.insert(ADD_ACTIVITY, a.title, a.subject, a.type, ...own, a.lang, me, Date.now()) };
  }));
  on('teacher', 'POST', '/api/shared/:id/report', (ctx, id) => {
    const a = common(ctx, id);
    if (a.teacher_id === ctx.user.id) fail(409, $('Це ваша вправа'));
    db.run('INSERT OR REPLACE INTO reports VALUES (?,?,?,?)', a.id, ctx.user.id, cleanText(ctx.body.reason, $('Причина'), 300), Date.now());
    return {};
  });

  // ── Власні фони й музика ──
  const filesLimit = () => (Number(process.env.FILES_LIMIT_MB) || 2000) * 1048576;
  on('teacher', 'GET', '/api/files', (ctx) => ({ limits: LIMITS, files: db.all('SELECT id, kind, name, size FROM files WHERE teacher_id = ? ORDER BY created DESC, rowid DESC', ctx.user.id) }));
  /** Перезаписані фрази, яких уже немає в жодній вправі чи завданні, за тиждень звільняють місце. */
  const dropSpare = (me) => { const uses = (t) => `COALESCE(${t}.content, '') || COALESCE(${t}.variants, '') LIKE '%' || f.id || '%'`;
    db.run(`DELETE FROM files WHERE id IN (SELECT f.id FROM files f WHERE f.teacher_id = ? AND f.kind = 'voice' AND f.created < ? AND NOT EXISTS (SELECT 1 FROM activities a WHERE a.teacher_id = f.teacher_id AND ${uses('a')})
      AND NOT EXISTS (SELECT 1 FROM assignments s JOIN classes c ON c.id = s.class_id WHERE c.teacher_id = f.teacher_id AND ${uses('s')})
      AND NOT EXISTS (SELECT 1 FROM trash t WHERE t.teacher_id = f.teacher_id AND t.data LIKE '%' || f.id || '%'))`, me, Date.now() - 7 * 864e5); };
  // Тип application/octet-stream чужий сайт не може надіслати без дозволу браузера, тож підробити завантаження не вийде.
  on('teacher', 'POST', '/api/files', async (ctx) => {
    const kind = ctx.query.get('kind');
    if (!['bg', 'pic', 'music', 'voice'].includes(kind)) fail(400, $('Невідомий вид файлу'));
    if (ctx.req.headers['content-type'] !== 'application/octet-stream') fail(415, $('Очікується файл'));
    const name = cleanText(ctx.query.get('name'), $('Назва файлу'), 80);
    const data = await readBody(ctx.req, LIMITS[kind]);
    const mime = sniff(kind, data) ?? fail(400, kind === 'voice' ? $('Запис пошкоджено. Спробуйте ще раз') : kind !== 'music' ? $('Підходять лише зображення JPG, PNG або WebP') : $('Підходять лише аудіо MP3, M4A, OGG або WAV'));
    if (kind === 'voice') dropSpare(ctx.user.id);
    if (db.get('SELECT COALESCE(SUM(size), 0) n FROM files WHERE teacher_id = ?', ctx.user.id).n + data.length > LIMITS.teacher) fail(413, $('Місце для файлів закінчилося (150 МБ). Видаліть непотрібні'));
    if (db.get('SELECT COALESCE(SUM(size), 0) n FROM files').n + data.length > filesLimit() || free() - data.length < keepFree()) fail(507, $('На сайті закінчилося місце для файлів. Зверніться до адміністратора'));
    const id = newFileId();
    db.run('INSERT INTO files VALUES (?,?,?,?,?,?,?,?)', id, ctx.user.id, kind, name, mime, data.length, Date.now(), data);
    return { id, kind, name, size: data.length };
  }, { raw: true });
  on(null, 'GET', '/api/files/:file', (ctx, id) => {
    // Файл бачать його власник та учні класів цього вчителя, гості — лише якщо він потрібен для відкритої за посиланням вправи або гри, що триває, а інші вчителі — якщо він є у вправі зі спільної бібліотеки.
    const me = ctx.user?.id ?? null, open = live.uses(id) || db.get(`SELECT 1 FROM files f JOIN activities a ON a.teacher_id = f.teacher_id AND (a.share IS NOT NULL OR EXISTS (SELECT 1 FROM folders k WHERE k.id = a.folder AND k.code IS NOT NULL) OR (? = 1 AND a.published IS NOT NULL AND ${VISIBLE})) AND (a.content LIKE ? OR a.look LIKE ?) WHERE f.id = ?`, ctx.user?.role === 'teacher' ? 1 : 0, `%${id}%`, `%${id}%`, id);
    const f = open ? db.get('SELECT id, mime, size FROM files WHERE id = ?', id) : db.get(`SELECT id, mime, size FROM files WHERE id = ? AND (teacher_id = ?
      OR EXISTS (SELECT 1 FROM members m JOIN classes c ON c.id = m.class_id WHERE m.user_id = ? AND c.teacher_id = files.teacher_id))`, id, me, me) ?? missing();
    const r = range(ctx.req.headers.range, f.size);
    if (!r) { ctx.res.writeHead(416, { 'Content-Range': `bytes */${f.size}` }).end(); return; }
    ctx.res.writeHead(r.part ? 206 : 200, { 'Content-Type': f.mime, 'Content-Length': r.to - r.from + 1, 'Accept-Ranges': 'bytes', 'Cache-Control': 'private, max-age=31536000, immutable',
      ...(r.part && { 'Content-Range': `bytes ${r.from}-${r.to}/${f.size}` }) });
    ctx.res.end(db.get('SELECT substr(data, ?, ?) d FROM files WHERE id = ?', r.from + 1, r.to - r.from + 1, f.id).d);
  });
  on('teacher', 'DELETE', '/api/files/:file', (ctx, id) => {
    const f = db.get('SELECT id, kind FROM files WHERE id = ? AND teacher_id = ?', id, ctx.user.id) ?? missing();
    if (f.kind === 'pic' || f.kind === 'voice') {
      const used = db.get('SELECT title FROM activities WHERE teacher_id = ? AND content || COALESCE(variants, \'\') LIKE ?', ctx.user.id, `%${f.id}%`) ?? db.get('SELECT a.title FROM assignments a JOIN classes c ON c.id = a.class_id WHERE c.teacher_id = ? AND a.content || COALESCE(a.variants, \'\') LIKE ?', ctx.user.id, `%${f.id}%`);
      const binned = !used && db.get('SELECT title FROM trash WHERE teacher_id = ? AND data LIKE ?', ctx.user.id, `%${f.id}%`);
      if (binned) fail(409, $`Файл потрібен для «${binned.title}» у кошику. Спершу зітріть її там`);
      if (used) fail(409, f.kind === 'voice' ? $`Запис потрібен для «${used.title}»` : $`Картинка потрібна для «${used.title}». Спершу приберіть її звідти`);
    }
    // Вправи й завдання з цим файлом повертаються до типового оформлення.
    for (const [table, rows] of [['activities', db.all('SELECT id, type, look FROM activities WHERE teacher_id = ? AND look LIKE ?', ctx.user.id, `%${f.id}%`)],
      ['assignments', db.all('SELECT a.id, a.type, a.look FROM assignments a JOIN classes c ON c.id = a.class_id WHERE c.teacher_id = ? AND a.look LIKE ?', ctx.user.id, `%${f.id}%`)]]) {
      for (const x of rows) db.run(`UPDATE ${table} SET look = ? WHERE id = ?`, JSON.stringify(cleanLook({ ...JSON.parse(x.look), [f.kind]: null }, isKid(x.type))), x.id);
    }
    db.run('DELETE FROM files WHERE id = ?', f.id);
    return {};
  });

  // Живий перегляд у конструкторі: показує ще не збережену вправу.
  const draft = (b, userId) => (isType(b.type) ? filled(b, b.content, userId) : fail(400, $('Невідомий шаблон')));
  on('teacher', 'POST', '/api/draft/view', (ctx) => {
    // Незаповнена вправа під час набору — звичайний стан, а не помилка запиту.
    try { const c = draft(ctx.body, ctx.user.id); return { ...viewOf(ctx.body.type, c, 7), lines: voicedOf(ctx.body.type, c) }; } catch (e) { if (e instanceof BadInput) return { problem: e.message }; throw e; }
  });
  on('teacher', 'POST', '/api/draft/check', (ctx) => judged(ctx.body.type, draft(ctx.body, ctx.user.id), ctx.body));
  on('teacher', 'POST', '/api/draft/hint', (ctx) => hinted(ctx.body.type, draft(ctx.body, ctx.user.id), ctx.body));

  // ── Готові вправи: переглянути й пройти можна без реєстрації ──
  // Список готових вправ змінюється лише з новою версією сайту, тож складаємо й стискаємо його один раз.
  const shelf = new Map();
  const fromLibrary = (id) => LIBRARY[Number(id)] ?? missing();
  /** Приклад у редакторі можна побачити й легшим або складнішим. */
  const sampleOf = (ctx, id) => { const a = fromLibrary(id), l = ctx.query.get('level'); return LEVEL_IDS.includes(l) ? { ...a, content: { ...inLang(a.lang, () => cleanContent(a.type, makeLevel(a.type, a.content, l, isKid(a.type)).content)), lang: a.content.lang } } : a; };
  // Готові вправи показуємо мовою сайту. Учитель може перемкнути: наприклад, узяти англійські для уроку англійської.
  on(null, 'GET', '/api/library', (ctx) => { const want = ctx.query.get('lang'), l = isLang(want) ? want : lang();
    if (!shelf.has(l)) { const list = LIBRARY.map((a, id) => ({ id, title: a.title, subject: a.subject, type: a.type, lang: a.lang, kid: isKid(a.type), recent: id >= FRESH, look: lookOf(a), items: itemsOf(a.type, a.content).length, pic: coverPic(a.type, a.content, a) })).filter((a) => a.lang === l); shelf.set(l, list); steady.set(list, null); }
    return shelf.get(l); });
  on(null, 'GET', '/api/library/:id/preview', (ctx, id) => { const a = sampleOf(ctx, id); return seen(ctx, a, a.content); });
  on(null, 'POST', '/api/library/:id/check', (ctx, id) => {
    const it = sampleOf(ctx, id), a = asked(ctx, it, it.content);
    return judged(a.type, a.content, ctx.body);
  });
  on(null, 'POST', '/api/library/:id/hint', (ctx, id) => { const it = sampleOf(ctx, id), a = asked(ctx, it, it.content); return hinted(a.type, a.content, ctx.body); });
  on('teacher', 'POST', '/api/library/:id/add', (ctx, id) => {
    const a = fromLibrary(id), to = ctx.query.get('as'), other = to && to !== a.type;
    if (other) room(ctx, 'activities');
    const nid = db.insert(ADD_ACTIVITY, a.title, a.subject, other ? to : a.type, JSON.stringify(other ? recast(a.type, a.content, to) : a.content), JSON.stringify(other ? cleanLook(suit(lookOf(a), to, isKid(to)), isKid(to)) : lookOf(a)), null, a.lang, ctx.user.id, Date.now());
    if (!other) db.run('UPDATE activities SET lib = 1 WHERE id = ?', nid); return { id: nid };
  });

  // ── Вправа за посиланням: ім’я замість облікового запису ──
  // Адреса, за якою сайт видно іншим пристроям: під час запуску в класі це адреса комп’ютера в локальній мережі.
  on(null, 'GET', '/api/base', (ctx) => ({ base: /^(localhost|127\.|\[::1\])/.test(ctx.req.headers.host ?? '') ? base : null }));
  on('teacher', 'POST', '/api/activities/:id/share', (ctx, id) => {
    const a = ownActivity(ctx, id);
    if (ctx.body.on === false) { db.run('UPDATE activities SET share = NULL WHERE id = ?', a.id); return { share: null }; }
    const code = a.share ?? randomCode(8), board = isKid(a.type) ? 0 : Number(ctx.body.board ?? a.board);
    db.run('UPDATE activities SET share = ?, board = ? WHERE id = ?', code, board ? 1 : 0, a.id);
    return { share: code, board: !!board, kid: isKid(a.type) };
  });
  on('teacher', 'GET', '/api/activities/:id/runs', (ctx, id) => {
    const a = ownActivity(ctx, id);
    return { title: a.title, type: a.type, share: a.share, live: canLive(a.type),
      runs: db.all('SELECT token, name, started, finished, score, max, answers, type, content FROM runs WHERE activity_id = ? ORDER BY started DESC', a.id).map(({ answers, content, ...r }) => {
        const given = JSON.parse(answers);
        return { ...r, grade: r.finished ? grade(r.score, r.max) : null, wrong: r.finished ? itemsOf(r.type, JSON.parse(content)).map((it, i) => ({ prompt: it.prompt, answer: it.answer, given: given[i]?.answer ?? null, ok: given[i]?.correct })).filter((x) => !x.ok) : [] };
      }) };
  });
  on('teacher', 'DELETE', '/api/activities/:id/runs/:key', (ctx, id, key) => { db.run('DELETE FROM runs WHERE activity_id = ? AND token = ?', ownActivity(ctx, id).id, key); return {}; });
  const shared = (code) => db.get('SELECT a.* FROM activities a JOIN users u ON u.id = a.teacher_id WHERE a.share = ? AND u.blocked = 0', code) ?? fail(404, $('Це посилання вже не діє. Попросіть у вчителя нове'));
  on(null, 'GET', '/api/share/:share', (ctx, code) => { const a = shared(code); return { title: a.title, type: a.type, kid: isKid(a.type), board: !!a.board, look: lookOf(a), items: itemsOf(a.type, JSON.parse(a.content)).length }; });
  on(null, 'POST', '/api/share/:share/start', (ctx, code) => {
    const a = shared(code), name = cleanText(ctx.body.name, $('Ім’я'), 60);
    // Межа велика: цілий клас може виходити в інтернет з однієї адреси.
    throttle(`share|${ipOf(ctx.req)}`, SHARE_LIMIT)();
    if (db.get('SELECT COUNT(*) n FROM runs WHERE activity_id = ?', a.id).n >= 3000) fail(409, $('За цим посиланням уже забагато проходжень'));
    return { token: newRun(a, name) };
  });
  function newRun(a, name, kit = null, visit = null) {
    const token = newFileId();
    db.run('INSERT INTO runs (token,activity_id,name,title,type,content,look,answers,started,max,kit,visit) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)', token, a.id, name, a.title, a.type, a.content, JSON.stringify(lookOf(a)), '{}', Date.now(), itemsOf(a.type, JSON.parse(a.content)).length, kit, visit);
    return token;
  }

  // ── Добірка: уся папка одним посиланням. Ім’я учень пише один раз, далі його впізнаємо за ключем visit. ──
  const kitItems = (f) => { const ord = JSON.parse(f.ord ?? '[]'), at = (id) => { const i = ord.indexOf(id); return i < 0 ? 1e6 : i; }; return db.all('SELECT id, title, subject, type, content, look FROM activities WHERE folder = ? ORDER BY id', f.id).sort((a, b) => at(a.id) - at(b.id)); };
  const kitOf = (code) => db.get('SELECT f.* FROM folders f JOIN users u ON u.id = f.teacher_id WHERE f.code = ? AND u.blocked = 0', code) ?? fail(404, $('Це посилання вже не діє. Попросіть у вчителя нове'));
  const visitOf = (v) => (/^[a-f0-9]{32}$/.test(v ?? '') ? v : null);
  /** Найкраще завершене проходження кожної вправи, а якщо його немає, то розпочате. */
  function kitDone(rows) {
    const best = new Map();
    for (const r of rows) { const was = best.get(r.activity_id), rank = (x) => (x.finished ? 1 + x.score / x.max : 0); if (!was || rank(r) >= rank(was)) best.set(r.activity_id, r); }
    return (id) => { const r = best.get(id); return !r ? null : r.finished ? { state: 'done', token: r.token, score: r.score, max: r.max, grade: grade(r.score, r.max) } : { state: 'open', token: r.token }; };
  }
  on('teacher', 'POST', '/api/folders/:id/share', (ctx, id) => {
    const f = ownFolder(ctx, id), { on: open, order } = ctx.body;
    if (open === false) { db.run('UPDATE folders SET code = NULL WHERE id = ?', f.id); return { code: null }; }
    if (Array.isArray(order)) f.ord = JSON.stringify(order.filter(Number.isInteger).slice(0, 500));
    const items = kitItems(f); if (!items.length) fail(400, $('У папці ще немає вправ'));
    f.code ??= randomCode(8);
    db.run('UPDATE folders SET code = ?, ord = ? WHERE id = ?', f.code, f.ord, f.id);
    return { code: f.code, items: items.map(({ id: n, title, type }) => ({ id: n, title, type })) };
  });
  on('teacher', 'GET', '/api/folders/:id/runs', (ctx, id) => {
    const f = ownFolder(ctx, id), items = kitItems(f), people = new Map();
    for (const r of db.all('SELECT token, activity_id, name, started, finished, score, max, visit FROM runs WHERE kit = ? ORDER BY started', f.id)) { if (!people.has(r.visit)) people.set(r.visit, []); people.get(r.visit).push(r); }
    return { id: f.id, name: f.name, code: f.code, items: items.map((a) => ({ id: a.id, title: a.title, kid: isKid(a.type) })),
      rows: [...people].map(([visit, rows]) => { const at = kitDone(rows), cells = items.map((a) => at(a.id)); return { visit, name: rows[0].name, started: rows[0].started, done: cells.filter((c) => c?.state === 'done').length, cells }; }).sort((a, b) => b.started - a.started) };
  });
  on('teacher', 'DELETE', '/api/folders/:id/runs/:key', (ctx, id, visit) => { db.run('DELETE FROM runs WHERE kit = ? AND visit = ?', ownFolder(ctx, id).id, visit); return {}; });
  on(null, 'GET', '/api/kit/:share', (ctx, code) => {
    const f = kitOf(code), visit = visitOf(ctx.query.get('visit')), rows = visit ? db.all('SELECT token, activity_id, name, finished, score, max FROM runs WHERE kit = ? AND visit = ? ORDER BY started', f.id, visit) : [], at = kitDone(rows);
    knowScale(db.get('SELECT scale FROM users WHERE id = ?', f.teacher_id).scale);
    return { title: f.name, scale: scale(), name: rows[0]?.name ?? null, items: kitItems(f).map((a) => ({ id: a.id, title: a.title, type: a.type, look: lookOf(a), pic: coverPic(a.type, JSON.parse(a.content), a), items: itemsOf(a.type, JSON.parse(a.content)).length, mine: at(a.id) })) };
  });
  on(null, 'POST', '/api/kit/:share/start', (ctx, code) => {
    const f = kitOf(code), a = db.get('SELECT * FROM activities WHERE id = ? AND folder = ?', Number(ctx.body.activity), f.id) ?? fail(404, $('Цієї вправи в добірці вже немає'));
    const asked = visitOf(ctx.body.visit), first = asked && db.get('SELECT name FROM runs WHERE kit = ? AND visit = ? LIMIT 1', f.id, asked), visit = first ? asked : newFileId(), name = first ? first.name : cleanText(ctx.body.name, $('Ім’я'), 60);
    throttle(`share|${ipOf(ctx.req)}`, SHARE_LIMIT)();
    const open = first && db.get('SELECT token FROM runs WHERE kit = ? AND visit = ? AND activity_id = ? AND finished IS NULL ORDER BY started DESC', f.id, visit, a.id);
    if (open) return { token: open.token, visit };
    if (db.get('SELECT COUNT(*) n FROM runs WHERE activity_id = ?', a.id).n >= 3000) fail(409, $('За цим посиланням уже забагато проходжень'));
    return { token: newRun(a, name, f.id, visit), visit };
  });
  /** Що показати після вправи з добірки: наступну, яку ще не зроблено. */
  function kitNext(r) {
    const f = r.kit && db.get('SELECT * FROM folders WHERE id = ? AND code IS NOT NULL', r.kit); if (!f) return null;
    const at = kitDone(db.all('SELECT token, activity_id, finished, score, max FROM runs WHERE kit = ? AND visit = ? ORDER BY started', f.id, r.visit)), items = kitItems(f), left = items.filter((a) => at(a.id)?.state !== 'done'), here = items.findIndex((a) => a.id === r.activity_id);
    const next = left.find((a) => items.indexOf(a) > here) ?? left[0];
    return { code: f.code, title: f.name, visit: r.visit, total: items.length, done: items.length - left.length, next: next ? { id: next.id, title: next.title } : null };
  }
  const run = (key) => { const r = db.get('SELECT * FROM runs WHERE token = ?', key) ?? missing(); return { ...r, content: JSON.parse(r.content), look: JSON.parse(r.look), answers: JSON.parse(r.answers), seed: parseInt(key.slice(0, 7), 16) }; };
  /** «Бондар Софія» → «Софія Б.»: повне ім’я бачить лише вчитель. */
  const brief = (name) => { const [a, b] = name.trim().split(/\s+/); return b ? `${b} ${a[0]}.` : a; };
  /** Десять найкращих за цим посиланням: від кожного імені найкраще проходження, за однакового результату вище той, хто швидший. */
  function boardOf(r) {
    const best = new Map();
    for (const x of db.all('SELECT token, name, score, max, finished - started ms FROM runs WHERE activity_id = ? AND finished IS NOT NULL ORDER BY CAST(score AS REAL) / max DESC, ms', r.activity_id)) { const who = x.name.toLowerCase().replace(/\s+/g, ' '); if (!best.has(who)) best.set(who, x); }
    const list = [...best].map(([who, x], i) => ({ place: i + 1, name: brief(x.name), score: x.score, max: x.max, ms: x.ms, me: who === r.name.toLowerCase().replace(/\s+/g, ' ') }));
    return { total: list.length, rows: list.filter((x) => x.place <= 10 || x.me) };
  }
  on(null, 'GET', '/api/run/:key', (ctx, key) => {
    const r = run(key), items = itemsOf(r.type, r.content), given = (i) => r.answers[i], from = db.get('SELECT a.share, a.board, u.scale FROM activities a JOIN users u ON u.id = a.teacher_id WHERE a.id = ?', r.activity_id);
    knowScale(from.scale);
    const base = { title: r.title, name: r.name, look: r.look, scale: scale() };
    if (!r.finished) return { state: 'open', ...base, ...inOrder(viewOf(r.type, r.content, r.seed), r.look, r.seed), answered: Object.keys(r.answers).map((i) => ({ item: Number(i), given: given(i).answer, correct: given(i).correct, answer: items[i].answer })) };
    return { state: 'done', ...base, kid: isKid(r.type), names: r.content.names, lang: r.content.lang ?? 'uk', share: r.kit ? null : from.share, kit: kitNext(r), ...(from.board && { board: boardOf(r) }), score: r.score, max: r.max, grade: grade(r.score, r.max), duration: r.finished - r.started,
      review: items.map((it, i) => ({ prompt: it.prompt, given: given(i)?.answer ?? null, correct: !!given(i)?.correct, answer: it.answer, why: it.why })) };
  });
  on(null, 'POST', '/api/run/:key/answer', (ctx, key) => {
    const r = run(key), { item } = ctx.body;
    if (r.finished) fail(409, $('Цю вправу вже завершено'));
    const answer = answerOf(ctx.body), v = judged(r.type, r.content, { item, answer });
    if (r.answers[item]) return { ...v, correct: r.answers[item].correct };
    r.answers[item] = { answer, correct: v.correct };
    db.run('UPDATE runs SET answers = ? WHERE token = ?', JSON.stringify(r.answers), key);
    return v;
  });
  on(null, 'POST', '/api/run/:key/hint', (ctx, key) => { const r = run(key); if (r.finished || (r.content.rules?.hint ?? r.look.hint) !== 'on') fail(409, $('Підказки недоступні')); return hinted(r.type, r.content, ctx.body); });
  on(null, 'POST', '/api/run/:key/finish', (ctx, key) => {
    const r = run(key);
    if (!r.finished) db.run('UPDATE runs SET finished = ?, score = ? WHERE token = ?', Date.now(), Object.values(r.answers).filter((x) => x.correct).length, key);
    return {};
  });

  // ── Жива гра з класом ──
  on('teacher', 'GET', '/api/live', (ctx) => live.running(ctx.user.id));
  on('teacher', 'POST', '/api/live', (ctx) => {
    const a = ownActivity(ctx, ctx.body.activity), content = JSON.parse(a.content), { seconds, limit = 0 } = ctx.body;
    if (!canLive(a.type)) fail(400, $('Ця вправа не підходить для гри з класом'));
    if (![0, 5, 10, 15, 20].includes(limit)) fail(400, $('Оберіть, скільки буде запитань'));
    if (![10, 20, 30, 60].includes(seconds)) fail(400, $('Оберіть час на відповідь'));
    return live.create(ctx.user, { title: a.title, type: a.type, content, look: lookOf(a) }, seconds, limit);
  });
  on('teacher', 'GET', '/api/live/:id/host', (ctx, code) => { live.host(ctx, code); });
  on('teacher', 'POST', '/api/live/:id/next', (ctx, code) => { live.next(code, ctx.user.id); return {}; });
  on('teacher', 'POST', '/api/live/:id/again', (ctx, code) => { live.again(code, ctx.user.id); return {}; });
  on('teacher', 'POST', '/api/live/:id/kick', (ctx, code) => { live.kick(code, ctx.user.id, ctx.body.player); return {}; });
  on('teacher', 'DELETE', '/api/live/:id', (ctx, code) => { live.stop(code, ctx.user.id); return {}; });
  on(null, 'POST', '/api/live/join', (ctx) => {
    const miss = throttle(`live|${ipOf(ctx.req)}`, 100);
    try { return live.join(String(ctx.body.code ?? '').replace(/\s/g, ''), cleanText(ctx.body.name, $('Ім’я'), 24)); } catch (e) { if (e.status === 404) miss(); throw e; }
  });
  on(null, 'GET', '/api/live/play/:key', (ctx, key) => { live.play(ctx, key); });
  on(null, 'POST', '/api/live/play/:key', (ctx, key) => { live.answer(key, String(ctx.body.answer ?? '')); return {}; });

  // ── Чернетка від ШІ. Нічого не зберігає: учитель переглядає й зберігає сам. ──
  // Реєстрація відкрита, а запити платні, тому є межа і на вчителя, і на весь сайт.
  const aiUse = new Map();
  const aiLimit = (key, max, ms, msg) => {
    const recent = (aiUse.get(key) ?? []).filter((t) => t > Date.now() - ms);
    if (recent.length >= max) fail(429, msg);
    return () => aiUse.set(key, [...recent, Date.now()]);
  };
  on('teacher', 'GET', '/api/ai', () => ({ enabled: !!generator }));
  on('teacher', 'POST', '/api/ai/generate', async (ctx) => {
    if (!generator) fail(503, $('Генерацію не ввімкнено: на сервері немає ключа Claude API'));
    const { type, level, count } = ctx.body;
    if (!isType(type) || ['maze', 'puzzle', 'dots', 'diff', 'peek', 'labels'].includes(type)) fail(400, $('Для цього шаблону генерації немає'));
    if (!Object.hasOwn(LEVELS, level)) fail(400, $('Оберіть вік учнів'));
    if (!Number.isInteger(count) || count < 3 || count > 15) fail(400, $('Кількість: від 3 до 15'));
    const topic = cleanText(ctx.body.topic, $('Тема'), 300);
    const marks = [aiLimit(ctx.user.id, 20, 36e5, $('Ліміт: 20 генерацій на годину. Спробуйте пізніше')),
      aiLimit('all', Number(process.env.AI_DAILY_LIMIT) || 200, 864e5, $('Денний ліміт генерацій сайту вичерпано. Спробуйте завтра'))];
    marks.forEach((m) => m());
    return generator({ type, topic, level, count, lang: isLang(ctx.body.lang) ? ctx.body.lang : lang() });
  });

  // ── Учитель: завдання класам ──
  const ownAssignment = (ctx, id) => db.get(`SELECT a.*, c.name class_name FROM assignments a JOIN classes c ON c.id = a.class_id
    WHERE a.id = ? AND c.teacher_id = ?`, Number(id), ctx.user.id) ?? missing();
  const dueInput = (v) => {
    if (v === null || v === undefined || v === '') return null;
    if (!Number.isInteger(v) || v < Date.now()) fail(400, $('Термін здачі має бути в майбутньому'));
    return v;
  };
  /** Початок у минулому означає «одразу». */
  const opensInput = (v, due) => {
    if (v === null || v === undefined || v === '') return null;
    if (!Number.isInteger(v)) fail(400, $('Вкажіть час, коли завдання відкриється'));
    if (due && v >= due) fail(400, $('Завдання має відкритися раніше, ніж закінчиться термін здачі'));
    return v > Date.now() ? v : null;
  };
  const noteInput = (v) => (typeof v === 'string' && v.trim() ? cleanText(v, $('Слово до завдання'), 500) : null);
  on('teacher', 'GET', '/api/assignments', (ctx) => db.all(`SELECT a.id, a.title, a.subject, a.type, a.due, a.opens, a.created, a.look, a.content, c.name class_name,
    (SELECT COUNT(*) FROM members WHERE class_id = c.id) students,
    (SELECT COUNT(DISTINCT t.user_id) FROM attempts t JOIN members m ON m.user_id = t.user_id AND m.class_id = c.id
      WHERE t.assignment_id = a.id AND t.finished IS NOT NULL) done
    FROM assignments a JOIN classes c ON c.id = a.class_id WHERE c.teacher_id = ? ORDER BY a.created DESC, a.id DESC`, ctx.user.id).map(({ content, ...a }) => ({ ...a, look: lookOf(a), pic: coverPic(a.type, JSON.parse(content), a) })));
  /** Рівні окремих учнів: {номер учня: easy | hard}. Решта отримує основний. */
  const levelsInput = (v, classId, variants) => {
    if (!v || typeof v !== 'object' || !variants) return null;
    const has = JSON.parse(variants), out = {};
    for (const [uid, l] of Object.entries(v)) {
      if (!l) continue;
      if (!LEVEL_IDS.includes(l) || !has[l]) fail(400, $('Такого рівня у вправі немає'));
      if (!db.get('SELECT 1 FROM members WHERE class_id = ? AND user_id = ?', classId, Number(uid))) fail(400, $('Учня немає в цьому класі'));
      out[Number(uid)] = l;
    }
    return Object.keys(out).length ? JSON.stringify(out) : null;
  };
  on('teacher', 'POST', '/api/assignments', (ctx) => {
    const b = ctx.body;
    // Можна задати одну вправу або всю папку, одному класу чи кільком: кожен клас отримує власне завдання з кожної вправи.
    const acts = (Array.isArray(b.activities) ? [...new Set(b.activities)] : [b.activity]).map((id) => ownActivity(ctx, id));
    if (!acts.length) fail(400, $('У папці ще немає вправ')); if (acts.length > 30) fail(400, $('За один раз можна задати не більше ніж 30 вправ'));
    const classes = (Array.isArray(b.classes) ? [...new Set(b.classes)] : [b.class]).map((id) => ownClass(ctx, id));
    if (!classes.length) fail(400, $('Оберіть хоча б один клас')); if (classes.length > 30) fail(400, $('За один раз можна задати не більше ніж 30 класам'));
    const int = (v, min, max, msg) => (Number.isInteger(v) && v >= min && v <= max ? v : fail(400, msg));
    const attempts = int(b.attempts ?? 1, 0, 20, $('Кількість спроб: від 1 до 20 або без обмежень'));
    const limit = b.minutes ? int(b.minutes, 1, 180, $('Час на виконання: від 1 до 180 хвилин')) * 60 : null;
    const due = dueInput(b.due), opens = opensInput(b.opens, due), note = noteInput(b.note), now = Date.now();
    const ids = db.whole(() => classes.flatMap((c) => acts.map((a) => db.insert(`INSERT INTO assignments (class_id,activity_id,title,subject,type,content,due,max_attempts,time_limit,show_answers,created,look,variants,levels,opens,note)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`, c.id, a.id, a.title, a.subject, a.type, a.content, due, attempts, limit, b.showAnswers === false ? 0 : 1, now, a.look, a.variants, classes.length === 1 && acts.length === 1 ? levelsInput(b.levels, c.id, a.variants) : null, opens, note))));
    return { id: ids[0], ids };
  });
  const hardCount = (a) => { const hard = hardItems(db, a); return hard && partOf(a.type, JSON.parse(a.content), hard.order, hard.n) ? hard.n : 0; };
  on('teacher', 'GET', '/api/assignments/:id', (ctx, id) => {
    const a = ownAssignment(ctx, id);
    const { content, look, variants, levels: _, ...info } = a;
    return { ...info, variants: variants ? Object.keys(JSON.parse(variants)) : [], ...assignmentReport(db, a), hard: hardCount(a) };
  });
  on('teacher', 'GET', '/api/assignments/:id/answers', (ctx, id) => answerSheet(db, ownAssignment(ctx, id)));
  /** Найважчі запитання завдання стають новою вправою вчителя: її можна повторити на уроці або задати ще раз. */
  on('teacher', 'POST', '/api/assignments/:id/hard', (ctx, id) => {
    const a = ownAssignment(ctx, id), hard = hardItems(db, a); room(ctx, 'activities');
    const part = hard && partOf(a.type, JSON.parse(a.content), hard.order, hard.n);
    if (!part) fail(400, $('Із цього завдання не вдалося зібрати вправу для повторення'));
    return { id: db.insert(ADD_ACTIVITY, $`Повторення: ${a.title}`.slice(0, 120), a.subject, a.type, JSON.stringify(part), a.look, null, part.lang ?? 'uk', ctx.user.id, Date.now()) };
  });
  on('teacher', 'PATCH', '/api/assignments/:id', (ctx, id) => {
    const a = ownAssignment(ctx, id);
    const due = 'due' in ctx.body && ctx.body.due !== a.due ? dueInput(ctx.body.due) : a.due, opens = 'opens' in ctx.body ? opensInput(ctx.body.opens, due) : a.opens;
    db.run('UPDATE assignments SET due = ?, opens = ?, note = ? WHERE id = ?', due, opens, 'note' in ctx.body ? noteInput(ctx.body.note) : a.note, a.id);
    // Новий рівень діє з наступної спроби: розпочату учень завершує на тому самому.
    if ('levels' in ctx.body) db.run('UPDATE assignments SET levels = ? WHERE id = ?', levelsInput(ctx.body.levels, a.class_id, a.variants), a.id);
    return {};
  });
  // Коментар до роботи учня: порожній прибирає попередній.
  on('teacher', 'PUT', '/api/assignments/:id/comments/:uid', (ctx, id, uid) => {
    const a = ownAssignment(ctx, id), user = Number(uid);
    if (!db.get('SELECT 1 FROM members WHERE class_id = ? AND user_id = ?', a.class_id, user)) missing();
    const text = typeof ctx.body.text === 'string' && ctx.body.text.trim() ? cleanText(ctx.body.text, $('Коментар'), 500) : null;
    if (text) db.run('INSERT INTO comments (assignment_id,user_id,text,at) VALUES (?,?,?,?) ON CONFLICT (assignment_id,user_id) DO UPDATE SET text = excluded.text, at = excluded.at, seen = NULL', a.id, user, text, Date.now());
    else db.run('DELETE FROM comments WHERE assignment_id = ? AND user_id = ?', a.id, user);
    return { text };
  });
  on('teacher', 'DELETE', '/api/assignments/:id', (ctx, id) => { const a = ownAssignment(ctx, id); return toTrash(ctx, 'assignment', a, { type: a.type, class: db.get('SELECT name FROM classes WHERE id = ?', a.class_id).name }); });

  // ── Учитель: аналітика ──
  /** Хто вже відкрив вправу за посиланням: лише числа й кілька останніх імен. */
  const cameTo = (id) => ({ ...db.get('SELECT count(*) opened, count(finished) done FROM runs WHERE activity_id = ? AND kit IS NULL', id), names: db.all('SELECT name, finished, score, max FROM runs WHERE activity_id = ? AND kit IS NULL ORDER BY started DESC LIMIT 12', id).map(({ finished, ...x }) => ({ ...x, done: !!finished })) });
  const lastDoor = (teacher) => { const a = db.get('SELECT * FROM activities WHERE teacher_id = ? AND share IS NOT NULL ORDER BY id DESC LIMIT 1', teacher); return a ? { id: a.id, title: a.title, share: a.share, live: canLive(a.type), items: itemsOf(a.type, JSON.parse(a.content)).length, ...cameTo(a.id) } : null; };
  on('teacher', 'GET', '/api/activities/:id/door', (ctx, id) => cameTo(ownActivity(ctx, id).id));
  on('teacher', 'GET', '/api/overview', (ctx) => {
    const cid = Number(ctx.query.get('class')) || null;
    if (cid) ownClass(ctx, cid);
    // Перші кроки нового вчителя: що вже зроблено, незалежно від обраного класу й періоду.
    const has = (sql) => !!db.get(`SELECT EXISTS(${sql}) n`, ctx.user.id).n, given = 'FROM assignments a JOIN classes c ON c.id = a.class_id WHERE c.teacher_id = ?';
    const start = { students: has('SELECT 1 FROM members m JOIN classes c ON c.id = m.class_id WHERE c.teacher_id = ?'), activities: has('SELECT 1 FROM activities WHERE teacher_id = ?'), assignments: has(`SELECT 1 ${given}`), results: has(`SELECT 1 FROM attempts t JOIN assignments a ON a.id = t.assignment_id JOIN classes c ON c.id = a.class_id WHERE c.teacher_id = ? AND t.finished IS NOT NULL`), shared: lastDoor(ctx.user.id) };
    const days = Math.max(0, Number(ctx.query.get('days')) || 0);
    const all = overview(db, ctx.user.id, cid, days), fading = fadingOf(db, ctx.user.id, cid, days ? Date.now() - days * 864e5 : 0), askable = (rows) => rows.filter((x) => canAsk(x.type)).length > 1;
    return { ...all, fading, start, collect: { hardest: askable(all.hardest), fading: askable(fading) } };
  });
  /** Одна вікторина для повторення з запитань різних завдань: найважчих або тих, що забуваються. */
  on('teacher', 'POST', '/api/overview/collect', (ctx) => {
    const { from } = ctx.body, cid = Number(ctx.body.class) || null, days = Math.max(0, Number(ctx.body.days) || 0), cls = cid && ownClass(ctx, cid); room(ctx, 'activities');
    const rows = from === 'fading' ? fadingOf(db, ctx.user.id, cid, days ? Date.now() - days * 864e5 : 0, 12) : overview(db, ctx.user.id, cid, days, Date.now(), 12).hardest, q = quizOf(db, rows);
    if (!q) fail(400, $('Із цих запитань не вдалося скласти вікторину'));
    const name = from === 'fading' ? $('Пригадаймо') : $('Повторюємо найважче');
    return { id: db.insert(ADD_ACTIVITY, `${name}${cls ? `: ${cls.name}` : ''}`.slice(0, 120), q.subject, 'quiz', JSON.stringify({ ...q.content, lang: q.lang }), null, null, q.lang, ctx.user.id, Date.now()), n: q.content.questions.length };
  });
  const ownStudent = (ctx, id) => db.get(`SELECT DISTINCT u.id, u.name FROM users u JOIN members m ON m.user_id = u.id
      JOIN classes c ON c.id = m.class_id WHERE u.id = ? AND c.teacher_id = ?`, Number(id), ctx.user.id) ?? missing();
  on('teacher', 'GET', '/api/students/:id', (ctx, id) => { const u = ownStudent(ctx, id); const { now, later, fixed } = summary(mistakesOf(db, u.id, ctx.user.id)); return { ...u, ...studentReport(db, u.id, ctx.user.id), drill: { left: now + later, fixed }, memory: memoryOf(db, u.id), calendar: calendarOf(db, u.id, ctx.user.id) }; });

  // ── Звіт для батьків ──
  const monthOf = (userId, teacherId) => {
    const u = db.get('SELECT name FROM users WHERE id = ?', userId), classes = db.all('SELECT c.name FROM classes c JOIN members m ON m.class_id = c.id WHERE m.user_id = ? AND c.teacher_id = ?', userId, teacherId).sort(byName).map((c) => c.name);
    if (!u || !classes.length) fail(404, $('Цей звіт уже не діє. Попросіть у вчителя новий'));
    knowScale(teacherScale(teacherId));
    return { name: u.name, classes, teacher: db.get('SELECT name FROM users WHERE id = ?', teacherId).name, scale: scale(), memory: memoryOf(db, userId, new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10)), ...parentReport(db, userId, teacherId) };
  };
  // До батьківських зборів: звіти всього класу одним документом.
  on('teacher', 'GET', '/api/classes/:id/reports', (ctx, id) => {
    const c = ownClass(ctx, id), ids = db.all('SELECT u.id, u.name FROM members m JOIN users u ON u.id = m.user_id WHERE m.class_id = ?', c.id).sort((a, b) => a.name.localeCompare(b.name, 'uk'));
    return { name: c.name, list: ids.map((u) => monthOf(u.id, ctx.user.id)) };
  });
  on('teacher', 'GET', '/api/students/:id/month', (ctx, id) => { const u = ownStudent(ctx, id); return { ...monthOf(u.id, ctx.user.id), key: db.get('SELECT token FROM parents WHERE teacher_id = ? AND user_id = ?', ctx.user.id, u.id)?.token ?? null }; });
  on('teacher', 'POST', '/api/students/:id/parent', (ctx, id) => {
    const u = ownStudent(ctx, id), old = db.get('SELECT token FROM parents WHERE teacher_id = ? AND user_id = ?', ctx.user.id, u.id);
    if (ctx.body.on === false) { db.run('DELETE FROM parents WHERE teacher_id = ? AND user_id = ?', ctx.user.id, u.id); return { key: null }; }
    if (old) return { key: old.token };
    const key = newFileId(); db.run('INSERT INTO parents VALUES (?,?,?,?)', key, ctx.user.id, u.id, Date.now());
    return { key };
  });
  on(null, 'GET', '/api/parent/:key', (ctx, key) => { const p = db.get('SELECT * FROM parents WHERE token = ?', key) ?? fail(404, $('Цей звіт уже не діє. Попросіть у вчителя новий')); return monthOf(p.user_id, p.teacher_id); });

  // ── Спроби ──
  const deadline = (t, a) => {
    const ends = [a.time_limit && t.started + a.time_limit * 1000, a.due].filter(Boolean);
    return ends.length ? Math.min(...ends) : null;
  };
  /** Закриває спробу й нараховує монети: повні за першу, далі лише за покращення. */
  const finish = (attemptId, at) => {
    if (!db.run(`UPDATE attempts SET finished = ?,
      score = (SELECT COUNT(*) FROM answers WHERE attempt_id = attempts.id AND correct = 1) WHERE id = ? AND finished IS NULL`, at, attemptId).changes) return;
    const t = db.get('SELECT * FROM attempts WHERE id = ?', attemptId);
    const old = db.get('SELECT MAX(score) s FROM attempts WHERE assignment_id = ? AND user_id = ? AND finished IS NOT NULL AND id <> ?', t.assignment_id, t.user_id, t.id).s;
    const coins = t.score ? Math.max(0, reward(t.score, true) - (old ? reward(old, true) : 0)) : 0;
    db.run('UPDATE attempts SET coins = ? WHERE id = ?', coins, t.id); db.run('UPDATE users SET coins = coins + ? WHERE id = ?', coins, t.user_id);
    award(db, t.user_id, t.id, at);
  };
  // Спроби, час яких минув, закриваються самі, навіть якщо учень закрив вкладку.
  const settle = () => {
    const now = Date.now();
    for (const t of db.all(`SELECT t.id, t.started, a.time_limit, a.due FROM attempts t JOIN assignments a ON a.id = t.assignment_id
      WHERE t.finished IS NULL AND (a.due < ? OR t.started + a.time_limit * 1000 < ?)`, now, now)) finish(t.id, deadline(t, t));
  };

  // ── Учень ──
  on('student', 'POST', '/api/join', (ctx) => {
    const miss = throttle(`join|${ctx.user.id}`, 15);
    const c = db.get('SELECT * FROM classes WHERE code = ?', readCode(ctx.body.code));
    if (!c) { miss(); fail(404, $('Класу з таким кодом немає. Перевірте код у вчителя')); }
    db.run('INSERT OR IGNORE INTO members VALUES (?,?,?)', c.id, ctx.user.id, Date.now());
    return { name: c.name };
  });
  on('student', 'GET', '/api/my', (ctx) => {
    const mine = db.all('SELECT * FROM attempts WHERE user_id = ? ORDER BY id', ctx.user.id);
    return {
      classes: db.all(`SELECT c.id, c.name, u.name teacher FROM members m JOIN classes c ON c.id = m.class_id
        JOIN users u ON u.id = c.teacher_id WHERE m.user_id = ?`, ctx.user.id).sort(byName),
      assignments: db.all(`SELECT a.id, a.title, a.subject, a.type, a.content, a.variants, a.levels, a.look, a.due, a.opens, a.note, a.max_attempts, a.time_limit, c.name class_name,
          (SELECT text FROM comments WHERE assignment_id = a.id AND user_id = m.user_id) comment, (SELECT seen IS NULL FROM comments WHERE assignment_id = a.id AND user_id = m.user_id) fresh
        FROM assignments a JOIN classes c ON c.id = a.class_id JOIN members m ON m.class_id = c.id AND m.user_id = ?
        ORDER BY a.created DESC, a.id DESC`, ctx.user.id).map(({ content: base, variants, levels, ...a }) => {
        const own = { content: base, variants, levels }, content = contentAt(own, levelOf(own, ctx.user.id));
        const t = mine.filter((x) => x.assignment_id === a.id);
        const done = t.filter((x) => x.finished);
        const best = done.reduce((b, x) => (!b || x.score / x.max > b.score / b.max ? x : b), null);
        return { ...a, look: lookOf(a), items: itemsOf(a.type, content).length, pic: coverPic(a.type, content, a), used: t.length, open: t.find((x) => !x.finished)?.id ?? null,
          best: best && { id: best.id, grade: grade(best.score, best.max) } };
      }),
    };
  });
  // Коментар лишається новим, доки учень сам не натисне «Прочитано».
  on('student', 'POST', '/api/my/comments/seen', (ctx) => { db.run('UPDATE comments SET seen = ? WHERE user_id = ? AND seen IS NULL', Date.now(), ctx.user.id); return {}; });
  on('student', 'GET', '/api/my/path', (ctx) => pathOf(db, ctx.user.id));
  on('student', 'GET', '/api/my/calendar', (ctx) => calendarOf(db, ctx.user.id));
  on('student', 'GET', '/api/my/stats', (ctx) => studentReport(db, ctx.user.id, null));
  on('student', 'POST', '/api/my/assignments/:id/start', (ctx, id) => {
    const a = db.get(`SELECT a.* FROM assignments a JOIN members m ON m.class_id = a.class_id AND m.user_id = ? WHERE a.id = ?`, ctx.user.id, Number(id)) ?? missing();
    const prev = db.all('SELECT * FROM attempts WHERE assignment_id = ? AND user_id = ?', a.id, ctx.user.id);
    const open = prev.find((t) => !t.finished);
    if (open) return { id: open.id };
    if (a.opens && a.opens > Date.now()) fail(409, $('Це завдання ще не відкрите'));
    if (a.due && a.due < Date.now()) fail(409, $('Термін здачі минув'));
    if (a.max_attempts && prev.length >= a.max_attempts) fail(409, $('Спроби закінчилися'));
    const level = levelOf(a, ctx.user.id);
    return { id: db.insert('INSERT INTO attempts (assignment_id,user_id,started,max,level) VALUES (?,?,?,?,?)', a.id, ctx.user.id, Date.now(), itemsOf(a.type, contentAt(a, level)).length, level) };
  });
  const ownAttempt = (ctx, id) => {
    const t = db.get(`SELECT t.* FROM attempts t JOIN assignments a ON a.id = t.assignment_id
      JOIN members m ON m.class_id = a.class_id AND m.user_id = t.user_id
      WHERE t.id = ? AND t.user_id = ?`, Number(id), ctx.user.id) ?? missing();
    const a = db.get('SELECT * FROM assignments WHERE id = ?', t.assignment_id);
    const content = contentAt(a, t.level);
    return { t, a, content, items: itemsOf(a.type, content) };
  };
  on('student', 'GET', '/api/my/attempts/:id', (ctx, id) => {
    const { t, a, content, items } = ownAttempt(ctx, id);
    const given = db.all('SELECT item, answer, correct FROM answers WHERE attempt_id = ?', t.id);
    const show = !!a.show_answers;
    if (!t.finished) {
      const end = deadline(t, a);
      return { state: 'open', title: a.title, note: a.note, look: lookOf(a), ...inOrder(viewOf(a.type, content, t.id), lookOf(a), t.id),
        // Залишок, а не час доби: годинник на пристрої учня може бути неточним.
        left: end && end - Date.now(),
        answered: given.map((g) => ({ item: g.item, given: g.answer, correct: !!g.correct, ...(show && { answer: items[g.item].answer }) })) };
    }
    const used = db.get('SELECT COUNT(*) n FROM attempts WHERE assignment_id = ? AND user_id = ?', a.id, ctx.user.id).n;
    const said = db.get('SELECT c.text, c.at, u.name by FROM comments c JOIN classes k ON k.id = ? JOIN users u ON u.id = k.teacher_id WHERE c.assignment_id = ? AND c.user_id = ?', a.class_id, a.id, ctx.user.id);
    return { state: 'done', title: a.title, comment: said ?? null, look: lookOf(a), kid: isKid(a.type), names: content.names, coins: t.coins ?? 0, ...earned(db, t.id), assignment: a.id, score: t.score, max: t.max, grade: grade(t.score, t.max), duration: t.finished - t.started,
      canRepeat: show && items.some((it, i) => !given.find((x) => x.item === i)?.correct) && !!onlyItems(viewOf(a.type, content, t.id), new Set()),
      again: (!a.due || a.due > Date.now()) && (!a.max_attempts || used < a.max_attempts), showAnswers: show,
      review: items.map((it, i) => {
        const g = given.find((x) => x.item === i);
        return { prompt: it.prompt, given: g?.answer ?? null, correct: !!g?.correct, ...(show && { answer: it.answer, why: it.why }) };
      }) };
  });
  on('student', 'POST', '/api/my/attempts/:id/answer', (ctx, id) => {
    const { t, a, items } = ownAttempt(ctx, id);
    if (t.finished) fail(409, $('Цю спробу вже завершено'));
    const { item, answer } = ctx.body;
    const it = (Number.isInteger(item) && items[item]) || missing();
    answerOf(ctx.body);
    // Зараховується лише перша відповідь на пункт.
    const old = db.get('SELECT * FROM answers WHERE attempt_id = ? AND item = ?', t.id, item);
    const correct = old ? !!old.correct : isCorrect(a.type, it.answer, answer, it.also);
    if (!old) db.run('INSERT INTO answers VALUES (?,?,?,?)', t.id, item, answer.trim(), correct ? 1 : 0);
    return { correct, ...(a.show_answers && { answer: it.answer, why: it.why }) };
  });
  on('student', 'POST', '/api/my/attempts/:id/hint', (ctx, id) => {
    const { t, a, content } = ownAttempt(ctx, id);
    if (t.finished || (content.rules?.hint ?? lookOf(a).hint) !== 'on') fail(409, $('Підказки недоступні'));
    return hinted(a.type, content, ctx.body);
  });
  // Повторення помилок після здачі: тренування, яке не змінює оцінки.
  const review = (ctx, id) => { const x = ownAttempt(ctx, id); if (!x.t.finished || !x.a.show_answers) missing(); return x; };
  on('student', 'GET', '/api/my/attempts/:id/repeat/preview', (ctx, id) => {
    const { t, a, items, content } = review(ctx, id), ok = new Set(db.all('SELECT item FROM answers WHERE attempt_id = ? AND correct = 1', t.id).map((x) => x.item));
    return { title: a.title, look: lookOf(a), ...(onlyItems(viewOf(a.type, content, Date.now() % 1e6), new Set(items.map((_, i) => i).filter((i) => !ok.has(i)))) ?? missing()) };
  });
  on('student', 'POST', '/api/my/attempts/:id/repeat/check', (ctx, id) => { const { a, content } = review(ctx, id); return judged(a.type, content, ctx.body); });
  on('student', 'POST', '/api/my/attempts/:id/repeat/hint', (ctx, id) => { const { a, content } = review(ctx, id); return hinted(a.type, content, ctx.body); });
  on('student', 'POST', '/api/my/attempts/:id/finish', (ctx, id) => { finish(ownAttempt(ctx, id).t.id, Date.now()); return {}; });

  // ── Робота над помилками з усіх вправ. На оцінки не впливає ──
  /** Окремі пункти різних вправ як одне тренування. */
  const mix = (list, kid) => { const seed = Date.now() % 1e6; return { type: 'mixed', kid, look: cleanLook(null, kid), names: Object.assign({}, ...list.map((x) => x.content.names)), voices: Object.assign({}, ...list.map((x) => x.content.voices)), items: list.map((x, n) => ({ ...drillItem(x.type, x.content, x.item, seed + n), i: x.key, from: x.title })) }; };
  on('student', 'GET', '/api/my/mistakes', (ctx) => summary(mistakesOf(db, ctx.user.id)));
  on('student', 'GET', '/api/my/mistakes/preview', (ctx) => {
    const due = mistakesOf(db, ctx.user.id).filter((x) => x.state === 'now'), kid = due.filter((x) => x.kid).length * 2 > due.length;
    // Дошкільні й шкільні завдання виглядають по-різному, тож за один раз беремо один вид.
    const list = mixed(due.filter((x) => x.kid === kid)); if (!list.length) fail(404, $('Помилок для повторення зараз немає'));
    return mix(list, kid);
  });
  on('student', 'POST', '/api/my/mistakes/check', (ctx) => {
    const x = mistakesOf(db, ctx.user.id).find((m) => m.key === ctx.body.item) ?? missing(), given = answerOf(ctx.body), correct = isCorrect(x.type, x.answer, given, x.also);
    // Правильна відповідь зараховується, лише коли настав час: повторити двічі поспіль за хвилину — не те саме, що пам’ятати.
    if (!correct || x.state === 'now') db.run('INSERT OR REPLACE INTO drills VALUES (?,?,?,?,?)', ctx.user.id, x.assignment, x.item, correct ? Math.min(ENOUGH, x.streak + 1) : 0, Date.now());
    const news = correct && award(db, ctx.user.id);
    return { correct, answer: x.answer, why: x.why, ...(news && (news.gift || news.badges.length) && { news: { badges: news.badges, gift: news.gift } }) };
  });

  // ── Розминка дня: чи не забулося те, що вже знали. На оцінки не впливає ──
  /** Щодня інший світ і сюжет, щоб розминка не приїдалася. */
  const dressOf = (day, kid) => { const k = Math.round(Date.parse(day) / 864e5), bgs = Object.keys(BGS).filter((b) => b !== 'zoshyt'), games = Object.keys(GAMES).filter((g) => g !== 'none'); return cleanLook({ bg: bgs[(k * 5) % bgs.length], game: games[k % games.length], hero: 'local', ...(!kid && { points: 'on' }) }, kid); };
  on('student', 'GET', '/api/my/warmup', (ctx) => { const w = warmupOf(db, ctx.user.id); return { n: w.n, ok: w.ok, left: w.list.length, bg: dressOf(w.day, w.kid).bg, coin: COIN }; });
  on('student', 'GET', '/api/my/warmup/preview', (ctx) => {
    const { list, kid, day } = warmupOf(db, ctx.user.id); if (!list.length) fail(404, $('На сьогодні розминку вже пройдено'));
    return { ...mix(list, kid), look: dressOf(day, kid) };
  });
  on('student', 'POST', '/api/my/warmup/check', (ctx) => {
    const w = warmupOf(db, ctx.user.id), x = w.due.find((m) => m.key === ctx.body.item), y = x ?? knownOf(db, ctx.user.id).find((m) => m.key === ctx.body.item) ?? missing(), given = answerOf(ctx.body), correct = isCorrect(y.type, y.answer, given, y.also);
    const coins = recalled(db, ctx.user.id, w, y, correct), news = award(db, ctx.user.id);
    return { correct, answer: y.answer, why: y.why, coins, ...((news.gift || news.badges.length) && { news: { badges: news.badges, gift: news.gift } }) };
  });

  // ── Свій герой: монети лише за виконані завдання, справжніх грошей тут немає ──
  // ── Мапа пригод ──
  on('student', 'GET', '/api/my/steps', (ctx) => Object.fromEntries(db.all('SELECT lib, stars FROM steps WHERE user_id = ?', ctx.user.id).map((x) => [x.lib, x.stars])));
  on('student', 'POST', '/api/my/steps', (ctx) => {
    const { id, stars } = ctx.body; if (!Number.isInteger(id) || !LIBRARY[id]) missing(); if (![1, 2, 3].includes(stars)) fail(400, $('Зірок може бути від однієї до трьох'));
    db.run('INSERT INTO steps (user_id, lib, stars, at) VALUES (?,?,?,?) ON CONFLICT (user_id, lib) DO UPDATE SET stars = max(stars, excluded.stars), at = excluded.at', ctx.user.id, id, stars, Date.now());
    return {};
  });
  on('student', 'POST', '/api/my/hero', (ctx) => {
    const { owned } = purse(ctx.user), hero = cleanHero(ctx.body, owned);
    db.run('UPDATE users SET hero = ? WHERE id = ?', JSON.stringify(hero), ctx.user.id);
    return { hero };
  });
  on('student', 'POST', '/api/my/hero/buy', (ctx) => {
    const { owned, coins } = purse(ctx.user), id = String(ctx.body.id ?? ''), price = priceOf(id);
    if (price === null) missing();
    if (price === 0 || owned.includes(id)) fail(409, $('Це вже твоє'));
    if (coins < price) fail(409, $`Ще трохи! Бракує монет: ${price - coins}`);
    db.run('UPDATE users SET coins = coins - ?, owned = ? WHERE id = ?', price, JSON.stringify([...owned, id]), ctx.user.id);
    return purse(db.get('SELECT * FROM users WHERE id = ?', ctx.user.id));
  });

  // ── HTTP ──
  const signedIn = (req) => {
    const token = /(?:^|;\s*)klitynka=([\w-]+)/.exec(req.headers.cookie ?? '')?.[1], hash = token && tokenHash(token);
    return { hash, user: hash && db.get('SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ? AND s.expires > ?', hash, Date.now()) };
  };
  async function api(req, res, url) {
    const { hash, user } = signedIn(req);
    const ctx = { req, res, user, token: hash, query: url.searchParams };
    if (user) knowScale(scaleOf(user));
    for (const r of routes) {
      const m = r.method === req.method && r.rx.exec(url.pathname);
      if (!m) continue;
      if (r.role && !user) fail(401, $('Увійдіть, щоб продовжити'));
      if (r.role && r.role !== 'any' && user.role !== r.role) fail(403, $('Немає доступу'));
      if (req.method !== 'GET' && !r.raw) ctx.body = await readJson(req);
      if (r.role) settle();
      return r.fn(ctx, ...m.slice(1));
    }
    missing();
  }
  /** Запис фрази: готовий набір лежить у public/voice, записане на цьому сервері — у data/voice. Немає — 204, і дитині прочитає пристрій. */
  async function serveVoice(req, res, l, id) {
    const own = voice?.path(l, id), body = own && await readFile(own).catch(() => null);
    if (!body) { res.writeHead(204, { 'Cache-Control': 'no-cache' }).end(); return; }
    res.writeHead(200, { 'Content-Type': 'audio/mpeg', 'Content-Length': body.length, 'Cache-Control': 'public, max-age=604800' }); res.end(body);
  }
  /** Адреса сайту для посилань у коді сторінки: із налаштувань, а коли їх немає, то та, за якою відкрили. */
  const originOf = (req) => base ?? `${secure(req) ? 'https' : 'http'}://${/^[\w.:[\]-]{1,255}$/.test(req.headers.host ?? '') ? req.headers.host : 'localhost'}`;
  const byKit = (code) => { const f = db.get('SELECT f.* FROM folders f JOIN users u ON u.id = f.teacher_id WHERE f.code = ? AND u.blocked = 0', code), items = f && kitItems(f); return f && { title: f.name, n: items.length, bg: items[0] && lookOf(items[0]).bg }; };
  const byShare = (code) => { const a = db.get('SELECT a.title, a.type, a.look FROM activities a JOIN users u ON u.id = a.teacher_id WHERE a.share = ? AND u.blocked = 0', code); return a && { title: a.title, type: a.type, bg: lookOf(a).bg }; };
  /** Незмінні відповіді: сама відповідь → її готовий стиснутий вигляд. */
  const steady = new WeakMap();
  async function send(req, res, { status = 200, type, body, cache = 'no-cache', small = null, vary = null, tag = tagOf(body) }) {
    res.setHeader('Content-Type', type); res.setHeader('Cache-Control', cache); res.setHeader('ETag', tag); res.setHeader('Vary', ['Accept-Encoding', vary].filter(Boolean).join(', '));
    if (status === 200 && req.headers['if-none-match']?.includes(tag)) { res.writeHead(304).end(); return; }
    const how = small && ways(req);
    if (how) res.setHeader('Content-Encoding', how);
    res.writeHead(status); res.end(how ? small[how] : body);
  }
  async function servePage(req, res, url) {
    if (url.pathname === '/robots.txt' || url.pathname === '/sitemap.xml') { const x = extname(url.pathname), body = (x === '.txt' ? robots : sitemap)(originOf(req)); return send(req, res, { type: MIME[x], body, small: await pack(body) }); }
    const { v, first } = await release(), { user } = signedIn(req);
    const { status, html } = pageOf(url, originOf(req), { byShare, byKit }, { v, first: user?.role === 'teacher' ? first.teacher : !user && url.pathname === '/' ? first.home : first.all });
    return send(req, res, { status, type: MIME['.html'], body: html, small: await pack(html) });
  }
  async function serveStatic(req, res, pathname) {
    const f = await asset(req, pathname), spoken = !f && /^\/voice\/(uk|en)\/([a-f0-9]{16})\.mp3$/.exec(pathname);
    if (spoken) return serveVoice(req, res, spoken[1], spoken[2]);
    return send(req, res, f ?? missing());
  }

  const server = createServer(async (req, res) => {
    res.on('error', () => {});
    let url;
    try { url = new URL(req.url, 'http://x'); } catch { res.writeHead(400).end(); return; }
    // Вправу за посиланням можна вставити на сайт школи. Решту сторінок чужі сайти показувати у себе не можуть.
    const embed = /^\/s\/[A-Z2-9]{8}$/.test(url.pathname);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'same-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(self), geolocation=(), payment=()');
    res.setHeader('Content-Security-Policy', `default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; media-src 'self' blob:; frame-ancestors ${embed ? '*' : "'none'"}; base-uri 'none'; form-action 'self'`);
    if (secure(req)) res.setHeader('Strict-Transport-Security', 'max-age=31536000');
    const json = async (status, v) => {
      const body = JSON.stringify(v), how = body.length > 1400 ? ways(req) : null, small = how && await pack(body);
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', Vary: 'Accept-Encoding', ...(how && { 'Content-Encoding': how }) });
      res.end(small ? small[how] : body);
    };
    try {
      if (url.pathname.startsWith('/api/')) {
        // Мову надсилає сайт. Потокові адреси (гра, файли) відкриває сам браузер, тож там беремо мову з адреси.
        const v = await inRequest(req.headers['x-lang'] ?? url.searchParams.get('lang'), () => api(req, res, url), req.headers['x-zone']);
        if (!res.headersSent && steady.has(v)) {
          if (!steady.get(v)) { const body = Buffer.from(JSON.stringify(v)); steady.set(v, packOnce(body).then((small) => ({ body, small }))); }
          await send(req, res, { type: 'application/json; charset=utf-8', vary: 'X-Lang', ...(await steady.get(v)) });
        } else if (!res.headersSent) await json(200, v);
      }
      else if (req.method === 'GET' || req.method === 'HEAD') await (/\.\w+$/.test(url.pathname) && !/^\/(robots\.txt|sitemap\.xml)$/.test(url.pathname) ? serveStatic(req, res, url.pathname) : servePage(req, res, url));
      else fail(405, $('Метод не підтримується'));
    } catch (e) {
      const status = e instanceof BadInput ? 400 : e instanceof HttpError || e.public ? e.status : 500;
      if (status === 500) { console.error(e); problems.note('server', e?.stack ?? e, `${req.method} ${url.pathname}`); }
      if (res.headersSent) res.end();
      else await json(status, { error: status === 500 ? inRequest(req.headers['x-lang'], () => $('Помилка на сервері. Спробуйте ще раз')) : e.message });
    }
  });
  server.problems = problems;
  return server;
}
