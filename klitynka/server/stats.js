import { itemsOf, isKid } from './content.js';
import { gradeOf, levelOfGrade } from '../public/js/scale.js';

/** Рівні складності: основний вміст і, за бажання вчителя, легший та складніший. */
export const LEVEL_IDS = ['easy', 'hard'];
export const contentAt = (a, level) => { const v = level && a.variants ? JSON.parse(a.variants)[level] : null; return v ?? JSON.parse(a.content); };
export const levelOf = (a, userId) => { const l = a.levels ? JSON.parse(a.levels)[userId] : null; return l && a.variants && JSON.parse(a.variants)[l] ? l : null; };

export const grade = gradeOf;
const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
const DAY = 864e5;

export function levels(grades) {
  const out = [0, 0, 0, 0];
  for (const g of grades) out[levelOfGrade(g)]++;
  return out;
}

/** Найкраща спроба кожного учня в кожному завданні: Map "assignment:user" → {grade, count, ...}. */
function bestMap(attempts) {
  const map = new Map();
  for (const a of attempts) {
    const key = `${a.assignment_id}:${a.user_id}`;
    const g = grade(a.score, a.max);
    const cur = map.get(key);
    if (!cur) map.set(key, { id: a.id, grade: g, score: a.score, max: a.max, finished: a.finished, duration: a.finished - a.started, count: 1 });
    else {
      cur.count++;
      if (a.score / a.max > cur.score / cur.max) Object.assign(cur, { id: a.id, grade: g, score: a.score, max: a.max, finished: a.finished, duration: a.finished - a.started });
    }
  }
  return map;
}

/** Складність пунктів за першою спробою кожного учня. Пункт без відповіді вважається помилкою. */
function itemStats(db, asg) {
  const starts = db.all(`SELECT MIN(t.id) id, t.level FROM attempts t
    JOIN members m ON m.user_id = t.user_id AND m.class_id = ?
    WHERE t.assignment_id = ? AND t.finished IS NOT NULL GROUP BY t.user_id`, asg.class_id, asg.id);
  // Кожен рівень має власні пункти, тож і рахуємо їх окремо.
  const used = asg.variants ? [null, ...LEVEL_IDS].filter((l) => starts.some((s) => s.level === l)) : [null];
  return (used.length ? used : [null]).flatMap((level) => levelStats(db, asg, level, starts.filter((s) => s.level === level).map((s) => s.id)));
}
function levelStats(db, asg, level, first) {
  const answers = first.flatMap((id) => db.all('SELECT * FROM answers WHERE attempt_id = ?', id));
  return itemsOf(asg.type, contentAt(asg, level)).map((it, i) => {
    const mine = answers.filter((a) => a.item === i);
    const correct = mine.filter((a) => a.correct).length;
    const wrong = new Map();
    for (const a of mine) if (!a.correct) wrong.set(a.answer, (wrong.get(a.answer) ?? 0) + 1);
    const top = [...wrong].sort((x, y) => y[1] - x[1])[0];
    return { ...it, level, total: first.length, correct, skipped: first.length - mine.length, topWrong: top ? { answer: top[0], count: top[1] } : null };
  });
}

/**
 * Найважчі пункти серед усіх завдань (в огляді їх п’ять). Частки рахує сама база, а відповіді читаємо лише для тих завдань, що потрапили до п’ятірки:
 * у великій школі це десятки тисяч рядків.
 */
function hardestOf(db, asg, classes, n) {
  const byId = new Map(asg.map((a, n) => [a.id, { a, n }])), groups = new Map(), worst = [];
  for (const cls of new Set(asg.map((a) => a.class_id))) {
    const first = `WITH first AS MATERIALIZED (SELECT MIN(t.id) id, t.assignment_id aid, t.level AS level, t.max AS size FROM attempts t JOIN assignments a ON a.id = t.assignment_id
      JOIN members m ON m.class_id = a.class_id AND m.user_id = t.user_id WHERE a.class_id = ? AND a.id IN (SELECT value FROM json_each(?)) AND t.finished IS NOT NULL GROUP BY t.assignment_id, t.user_id)`, ids = JSON.stringify(asg.filter((a) => a.class_id === cls).map((a) => a.id));
    for (const g of db.all(`${first} SELECT aid, level, COUNT(*) AS total, MAX(size) AS items FROM first GROUP BY aid, level`, cls, ids)) if (g.total >= 3 && byId.has(g.aid)) groups.set(`${g.aid}:${g.level ?? ''}`, { ...g, right: new Map() });
    for (const r of db.all(`${first} SELECT f.aid, f.level, w.item, SUM(w.correct) AS good FROM first f CROSS JOIN answers w ON w.attempt_id = f.id GROUP BY f.aid, f.level, w.item`, cls, ids)) groups.get(`${r.aid}:${r.level ?? ''}`)?.right.set(r.item, r.good);
  }
  for (const g of groups.values()) for (let i = 0; i < g.items; i++) { const share = (g.right.get(i) ?? 0) / g.total; if (share < 0.6) worst.push({ aid: g.aid, level: g.level, i, share, n: byId.get(g.aid).n }); }
  worst.sort((x, y) => x.share - y.share || x.n - y.n || LEVEL_IDS.indexOf(x.level) - LEVEL_IDS.indexOf(y.level) || x.i - y.i);
  const seen = new Map(), stats = (a, level) => { const key = `${a.id}:${level ?? ''}`; if (!seen.has(key)) seen.set(key, itemStats(db, a).filter((it) => it.level === level)); return seen.get(key); };
  return worst.slice(0, n).map((w) => { const { a } = byId.get(w.aid), it = stats(a, w.level)[w.i]; return it && { ...it, assignment: a.id, item: w.i, type: a.type, title: a.title, class: classes.find((c) => c.id === a.class_id).name }; }).filter(Boolean);
}

function trouble(rows, now) {
  const done = rows.filter((r) => r.best).sort((a, b) => a.best.finished - b.best.finished).map((r) => r.best.grade);
  const missed = rows.filter((r) => !r.best && r.due && r.due < now && r.due > r.joined).length;
  const avg = mean(done);
  const reasons = [];
  if (avg !== null && avg < 5.5) reasons.push({ kind: 'low', avg });
  if (missed >= 2) reasons.push({ kind: 'missed', missed });
  if (done.length >= 5) {
    const drop = mean(done.slice(0, -3)) - mean(done.slice(-3));
    if (drop >= 2) reasons.push({ kind: 'drop', drop });
  }
  return { avg, missed, done: done.length, reasons };
}

/** Назви класів і папок: 5-А перед 10-А, а «І» між «З» та «Ї». */
export const byName = (a, b) => a.name.localeCompare(b.name, 'uk', { numeric: true });
export function overview(db, teacherId, classId, days, now = Date.now(), worst = 5) {
  const classes = db.all('SELECT id, name FROM classes WHERE teacher_id = ?', teacherId).sort(byName);
  const ids = classes.map((c) => c.id).filter((id) => !classId || id === classId);
  const since = days ? now - days * DAY : 0;
  const students = ids.flatMap((id) => db.all(`SELECT u.id, u.name, m.class_id, m.joined FROM members m
    JOIN users u ON u.id = m.user_id WHERE m.class_id = ?`, id));
  const allAsg = ids.flatMap((id) => db.all('SELECT * FROM assignments WHERE class_id = ?', id));
  const attempts = ids.flatMap((id) => db.all(`SELECT t.assignment_id, t.user_id, t.started, t.finished, t.score, t.max FROM attempts t JOIN assignments a ON a.id = t.assignment_id
    JOIN members m ON m.class_id = a.class_id AND m.user_id = t.user_id
    WHERE a.class_id = ? AND t.finished IS NOT NULL AND t.finished >= ? ORDER BY t.id`, id, since));
  const best = bestMap(attempts);
  const withWork = new Set(attempts.map((t) => t.assignment_id));
  const asg = allAsg.filter((a) => a.created >= since || withWork.has(a.id) || (a.due && a.due >= since));

  // Тижні рахуємо назад від сьогодні.
  const weeks = new Map();
  for (const b of best.values()) {
    const w = Math.floor((now - b.finished) / (7 * DAY));
    if (!weeks.has(w)) weeks.set(w, []);
    weeks.get(w).push(b.grade);
  }
  const attention = students.map((s) => ({
    id: s.id, name: s.name, class: classes.find((c) => c.id === s.class_id).name,
    ...trouble(asg.filter((a) => a.class_id === s.class_id)
      .map((a) => ({ due: a.due, joined: s.joined, best: best.get(`${a.id}:${s.id}`) })), now),
  })).filter((s) => s.reasons.length).sort((a, b) => b.reasons.length - a.reasons.length || (a.avg ?? 13) - (b.avg ?? 13));

  const hardest = hardestOf(db, asg.filter((a) => withWork.has(a.id)), classes, worst);

  const grades = [...best.values()].map((b) => b.grade);
  return {
    classes, students: new Set(students.map((s) => s.id)).size,
    active: allAsg.filter((a) => !a.due || a.due > now).length,
    submitted: attempts.length, avg: mean(grades), levels: levels(grades),
    trend: [...weeks].sort((a, b) => b[0] - a[0]).map(([w, g]) => ({ t: now - w * 7 * DAY, v: mean(g), n: g.length })),
    attention, hardest,
  };
}

/** span — [від, до]: лише завдання, задані в цей час. all — скільки завдань у класі взагалі. */
export function classReport(db, cls, span = [0, Infinity], now = Date.now()) {
  const students = db.all(`SELECT u.id, u.name, u.login, u.made_by, m.joined FROM members m JOIN users u ON u.id = m.user_id
    WHERE m.class_id = ?`, cls.id).sort((a, b) => a.name.localeCompare(b.name, 'uk'));
  const every = db.all('SELECT id, title, type, due, created FROM assignments WHERE class_id = ? ORDER BY created, id', cls.id), asg = every.filter((a) => a.created >= span[0] && a.created < span[1]);
  const best = bestMap(db.all(`SELECT t.* FROM attempts t JOIN assignments a ON a.id = t.assignment_id
    WHERE a.class_id = ? AND t.finished IS NOT NULL ORDER BY t.id`, cls.id));
  return {
    id: cls.id, name: cls.name, code: cls.code, all: every.length, assignments: asg,
    students: students.map((s) => {
      const rows = asg.map((a) => ({ due: a.due, joined: s.joined, best: best.get(`${a.id}:${s.id}`) }));
      const { avg, missed } = trouble(rows, now);
      return { id: s.id, name: s.name, login: s.login, own: s.made_by === cls.teacher_id, avg, missed, grades: rows.map((r) => r.best?.grade ?? null) };
    }),
  };
}

export function assignmentReport(db, asg) {
  const students = db.all(`SELECT u.id, u.name FROM members m JOIN users u ON u.id = m.user_id
    WHERE m.class_id = ?`, asg.class_id).sort((a, b) => a.name.localeCompare(b.name, 'uk'));
  const attempts = db.all('SELECT * FROM attempts WHERE assignment_id = ? ORDER BY id', asg.id);
  const best = bestMap(attempts.filter((t) => t.finished)), said = new Map(db.all('SELECT user_id, text, seen FROM comments WHERE assignment_id = ?', asg.id).map((c) => [c.user_id, c]));
  const rows = students.map((s) => ({
    ...s, comment: said.get(s.id)?.text ?? null, read: !!said.get(s.id)?.seen, level: levelOf(asg, s.id), best: best.get(`${asg.id}:${s.id}`) ?? null,
    playing: attempts.some((t) => t.user_id === s.id && !t.finished),
  }));
  const done = rows.filter((r) => r.best);
  return {
    students: rows, avg: mean(done.map((r) => r.best.grade)), levels: levels(done.map((r) => r.best.grade)),
    duration: mean(done.map((r) => r.best.duration)), items: itemStats(db, asg),
  };
}

/** Пункти основного рівня від найважчого й скільки з них справді важкі: правильно відповіли менш як 60 % учнів. null, якщо важких немає. */
export function hardItems(db, asg) {
  const share = itemStats(db, asg).filter((it) => it.level === null && it.total > 0).map((it, i) => ({ i, share: it.correct / it.total })).sort((a, b) => a.share - b.share || a.i - b.i);
  const n = share.filter((x) => x.share < 0.6).length;
  return n ? { n, order: share.map((x) => x.i) } : null;
}

/** Хто на що відповів у найкращій спробі. У кожного рівня складності свої запитання, тож і таблиця своя. Відповідь: [правильно?, текст] або null, якщо учень її не дав. */
export function answerSheet(db, asg) {
  const names = new Map(db.all('SELECT u.id, u.name FROM members m JOIN users u ON u.id = m.user_id WHERE m.class_id = ?', asg.class_id).map((u) => [u.id, u.name]));
  const attempts = db.all('SELECT * FROM attempts WHERE assignment_id = ? AND finished IS NOT NULL ORDER BY id', asg.id).filter((a) => names.has(a.user_id));
  const best = [...bestMap(attempts)].map(([k, b]) => ({ ...b, user: Number(k.split(':')[1]) })), level = new Map(attempts.map((a) => [a.id, a.level])), given = new Map(best.map((b) => [b.id, new Map()]));
  for (const w of db.all('SELECT attempt_id, item, answer, correct FROM answers WHERE attempt_id IN (SELECT value FROM json_each(?))', JSON.stringify([...given.keys()]))) given.get(w.attempt_id).set(w.item, [!!w.correct, w.answer]);
  return [null, ...LEVEL_IDS].map((l) => ({ level: l, works: best.filter((b) => (level.get(b.id) ?? null) === l) })).filter((g) => g.works.length).map((g) => {
    const items = itemsOf(asg.type, contentAt(asg, g.level)).map((it) => ({ prompt: it.prompt, answer: it.answer }));
    return { level: g.level, items, students: g.works.map((b) => ({ id: b.user, name: names.get(b.user), grade: b.grade, answers: items.map((_, i) => given.get(b.id).get(i) ?? null) })).sort((x, y) => x.name.localeCompare(y.name, 'uk')) };
  });
}

/** teacherId = null — власна статистика учня за всіма класами. */
export function studentReport(db, userId, teacherId, now = Date.now()) {
  const asg = db.all(`SELECT a.*, c.name class_name, m.joined FROM assignments a JOIN classes c ON c.id = a.class_id
    JOIN members m ON m.class_id = c.id AND m.user_id = ? WHERE ? IS NULL OR c.teacher_id = ?`, userId, teacherId, teacherId);
  const byId = new Map(asg.map((a) => [a.id, a]));
  const attempts = db.all('SELECT * FROM attempts WHERE user_id = ? AND finished IS NOT NULL ORDER BY id', userId)
    .filter((t) => byId.has(t.assignment_id));
  const best = bestMap(attempts);
  const rows = asg.map((a) => ({ a, due: a.due, joined: a.joined, best: best.get(`${a.id}:${userId}`) }));
  const done = rows.filter((r) => r.best).sort((x, y) => x.best.finished - y.best.finished);
  const by = (key) => {
    const m = new Map();
    for (const r of done) m.set(r.a[key], [...(m.get(r.a[key]) ?? []), r.best.grade]);
    return [...m].map(([k, g]) => ({ key: k, avg: mean(g), n: g.length })).sort((x, y) => y.avg - x.avg);
  };
  // Помилки з останньої спроби кожного завдання; відповіді учневі показуємо лише там, де це дозволив учитель.
  const last = new Map(attempts.map((t) => [t.assignment_id, t]));
  const mistakes = [...last.values()].sort((a, b) => b.finished - a.finished).flatMap((t) => {
    const a = byId.get(t.assignment_id);
    if (!teacherId && !a.show_answers) return [];
    const given = new Map(db.all('SELECT * FROM answers WHERE attempt_id = ?', t.id).map((x) => [x.item, x]));
    return itemsOf(a.type, contentAt(a, t.level)).map((it, i) => ({ ...it, given: given.get(i)?.answer ?? null, ok: given.get(i)?.correct, title: a.title }))
      .filter((x) => !x.ok).map(({ ok, ...x }) => x);
  }).slice(0, 12);
  const { avg, missed, reasons } = trouble(rows, now);
  return {
    avg, missed, reasons, done: done.length, total: asg.length,
    seconds: Math.round(attempts.reduce((s, t) => s + (t.finished - t.started), 0) / 1000),
    trend: done.map((r) => ({ t: r.best.finished, v: r.best.grade, title: r.a.title })),
    subjects: by('subject'), types: by('type'), mistakes,
    results: done.map((r) => ({ id: r.a.id, title: r.a.title, type: r.a.type, class: r.a.class_name, ...r.best })).reverse(),
  };
}

const PERIOD = 30;
/** Місяць учня однією сторінкою, зрозумілою батькам. Дані лише від того вчителя, який поділився звітом. */
export function parentReport(db, userId, teacherId, now = Date.now()) {
  const since = now - PERIOD * DAY, before = since - PERIOD * DAY;
  const asg = db.all(`SELECT a.*, m.joined FROM assignments a JOIN classes c ON c.id = a.class_id
    JOIN members m ON m.class_id = c.id AND m.user_id = ? WHERE c.teacher_id = ?`, userId, teacherId);
  const byId = new Map(asg.map((a) => [a.id, a]));
  const all = db.all('SELECT * FROM attempts WHERE user_id = ? AND finished IS NOT NULL ORDER BY id', userId).filter((t) => byId.has(t.assignment_id));
  const best = bestMap(all.filter((t) => t.finished >= since)), past = bestMap(all.filter((t) => t.finished >= before && t.finished < since));
  const works = [...best].map(([k, b]) => { const a = byId.get(Number(k.split(':')[0])); return { title: a.title, subject: a.subject, type: a.type, kid: isKid(a.type), grade: b.grade, score: b.score, max: b.max, finished: b.finished }; }).sort((a, b) => b.finished - a.finished);
  const seconds = all.filter((t) => t.finished >= since).reduce((s, t) => s + (t.finished - t.started), 0) / 1000;
  const groups = new Map();
  for (const w of works) groups.set(w.subject, [...(groups.get(w.subject) ?? []), w.grade]);
  const subjects = [...groups].map(([key, g]) => ({ key, avg: mean(g), n: g.length })).sort((a, b) => b.avg - a.avg);
  const weeks = [3, 2, 1, 0].map((w) => { const g = works.filter((x) => Math.min(3, Math.floor((now - x.finished) / (7.5 * DAY))) === w); return { w, n: g.length, avg: mean(g.map((x) => x.grade)) }; });
  const said = db.all('SELECT assignment_id id, text, at FROM comments WHERE user_id = ? AND at >= ? ORDER BY at DESC', userId, since).filter((c) => byId.has(c.id)).slice(0, 5).map((c) => ({ title: byId.get(c.id).title, text: c.text, at: c.at }));
  const missed = asg.filter((a) => a.due && a.due < now && a.due >= since && a.due > a.joined && !all.some((t) => t.assignment_id === a.id)).map((a) => a.title);
  const waiting = asg.filter((a) => (!a.due || a.due > now) && !(a.opens > now) && a.created >= since && !all.some((t) => t.assignment_id === a.id)).map((a) => ({ title: a.title, due: a.due }));
  return { from: since, to: now, avg: mean(works.map((w) => w.grade)), before: mean([...past.values()].map((b) => b.grade)), minutes: Math.ceil(seconds / 60), works, subjects, weeks, missed, waiting, said,
    kid: works.length > 0 && works.every((w) => w.kid), better: works.filter((w) => w.grade >= 10).slice(0, 4).map((w) => w.title), again: works.filter((w) => w.grade < 7).slice(0, 4).map((w) => w.title) };
}
