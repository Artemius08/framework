// Шлях учня: ціль тижня й нагороди. На оцінки не впливає, учитель за це нічого не ставить.
import { BADGES, GOAL, GIFT } from '../public/js/badges.js';
import { ENOUGH } from './drill.js';
import { dayOf } from './lang.js';

const DAY = 864e5;
const at0 = (d) => Date.parse(`${d}T00:00:00Z`), iso = (t) => new Date(t).toISOString().slice(0, 10);
/** Понеділок тижня, до якого належить день. */
export const mondayOf = (d) => { const t = at0(d); return iso(t - ((new Date(t).getUTCDay() + 6) % 7) * DAY); };

/** Дні, коли учень здав роботу, виправляв помилки або пройшов розминку. */
const activeDays = (db, id) => new Set([...db.all('SELECT finished t FROM attempts WHERE user_id = ? AND finished IS NOT NULL AND score > 0', id), ...db.all('SELECT at t FROM drills WHERE user_id = ?', id)].map((x) => dayOf(x.t)).concat(db.all('SELECT day FROM warmups WHERE user_id = ?', id).map((x) => x.day)));
function counts(db, id) {
  const one = (sql, ...p) => db.get(sql, ...p).n ?? 0, mine = 'FROM attempts t JOIN assignments a ON a.id = t.assignment_id WHERE t.user_id = ? AND t.finished IS NOT NULL AND t.score > 0';
  const works = one(`SELECT COUNT(DISTINCT t.assignment_id) n ${mine}`, id), clean = one(`SELECT COUNT(DISTINCT t.assignment_id) n ${mine} AND t.score = t.max`, id), weeks = one('SELECT COUNT(*) n FROM weeks WHERE user_id = ?', id);
  return { first: works, works10: works, works50: works, clean1: clean, clean10: clean, types5: one(`SELECT COUNT(DISTINCT a.type) n ${mine}`, id),
    better3: one(`SELECT COUNT(*) n FROM (SELECT t.assignment_id, MAX(t.score) best, (SELECT f.score FROM attempts f WHERE f.assignment_id = t.assignment_id AND f.user_id = t.user_id AND f.finished IS NOT NULL ORDER BY f.id LIMIT 1) was ${mine} GROUP BY t.assignment_id) WHERE best > was`, id),
    fix10: one('SELECT COUNT(*) n FROM drills WHERE user_id = ? AND streak >= ?', id, ENOUGH), early5: one(`SELECT COUNT(DISTINCT t.assignment_id) n ${mine} AND a.due IS NOT NULL AND t.finished <= a.due - ${DAY}`, id),
    warm10: one('SELECT COUNT(*) n FROM warmups WHERE user_id = ?', id), keep50: one('SELECT SUM(ok) n FROM warmups WHERE user_id = ?', id), week1: weeks, week4: weeks, coins500: one('SELECT SUM(coins) n FROM attempts WHERE user_id = ?', id) };
}
/** Записує нові тижні й нагороди та повертає їх. Монети дає лише за поточний тиждень: минулі зараховуються без них. */
export function award(db, id, attempt = null, now = Date.now()) {
  const byWeek = new Map(); for (const d of activeDays(db, id)) { const m = mondayOf(d); byWeek.set(m, (byWeek.get(m) ?? 0) + 1); }
  const current = mondayOf(dayOf(now)), fresh = []; let gift = 0;
  for (const [m, n] of byWeek) if (n >= GOAL && db.run('INSERT OR IGNORE INTO weeks VALUES (?,?,?,?)', id, m, now, m === current ? attempt : null).changes && m === current) { db.run('UPDATE users SET coins = coins + ? WHERE id = ?', GIFT, id); gift = GIFT; }
  const have = counts(db, id);
  for (const [b, x] of Object.entries(BADGES)) if (have[b] >= x[4] && db.run('INSERT OR IGNORE INTO badges VALUES (?,?,?,?)', id, b, now, attempt).changes) fresh.push(b);
  return { have, badges: fresh, gift };
}
/** Пів року занять по днях: [робіт, виправлень, розминка: пригадано, розминка: усього]. teacherId — лише роботи з класів цього вчителя. */
export const WEEKS = 26;
export function calendarOf(db, id, teacherId = null, now = Date.now()) {
  const today = dayOf(now), from = iso(at0(mondayOf(today)) - (WEEKS - 1) * 7 * DAY), days = {}, since = at0(from) - DAY;
  const put = (d, i, n) => { if (d >= from) (days[d] ??= [0, 0, 0, 0])[i] += n; };
  const mine = 'JOIN assignments a ON a.id = x.assignment_id JOIN classes c ON c.id = a.class_id WHERE x.user_id = ? AND (? IS NULL OR c.teacher_id = ?)';
  for (const x of db.all(`SELECT x.finished t FROM attempts x ${mine} AND x.finished >= ?`, id, teacherId, teacherId, since)) put(dayOf(x.t), 0, 1);
  for (const x of db.all(`SELECT x.at t FROM drills x ${mine} AND x.at >= ?`, id, teacherId, teacherId, since)) put(dayOf(x.t), 1, 1);
  for (const w of db.all('SELECT day, n, ok FROM warmups WHERE user_id = ? AND day >= ?', id, from)) { put(w.day, 2, w.ok); put(w.day, 3, w.n); }
  return { from, today, days };
}
/** Що принесла саме ця спроба. */
export const earned = (db, attempt) => ({ badges: db.all('SELECT id FROM badges WHERE attempt_id = ? ORDER BY rowid', attempt).map((b) => b.id), gift: db.get('SELECT 1 FROM weeks WHERE attempt_id = ?', attempt) ? GIFT : 0 });
export function pathOf(db, id, now = Date.now()) {
  const { have } = award(db, id, null, now), today = dayOf(now), monday = mondayOf(today), days = activeDays(db, id), got = new Map(db.all('SELECT id, at FROM badges WHERE user_id = ?', id).map((b) => [b.id, b.at]));
  const week = Array.from({ length: 7 }, (_, i) => { const d = iso(at0(monday) + i * DAY); return { d, on: days.has(d), today: d === today }; });
  const met = new Set(db.all('SELECT week FROM weeks WHERE user_id = ?', id).map((w) => w.week)); let row = 0;
  for (let m = at0(monday) - (met.has(monday) ? 0 : 7 * DAY); met.has(iso(m)); m -= 7 * DAY) row++;
  return { week, done: week.filter((d) => d.on).length, met: met.has(monday), row, badges: Object.keys(BADGES).map((b) => ({ id: b, have: Math.min(have[b], BADGES[b][4]), at: got.get(b) ?? null })) };
}
