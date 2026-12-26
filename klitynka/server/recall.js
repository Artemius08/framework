// Розминка дня: кілька запитань із того, що учень уже знав. Що довше він пам’ятає, то рідше питаємо.
import { itemsOf, isKid, seeded, shuffle } from './content.js';
import { dayOf } from './lang.js';
import { contentAt } from './stats.js';
import { lastWorks, canDrill, mixed, ENOUGH } from './drill.js';

/** Через скільки днів питати знову. Щойно пройдене починається з другої сходинки, забуте повертається на першу. */
export const WAITS = [1, 3, 7, 21, 60], FIRST = 1;
/** Запитань на день, з якої кількості варто починати, і монет за кожну правильну відповідь. */
export const SIZE = 5, LEAST = 3, COIN = 2;
const dayNo = (t) => Math.round(Date.parse(`${dayOf(t)}T00:00:00Z`) / 864e5);

/** Усе, що учень знав: правильні відповіді з останніх спроб і виправлені помилки. due — настав час перевірити. */
export function knownOf(db, userId, now = Date.now()) {
  const key = (x) => `${x.assignment_id}:${x.item}`, today = dayNo(now);
  const asked = new Map(db.all('SELECT * FROM recalls WHERE user_id = ?', userId).map((r) => [key(r), r])), fixed = new Map(db.all('SELECT * FROM drills WHERE user_id = ? AND streak >= ?', userId, ENOUGH).map((d) => [key(d), d]));
  return lastWorks(db, userId).filter((a) => canDrill(a.type)).flatMap((a) => {
    const right = new Set(db.all('SELECT item FROM answers WHERE attempt_id = ? AND correct = 1', a.attempt).map((x) => x.item));
    if (!right.size && ![...fixed.keys()].some((k) => k.startsWith(`${a.id}:`))) return [];
    const content = contentAt(a, a.level);
    return itemsOf(a.type, content).flatMap((it, item) => {
      const k = `${a.id}:${item}`, mend = fixed.get(k), since = right.has(item) ? a.finished : mend?.at > a.finished ? mend.at : 0;
      if (!since) return [];
      const r = asked.get(k), step = r && r.at > since ? r.step : FIRST;
      return [{ key: a.id * 1000 + item, assignment: a.id, item, type: a.type, kid: isKid(a.type), subject: a.subject, title: a.title, content, answer: it.answer, also: it.also, why: it.why, step, due: step < WAITS.length && today - dayNo(r && r.at > since ? r.at : since) >= WAITS[step] }];
    });
  });
}
/** Сьогоднішня розминка: n і ok — скільки вже відповіли, list — що лишилося. */
export function warmupOf(db, userId, now = Date.now()) {
  const day = dayOf(now), { n, ok } = db.get('SELECT n, ok FROM warmups WHERE user_id = ? AND day = ?', userId, day) ?? { n: 0, ok: 0 }, due = knownOf(db, userId, now).filter((x) => x.due);
  // Дошкільні й шкільні завдання виглядають по-різному, тож за один день беремо один вид.
  const kid = due.filter((x) => x.kid).length * 2 > due.length, turn = seeded(dayNo(now));
  const list = mixed(shuffle(due.filter((x) => x.kid === kid), turn).sort((a, b) => a.step - b.step), Math.max(0, SIZE - n));
  return { day, n, ok, due, kid, list: n || list.length >= LEAST ? list : [] };
}
/** Записує відповідь розминки. Поза розминкою нічого не змінює: зайвий раз монети не дістати. */
export function recalled(db, userId, w, x, correct, now = Date.now()) {
  if (w.n >= SIZE || !x.due) return 0;
  db.run('INSERT OR REPLACE INTO recalls VALUES (?,?,?,?,?)', userId, x.assignment, x.item, correct ? x.step + 1 : 0, now);
  db.run('INSERT INTO warmups VALUES (?,?,1,?) ON CONFLICT (user_id, day) DO UPDATE SET n = n + 1, ok = ok + excluded.ok', userId, w.day, correct ? 1 : 0);
  if (correct) db.run('UPDATE users SET coins = coins + ? WHERE id = ?', COIN, userId);
  return correct ? COIN : 0;
}
/** Чи тримається пройдене в пам’яті: для вчителя й батьків. */
export const memoryOf = (db, userId, from = '') => { const r = db.get('SELECT COUNT(*) days, SUM(n) n, SUM(ok) ok FROM warmups WHERE user_id = ? AND day >= ?', userId, from); return { days: r.days, n: r.n ?? 0, ok: r.ok ?? 0 }; };
/** Що забувається в класі: питання розминок, на які востаннє не змогли відповісти. */
export function fadingOf(db, teacherId, classId = null, since = 0, limit = 5) {
  const rows = db.all(`SELECT r.assignment_id a, r.item, COUNT(*) total, SUM(r.step > 0) correct, c.name class,
      (SELECT level FROM attempts t WHERE t.assignment_id = r.assignment_id AND t.user_id = r.user_id AND t.finished IS NOT NULL ORDER BY t.id DESC LIMIT 1) level
    FROM recalls r JOIN assignments a ON a.id = r.assignment_id JOIN classes c ON c.id = a.class_id JOIN members m ON m.class_id = c.id AND m.user_id = r.user_id
    WHERE c.teacher_id = ? AND (? IS NULL OR c.id = ?) AND r.at >= ? GROUP BY r.assignment_id, r.item, level HAVING correct < total ORDER BY total - correct DESC, correct * 1.0 / total, r.assignment_id, r.item LIMIT ?`, teacherId, classId, classId, since, limit);
  return rows.flatMap((r) => {
    const a = db.get('SELECT * FROM assignments WHERE id = ?', r.a), it = itemsOf(a.type, contentAt(a, r.level))[r.item];
    return it ? [{ prompt: it.prompt, answer: it.answer, correct: r.correct, total: r.total, title: a.title, class: r.class, assignment: a.id, item: r.item, type: a.type, level: r.level }] : [];
  });
}
