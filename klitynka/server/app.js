import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, extname, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { hashPassword, checkPassword, newToken, tokenHash, randomCode } from './auth.js';
import { BadInput, cleanContent, cleanText, isType, itemsOf, viewOf, isCorrect, isKid, coverPic } from './content.js';
import { cleanLook, isMine } from '../public/js/looks.js';
import { LIMITS, sniff, range, newFileId } from './files.js';
import { LIBRARY } from './library.js';
import { createGenerator, LEVELS } from './ai.js';
import { grade, overview, classReport, assignmentReport, studentReport } from './stats.js';

const PUBLIC = fileURLToPath(new URL('../public', import.meta.url));
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const SESSION_MS = 30 * 864e5;
const COOKIE = 'klitynka';

class HttpError extends Error { constructor(status, msg) { super(msg); this.status = status; } }
const fail = (status, msg) => { throw new HttpError(status, msg); };
const lookOf = (a) => cleanLook(typeof a.look === 'string' ? JSON.parse(a.look) : a.look, isKid(a.type));
const missing = () => fail(404, 'Не знайдено');

async function readBody(req, max) {
  const chunks = [];
  let size = 0;
  for await (const c of req) {
    if ((size += c.length) > max) fail(413, 'Файл або запит завеликий');
    chunks.push(c);
  }
  return Buffer.concat(chunks);
}
async function readJson(req) {
  if (!/^application\/json/i.test(req.headers['content-type'] ?? '')) fail(415, 'Очікується JSON');
  const body = await readBody(req, 512 * 1024);
  try {
    const v = JSON.parse(body.toString() || '{}');
    if (v && typeof v === 'object' && !Array.isArray(v)) return v;
  } catch { /* нижче */ }
  fail(400, 'Некоректний JSON');
}

export function createApp(db, { trustProxy = false, generator = createGenerator() } = {}) {
  const routes = [];
  const on = (role, method, path, fn, { raw = false } = {}) => {
    const rx = new RegExp(`^${path.replace(':file', '([a-f0-9]{32})').replace(/:\w+/g, '(\\d{1,15})')}$`);
    routes.push({ role, method, rx, fn, raw });
  };

  // ── Обмеження підбору пароля ──
  const fails = new Map();
  const throttle = (key, limit) => {
    const now = Date.now();
    if (fails.size > 5000) for (const [k, f] of fails) if (f.until < now) fails.delete(k);
    const f = fails.get(key);
    if (f && f.until > now && f.n >= limit) fail(429, 'Забагато спроб. Зачекайте 10 хвилин');
    return () => fails.set(key, f && f.until > now ? { n: f.n + 1, until: f.until } : { n: 1, until: now + 6e5 });
  };

  // ── Облікові записи ──
  const publicUser = (u) => ({ id: u.id, name: u.name, login: u.login, role: u.role });
  const secure = (req) => trustProxy && req.headers['x-forwarded-proto'] === 'https';
  const startSession = (ctx, userId) => {
    const token = newToken();
    db.run('DELETE FROM sessions WHERE expires < ?', Date.now());
    db.run('INSERT INTO sessions VALUES (?,?,?)', tokenHash(token), userId, Date.now() + SESSION_MS);
    ctx.res.setHeader('Set-Cookie', `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_MS / 1000}${secure(ctx.req) ? '; Secure' : ''}`);
  };
  const password = (p) => {
    if (typeof p !== 'string' || p.length < 6 || p.length > 100) fail(400, 'Пароль: від 6 до 100 символів');
    return p;
  };

  on(null, 'POST', '/api/register', async (ctx) => {
    const { role, name, login, password: p } = ctx.body;
    if (role !== 'teacher' && role !== 'student') fail(400, 'Оберіть роль');
    const n = cleanText(name, 'Ім’я', 80);
    const l = String(login ?? '').trim().toLowerCase();
    if (!/^[a-z0-9._@-]{3,60}$/.test(l)) fail(400, 'Логін: 3–60 латинських літер, цифр або знаків . _ - @');
    const hash = await hashPassword(password(p));
    if (db.get('SELECT 1 FROM users WHERE login = ?', l)) fail(409, 'Такий логін уже зайнятий');
    const id = db.insert('INSERT INTO users (role,name,login,pass,created) VALUES (?,?,?,?,?)', role, n, l, hash, Date.now());
    startSession(ctx, id);
    return publicUser({ id, name: n, login: l, role });
  });
  on(null, 'POST', '/api/login', async (ctx) => {
    const l = String(ctx.body.login ?? '').trim().toLowerCase().slice(0, 60);
    const ip = (trustProxy && ctx.req.headers['x-forwarded-for']?.split(',').at(-1).trim()) || ctx.req.socket.remoteAddress;
    const miss = throttle(`${ip}|${l}`, 10);
    const u = db.get('SELECT * FROM users WHERE login = ?', l);
    if (!(await checkPassword(String(ctx.body.password ?? '').slice(0, 100), u?.pass))) { miss(); fail(401, 'Неправильний логін або пароль'); }
    startSession(ctx, u.id);
    return publicUser(u);
  });
  on(null, 'POST', '/api/logout', (ctx) => {
    if (ctx.token) db.run('DELETE FROM sessions WHERE token = ?', ctx.token);
    ctx.res.setHeader('Set-Cookie', `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`);
    return {};
  });
  on(null, 'GET', '/api/me', (ctx) => (ctx.user ? publicUser(ctx.user) : null));

  // ── Учитель: класи ──
  const ownClass = (ctx, id) => db.get('SELECT * FROM classes WHERE id = ? AND teacher_id = ?', Number(id), ctx.user.id) ?? missing();
  on('teacher', 'GET', '/api/classes', (ctx) => db.all(`SELECT c.id, c.name, c.code,
    (SELECT COUNT(*) FROM members WHERE class_id = c.id) students,
    (SELECT COUNT(*) FROM assignments WHERE class_id = c.id) assignments
    FROM classes c WHERE teacher_id = ? ORDER BY c.name`, ctx.user.id));
  on('teacher', 'POST', '/api/classes', (ctx) => {
    const name = cleanText(ctx.body.name, 'Назва класу', 60);
    let code;
    do code = randomCode(6); while (db.get('SELECT 1 FROM classes WHERE code = ?', code));
    return { id: db.insert('INSERT INTO classes (teacher_id,name,code,created) VALUES (?,?,?,?)', ctx.user.id, name, code, Date.now()), name, code };
  });
  on('teacher', 'GET', '/api/classes/:id', (ctx, id) => classReport(db, ownClass(ctx, id)));
  on('teacher', 'PATCH', '/api/classes/:id', (ctx, id) => {
    db.run('UPDATE classes SET name = ? WHERE id = ?', cleanText(ctx.body.name, 'Назва класу', 60), ownClass(ctx, id).id);
    return {};
  });
  on('teacher', 'DELETE', '/api/classes/:id', (ctx, id) => { db.run('DELETE FROM classes WHERE id = ?', ownClass(ctx, id).id); return {}; });
  const memberOf = (ctx, cid, uid) => db.get('SELECT * FROM members WHERE class_id = ? AND user_id = ?', ownClass(ctx, cid).id, Number(uid)) ?? missing();
  on('teacher', 'DELETE', '/api/classes/:id/students/:uid', (ctx, cid, uid) => {
    const m = memberOf(ctx, cid, uid);
    db.run('DELETE FROM members WHERE class_id = ? AND user_id = ?', m.class_id, m.user_id);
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

  // ── Учитель: вправи ──
  const ADD_ACTIVITY = 'INSERT INTO activities (title,subject,type,content,look,teacher_id,updated) VALUES (?,?,?,?,?,?,?)';
  const ownActivity = (ctx, id) => db.get('SELECT * FROM activities WHERE id = ? AND teacher_id = ?', Number(id), ctx.user.id) ?? missing();
  const activityInput = (ctx) => {
    const b = ctx.body;
    if (!isType(b.type)) fail(400, 'Невідомий шаблон');
    for (const kind of ['bg', 'music']) {
      const v = b.look?.[kind];
      if (isMine(v) && !db.get('SELECT 1 FROM files WHERE id = ? AND teacher_id = ? AND kind = ?', v.slice(3), ctx.user.id, kind)) fail(400, kind === 'bg' ? 'Цього фону вже немає. Оберіть інший' : 'Цієї мелодії вже немає. Оберіть іншу');
    }
    return [cleanText(b.title, 'Назва', 120), cleanText(b.subject, 'Предмет', 60), b.type, JSON.stringify(cleanContent(b.type, b.content)), JSON.stringify(cleanLook(b.look, isKid(b.type)))];
  };
  on('teacher', 'GET', '/api/activities', (ctx) => db.all(`SELECT a.*, (SELECT COUNT(*) FROM assignments WHERE activity_id = a.id) used
    FROM activities a WHERE teacher_id = ? ORDER BY updated DESC, id DESC`, ctx.user.id)
    .map(({ content, teacher_id, ...a }) => ({ ...a, look: lookOf(a), items: itemsOf(a.type, JSON.parse(content)).length, pic: coverPic(a.type, JSON.parse(content)) })));
  on('teacher', 'POST', '/api/activities', (ctx) => ({
    id: db.insert(ADD_ACTIVITY, ...activityInput(ctx), ctx.user.id, Date.now()),
  }));
  on('teacher', 'GET', '/api/activities/:id', (ctx, id) => { const a = ownActivity(ctx, id); return { ...a, look: lookOf(a), content: JSON.parse(a.content) }; });
  on('teacher', 'PUT', '/api/activities/:id', (ctx, id) => {
    const a = ownActivity(ctx, id);
    db.run('UPDATE activities SET title=?, subject=?, type=?, content=?, look=?, updated=? WHERE id=?', ...activityInput(ctx), Date.now(), a.id);
    return { id: a.id };
  });
  on('teacher', 'DELETE', '/api/activities/:id', (ctx, id) => { db.run('DELETE FROM activities WHERE id = ?', ownActivity(ctx, id).id); return {}; });
  on('teacher', 'POST', '/api/activities/:id/copy', (ctx, id) => {
    const a = ownActivity(ctx, id);
    return { id: db.insert(ADD_ACTIVITY, `${a.title} (копія)`.slice(0, 120), a.subject, a.type, a.content, a.look, ctx.user.id, Date.now()) };
  });
  on('teacher', 'GET', '/api/activities/:id/preview', (ctx, id) => {
    const a = ownActivity(ctx, id);
    return { title: a.title, look: lookOf(a), ...viewOf(a.type, JSON.parse(a.content), Date.now() % 1e6) };
  });
  on('teacher', 'POST', '/api/activities/:id/check', (ctx, id) => {
    const a = ownActivity(ctx, id);
    const it = itemsOf(a.type, JSON.parse(a.content))[ctx.body.item] ?? missing();
    return { correct: isCorrect(a.type, it.answer, String(ctx.body.answer ?? '')), answer: it.answer };
  });

  // ── Власні фони й музика ──
  on('teacher', 'GET', '/api/files', (ctx) => ({ limits: LIMITS, files: db.all('SELECT id, kind, name, size FROM files WHERE teacher_id = ? ORDER BY created DESC, rowid DESC', ctx.user.id) }));
  // Тип application/octet-stream чужий сайт не може надіслати без дозволу браузера, тож підробити завантаження не вийде.
  on('teacher', 'POST', '/api/files', async (ctx) => {
    const kind = ctx.query.get('kind');
    if (kind !== 'bg' && kind !== 'music') fail(400, 'Невідомий вид файлу');
    if (ctx.req.headers['content-type'] !== 'application/octet-stream') fail(415, 'Очікується файл');
    const name = cleanText(ctx.query.get('name'), 'Назва файлу', 80);
    const data = await readBody(ctx.req, LIMITS[kind]);
    const mime = sniff(kind, data) ?? fail(400, kind === 'bg' ? 'Підходять лише зображення JPG, PNG або WebP' : 'Підходять лише аудіо MP3, M4A, OGG або WAV');
    if (db.get('SELECT COALESCE(SUM(size), 0) n FROM files WHERE teacher_id = ?', ctx.user.id).n + data.length > LIMITS.teacher) fail(413, 'Місце для файлів закінчилося (150 МБ). Видаліть непотрібні');
    if (db.get('SELECT COALESCE(SUM(size), 0) n FROM files').n + data.length > (Number(process.env.FILES_LIMIT_MB) || 5000) * 1048576) fail(507, 'На сайті закінчилося місце для файлів. Зверніться до адміністратора');
    const id = newFileId();
    db.run('INSERT INTO files VALUES (?,?,?,?,?,?,?,?)', id, ctx.user.id, kind, name, mime, data.length, Date.now(), data);
    return { id, kind, name, size: data.length };
  }, { raw: true });
  on('any', 'GET', '/api/files/:file', (ctx, id) => {
    // Файл бачать його власник та учні класів цього вчителя.
    const f = db.get(`SELECT id, mime, size FROM files WHERE id = ? AND (teacher_id = ?
      OR EXISTS (SELECT 1 FROM members m JOIN classes c ON c.id = m.class_id WHERE m.user_id = ? AND c.teacher_id = files.teacher_id))`, id, ctx.user.id, ctx.user.id) ?? missing();
    const r = range(ctx.req.headers.range, f.size);
    if (!r) { ctx.res.writeHead(416, { 'Content-Range': `bytes */${f.size}` }).end(); return; }
    ctx.res.writeHead(r.part ? 206 : 200, { 'Content-Type': f.mime, 'Content-Length': r.to - r.from + 1, 'Accept-Ranges': 'bytes', 'Cache-Control': 'private, max-age=31536000, immutable',
      ...(r.part && { 'Content-Range': `bytes ${r.from}-${r.to}/${f.size}` }) });
    ctx.res.end(db.get('SELECT substr(data, ?, ?) d FROM files WHERE id = ?', r.from + 1, r.to - r.from + 1, f.id).d);
  });
  on('teacher', 'DELETE', '/api/files/:file', (ctx, id) => {
    const f = db.get('SELECT id, kind FROM files WHERE id = ? AND teacher_id = ?', id, ctx.user.id) ?? missing();
    // Вправи й завдання з цим файлом повертаються до типового оформлення.
    for (const [table, rows] of [['activities', db.all('SELECT id, type, look FROM activities WHERE teacher_id = ? AND look LIKE ?', ctx.user.id, `%${f.id}%`)],
      ['assignments', db.all('SELECT a.id, a.type, a.look FROM assignments a JOIN classes c ON c.id = a.class_id WHERE c.teacher_id = ? AND a.look LIKE ?', ctx.user.id, `%${f.id}%`)]]) {
      for (const x of rows) db.run(`UPDATE ${table} SET look = ? WHERE id = ?`, JSON.stringify(cleanLook({ ...JSON.parse(x.look), [f.kind]: null }, isKid(x.type))), x.id);
    }
    db.run('DELETE FROM files WHERE id = ?', f.id);
    return {};
  });

  // Живий перегляд у конструкторі: показує ще не збережену вправу.
  const draft = (b) => (isType(b.type) ? cleanContent(b.type, b.content) : fail(400, 'Невідомий шаблон'));
  on('teacher', 'POST', '/api/draft/view', (ctx) => {
    // Незаповнена вправа під час набору — звичайний стан, а не помилка запиту.
    try { return viewOf(ctx.body.type, draft(ctx.body), 7); } catch (e) { if (e instanceof BadInput) return { problem: e.message }; throw e; }
  });
  on('teacher', 'POST', '/api/draft/check', (ctx) => {
    const it = itemsOf(ctx.body.type, draft(ctx.body))[ctx.body.item] ?? missing();
    return { correct: isCorrect(ctx.body.type, it.answer, String(ctx.body.answer ?? '')), answer: it.answer };
  });

  // ── Готові вправи: переглянути й пройти можна без реєстрації ──
  const fromLibrary = (id) => LIBRARY[Number(id)] ?? missing();
  on(null, 'GET', '/api/library', () => LIBRARY.map((a, id) => ({ id, title: a.title, subject: a.subject, type: a.type, kid: isKid(a.type), look: lookOf(a), items: itemsOf(a.type, a.content).length, pic: coverPic(a.type, a.content) })));
  on(null, 'GET', '/api/library/:id/preview', (ctx, id) => { const a = fromLibrary(id); return { title: a.title, look: lookOf(a), ...viewOf(a.type, a.content, Date.now() % 1e6) }; });
  on(null, 'POST', '/api/library/:id/check', (ctx, id) => {
    const a = fromLibrary(id), it = itemsOf(a.type, a.content)[ctx.body.item] ?? missing();
    return { correct: isCorrect(a.type, it.answer, String(ctx.body.answer ?? '')), answer: it.answer };
  });
  on('teacher', 'POST', '/api/library/:id/add', (ctx, id) => {
    const a = fromLibrary(id);
    return { id: db.insert(ADD_ACTIVITY, a.title, a.subject, a.type, JSON.stringify(a.content), JSON.stringify(lookOf(a)), ctx.user.id, Date.now()) };
  });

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
    if (!generator) fail(503, 'Генерацію не ввімкнено: на сервері немає ключа Claude API');
    const { type, level, count } = ctx.body;
    if (!isType(type) || type === 'maze') fail(400, 'Для цього шаблону генерації немає');
    if (!Object.hasOwn(LEVELS, level)) fail(400, 'Оберіть вік учнів');
    if (!Number.isInteger(count) || count < 3 || count > 15) fail(400, 'Кількість: від 3 до 15');
    const topic = cleanText(ctx.body.topic, 'Тема', 300);
    const marks = [aiLimit(ctx.user.id, 20, 36e5, 'Ліміт: 20 генерацій на годину. Спробуйте пізніше'),
      aiLimit('all', Number(process.env.AI_DAILY_LIMIT) || 200, 864e5, 'Денний ліміт генерацій сайту вичерпано. Спробуйте завтра')];
    marks.forEach((m) => m());
    return generator({ type, topic, level, count });
  });

  // ── Учитель: завдання класам ──
  const ownAssignment = (ctx, id) => db.get(`SELECT a.*, c.name class_name FROM assignments a JOIN classes c ON c.id = a.class_id
    WHERE a.id = ? AND c.teacher_id = ?`, Number(id), ctx.user.id) ?? missing();
  const dueInput = (v) => {
    if (v === null || v === undefined || v === '') return null;
    if (!Number.isInteger(v) || v < Date.now()) fail(400, 'Термін здачі має бути в майбутньому');
    return v;
  };
  on('teacher', 'GET', '/api/assignments', (ctx) => db.all(`SELECT a.id, a.title, a.subject, a.type, a.due, a.created, c.name class_name,
    (SELECT COUNT(*) FROM members WHERE class_id = c.id) students,
    (SELECT COUNT(DISTINCT t.user_id) FROM attempts t JOIN members m ON m.user_id = t.user_id AND m.class_id = c.id
      WHERE t.assignment_id = a.id AND t.finished IS NOT NULL) done
    FROM assignments a JOIN classes c ON c.id = a.class_id WHERE c.teacher_id = ? ORDER BY a.created DESC, a.id DESC`, ctx.user.id));
  on('teacher', 'POST', '/api/assignments', (ctx) => {
    const b = ctx.body;
    const a = ownActivity(ctx, b.activity);
    const c = ownClass(ctx, b.class);
    const int = (v, min, max, msg) => (Number.isInteger(v) && v >= min && v <= max ? v : fail(400, msg));
    const attempts = int(b.attempts ?? 1, 0, 20, 'Кількість спроб: від 1 до 20 або без обмежень');
    const limit = b.minutes ? int(b.minutes, 1, 180, 'Час на виконання: від 1 до 180 хвилин') * 60 : null;
    return { id: db.insert(`INSERT INTO assignments (class_id,activity_id,title,subject,type,content,due,max_attempts,time_limit,show_answers,created,look)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`, c.id, a.id, a.title, a.subject, a.type, a.content, dueInput(b.due), attempts, limit, b.showAnswers === false ? 0 : 1, Date.now(), a.look) };
  });
  on('teacher', 'GET', '/api/assignments/:id', (ctx, id) => {
    const a = ownAssignment(ctx, id);
    const { content, look, ...info } = a;
    return { ...info, ...assignmentReport(db, a) };
  });
  on('teacher', 'PATCH', '/api/assignments/:id', (ctx, id) => {
    db.run('UPDATE assignments SET due = ? WHERE id = ?', dueInput(ctx.body.due), ownAssignment(ctx, id).id);
    return {};
  });
  on('teacher', 'DELETE', '/api/assignments/:id', (ctx, id) => { db.run('DELETE FROM assignments WHERE id = ?', ownAssignment(ctx, id).id); return {}; });

  // ── Учитель: аналітика ──
  on('teacher', 'GET', '/api/overview', (ctx) => {
    const cid = Number(ctx.query.get('class')) || null;
    if (cid) ownClass(ctx, cid);
    return overview(db, ctx.user.id, cid, Math.max(0, Number(ctx.query.get('days')) || 0));
  });
  on('teacher', 'GET', '/api/students/:id', (ctx, id) => {
    const u = db.get(`SELECT DISTINCT u.id, u.name FROM users u JOIN members m ON m.user_id = u.id
      JOIN classes c ON c.id = m.class_id WHERE u.id = ? AND c.teacher_id = ?`, Number(id), ctx.user.id) ?? missing();
    return { ...u, ...studentReport(db, u.id, ctx.user.id) };
  });

  // ── Спроби ──
  const deadline = (t, a) => {
    const ends = [a.time_limit && t.started + a.time_limit * 1000, a.due].filter(Boolean);
    return ends.length ? Math.min(...ends) : null;
  };
  const finish = (attemptId, at) => db.run(`UPDATE attempts SET finished = ?,
    score = (SELECT COUNT(*) FROM answers WHERE attempt_id = attempts.id AND correct = 1) WHERE id = ? AND finished IS NULL`, at, attemptId);
  // Спроби, час яких минув, закриваються самі, навіть якщо учень закрив вкладку.
  const settle = () => {
    const now = Date.now();
    for (const t of db.all(`SELECT t.id, t.started, a.time_limit, a.due FROM attempts t JOIN assignments a ON a.id = t.assignment_id
      WHERE t.finished IS NULL AND (a.due < ? OR t.started + a.time_limit * 1000 < ?)`, now, now)) finish(t.id, deadline(t, t));
  };

  // ── Учень ──
  on('student', 'POST', '/api/join', (ctx) => {
    const miss = throttle(`join|${ctx.user.id}`, 15);
    const c = db.get('SELECT * FROM classes WHERE code = ?', String(ctx.body.code ?? '').trim().toUpperCase());
    if (!c) { miss(); fail(404, 'Класу з таким кодом немає. Перевірте код у вчителя'); }
    db.run('INSERT OR IGNORE INTO members VALUES (?,?,?)', c.id, ctx.user.id, Date.now());
    return { name: c.name };
  });
  on('student', 'GET', '/api/my', (ctx) => {
    const mine = db.all('SELECT * FROM attempts WHERE user_id = ? ORDER BY id', ctx.user.id);
    return {
      classes: db.all(`SELECT c.id, c.name, u.name teacher FROM members m JOIN classes c ON c.id = m.class_id
        JOIN users u ON u.id = c.teacher_id WHERE m.user_id = ? ORDER BY c.name`, ctx.user.id),
      assignments: db.all(`SELECT a.id, a.title, a.subject, a.type, a.content, a.look, a.due, a.max_attempts, a.time_limit, c.name class_name
        FROM assignments a JOIN classes c ON c.id = a.class_id JOIN members m ON m.class_id = c.id AND m.user_id = ?
        ORDER BY a.created DESC, a.id DESC`, ctx.user.id).map(({ content, ...a }) => {
        const t = mine.filter((x) => x.assignment_id === a.id);
        const done = t.filter((x) => x.finished);
        const best = done.reduce((b, x) => (!b || x.score > b.score ? x : b), null);
        return { ...a, look: lookOf(a), items: itemsOf(a.type, JSON.parse(content)).length, pic: coverPic(a.type, JSON.parse(content)), used: t.length, open: t.find((x) => !x.finished)?.id ?? null,
          best: best && { id: best.id, grade: grade(best.score, best.max) } };
      }),
    };
  });
  on('student', 'GET', '/api/my/stats', (ctx) => studentReport(db, ctx.user.id, null));
  on('student', 'POST', '/api/my/assignments/:id/start', (ctx, id) => {
    const a = db.get(`SELECT a.* FROM assignments a JOIN members m ON m.class_id = a.class_id AND m.user_id = ? WHERE a.id = ?`, ctx.user.id, Number(id)) ?? missing();
    const prev = db.all('SELECT * FROM attempts WHERE assignment_id = ? AND user_id = ?', a.id, ctx.user.id);
    const open = prev.find((t) => !t.finished);
    if (open) return { id: open.id };
    if (a.due && a.due < Date.now()) fail(409, 'Термін здачі минув');
    if (a.max_attempts && prev.length >= a.max_attempts) fail(409, 'Спроби закінчилися');
    return { id: db.insert('INSERT INTO attempts (assignment_id,user_id,started,max) VALUES (?,?,?,?)', a.id, ctx.user.id, Date.now(), itemsOf(a.type, JSON.parse(a.content)).length) };
  });
  const ownAttempt = (ctx, id) => {
    const t = db.get(`SELECT t.* FROM attempts t JOIN assignments a ON a.id = t.assignment_id
      JOIN members m ON m.class_id = a.class_id AND m.user_id = t.user_id
      WHERE t.id = ? AND t.user_id = ?`, Number(id), ctx.user.id) ?? missing();
    const a = db.get('SELECT * FROM assignments WHERE id = ?', t.assignment_id);
    return { t, a, items: itemsOf(a.type, JSON.parse(a.content)) };
  };
  on('student', 'GET', '/api/my/attempts/:id', (ctx, id) => {
    const { t, a, items } = ownAttempt(ctx, id);
    const given = db.all('SELECT item, answer, correct FROM answers WHERE attempt_id = ?', t.id);
    const show = !!a.show_answers;
    if (!t.finished) {
      const end = deadline(t, a);
      return { state: 'open', title: a.title, look: lookOf(a), ...viewOf(a.type, JSON.parse(a.content), t.id),
        // Залишок, а не час доби: годинник на пристрої учня може бути неточним.
        left: end && end - Date.now(),
        answered: given.map((g) => ({ item: g.item, given: g.answer, correct: !!g.correct, ...(show && { answer: items[g.item].answer }) })) };
    }
    const used = db.get('SELECT COUNT(*) n FROM attempts WHERE assignment_id = ? AND user_id = ?', a.id, ctx.user.id).n;
    return { state: 'done', title: a.title, look: lookOf(a), kid: isKid(a.type), assignment: a.id, score: t.score, max: t.max, grade: grade(t.score, t.max), duration: t.finished - t.started,
      again: (!a.due || a.due > Date.now()) && (!a.max_attempts || used < a.max_attempts), showAnswers: show,
      review: items.map((it, i) => {
        const g = given.find((x) => x.item === i);
        return { prompt: it.prompt, given: g?.answer ?? null, correct: !!g?.correct, ...(show && { answer: it.answer }) };
      }) };
  });
  on('student', 'POST', '/api/my/attempts/:id/answer', (ctx, id) => {
    const { t, a, items } = ownAttempt(ctx, id);
    if (t.finished) fail(409, 'Цю спробу вже завершено');
    const { item, answer } = ctx.body;
    const it = (Number.isInteger(item) && items[item]) || missing();
    if (typeof answer !== 'string' || !answer.trim() || answer.length > 400) fail(400, 'Дайте відповідь');
    // Зараховується лише перша відповідь на пункт.
    const old = db.get('SELECT * FROM answers WHERE attempt_id = ? AND item = ?', t.id, item);
    const correct = old ? !!old.correct : isCorrect(a.type, it.answer, answer);
    if (!old) db.run('INSERT INTO answers VALUES (?,?,?,?)', t.id, item, answer.trim(), correct ? 1 : 0);
    return { correct, ...(a.show_answers && { answer: it.answer }) };
  });
  on('student', 'POST', '/api/my/attempts/:id/finish', (ctx, id) => { finish(ownAttempt(ctx, id).t.id, Date.now()); return {}; });

  // ── HTTP ──
  async function api(req, res, url) {
    const token = /(?:^|;\s*)klitynka=([\w-]+)/.exec(req.headers.cookie ?? '')?.[1];
    const hash = token && tokenHash(token);
    const user = hash && db.get('SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ? AND s.expires > ?', hash, Date.now());
    const ctx = { req, res, user, token: hash, query: url.searchParams };
    for (const r of routes) {
      const m = r.method === req.method && r.rx.exec(url.pathname);
      if (!m) continue;
      if (r.role && !user) fail(401, 'Увійдіть, щоб продовжити');
      if (r.role && r.role !== 'any' && user.role !== r.role) fail(403, 'Немає доступу');
      if (req.method !== 'GET' && !r.raw) ctx.body = await readJson(req);
      if (r.role) settle();
      return r.fn(ctx, ...m.slice(1));
    }
    missing();
  }
  async function serveStatic(res, pathname) {
    let path;
    try { path = normalize(join(PUBLIC, decodeURIComponent(pathname === '/' ? '/index.html' : pathname))); } catch { missing(); }
    if (!path.startsWith(PUBLIC + sep) || !MIME[extname(path)]) missing();
    const body = await readFile(path).catch(missing);
    res.setHeader('Content-Type', MIME[extname(path)]);
    res.setHeader('Cache-Control', extname(path) === '.woff2' ? 'public, max-age=31536000' : 'no-cache');
    res.end(body);
  }

  return createServer(async (req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'same-origin');
    res.setHeader('Content-Security-Policy', "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; media-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
    const json = (status, v) => {
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify(v));
    };
    try {
      const url = new URL(req.url, 'http://x');
      if (url.pathname.startsWith('/api/')) {
        const v = await api(req, res, url);
        if (!res.headersSent) json(200, v);
      }
      else if (req.method === 'GET' || req.method === 'HEAD') await serveStatic(res, url.pathname);
      else fail(405, 'Метод не підтримується');
    } catch (e) {
      const status = e instanceof BadInput ? 400 : e instanceof HttpError || e.public ? e.status : 500;
      if (status === 500) console.error(e);
      if (res.headersSent) res.end();
      else json(status, { error: status === 500 ? 'Помилка на сервері. Спробуйте ще раз' : e.message });
    }
  });
}
