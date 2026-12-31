// Обліковий запис: дані, пароль і його відновлення, завантаження своїх даних, видалення.
import { $ } from '../public/js/i18n.js';
import { hashPassword, checkPassword, newToken, tokenHash } from './auth.js';
import { forget } from './trash.js';
import { cleanText } from './content.js';
import { inLang } from './lang.js';
import { isLang } from '../public/js/i18n.js';
import { isScale } from '../public/js/scale.js';

const HOUR = 36e5;
export const FREE = { activities: 10, classes: 1 };

/** Видаляє обліковий запис. Учні, яких учитель створив списком, зникають разом із ним, якщо не вчаться в іншого вчителя. */
export const dropUser = (db, u) => db.whole(() => {
  const made = db.all("SELECT id FROM users WHERE made_by = ? AND role = 'student'", u.id).map((x) => x.id);
  if (u.role === 'teacher') db.run(`DELETE FROM users WHERE made_by = ? AND role = 'student' AND NOT EXISTS (SELECT 1 FROM members m JOIN classes c ON c.id = m.class_id WHERE m.user_id = users.id AND c.teacher_id <> ?)`, u.id, u.id);
  db.run('DELETE FROM users WHERE id = ?', u.id);
  for (const id of [u.id, ...made]) if (!db.get('SELECT 1 FROM users WHERE id = ?', id)) forget(db, id);
});
/** Одноразове посилання на новий пароль. Зберігаємо лише відбиток ключа. */
export function newReset(db, userId, hours) {
  const token = newToken();
  db.run('DELETE FROM resets WHERE user_id = ? OR expires < ?', userId, Date.now());
  db.run('INSERT INTO resets VALUES (?,?,?)', tokenHash(token), userId, Date.now() + hours * HOUR);
  return token;
}
export const isPro = (u) => u.plan === 'pro' && !(u.plan_until && u.plan_until < Date.now());
export const setting = (db, key) => db.get('SELECT value FROM settings WHERE key = ?', key)?.value ?? null;

export function mountAccount({ on, db, fail, throttle, trial, ipOf, password, publicUser, mail, base }) {
  const emailInput = (v) => {
    const e = String(v ?? '').trim().toLowerCase();
    if (e && (e.length > 120 || !/^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]{2,}$/.test(e))) fail(400, $('Перевірте адресу електронної пошти'));
    return e || null;
  };
  /** Дії, які не можна відмінити або які відкривають доступ, підтверджуємо паролем. */
  const confirm = async (ctx) => {
    const back = trial(`confirm|${ctx.user.id}`, 10);
    if (!(await checkPassword(String(ctx.body.old ?? '').slice(0, 100), ctx.user.pass))) fail(403, $('Поточний пароль неправильний'));
    back();
  };
  const limits = (u) => {
    if (u.role !== 'teacher') return null;
    const used = { activities: db.get('SELECT COUNT(*) n FROM activities WHERE teacher_id = ? AND lib = 0', u.id).n, classes: db.get('SELECT COUNT(*) n FROM classes WHERE teacher_id = ?', u.id).n };
    const pro = isPro(u);
    return { plan: pro ? 'pro' : 'free', until: pro ? u.plan_until : null, asked: u.wants, limited: setting(db, 'limits') === '1' && !pro, used, free: FREE };
  };
  /** Безкоштовний тариф: готові вправи не рахуються, доки їх не змінили. Наявне ніколи не зникає, лише не можна додати нове. */
  const room = (ctx, what) => {
    const l = limits(ctx.user);
    if (!l.limited || l.used[what] < FREE[what]) return;
    fail(402, what === 'classes' ? $('У безкоштовному тарифі може бути один клас. Що дає повний тариф, видно на сторінці тарифів') : $`У безкоштовному тарифі може бути ${FREE.activities} власних вправ. Видаліть непотрібну або попросіть повний тариф на сторінці тарифів`);
  };

  on('any', 'GET', '/api/account', (ctx) => ({ ...publicUser(ctx.user), email: ctx.user.email, created: ctx.user.created, managed: ctx.user.role === 'student' && !!ctx.user.made_by, mail: !!mail, tariff: limits(ctx.user) }));
  on('any', 'PATCH', '/api/account', async (ctx) => {
    const b = ctx.body, u = ctx.user, set = {};
    if ('name' in b) { if (u.role === 'student' && u.made_by) fail(403, $('Ім’я може змінити вчитель')); set.name = cleanText(b.name, $('Ім’я'), 80); }
    if ('lang' in b) set.lang = isLang(b.lang) ? b.lang : fail(400, $('Невідома мова'));
    if ('scale' in b) { if (u.role !== 'teacher') fail(403, $('Немає доступу')); set.scale = isScale(b.scale) ? b.scale : fail(400, $('Невідома шкала')); }
    // Пошту дітей не збираємо. Зміна пошти відкриває шлях до пароля, тому потрібен поточний.
    if ('email' in b) { if (u.role !== 'teacher') fail(403, $('Немає доступу')); const e = emailInput(b.email); if (e !== u.email) { await confirm(ctx); set.email = e; } }
    for (const [k, v] of Object.entries(set)) db.run(`UPDATE users SET ${k} = ? WHERE id = ?`, v, u.id);
    return publicUser({ ...u, ...set });
  });
  // Оплати на сайті немає: учитель просить повний тариф, власник домовляється з ним і вмикає.
  on('teacher', 'POST', '/api/account/upgrade', (ctx) => {
    if (!limits(ctx.user).limited) fail(409, $('Обмежень у вашому кабінеті немає'));
    if (!ctx.user.email) fail(400, $('Спершу вкажіть електронну пошту в налаштуваннях: на неї вам відповідять'));
    db.run('UPDATE users SET wants = ? WHERE id = ?', Date.now(), ctx.user.id);
    return {};
  });
  /** Хто відповідає за сайт і скільки коштує повний тариф: це власник пише сам. */
  on(null, 'GET', '/api/about', () => ({ operator: setting(db, 'operator'), contact: setting(db, 'contact'), host: setting(db, 'host') ?? (process.env.HOSTED_BY || null), price: setting(db, 'price'), limits: setting(db, 'limits') === '1', free: FREE }));
  on('any', 'POST', '/api/account/password', async (ctx) => {
    await confirm(ctx);
    const hash = await hashPassword(password(ctx.body.password, ctx.user));
    db.whole(() => { db.run('UPDATE users SET pass = ? WHERE id = ?', hash, ctx.user.id); db.run('DELETE FROM sessions WHERE user_id = ? AND token <> ?', ctx.user.id, ctx.token); db.run('DELETE FROM resets WHERE user_id = ?', ctx.user.id); });
    return {};
  });
  on('any', 'POST', '/api/account/delete', async (ctx) => {
    if (ctx.user.role === 'student' && ctx.user.made_by) fail(403, $('Цей кабінет створив учитель, тож і видалити його може вчитель'));
    if (ctx.user.owner) fail(403, $('Це обліковий запис власника сайту'));
    await confirm(ctx);
    dropUser(db, ctx.user);
    ctx.res.setHeader('Set-Cookie', 'klitynka=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0');
    return {};
  });
  on('any', 'GET', '/api/account/export', (ctx) => {
    const id = ctx.user.id, { pass, ...me } = ctx.user, open = (rows) => rows.map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, typeof v === 'string' && /^[[{]/.test(v) ? JSON.parse(v) : v])));
    const answers = 'SELECT s.title, t.started, t.finished, t.score, t.max, a.item, a.answer, a.correct FROM attempts t JOIN assignments s ON s.id = t.assignment_id LEFT JOIN answers a ON a.attempt_id = t.id';
    const data = ctx.user.role === 'student' ? { user: me, classes: db.all('SELECT c.name, m.joined FROM members m JOIN classes c ON c.id = m.class_id WHERE m.user_id = ?', id), results: db.all(`${answers} WHERE t.user_id = ?`, id), comments: db.all('SELECT s.title, c.text, c.at FROM comments c JOIN assignments s ON s.id = c.assignment_id WHERE c.user_id = ?', id) }
      : { user: me, activities: open(db.all('SELECT * FROM activities WHERE teacher_id = ?', id)), folders: db.all('SELECT * FROM folders WHERE teacher_id = ?', id),
        classes: db.all('SELECT * FROM classes WHERE teacher_id = ?', id).map((c) => ({ ...c, students: db.all('SELECT u.name, u.login, m.joined FROM members m JOIN users u ON u.id = m.user_id WHERE m.class_id = ?', c.id), assignments: open(db.all('SELECT * FROM assignments WHERE class_id = ?', c.id)) })),
        files: db.all('SELECT id, kind, name, mime, size, created FROM files WHERE teacher_id = ?', id) };
    ctx.res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Disposition': 'attachment; filename="klitynka.json"', 'Cache-Control': 'no-store' });
    ctx.res.end(JSON.stringify(data, null, 2));
  });

  // Відповідь однакова, чи є такий користувач, чи ні: інакше тут можна було б перевіряти чужі адреси.
  on(null, 'POST', '/api/forgot', (ctx) => {
    if (!mail) return { mail: false };
    const who = String(ctx.body.who ?? '').trim().toLowerCase().slice(0, 120); if (!who) fail(400, $('Впишіть логін або пошту'));
    throttle(`forgot|${ipOf(ctx.req)}`, 10)();
    const users = db.all("SELECT * FROM users WHERE role = 'teacher' AND blocked = 0 AND email IS NOT NULL AND (login = ? OR email = ?) LIMIT 3", who, who);
    (async () => { for (const u of users) {
      const link = `${base}/#/reset?t=${newReset(db, u.id, 1)}`;
      await mail(inLang(u.lang ?? 'uk', () => ({ to: u.email, subject: $('Новий пароль на «Клітинці»'), text: $`Вітаємо, ${u.name}!\n\nВаш логін: ${u.login}\nЩоб встановити новий пароль, відкрийте посилання. Воно діє одну годину і лише один раз:\n${link}\n\nЯкщо ви цього не просили, нічого не робіть: старий пароль діє далі.` })));
    } })().catch((e) => console.error($('Лист не надіслано:'), e.message));
    return { mail: true };
  });
  on(null, 'POST', '/api/reset', async (ctx) => {
    throttle(`reset|${ipOf(ctx.req)}`, 20)();
    const key = tokenHash(String(ctx.body.token ?? '').slice(0, 100)), dead = () => fail(410, $('Посилання вже не діє. Попросіть нове'));
    const find = () => db.get('SELECT u.id, u.login, u.role FROM resets r JOIN users u ON u.id = r.user_id WHERE r.token = ? AND r.expires > ? AND u.blocked = 0', key, Date.now()) ?? dead();
    const who = find(), hash = await hashPassword(password(ctx.body.password, who));
    return db.whole(() => { const u = find(); db.run('UPDATE users SET pass = ? WHERE id = ?', hash, u.id); db.run('DELETE FROM resets WHERE user_id = ?', u.id); db.run('DELETE FROM sessions WHERE user_id = ?', u.id); return { login: u.login }; });
  });
  return { room, emailInput };
}
