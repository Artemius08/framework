import test from 'node:test';
import assert from 'node:assert/strict';
import { openDb } from '../server/db.js';
import { createApp } from '../server/app.js';
import { KEEP } from '../server/trash.js';

const db = openDb(':memory:'), server = createApp(db);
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
async function person(role) { const c = client(), r = await c('POST', '/api/register', { role, name: `Особа ${++n}`, login: `trash${n}`, password: 'secret-1', agree: true }); assert.equal(r.status, 200, r.body.error); return Object.assign(c, { id: r.body.id }); }
const content = { questions: [{ q: '2 + 2', options: ['4', '5'], correct: 0 }, { q: '3 + 3', options: ['6', '7'], correct: 0 }] };
const TABLES = ['classes', 'members', 'activities', 'assignments', 'attempts', 'answers', 'comments', 'drills', 'badges', 'weeks', 'runs'];
const all = (t) => db.raw.prepare(`SELECT * FROM ${t}`).all().map((x) => JSON.stringify(x)).sort();
const state = () => Object.fromEntries(TABLES.map((t) => [t, all(t)]));

/** Учитель, клас, двоє учнів, вправа, задане й здане завдання з коментарем. */
async function school() {
  const t = await person('teacher'), a = await person('student'), b = await person('student'), cls = (await t('POST', '/api/classes', { name: '5-А' })).body;
  for (const s of [a, b]) assert.equal((await s('POST', '/api/join', { code: cls.code })).status, 200);
  const act = (await t('POST', '/api/activities', { title: 'Додавання', subject: 'Математика', type: 'quiz', content })).body.id;
  const made = await t('POST', '/api/assignments', { activity: act, class: cls.id, attempts: 0 });
  assert.equal(made.status, 200, made.body.error);
  const task = db.get('SELECT id FROM assignments WHERE class_id = ?', cls.id).id;
  for (const s of [a, b]) {
    const p = (await s('POST', `/api/my/assignments/${task}/start`)).body, id = p.id;
    for (const i of [0, 1]) assert.equal((await s('POST', `/api/my/attempts/${id}/answer`, { item: i, answer: (s === a ? '46' : '57')[i] })).status, 200);
    assert.equal((await s('POST', `/api/my/attempts/${id}/finish`)).status, 200);
  }
  assert.equal((await t('PUT', `/api/assignments/${task}/comments/${a.id}`, { text: 'Чудово!' })).status, 200);
  return { t, a, b, cls, act, task };
}

test('кошик: клас повертається з усіма роботами, оцінками й коментарями', async () => {
  const { t, a, cls } = await school(), before = state(), seen = (await t('GET', `/api/classes/${cls.id}`)).body;
  assert.ok(before.answers.length >= 4 && before.comments.length && before.badges.length);
  const { trash } = (await t('DELETE', `/api/classes/${cls.id}`)).body;
  assert.equal((await t('GET', `/api/classes/${cls.id}`)).status, 404); assert.equal(all('attempts').length, 0);
  assert.equal((await a('GET', '/api/my')).body.classes.length, 0);
  const [x] = (await t('GET', '/api/trash')).body;
  assert.deepEqual([x.id, x.kind, x.title, x.info, x.until - x.at], [trash, 'class', '5-А', { students: 2, tasks: 1, works: 2 }, KEEP]);
  assert.deepEqual((await t('POST', `/api/trash/${trash}`)).body, { kind: 'class', id: cls.id });
  assert.deepEqual(state(), before); assert.deepEqual((await t('GET', `/api/classes/${cls.id}`)).body, seen);
  assert.deepEqual((await t('GET', '/api/trash')).body, []);
});
test('кошик: вправа знову пов’язана зі своїм завданням, а чужий учитель до кошика не дістанеться', async () => {
  const { t, act, task } = await school(), o = await person('teacher'), before = state();
  const { trash } = (await t('DELETE', `/api/activities/${act}`)).body;
  assert.equal(db.get('SELECT activity_id FROM assignments WHERE id = ?', task).activity_id, null);
  for (const m of ['POST', 'DELETE']) assert.equal((await o(m, `/api/trash/${trash}`)).status, 404);
  assert.deepEqual((await o('GET', '/api/trash')).body, []); assert.equal((await client()('GET', '/api/trash')).status, 401);
  assert.equal((await t('POST', `/api/trash/${trash}`)).status, 200); assert.deepEqual(state(), before);
  assert.equal((await t('POST', `/api/trash/${trash}`)).status, 404);
});
test('кошик: якщо номер зайняли, роботи повертаються під новим і нічого не змішується', async () => {
  const { t, cls } = await school(), { trash } = (await t('DELETE', `/api/classes/${cls.id}`)).body, other = await school();
  assert.equal(other.cls.id, cls.id, 'SQLite знову видає найбільший номер');
  const seen = (await other.t('GET', `/api/classes/${cls.id}`)).body, back = (await t('POST', `/api/trash/${trash}`)).body;
  assert.notEqual(back.id, cls.id); assert.deepEqual((await other.t('GET', `/api/classes/${cls.id}`)).body, seen);
  const mine = (await t('GET', `/api/classes/${back.id}`)).body;
  assert.equal(mine.students.length, 2); assert.equal(mine.assignments.length, 1);
  assert.deepEqual(db.all('SELECT score FROM attempts WHERE assignment_id = ? ORDER BY score', mine.assignments[0].id).map((x) => x.score), [0, 2]);
});
test('кошик: завдання без свого класу не повертається й не потрапляє в чужий', async () => {
  const { t, cls, task } = await school(), one = (await t('DELETE', `/api/assignments/${task}`)).body.trash, whole = (await t('DELETE', `/api/classes/${cls.id}`)).body.trash;
  const other = await school();
  assert.equal(other.cls.id, cls.id);
  assert.equal((await t('POST', `/api/trash/${one}`)).status, 409); assert.equal((await t('GET', '/api/trash')).body.length, 2);
  assert.equal(db.get('SELECT COUNT(*) n FROM assignments WHERE class_id = ?', other.cls.id).n, 1);
  assert.equal((await t('DELETE', `/api/trash/${whole}`)).status, 200); assert.equal((await t('DELETE', '/api/trash')).status, 200);
  assert.deepEqual((await t('GET', '/api/trash')).body, []);
});
test('кошик: роботи видаленого учня зникають і звідти, а за 30 днів кошик порожніє сам', async () => {
  const { t, a, b, cls } = await school(), { trash } = (await t('DELETE', `/api/classes/${cls.id}`)).body, keep = () => db.get('SELECT data, people FROM trash WHERE id = ?', trash);
  assert.ok(keep().people.includes(`,${a.id},`));
  assert.equal((await a('POST', '/api/account/delete', { old: 'secret-1' })).status, 200);
  const snap = JSON.parse(keep().data);
  assert.ok(!keep().people.includes(`,${a.id},`)); assert.ok(!/Чудово/.test(keep().data));
  assert.deepEqual([snap.rows.members.length, snap.rows.attempts.length, snap.rows.answers.length], [1, 1, 2]); assert.equal(snap.rows.attempts[0].user_id, b.id);
  const back = (await t('POST', `/api/trash/${trash}`)).body.id; assert.equal((await t('GET', `/api/classes/${back}`)).body.students.length, 1);
  await t('DELETE', `/api/classes/${back}`); db.run('UPDATE trash SET at = at - ? WHERE teacher_id = ?', KEEP + 1000, t.id);
  assert.deepEqual((await t('GET', '/api/trash')).body, []);
  // Разом з обліковим записом учителя зникає і його кошик.
  const x = await school(); await x.t('DELETE', `/api/classes/${x.cls.id}`); assert.equal((await x.t('POST', '/api/account/delete', { old: 'secret-1' })).status, 200);
  assert.equal(db.get('SELECT COUNT(*) n FROM trash').n, 0);
});
