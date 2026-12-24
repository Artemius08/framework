import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { openDb } from '../server/db.js';
import { createApp } from '../server/app.js';
import { parseList, readCsv, IMPORTS } from '../public/js/import.js';
import { cleanContent } from '../server/content.js';

const server = createApp(openDb(':memory:'));
await new Promise((r) => server.listen(0, r));
const base = `http://localhost:${server.address().port}`;
test.after(() => { server.closeAllConnections(); server.close(); });
function client() {
  let cookie = '';
  return async (method, path, body) => {
    const r = await fetch(base + path, { method, headers: { cookie, ...(method !== 'GET' && { 'Content-Type': 'application/json' }) }, body: method === 'GET' ? undefined : JSON.stringify(body ?? {}) });
    const set = r.headers.get('set-cookie'); if (set) cookie = set.split(';')[0];
    return { status: r.status, body: await r.json() };
  };
}
let n = 0;
async function person(role) { const c = client(), r = await c('POST', '/api/register', { role, name: `Особа ${++n}`, login: `more${n}`, password: 'secret1' }); assert.equal(r.status, 200); return Object.assign(c, { id: r.body.id }); }
const quiz = (...q) => ({ questions: q.map(([text, ...options]) => ({ q: text, options, correct: 0 })) });
async function levelled() {
  const t = await person('teacher'), a = await person('student'), b = await person('student'), cls = (await t('POST', '/api/classes', { name: '3-Б' })).body;
  for (const s of [a, b]) await s('POST', '/api/join', { code: cls.code });
  const act = (await t('POST', '/api/activities', { title: 'Числа', subject: 'Математика', type: 'quiz', content: quiz(['2 + 2', '4', '5'], ['3 + 3', '6', '7']), variants: { easy: quiz(['1 + 1', '2', '3']) } })).body.id;
  const asg = (await t('POST', '/api/assignments', { activity: act, class: cls.id, attempts: 3, levels: { [b.id]: 'easy' } })).body.id;
  return { t, a, b, cls, act, asg };
}
const solve = async (s, asg, answers) => { const id = (await s('POST', `/api/my/assignments/${asg}/start`)).body.id; for (const [i, v] of answers.entries()) await s('POST', `/api/my/attempts/${id}/answer`, { item: i, answer: v }); await s('POST', `/api/my/attempts/${id}/finish`); return (await s('GET', `/api/my/attempts/${id}`)).body; };

test('рівні складності: кожен отримує свій вміст і не бачить, який у нього рівень', async () => {
  const { t, a, b, act, asg } = await levelled();
  assert.deepEqual((await t('GET', '/api/activities')).body.find((x) => x.id === act).levels, ['easy']);
  const id = (await b('POST', `/api/my/assignments/${asg}/start`)).body.id, open = (await b('GET', `/api/my/attempts/${id}`)).body;
  assert.equal(open.items.length, 1); assert.equal(open.items[0].prompt, '1 + 1'); assert.ok(!JSON.stringify(open).includes('easy'));
  assert.ok(!JSON.stringify((await b('GET', '/api/my')).body).includes('easy'));
  assert.equal((await b('POST', `/api/my/attempts/${id}/answer`, { item: 0, answer: '2' })).body.correct, true);
  // Зміна рівня під час роботи не ламає розпочату спробу.
  assert.equal((await t('PATCH', `/api/assignments/${asg}`, { levels: {} })).status, 200);
  await b('POST', `/api/my/attempts/${id}/finish`);
  const done = (await b('GET', `/api/my/attempts/${id}`)).body; assert.equal(done.max, 1); assert.equal(done.grade, 12);
  assert.equal((await solve(a, asg, ['4', '7'])).grade, 6);
  const rep = (await t('GET', `/api/assignments/${asg}`)).body;
  assert.equal(rep.avg, 9); assert.equal(rep.items.length, 3); assert.equal(rep.items.find((x) => x.prompt === '1 + 1').level, 'easy');
  const other = await person('teacher');
  assert.equal((await other('PATCH', `/api/assignments/${asg}`, { levels: {} })).status, 404);
});
test('монети: за роботу один раз, краща спроба дає різницю, чуже не вдягнути', async () => {
  const { a, asg } = await levelled(), coins = async () => (await a('GET', '/api/me')).body.coins;
  assert.equal(await coins(), 0);
  assert.equal((await solve(a, asg, ['4', '7'])).coins, 15); assert.equal(await coins(), 15);
  assert.equal((await solve(a, asg, ['4', '7'])).coins, 0); assert.equal(await coins(), 15);
  assert.equal((await solve(a, asg, ['4', '6'])).coins, 5); assert.equal(await coins(), 20);
  assert.equal((await a('POST', '/api/my/hero/buy', { id: 'cap' })).status, 409);
  assert.equal((await a('POST', '/api/my/hero/buy', { id: 'constructor' })).status >= 400, true);
  assert.deepEqual((await a('POST', '/api/my/hero', { kind: 'unicorn', wear: ['crown', 'x'] })).body.hero, { kind: 'fox', wear: [] });
  assert.equal((await a('POST', '/api/my/hero', { kind: 'bear', wear: [] })).body.hero.kind, 'bear');
});
test('звіт для батьків відкривається за посиланням, доки його не скасовано', async () => {
  const { t, a, asg } = await levelled(); await solve(a, asg, ['4', '6']);
  const m = (await t('GET', `/api/students/${a.id}/month`)).body; assert.equal(m.works.length, 1); assert.equal(m.avg, 12); assert.equal(m.subjects[0].key, 'Математика');
  const { key } = (await t('POST', `/api/students/${a.id}/parent`, { on: true })).body, guest = client();
  const open = (await guest('GET', `/api/parent/${key}`)).body; assert.equal(open.works.length, 1); assert.ok(!('key' in open)); assert.ok(!/login|more\d/.test(JSON.stringify(open)));
  const other = await person('teacher');
  assert.equal((await other('GET', `/api/students/${a.id}/month`)).status, 404); assert.equal((await other('POST', `/api/students/${a.id}/parent`, { on: true })).status, 404); assert.equal((await a('GET', `/api/students/${a.id}/month`)).status, 403);
  await t('POST', `/api/students/${a.id}/parent`, { on: false }); assert.equal((await guest('GET', `/api/parent/${key}`)).status, 404);
});
test('імпорт: приклади кожного шаблону стають готовим вмістом', () => {
  for (const [type, [, , sample]] of Object.entries(IMPORTS)) { if (type === 'crossword' || type === 'wordsearch') continue; const r = parseList(type, sample); assert.ok(r.n > 0, type); cleanContent(type, r.content); }
  const one = (t) => parseList('quiz', t).content.questions;
  assert.deepEqual(one('1. Хто?\nа) він\nб) вона\nВідповідь: б\n2. Що?\nа) те\nб) це').map((x) => x.correct), [1, 0]);
  assert.deepEqual(one('1. 2+2?\n1) 3\n2) 4*\n3) 5\n2. 3+3?\n1) 6*\n2) 7').map((x) => x.options[x.correct]), ['4', '6']);
  assert.deepEqual(one('Питання\tПравильна\tХибна\nСтолиця?\tКиїв\tЛьвів')[0], { q: 'Столиця?', options: ['Київ', 'Львів'], correct: 0 });
  assert.equal(parseList('quiz', 'Самотній рядок').n, 0); assert.equal(parseList('quiz', 'Самотній рядок').notes.length, 1);
  assert.equal(readCsv('a;"b;c";"d ""e"""\n'), 'a\tb;c\td "e"\n');
});
test('файли сайту стискаються, повторно не надсилаються, список для роботи без інтернету повний', async () => {
  const r = await fetch(`${base}/js/main.js`), tag = r.headers.get('etag'); assert.equal(r.headers.get('content-encoding'), 'gzip'); assert.ok(tag);
  await r.text(); assert.equal((await fetch(`${base}/js/main.js`, { headers: { 'If-None-Match': tag } })).status, 304);
  const sw = readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8'), all = [...readdirSync(new URL('../public/js', import.meta.url)).filter((f) => f.endsWith('.js')), ...readdirSync(new URL('../public/js/world', import.meta.url)).map((f) => `world/${f}`)];
  for (const f of all) assert.ok(sw.includes(`'${f.slice(0, -3)}'`), f);
  for (const f of [...sw.match(/FILES = \[(.*?)\.\.\.JS/s)[1].matchAll(/'([^']+)'/g)].map((m) => m[1])) assert.equal((await fetch(base + f)).status, 200, f);
});
