// Сторінка власника сайту: скарги на спільні вправи, користувачі, резервні копії, тариф.
import { $ } from '../public/js/i18n.js';
import { createReadStream } from 'node:fs';
import { dropUser, newReset, setting, isPro, FREE } from './account.js';
import { cleanText } from './content.js';
import { isBackup } from './backup.js';
import { keepFree } from './space.js';
import { fold } from './db.js';
import { viewOf, itemsOf, isKid } from './content.js';
import { cleanLook } from '../public/js/looks.js';

const DAY = 864e5;
/** Що власник розповідає про себе на сторінках «Тарифи», «Приватність» і «Умови». */
const ABOUT = [['operator', 120], ['contact', 120], ['host', 120], ['price', 80]];
export function mountOwner({ on, db, fail, free, backups, base, mail, voice, problems, maxReports }) {
  const owner = (method, path, fn) => on('teacher', method, path, (ctx, ...a) => { if (!ctx.user.owner) fail(403, $('Немає доступу')); return fn(ctx, ...a); });
  const count = (sql, ...p) => db.get(sql, ...p).n;

  owner('GET', '/api/owner', () => {
    const week = Date.now() - 7 * DAY;
    return {
      teachers: count("SELECT COUNT(*) n FROM users WHERE role = 'teacher'"), students: count("SELECT COUNT(*) n FROM users WHERE role = 'student'"),
      fresh: count("SELECT COUNT(*) n FROM users WHERE role = 'teacher' AND created > ?", week), works: count('SELECT COUNT(*) n FROM attempts WHERE finished > ?', week) + count('SELECT COUNT(*) n FROM runs WHERE finished > ?', week),
      active: count('SELECT COUNT(DISTINCT c.teacher_id) n FROM attempts t JOIN assignments a ON a.id = t.assignment_id JOIN classes c ON c.id = a.class_id WHERE t.started > ?', week),
      shared: count('SELECT COUNT(*) n FROM activities WHERE published IS NOT NULL'), files: count('SELECT COALESCE(SUM(size), 0) n FROM files'),
      limits: setting(db, 'limits') === '1', free: FREE, mail: !!mail, address: base, backups: backups?.list() ?? null, disk: { free: Number.isFinite(free()) ? free() : null, low: free() < keepFree(), short: !!backups?.short(), failed: !!backups?.failed() }, offsite: backups?.offsite ?? null, about: Object.fromEntries(ABOUT.map(([k]) => [k, setting(db, k) ?? (k === 'host' ? process.env.HOSTED_BY || null : null)])),
      wants: db.all('SELECT id, name, login, email, wants, (SELECT COUNT(*) FROM activities WHERE teacher_id = users.id) activities FROM users WHERE wants IS NOT NULL ORDER BY wants'), voice: voice?.state() ?? { on: false }, problems: problems.list(),
      reports: db.all(`SELECT a.id, a.title, a.subject, a.type, a.vetted, u.name author, u.login, u.id author_id, COUNT(*) n FROM reports r JOIN activities a ON a.id = r.activity_id JOIN users u ON u.id = a.teacher_id
        WHERE a.published IS NOT NULL GROUP BY a.id ORDER BY n DESC, MAX(r.created) DESC LIMIT 100`).map((a) => ({ ...a, hidden: !a.vetted && a.n >= maxReports, reasons: db.all('SELECT reason, created FROM reports WHERE activity_id = ? ORDER BY created DESC LIMIT 10', a.id) })),
    };
  });
  const reported = (id) => db.get('SELECT a.* FROM activities a WHERE a.id = ? AND a.published IS NOT NULL', Number(id)) ?? fail(404, $('Не знайдено'));
  owner('GET', '/api/owner/reports/:id', (ctx, id) => {
    const a = reported(id), content = JSON.parse(a.content);
    return { title: a.title, subject: a.subject, look: cleanLook(a.look ? JSON.parse(a.look) : null, isKid(a.type)), view: viewOf(a.type, content, 1), items: itemsOf(a.type, content) };
  });
  // Залишити: скарги знято, і автоматично вправу більше не ховаємо. Прибрати: автор не зможе поділитися нею знову.
  owner('POST', '/api/owner/reports/:id', (ctx, id) => {
    const a = reported(id);
    db.whole(() => {
      if (ctx.body.keep === true) db.run('UPDATE activities SET vetted = 1 WHERE id = ?', a.id); else db.run('UPDATE activities SET published = NULL, banned = 1 WHERE id = ?', a.id);
      db.run('DELETE FROM reports WHERE activity_id = ?', a.id);
    });
    return {};
  });

  /** Учнів показуємо лише за точним логіном: власнику не потрібен перелік дітей. */
  owner('GET', '/api/owner/users', (ctx) => {
    const q = String(ctx.query.get('q') ?? '').trim().slice(0, 80), like = `%${fold(q).replace(/[\\%_]/g, '\\$&')}%`;
    return db.all(`SELECT u.id, u.name, u.login, u.email, u.role, u.created, u.plan, u.plan_until, u.blocked, u.owner, (SELECT COUNT(*) FROM activities WHERE teacher_id = u.id) activities,
      (SELECT COUNT(DISTINCT m.user_id) FROM members m JOIN classes c ON c.id = m.class_id WHERE c.teacher_id = u.id) students
      FROM users u WHERE (u.role = 'teacher' AND fold(u.name || ' ' || u.login || ' ' || COALESCE(u.email, '')) LIKE ? ESCAPE '\\') OR u.login = ? ORDER BY u.created DESC, u.id DESC LIMIT 50`, like, q.toLowerCase()).map((u) => ({ ...u, plan: isPro(u) ? 'pro' : null }));
  });
  const person = (ctx, id, { self = false } = {}) => { const u = db.get('SELECT * FROM users WHERE id = ?', Number(id)) ?? fail(404, $('Не знайдено')); if (!self && u.owner) fail(409, $('Це обліковий запис власника сайту')); return u; };
  owner('PATCH', '/api/owner/users/:id', (ctx, id) => {
    const u = person(ctx, id);
    if ('blocked' in ctx.body) { db.run('UPDATE users SET blocked = ? WHERE id = ?', ctx.body.blocked ? 1 : 0, u.id); if (ctx.body.blocked) db.run('DELETE FROM sessions WHERE user_id = ?', u.id); }
    if ('plan' in ctx.body) { if (u.role !== 'teacher') fail(400, $('Тариф є лише в учителя')); 
      const pro = ctx.body.plan === 'pro', until = pro ? ctx.body.until ?? null : null;
      if (until !== null && (!Number.isInteger(until) || until < Date.now())) fail(400, $('Дата має бути в майбутньому'));
      db.run('UPDATE users SET plan = ?, plan_until = ?, wants = NULL WHERE id = ?', pro ? 'pro' : null, until, u.id);
    }
    return {};
  });
  owner('POST', '/api/owner/users/:id/reset', (ctx, id) => ({ token: newReset(db, person(ctx, id).id, 24) }));
  owner('DELETE', '/api/owner/users/:id', (ctx, id) => { dropUser(db, person(ctx, id)); return {}; });

  owner('PATCH', '/api/owner/settings', (ctx) => {
    const b = ctx.body, put = (k, v) => (v ? db.run('INSERT OR REPLACE INTO settings VALUES (?,?)', k, v) : db.run('DELETE FROM settings WHERE key = ?', k));
    if ('limits' in b) put('limits', b.limits === true ? '1' : '0');
    for (const [k, max] of ABOUT) if (k in b) put(k, typeof b[k] === 'string' && b[k].trim() ? cleanText(b[k], $('Про сайт'), max) : null);
    return {};
  });
  owner('DELETE', '/api/owner/problems', () => { problems.clear(); return {}; });
  owner('POST', '/api/owner/backups', async () => { const x = await (backups ?? fail(409, $('Резервні копії вимкнено'))).make(); backups.share(); return x; });
  owner('GET', '/api/owner/backups/:name', async (ctx, name) => {
    const f = isBackup(name) && backups?.list().find((x) => x.name === name); if (!f) fail(404, $('Не знайдено'));
    ctx.res.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Content-Length': f.size, 'Content-Disposition': `attachment; filename="${f.name}"`, 'Cache-Control': 'no-store' });
    await new Promise((ok) => createReadStream(backups.path(f.name)).on('error', () => { ctx.res.destroy(); ok(); }).pipe(ctx.res).on('close', ok));
  });
}
