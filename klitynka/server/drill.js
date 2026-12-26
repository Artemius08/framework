// Робота над помилками: пункти, де учень помилився в різних вправах, стають одним коротким тренуванням.
import { $ } from '../public/js/i18n.js';
import { itemsOf, viewOf, isKid, isCorrect, cleanContent, BadInput, seeded, shuffle } from './content.js';
import { inLang } from './lang.js';
import { contentAt } from './stats.js';

const DAY = 864e5;
/** Помилку виправлено, коли на неї двічі відповіли правильно, і між цими відповідями минуло щонайменше два дні. */
export const GAP = 2 * DAY, ENOUGH = 2, SIZE = 10;
const SEQUENTIAL = ['quiz', 'wheel', 'truefalse', 'typing', 'anagram', 'count', 'compare', 'pics', 'pattern', 'shadow', 'peek', 'letter', 'sums', 'order', 'rank', 'phrase', 'multi'];
const PLAIN = ['match', 'twins', 'guess', 'flash', 'groups', 'paint', 'gaps', 'crossword', 'sort', 'links'];
/** Лабіринт, обведення й пари зараховуються за завершення, а пошук слів і підписи не мають сенсу окремо від поля. */
/** Пункти цих видів ідуть групами або парами, тож поодинці їх треба перемішати. */
export const isLoose = (type) => PLAIN.includes(type);
export const canDrill = (type) => SEQUENTIAL.includes(type) || PLAIN.includes(type);
const picOpt = (p) => ({ v: p, pic: p });

/** Один пункт будь-якої вправи як окреме запитання. */
// Завдання звучить уголос, тому воно теж мовою вправи.
export const drillItem = (type, content, item, seed) => inLang(content.lang, () => ({ ...drill(type, content, item, seed), lang: content.lang ?? 'uk' }));
function drill(type, content, item, seed) {
  const rng = seeded(seed), it = itemsOf(type, content)[item];
  const pickFrom = (all, n) => shuffle([it.answer, ...shuffle([...new Set(all)].filter((x) => !isCorrect(type, it.answer, x)), rng).slice(0, n - 1)], rng);
  if (SEQUENTIAL.includes(type)) {
    const x = viewOf(type, content, seed).items.find((v) => v.i === item);
    return { ...x, kind: ['typing', 'anagram'].includes(type) ? type : 'ask' };
  }
  const others = itemsOf(type, content).map((x) => x.answer);
  if (type === 'crossword' || type === 'guess') return { kind: 'typing', prompt: it.prompt };
  if (type === 'paint') return { kind: 'ask', prompt: it.prompt, options: content.groups.map((g) => g.name) };
  if (type === 'groups') return { kind: 'ask', prompt: $`До якої групи належить «${it.prompt}»?`, options: content.groups.map((g) => g.name) };
  if (type === 'sort') return { kind: 'ask', prompt: $`Куди покласти: ${content.baskets.map((b) => b.name.toLowerCase()).join($(' чи '))}?`, scene: { pics: [content.baskets.flatMap((b) => b.pics)[item]] }, options: content.baskets.map((b) => ({ v: b.name, text: b.name })) };
  if (type === 'links') return { kind: 'ask', prompt: content.q || $('З’єднай пари'), scene: { pics: [content.links[item].a] }, options: pickFrom(others, 3).map(picOpt) };
  // Пропуск, до якого немає інших слів, учень уписує сам.
  const options = pickFrom(others, 4);
  return options.length > 1 ? { kind: 'ask', prompt: it.prompt, options } : { kind: 'typing', prompt: it.prompt };
}

/** Остання здана спроба кожного завдання. Завдання, де вчитель не показує відповідей, сюди не потрапляють: тренування їх розкрило б. */
export const lastWorks = (db, userId, teacherId = null) => db.all(`SELECT a.*, t.id attempt, t.level, t.finished FROM attempts t JOIN assignments a ON a.id = t.assignment_id
    JOIN classes c ON c.id = a.class_id JOIN members m ON m.class_id = a.class_id AND m.user_id = t.user_id
    WHERE t.user_id = ? AND a.show_answers = 1 AND (? IS NULL OR c.teacher_id = ?)
      AND t.id = (SELECT MAX(id) FROM attempts WHERE assignment_id = a.id AND user_id = t.user_id AND finished IS NOT NULL)
    ORDER BY t.finished DESC`, userId, teacherId, teacherId);

/** Чи можна поставити пункт цієї вправи як запитання з варіантами. Дошкільні завдання й порядок подій так не запитаєш. */
export const canAsk = (type) => canDrill(type) && !isKid(type) && !['order', 'rank', 'phrase', 'multi'].includes(type);
/** Пункт будь-якої шкільної вправи як запитання вікторини. null, якщо для нього не назбиралося варіантів. */
function question(type, content, item, seed) {
  const it = itemsOf(type, content)[item], same = ['quiz', 'wheel'].includes(type) && content.questions[item];
  if (!it || !canAsk(type)) return null;
  const rng = seeded(seed), x = drillItem(type, content, item, seed), others = [...new Set(x.options ?? itemsOf(type, content).map((y) => y.answer))].filter((o) => !isCorrect(type, it.answer, o, it.also));
  const options = type === 'truefalse' ? x.options : shuffle([it.answer, ...shuffle(others, rng).slice(0, 3)], rng);
  try { return cleanContent('quiz', { questions: [same || { q: x.prompt, options, correct: options.indexOf(it.answer), hint: it.hint, why: it.why }] }).questions[0]; }
  catch (e) { if (e instanceof BadInput) return null; throw e; }
}
/** Одна вікторина із запитань різних завдань. rows: {assignment, item, level}. null, якщо придатних запитань менше двох. */
export function quizOf(db, rows) {
  const seen = new Set(), subjects = new Map(), langs = new Map(), more = (m, k) => m.set(k, (m.get(k) ?? 0) + 1), top = (m) => [...m].sort((a, b) => b[1] - a[1])[0][0];
  const questions = rows.flatMap((r, n) => {
    const a = db.get('SELECT * FROM assignments WHERE id = ?', r.assignment), content = contentAt(a, r.level), q = question(a.type, content, r.item, a.id * 1000 + r.item + n);
    if (!q || seen.has(q.q)) return [];
    seen.add(q.q); more(subjects, a.subject); more(langs, content.lang ?? 'uk'); return [q];
  });
  if (questions.length < 2) return null;
  return { subject: top(subjects), content: cleanContent('quiz', { questions }), lang: top(langs) };
}

/**
 * Усі помилки з останніх спроб. state: now — час повторити, later — раз уже виправлено, чекаємо два дні, fixed — виправлено.
 */
export function mistakesOf(db, userId, teacherId = null, now = Date.now()) {
  const last = lastWorks(db, userId, teacherId);
  const drills = new Map(db.all('SELECT * FROM drills WHERE user_id = ?', userId).map((d) => [`${d.assignment_id}:${d.item}`, d]));
  return last.filter((a) => canDrill(a.type)).flatMap((a) => {
    const content = contentAt(a, a.level), right = new Set(db.all('SELECT item FROM answers WHERE attempt_id = ? AND correct = 1', a.attempt).map((x) => x.item));
    return itemsOf(a.type, content).flatMap((it, item) => {
      if (right.has(item)) return [];
      // Нова спроба з тією самою помилкою починає відлік знову.
      const d = drills.get(`${a.id}:${item}`), streak = d && d.at > a.finished ? d.streak : 0;
      return [{ key: a.id * 1000 + item, assignment: a.id, item, type: a.type, kid: isKid(a.type), subject: a.subject, title: a.title, content, answer: it.answer, also: it.also, why: it.why, streak,
        next: streak ? d.at + GAP : 0, state: streak >= ENOUGH ? 'fixed' : streak && d.at + GAP > now ? 'later' : 'now' }];
    });
  });
}
/** По черзі з кожної вправи, щоб завдання не йшли підряд з однієї. */
export function mixed(list, size = SIZE) {
  const by = new Map();
  for (const x of list) (by.get(x.assignment) ?? by.set(x.assignment, []).get(x.assignment)).push(x);
  const out = [], rows = [...by.values()];
  for (let k = 0; out.length < size && rows.some((r) => r[k]); k++) for (const r of rows) if (r[k] && out.length < size) out.push(r[k]);
  return out;
}
export function summary(list) {
  const n = (s) => list.filter((x) => x.state === s).length, later = list.filter((x) => x.state === 'later');
  const topics = new Map();
  for (const x of list) if (x.state === 'now') topics.set(x.title, (topics.get(x.title) ?? 0) + 1);
  return { now: n('now'), later: later.length, fixed: n('fixed'), next: later.length ? Math.min(...later.map((x) => x.next)) : null, topics: [...topics].map(([title, count]) => ({ title, count })) };
}
