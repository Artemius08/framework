import test from 'node:test';
import assert from 'node:assert/strict';
import { openDb } from '../server/db.js';
import { createApp } from '../server/app.js';
import { warmupOf, WAITS, SIZE, COIN } from '../server/recall.js';
import { quizOf, canAsk } from '../server/drill.js';
import { itemsOf, isCorrect } from '../server/content.js';
import { LIBRARY } from '../server/library.js';

const db = openDb(':memory:'), server = createApp(db), DAY = 864e5;
await new Promise((r) => server.listen(0, r));
const base = `http://localhost:${server.address().port}`;
test.after(() => { server.closeAllConnections(); server.close(); });
const client = () => {
  let cookie = '';
  return async (method, path, body) => {
    const r = await fetch(base + path, { method, headers: { cookie, ...(method !== 'GET' && { 'Content-Type': 'application/json' }) }, body: method === 'GET' ? undefined : JSON.stringify(body ?? {}) });
    const set = r.headers.get('set-cookie'); if (set) cookie = set.split(';')[0];
    return { status: r.status, body: await r.json() };
  };
};
let n = 0;
async function person(role) { const c = client(), r = await c('POST', '/api/register', { role, name: `Особа ${++n}`, login: `recall${n}`, password: 'secret-1', agree: true }); assert.equal(r.status, 200, r.body.error); return Object.assign(c, { id: r.body.id }); }
const quiz = (name, k) => ({ questions: Array.from({ length: k }, (_, i) => ({ q: `${name}: ${i} + 1`, options: [String(i + 1), 'ні'], correct: 0 })) });

/** Клас і учень, який здав дві роботи; wrong — номери пунктів першої з помилкою. */
async function school(wrong = [], extra = {}) {
  const t = await person('teacher'), s = await person('student'), cls = (await t('POST', '/api/classes', { name: '3-А' })).body;
  assert.equal((await s('POST', '/api/join', { code: cls.code })).status, 200);
  const works = [];
  for (const [name, k] of [['Перша', 6], ['Друга', 3]]) {
    const a = (await t('POST', '/api/activities', { title: name, subject: 'Математика', type: 'quiz', content: quiz(name, k) })).body.id;
    const r = await t('POST', '/api/assignments', { activity: a, class: cls.id, attempts: 0, ...extra }), id = r.body.id; assert.equal(r.status, 200, r.body.error);
    const at = (await s('POST', `/api/my/assignments/${id}/start`)).body.id;
    for (let i = 0; i < k; i++) await s('POST', `/api/my/attempts/${at}/answer`, { item: i, answer: name === 'Перша' && wrong.includes(i) ? 'ні' : String(i + 1) });
    await s('POST', `/api/my/attempts/${at}/finish`); works.push({ id, at });
  }
  return { t, s, works, cls };
}
/** Минуло кілька днів: зсуваємо в минуле все, що вже записано про учня. */
function pass(id, days) {
  const d = days * DAY, back = (day) => new Date(Date.parse(day) - d).toISOString().slice(0, 10);
  db.run('UPDATE attempts SET finished = finished - ?, started = started - ? WHERE user_id = ?', d, d, id);
  for (const t of ['drills', 'recalls']) db.run(`UPDATE ${t} SET at = at - ? WHERE user_id = ?`, d, id);
  const rows = db.all('SELECT * FROM warmups WHERE user_id = ?', id); db.run('DELETE FROM warmups WHERE user_id = ?', id);
  for (const w of rows) db.run('INSERT INTO warmups VALUES (?,?,?,?)', id, back(w.day), w.n, w.ok);
}
const answer = async (s, x, right = true) => (await s('POST', '/api/my/warmup/check', { item: x.i, answer: right ? String(Number(/(\d+) \+ 1/.exec(x.prompt)[1]) + 1) : 'ні' })).body;
const coinsOf = (id) => db.get('SELECT coins FROM users WHERE id = ?', id).coins;

test('розминка з’являється за три дні, бере п’ять запитань з різних вправ і без помилок', async () => {
  const { s } = await school([1]);
  assert.deepEqual([(await s('GET', '/api/my/warmup')).body.left, (await s('GET', '/api/my/warmup/preview')).status], [0, 404]);
  pass(s.id, 2); assert.equal((await s('GET', '/api/my/warmup')).body.left, 0);
  pass(s.id, 1); assert.equal((await s('GET', '/api/my/warmup')).body.left, SIZE);
  const v = (await s('GET', '/api/my/warmup/preview')).body;
  assert.equal(v.items.length, SIZE); assert.deepEqual(new Set(v.items.map((x) => x.from)), new Set(['Перша', 'Друга']));
  assert.ok(!v.items.some((x) => x.prompt === 'Перша: 1 + 1'), 'помилка лежить у роботі над помилками, а не тут');
  assert.doesNotMatch(JSON.stringify(v), /"answer"|"correct"/, 'правильні відповіді не надсилаються');
});

test('за відповідь дають монети один раз, а день зараховується до цілі тижня', async () => {
  const { s, t } = await school(); pass(s.id, 3);
  const v = (await s('GET', '/api/my/warmup/preview')).body, was = coinsOf(s.id), today = () => s('GET', '/api/my/path').then((r) => r.body.week.find((d) => d.today).on);
  assert.equal(await today(), false);
  assert.deepEqual((({ correct, coins }) => ({ correct, coins }))(await answer(s, v.items[0])), { correct: true, coins: COIN });
  assert.equal((await answer(s, v.items[0])).coins, 0, 'та сама відповідь удруге монет не дає');
  const bad = await answer(s, v.items[1], false); assert.deepEqual([bad.correct, bad.coins, bad.answer !== undefined], [false, 0, true]);
  assert.equal(await today(), true); assert.equal(coinsOf(s.id), was + COIN);
  assert.deepEqual((({ n, ok, left }) => ({ n, ok, left }))((await s('GET', '/api/my/warmup')).body), { n: 2, ok: 1, left: 3 });
  for (const x of v.items.slice(2)) await answer(s, x);
  assert.deepEqual((({ n, ok, left }) => ({ n, ok, left }))((await s('GET', '/api/my/warmup')).body), { n: 5, ok: 4, left: 0 });
  assert.deepEqual((await t('GET', `/api/students/${s.id}`)).body.memory, { days: 1, n: 5, ok: 4 });
  // Учителеві: що саме забулося. Чужий учитель цього не бачить.
  const { fading } = (await t('GET', '/api/overview?days=30')).body; assert.equal(fading.length, 1); assert.deepEqual([fading[0].prompt, fading[0].correct, fading[0].total, fading[0].class], [v.items[1].prompt, 0, 1, '3-А']);
  assert.deepEqual((await (await person('teacher'))('GET', '/api/overview')).body.fading, []);
  const cal = (await s('GET', '/api/my/calendar')).body, seen = (await t('GET', `/api/students/${s.id}`)).body.calendar; assert.deepEqual(cal, seen);
  assert.deepEqual(cal.days[cal.today], [0, 0, 4, 5]); assert.deepEqual(Object.values(cal.days).map((x) => x[0]), [2, 0]); assert.equal(new Date(cal.from).getUTCDay(), 1);
  assert.deepEqual((await t('GET', `/api/students/${s.id}/month`)).body.memory, { days: 1, n: 5, ok: 4 });
});

test('забуте повертається завтра, а те, що пам’ятають, – дедалі рідше', async () => {
  const { s } = await school(); pass(s.id, 3);
  const [good, bad] = (await s('GET', '/api/my/warmup/preview')).body.items; await answer(s, good); await answer(s, bad, false);
  const due = (x) => warmupOf(db, s.id).due.some((y) => y.key === x.i);
  assert.deepEqual([due(good), due(bad)], [false, false]);
  pass(s.id, 1); assert.deepEqual([due(good), due(bad)], [false, true]);
  for (const step of [2, 3, 4]) {
    pass(s.id, WAITS[step] - (step === 2 ? 2 : 1)); assert.equal(due(good), false, `сходинка ${step}: ще рано`);
    pass(s.id, 1); assert.equal(due(good), true, `сходинка ${step}: час`); db.run('DELETE FROM warmups WHERE user_id = ?', s.id); assert.equal((await answer(s, good)).coins, COIN);
  }
  pass(s.id, 400); assert.equal(due(good), false, 'засвоєне більше не питаємо');
});

test('чужих і прихованих завдань у розминці немає', async () => {
  const hidden = await school([], { showAnswers: false }); pass(hidden.s.id, 5);
  assert.equal((await hidden.s('GET', '/api/my/warmup')).body.left, 0);
  const { s } = await school(); pass(s.id, 3); const x = (await s('GET', '/api/my/warmup/preview')).body.items[0];
  assert.equal((await hidden.s('POST', '/api/my/warmup/check', { item: x.i, answer: '1' })).status, 404);
  assert.equal((await client()('GET', '/api/my/warmup')).status, 401);
});

test('із забутих і найважчих запитань складається вікторина', async () => {
  const { s, t, cls } = await school([0, 2]); pass(s.id, 3);
  const items = (await s('GET', '/api/my/warmup/preview')).body.items; for (const x of items) await answer(s, x, false);
  const view = (await t('GET', '/api/overview?days=30')).body; assert.deepEqual(view.collect, { hardest: false, fading: true });
  const made = (await t('POST', '/api/overview/collect', { from: 'fading', class: cls.id, days: 30 })).body; assert.equal(made.n, SIZE);
  const a = (await t('GET', `/api/activities/${made.id}`)).body; assert.deepEqual([a.type, a.subject, a.title], ['quiz', 'Математика', 'Пригадаймо: 3-А']);
  assert.deepEqual(new Set(a.content.questions.map((q) => q.q)), new Set(items.map((x) => x.prompt)));
  for (const q of a.content.questions) assert.equal(q.options[q.correct], String(Number(/(\d+) \+ 1/.exec(q.q)[1]) + 1));
  // Найважчі рахуються, коли завдання здали щонайменше троє; без них вправи немає, а чужий клас недоступний.
  assert.equal((await t('POST', '/api/overview/collect', { from: 'hardest' })).status, 400);
  assert.equal((await (await person('teacher'))('POST', '/api/overview/collect', { from: 'fading', class: cls.id })).status, 404);
});

test('будь-яке шкільне запитання добірки стає запитанням вікторини з однією правильною відповіддю', () => {
  let made = 0, none = 0;
  for (const [n, a] of LIBRARY.entries()) if (canAsk(a.type)) itemsOf(a.type, a.content).forEach((it, item) => {
    const row = { id: n + 1, subject: a.subject, type: a.type, content: JSON.stringify({ ...a.content, lang: a.lang }) }, q = quizOf({ get: () => row }, [{ assignment: n + 1, item }, { assignment: n + 1, item: (item + 1) % itemsOf(a.type, a.content).length }]);
    if (!q) return none++;
    made++; const [first] = q.content.questions; assert.ok(isCorrect(a.type, it.answer, first.options[first.correct], it.also), `${a.title}: ${it.prompt}`);
    assert.equal(first.options.filter((o) => isCorrect(a.type, it.answer, o, it.also)).length, 1, `${a.title}: ${it.prompt}`);
  });
  assert.ok(made > 1500 && none < made / 50, `${made} / ${none}`);
});
