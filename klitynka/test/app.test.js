import test from 'node:test';
import assert from 'node:assert/strict';
import { openDb } from '../server/db.js';
import { createApp } from '../server/app.js';
import { cleanContent, itemsOf, viewOf, isCorrect } from '../server/content.js';
import { grade, levels } from '../server/stats.js';

const db = openDb(':memory:');
const server = createApp(db);
await new Promise((r) => server.listen(0, r));
const base = `http://localhost:${server.address().port}`;
test.after(() => { server.closeAllConnections(); server.close(); });

function client() {
  let cookie = '';
  return async (method, path, body) => {
    const r = await fetch(base + path, { method, headers: { cookie, ...(method !== 'GET' && { 'Content-Type': 'application/json' }) }, body: method === 'GET' ? undefined : JSON.stringify(body ?? {}) });
    const set = r.headers.get('set-cookie');
    if (set) cookie = set.split(';')[0];
    return { status: r.status, body: await r.json() };
  };
}
let n = 0;
async function person(role) {
  const c = client(), login = `${role}${++n}`;
  const r = await c('POST', '/api/register', { role, name: `Ім’я ${n}`, login, password: 'secret-1', agree: true });
  assert.equal(r.status, 200);
  return Object.assign(c, { id: r.body.id, login });
}
const QUIZ = { questions: [{ q: '2+2', options: ['4', '5'], correct: 0 }, { q: '3+3', options: ['7', '6'], correct: 1 }] };
async function setup(opts = {}) {
  const t = await person('teacher'), s = await person('student');
  const cls = (await t('POST', '/api/classes', { name: '5-А' })).body;
  const act = (await t('POST', '/api/activities', { title: 'Лічба', subject: 'Математика', type: 'quiz', content: QUIZ })).body.id;
  assert.equal((await s('POST', '/api/join', { code: cls.code.toLowerCase() })).status, 200);
  const asg = (await t('POST', '/api/assignments', { activity: act, class: cls.id, ...opts })).body.id;
  return { t, s, cls, act, asg };
}

test('повний шлях: створити, задати, пройти, проаналізувати', async () => {
  const { t, s, cls, act, asg } = await setup();
  const id = (await s('POST', `/api/my/assignments/${asg}/start`)).body.id;
  const open = (await s('GET', `/api/my/attempts/${id}`)).body;
  assert.equal(open.state, 'open');
  assert.ok(!JSON.stringify(open).includes('correct"'), 'відповіді не потрапляють до учня');
  assert.deepEqual((await s('POST', `/api/my/attempts/${id}/answer`, { item: 0, answer: '4' })).body, { correct: true, answer: '4' });
  assert.equal((await s('POST', `/api/my/attempts/${id}/answer`, { item: 1, answer: '7' })).body.correct, false);
  // друга відповідь на той самий пункт не зараховується
  assert.equal((await s('POST', `/api/my/attempts/${id}/answer`, { item: 1, answer: '6' })).body.correct, false);
  await s('POST', `/api/my/attempts/${id}/finish`);
  const done = (await s('GET', `/api/my/attempts/${id}`)).body;
  assert.equal(done.grade, 6); assert.equal(done.score, 1); assert.equal(done.again, false);
  assert.equal((await s('POST', `/api/my/attempts/${id}/answer`, { item: 0, answer: '4' })).status, 409);
  assert.equal((await s('POST', `/api/my/assignments/${asg}/start`)).status, 409);

  const rep = (await t('GET', `/api/assignments/${asg}`)).body;
  assert.equal(rep.avg, 6); assert.deepEqual(rep.levels, [0, 1, 0, 0]);
  assert.deepEqual(rep.items[1].topWrong, { answer: '7', count: 1 });
  assert.equal((await t('GET', '/api/overview?days=7')).body.submitted, 1);
  assert.deepEqual((await t('GET', `/api/classes/${cls.id}`)).body.students[0].grades, [6]);
  assert.equal((await t('GET', `/api/students/${s.id}`)).body.mistakes[0].answer, '6');
  assert.equal((await s('GET', '/api/my/stats')).body.avg, 6);

  // видалення вправи не чіпає результати
  assert.equal((await t('DELETE', `/api/activities/${act}`)).status, 200);
  assert.equal((await t('GET', `/api/assignments/${asg}`)).body.avg, 6);
});

test('чужі дані недоступні', async () => {
  const { s, cls, act, asg } = await setup();
  const id = (await s('POST', `/api/my/assignments/${asg}/start`)).body.id;
  const t2 = await person('teacher'), s2 = await person('student'), guest = client();
  for (const p of [`classes/${cls.id}`, `activities/${act}`, `assignments/${asg}`, `students/${s.id}`, `overview?class=${cls.id}`]) assert.equal((await t2('GET', `/api/${p}`)).status, 404, p);
  assert.equal((await t2('POST', `/api/classes/${cls.id}/students/${s.id}/password`)).status, 404);
  assert.equal((await t2('DELETE', `/api/assignments/${asg}`)).status, 404);
  assert.equal((await s2('POST', `/api/my/assignments/${asg}/start`)).status, 404);
  assert.equal((await s2('GET', `/api/my/attempts/${id}`)).status, 404);
  assert.equal((await s('GET', `/api/activities/${act}`)).status, 403);
  assert.equal((await guest('GET', '/api/my')).status, 401);
});

test('приховані відповіді, ліміт часу й термін', async () => {
  const { t, s, asg } = await setup({ showAnswers: false, minutes: 1, attempts: 2 });
  const start = async () => (await s('POST', `/api/my/assignments/${asg}/start`)).body.id;
  const id = await start();
  assert.equal(await start(), id, 'незавершена спроба продовжується');
  assert.deepEqual((await s('POST', `/api/my/attempts/${id}/answer`, { item: 0, answer: '5' })).body, { correct: false });
  db.run('UPDATE attempts SET started = started - 120000 WHERE id = ?', id);
  assert.equal((await s('POST', `/api/my/attempts/${id}/answer`, { item: 1, answer: '6' })).status, 409);
  const r = (await s('GET', `/api/my/attempts/${id}`)).body;
  assert.equal(r.duration, 60000); assert.equal(r.review[1].answer, undefined);
  assert.deepEqual((await s('GET', '/api/my/stats')).body.mistakes, []);
  assert.equal((await t('PATCH', `/api/assignments/${asg}`, { due: Date.now() - 1000 })).status, 400);
  db.run('UPDATE assignments SET due = ? WHERE id = ?', Date.now() - 1000, asg);
  assert.equal((await s('POST', `/api/my/assignments/${asg}/start`)).status, 409);
});

test('учитель видає новий пароль, старий сеанс завершується', async () => {
  const { t, s, cls } = await setup();
  const p = (await t('POST', `/api/classes/${cls.id}/students/${s.id}/password`)).body.password;
  assert.equal((await s('GET', '/api/my')).status, 401);
  assert.equal((await s('POST', '/api/login', { login: s.login, password: 'secret-1', agree: true })).status, 401);
  assert.equal((await s('POST', '/api/login', { login: s.login, password: p })).status, 200);
});

test('захист: підбір пароля, тип запиту, вихід за межі теки', async () => {
  const { login } = await person('student'), c = client();
  let last;
  for (let i = 0; i < 11; i++) last = await c('POST', '/api/login', { login, password: 'nope' });
  assert.equal(last.status, 429);
  // Одночасні спроби рахуються так само: пароль ще перевіряється, а місце вже зайнято.
  const many = await Promise.all(Array.from({ length: 40 }, (_, i) => fetch(`${base}/api/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ login: 'odnochasno', password: `x${i}` }) }).then((r) => r.status)));
  assert.equal(many.filter((s) => s === 401).length, 10); assert.equal(many.filter((s) => s === 429).length, 30);
  assert.equal((await fetch(`${base}/api/login`, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: '{}' })).status, 415);
  // Завеликий запит отримує пояснення, а не обірване з’єднання; об’єкт замість числа це помилка того, хто надіслав, а не сайту.
  const huge = await fetch(`${base}/api/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ login: 'ї'.repeat(3e6) }) });
  assert.equal(huge.status, 413); assert.match((await huge.json()).error, /завеликий/);
  assert.equal((await fetch(`${base}/api/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"login":{"toString":1},"password":{"valueOf":2}}' })).status, 401);
  assert.equal((await fetch(`${base}/%2e%2e%2fserver%2fapp.js`)).status, 404);
  assert.equal((await fetch(`${base}/%zz`)).status, 404);
});

test('шаблони: перевірка вмісту й відповідей', () => {
  assert.throws(() => cleanContent('quiz', { questions: [{ q: 'a', options: ['x', 'X'], correct: 0 }] }), /повторюються/);
  assert.throws(() => cleanContent('quiz', { questions: [{ q: 'a', options: ['x', 'y'], correct: -1 }] }), /правильний/);
  assert.throws(() => cleanContent('gaps', { text: 'без пропусків' }), /дужки/);
  assert.throws(() => cleanContent('anagram', { pairs: [{ a: 'ааа', b: '1' }, { a: 'дім', b: '2' }] }), /різні/);
  assert.throws(() => cleanContent('groups', {}), /Групи/);
  assert.ok(isCorrect('typing', 'п’ять', " П'ЯТЬ "));
  assert.ok(isCorrect('anagram', 'Нова Пошта', 'новапошта'));
  const gaps = cleanContent('gaps', { text: '[Київ] і [Львів]' });
  assert.deepEqual(itemsOf('gaps', gaps).map((x) => x.answer), ['Київ', 'Львів']);
  assert.deepEqual(viewOf('gaps', gaps, 1).parts, ['', { gap: 0 }, ' і ', { gap: 1 }, '']);
  const pair = cleanContent('anagram', { pairs: [{ a: 'та', b: '1' }, { a: 'дім', b: '2' }] });
  for (let i = 0; i < 50; i++) assert.equal(viewOf('anagram', pair, i).items[0].letters.join(''), 'ат');
  assert.deepEqual([grade(0, 5), grade(5, 5), grade(1, 2)], [1, 12, 6]);
  assert.deepEqual(levels([1, 3, 4, 6, 7, 9, 10, 12]), [2, 2, 2, 2]);
});

test('список готових вправ: свій для кожної мови, без повторного завантаження, новинки позначено', async () => {
  const ask = (lang, tag) => fetch(`${base}/api/library?lang=${lang}`, { headers: tag ? { 'If-None-Match': tag } : {} });
  const uk = await ask('uk'), en = await ask('en'), tag = uk.headers.get('etag'), a = await uk.json(), b = await en.json();
  assert.ok(tag && tag !== en.headers.get('etag')); assert.ok(a.every((x) => x.lang === 'uk') && b.every((x) => x.lang === 'en'));
  assert.equal((await ask('uk', tag)).status, 304); assert.equal((await ask('en', tag)).status, 200);
  for (const l of [a, b]) { const fresh = l.filter((x) => x.recent).length; assert.ok(fresh >= 20 && fresh < l.length / 2); assert.equal(new Set(l.map((x) => x.title)).size, l.length, 'назви не повторюються'); }
});
test('готові вправи відкриті всім, генерація лише вчителям і з лімітом', async () => {
  const guest = client(), t = await person('teacher'), s = await person('student');
  const lib = (await guest('GET', '/api/library')).body;
  assert.ok(lib.filter((a) => a.kid).length >= 12);
  const view = (await guest('GET', '/api/library/0/preview')).body;
  assert.equal(typeof (await guest('POST', '/api/library/0/check', { item: 0, answer: view.items[0].options?.[0]?.v ?? 'x' })).body.correct, 'boolean');
  assert.equal((await guest('POST', '/api/library/0/add')).status, 401);
  const id = (await t('POST', '/api/library/0/add')).body.id;
  assert.equal((await t('GET', `/api/activities/${id}`)).body.title, lib[0].title);
  assert.equal((await s('POST', '/api/ai/generate', {})).status, 403);

  const srv = createApp(db, { generator: async () => ({ title: 'x', subject: 'y', content: {} }) });
  await new Promise((r) => srv.listen(0, r));
  const { login } = t;
  const at = `http://localhost:${srv.address().port}`;
  const cookie = (await fetch(`${at}/api/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ login, password: 'secret-1', agree: true }) })).headers.get('set-cookie').split(';')[0];
  const gen = (b) => fetch(`${at}/api/ai/generate`, { method: 'POST', headers: { 'Content-Type': 'application/json', cookie }, body: JSON.stringify({ type: 'quiz', topic: 'Дроби', level: 'middle', count: 5, ...b }) }).then((r) => r.status);
  assert.equal(await gen({ topic: ' ' }), 400);
  assert.equal(await gen({ level: 'toString' }), 400);
  for (let i = 0; i < 20; i++) assert.equal(await gen(), 200);
  assert.equal(await gen(), 429);
  srv.closeAllConnections(); srv.close();
});

test('оформлення зберігається й доходить до учня; чернетку видно без збереження', async () => {
  const t = await person('teacher'), s = await person('student');
  const look = { bg: 'sea', music: 'calm', hero: 'dragon', game: 'boss', pick: 'cards', fx: 'balloons', motion: 'off', timer: '20', lives: '3', points: 'on', hint: 'on', order: 'same', hear: 'both', pace: 'auto', wait: '4.5', waitBad: '8' };
  const content = { sums: [{ pic: '🍎', a: 2, b: 1, op: '+' }] };
  const id = (await t('POST', '/api/activities', { title: 'Море', subject: 'Лічба', type: 'sums', content, look })).body.id;
  assert.deepEqual((await t('GET', `/api/activities/${id}`)).body.look, look);
  const c = (await t('POST', '/api/classes', { name: 'Група' })).body;
  await s('POST', '/api/join', { code: c.code });
  const asg = (await t('POST', '/api/assignments', { activity: id, class: c.id })).body.id;
  assert.deepEqual((await s('GET', '/api/my')).body.assignments[0].look, look);
  const at = (await s('POST', `/api/my/assignments/${asg}/start`)).body.id;
  assert.deepEqual((await s('GET', `/api/my/attempts/${at}`)).body.look, look);
  assert.equal((await t('POST', '/api/draft/view', { type: 'sums', content })).body.items.length, 1);
  assert.equal((await t('POST', '/api/draft/check', { type: 'sums', content, item: 0, answer: '3' })).body.correct, true);
  assert.match((await t('POST', '/api/draft/view', { type: 'sums', content: {} })).body.problem, /щонайменше/);
  assert.equal((await s('POST', '/api/draft/view', { type: 'sums', content })).status, 403);
});
test('українська клавіатура: код класу кирилицею, логін і пароль не в тій розкладці; класи стоять за номером', async () => {
  const { latin, cyrillic, byKey, twin } = await import('../public/js/layout.js'), { readCode } = await import('../server/auth.js');
  // Кросворд і «Вгадай слово»: розкладку не перемкнули, а слово українське, отже беремо літеру з тієї самої клавіші.
  const press = (key, code, abc = 'uk', more = {}) => byKey({ key, code, ...more }, abc);
  assert.deepEqual([press('q', 'KeyQ'), press('[', 'BracketLeft'), press("'", 'Quote'), press('s', 'KeyS'), press('ы', 'KeyS'), press('\\', 'Backslash'), press('ф', 'KeyA', 'en')], ['й', 'х', 'є', 'і', 'і', 'ґ', 'a']);
  assert.deepEqual([press('й', 'KeyQ'), press("'", 'Backquote'), press('1', 'Digit1'), press('q', ''), press('a', 'KeyA', 'en'), press('q', 'KeyQ', null), press('r', 'KeyR', 'uk', { ctrlKey: true }), press('Enter', 'Enter')], Array(8).fill(''));
  assert.equal([...'cоH'].map((c) => twin(c, 'uk')).join(''), 'сон'); assert.equal(twin('q', 'uk'), 'q'); assert.equal(twin('с', 'en'), 'c');
  assert.equal(latin('лщмфдсрглющ'), 'kovalchuk.o'); assert.equal(latin('ЕУФСРУК1'), 'TEACHER1'); assert.equal(latin('abc-7'), 'abc-7'); assert.ok(cyrillic('abс') && !cyrillic('abc'));
  assert.equal(readCode(' кН7 mтх\n'), 'KH7MTX'); assert.equal(readCode(undefined), '');
  const t = await person('teacher'), s = await person('student'), twins = { A: 'А', B: 'В', E: 'Е', K: 'К', M: 'М', H: 'Н', P: 'Р', C: 'С', T: 'Т', X: 'Х', Y: 'У' };
  for (const name of ['10-А', 'Їжачки', '5-Б', 'Івасики', '11-А', '5-А']) await t('POST', '/api/classes', { name });
  const list = (await t('GET', '/api/classes')).body, last = list.at(-1);
  assert.deepEqual(list.map((c) => c.name), ['5-А', '5-Б', '10-А', '11-А', 'Івасики', 'Їжачки']);
  assert.equal((await s('POST', '/api/join', { code: [...last.code].map((c) => twins[c] ?? c).join('').toLowerCase() })).body.name, 'Їжачки');
});

test('набрана відповідь: інший запис числа, крапка наприкінці й чужа розкладка не помилка, орфографія сувора', async () => {
  const { oneAbc } = await import('../server/content.js');
  const ok = [['3,5', '3.5'], ['3.5', '3,50'], ['−5', '-5'], ['-5', '– 5'], ['1 000 000', '1000000'], ['1000', '1\u00a0000'], ['x = 4', 'х=4'], ['1/2', '½'], ['2½', '2 1/2'], ['XIX століття', 'хіх століття'], ['ABC', 'АВС'], ['25 °C', '25°С'],
    ['12 м²', '12 м2'], ['x²', 'x^2'], ['H₂O', 'Н2О'], ['Київ', 'Київ. '], ['Київ', '«Київ».'], ['ліс', 'лiс'], ['приві\u0301т', 'привіт'], ['5', '+5'], ['5', '05'], ['0,5', '.5'], ['2 · 3', '2*3'], ['50%', '50 %'], ['ля\u00adма', 'ляма'], ['сом', 'СОМ.'], ['«Кобзар»', '"кобзар"'], ['синьо-жовтий', 'синьо – жовтий']];
  const no = [['м’яч', 'мяч'], ['синьо-жовтий', 'синьо жовтий'], ['3,50', '3,5'], ['5', '-5'], ['5', '50'], ['5', '5,1'], ['Tom', 'Том'], ['Яка погода!', 'Яка погода?'], ['2²', '22'], ['2 3', '23'], ['.', ','], ['!', '?'], ['0', '.'], ['12 км', '12'], ['е', 'є'], ['ліс', 'лис']];
  for (const [a, b] of ok) assert.ok(isCorrect('typing', a, b), `${a} = ${b}`);
  for (const [a, b] of no) assert.ok(!isCorrect('typing', a, b), `${a} ≠ ${b}`);
  // Слово з літерою чужої абетки складається в кросворді, анаграмі й на клавіатурі вправи.
  assert.equal(oneAbc('Kиїв, лiс, Wi-Fi-роутер, iPad’и, H2O'), 'Київ, ліс, Wi-Fi-роутер, iPad’и, H2O');
  const c = cleanContent('guess', { pairs: [{ a: 'Kиїв', b: 'Столиця' }, { a: 'ля\u00adма', b: 'Тварина' }] });
  assert.deepEqual(c.pairs.map((p) => p.a), ['Київ', 'ляма']);
  assert.ok(viewOf('guess', { pairs: [{ a: 'Kиїв', b: 'Столиця' }, { a: 'ліс', b: 'Дерева' }] }, 1).items.every((x) => !/[a-z]/.test(x.abc)));
  assert.ok(isCorrect('crossword', 'лiс', 'ліс') && isCorrect('crossword', 'сон', 'coh') && !isCorrect('crossword', 'сон', 'сом'));
  // Самі числа: телефон одразу показує цифри, але не там, де потрібен мінус.
  const pad = (...a) => viewOf('typing', { pairs: a.map((x, i) => ({ a: x, b: `${i}` })) }, 1).pad;
  assert.deepEqual([pad('5', '12'), pad('5', '1 000'), pad('5', '1,5'), pad('5', '-3'), pad('5', 'сім')], ['numeric', 'numeric', 'decimal', undefined, undefined]);
});
