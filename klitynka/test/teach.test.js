import test from 'node:test';
import assert from 'node:assert/strict';
import { openDb } from '../server/db.js';
import { createApp } from '../server/app.js';
import { LIBRARY } from '../server/library.js';
import { itemsOf } from '../server/content.js';
import { drillItem, canDrill, GAP } from '../server/drill.js';
import { parseNames, loginBase, firstName } from '../public/js/roster.js';

const db = openDb(':memory:'), server = createApp(db);
await new Promise((r) => server.listen(0, r));
const base = `http://localhost:${server.address().port}`;
test.after(() => { server.closeAllConnections(); server.close(); });
function client() {
  let cookie = '';
  const c = async (method, path, body) => {
    const r = await fetch(base + path, { method, headers: { cookie, ...(method !== 'GET' && { 'Content-Type': 'application/json' }) }, body: method === 'GET' ? undefined : JSON.stringify(body ?? {}) });
    const set = r.headers.get('set-cookie'); if (set) cookie = set.split(';')[0];
    return { status: r.status, body: await r.json() };
  };
  c.file = (id) => fetch(`${base}/api/files/${id}`, { headers: { cookie } }).then((r) => r.status);
  c.upload = (kind, data) => fetch(`${base}/api/files?kind=${kind}&name=pic`, { method: 'POST', headers: { cookie, 'Content-Type': 'application/octet-stream' }, body: data }).then((r) => r.json());
  return c;
}
let n = 0;
async function person(role, name) { const c = client(), r = await c('POST', '/api/register', { role, name: name ?? `Особа ${++n}`, login: `teach${++n}`, password: 'secret-1', agree: true }); assert.equal(r.status, 200); return Object.assign(c, { id: r.body.id }); }
const quiz = (...q) => ({ questions: q.map(([text, ...options]) => ({ q: text, options, correct: 0 })) });
const act = async (t, body) => { const r = await t('POST', '/api/activities', { title: 'Вправа', subject: 'Математика', type: 'quiz', content: quiz(['2 + 2', '4', '5']), ...body }); assert.equal(r.status, 200, r.body.error); return r.body.id; };
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

test('вітання: ім’я знаходимо в будь-якому порядку', () => {
  for (const [name, first] of [['Лисенко Анна', 'Анна'], ['Петро Коваль', 'Петро'], ['Теодор Семенко', 'Теодор'], ['Семенко Теодор', 'Теодор'], ['Петренко Марія Іванівна', 'Марія'], ['Марія Іванівна Петренко', 'Марія'], ['Anna Smith', 'Anna'], ['Оля', 'Оля']]) assert.equal(firstName(name), first, name);
});

test('список учнів: номери й табуляція прибираються, логіни за українською транслітерацією', () => {
  assert.deepEqual(parseNames('1. Бондар Софія\n2)\tГнатюк\tМарко\n\n  3 Іванчук  Дарина,\r\n12\n— Ткач Назар'), ['Бондар Софія', 'Гнатюк Марко', 'Іванчук Дарина', 'Ткач Назар']);
  // Таблиця з журналу: беремо лише ім’я. Заголовок, клас, дата народження, телефон, пошта й батьки до імені не потрапляють.
  assert.deepEqual(parseNames('Список учнів 5-А класу\nКласний керівник: Петренко Ольга Іванівна\n№\tПІБ\tДата народження\tМати\n1\tБондар Софія Петрівна\t12.05.2013\tБондар Ольга\n2\tГНАТЮК МАРКО\t01.02.2013\t+38 (050) 123-45-67\n3\tІванчук\tДарина\tж\t2013\nТкач Назар tkach@gmail.com\nРазом: 25 учнів'), ['Бондар Софія Петрівна', 'Гнатюк Марко', 'Іванчук Дарина', 'Ткач Назар']);
  assert.deepEqual([parseNames('Бондар Софія, Гнатюк Марко, Ткач Н.'), parseNames('Бондар;Софія;12.05.2013'), parseNames('Бондар, Софія'), parseNames('Оля, Петро'), parseNames('Учень 1, Учень 2')], [['Бондар Софія', 'Гнатюк Марко', 'Ткач Н.'], ['Бондар Софія'], ['Бондар Софія'], ['Оля', 'Петро'], ['Учень 1', 'Учень 2']]);
  const once = parseNames('О’КОННОР ШОН-ПАТРІК\nІваненко П.І.\nКотик 7'); assert.deepEqual(once, ['О’Коннор Шон-Патрік', 'Іваненко П.І.', 'Котик 7']); assert.deepEqual(parseNames(once.join('\n')), once);
  // Випадково вставлена книжка одним рядком не займає сервер надовго.
  const began = performance.now(); for (const long of ['x'.repeat(4e5), '('.repeat(4e5), 'а@'.repeat(2e5), `а${' '.repeat(4e5)}б`]) parseNames(long); assert.ok(performance.now() - began < 1500);
  assert.equal(loginBase('Згурський Юрій'), 'zghurskyi.y'); assert.equal(loginBase('Щербак-Їжак Ґалаґан'), 'shcherbakizhak.g'); assert.equal(loginBase('Лі'), 'li.uchen');
});
test('картки: логіни не повторюються, за карткою можна увійти, чужий клас закрито', async () => {
  const t = await person('teacher'), other = await person('teacher'), cls = (await t('POST', '/api/classes', { name: '3-А' })).body;
  const r = await t('POST', `/api/classes/${cls.id}/students`, { names: ['1. Бондар Софія', 'Бондар Степан', 'Ткач Назар'], agree: true });
  assert.equal(r.status, 200, r.body.error); assert.deepEqual(r.body.cards.map((c) => c.login), ['bondar.s', 'bondar.s2', 'tkach.n']);
  const s = client(), me = await s('POST', '/api/login', { login: 'bondar.s2', password: r.body.cards[1].password });
  assert.equal(me.body.name, 'Бондар Степан'); assert.equal((await s('GET', '/api/my')).body.classes[0].name, '3-А');
  for (const [m, p, b] of [['POST', 'students', { names: ['Хтось Інший'] }], ['POST', 'cards', { students: [me.body.id] }], ['PATCH', `students/${me.body.id}`, { name: 'Х' }]]) assert.equal((await other(m, `/api/classes/${cls.id}/${p}`, b)).status, 404);
  assert.equal((await t('POST', `/api/classes/${cls.id}/students`, { names: [' ', '12'], agree: true })).status, 400);
  assert.equal((await t('POST', `/api/classes/${cls.id}/students`, { names: Array(61).fill('Учень Новий'), agree: true })).status, 400);
  // Нова картка скасовує старий пароль лише обраному учневі.
  const again = (await t('POST', `/api/classes/${cls.id}/cards`, { students: [me.body.id] })).body.cards;
  assert.equal(again.length, 1); assert.equal((await s('GET', '/api/my')).status, 401);
  assert.equal((await client()('POST', '/api/login', { login: 'bondar.s2', password: r.body.cards[1].password })).status, 401);
  assert.equal((await client()('POST', '/api/login', { login: 'bondar.s2', password: again[0].password })).status, 200);
  assert.equal((await client()('POST', '/api/login', { login: 'bondar.s', password: r.body.cards[0].password })).status, 200);
  // Учня, який зареєструвався сам, перейменувати чи отримати нові картки з чужого класу не можна.
  const self = await person('student'); await self('POST', '/api/join', { code: cls.code });
  assert.equal((await t('PATCH', `/api/classes/${cls.id}/students/${self.id}`, { name: 'Нове Ім’я' })).status, 403);
  assert.equal((await t('PATCH', `/api/classes/${cls.id}/students/${me.body.id}`, { name: 'Бондар Стефан' })).status, 200);
  assert.ok((await t('GET', `/api/classes/${cls.id}`)).body.students.some((x) => x.name === 'Бондар Стефан' && x.own && x.login === 'bondar.s2'));
  assert.equal((await t('POST', `/api/classes/${cls.id}/cards`, { students: [other.id] })).status, 404);
});
test('папки: переміщення, копія в тій самій папці, видалення папки не чіпає вправ', async () => {
  const t = await person('teacher'), o = await person('teacher'), a = await act(t), b = await act(t), alien = await act(o);
  const f = (await t('POST', '/api/folders', { name: '3 клас' })).body.id;
  assert.equal((await t('POST', '/api/folders', { name: ' 3 КЛАС ' })).status, 409); assert.equal((await o('POST', '/api/folders', { name: '3 клас' })).status, 200);
  assert.equal((await t('POST', '/api/activities/move', { ids: [a, b], folder: f })).status, 200);
  // Чужа вправа скасовує все переміщення.
  assert.equal((await t('POST', '/api/activities/move', { ids: [a, alien], folder: null })).status, 404);
  const where = async () => Object.fromEntries((await t('GET', '/api/activities')).body.map((x) => [x.id, x.folder]));
  assert.deepEqual(await where(), { [a]: f, [b]: f });
  const copy = (await t('POST', `/api/activities/${a}/copy`)).body.id, made = await act(t, { folder: f }); assert.equal((await where())[copy], f); assert.equal((await where())[made], f);
  assert.equal((await o('POST', '/api/activities/move', { ids: [alien], folder: f })).status, 404); assert.equal((await o('DELETE', `/api/folders/${f}`)).status, 404); assert.equal((await o('PATCH', `/api/folders/${f}`, { name: 'Моя' })).status, 404);
  assert.equal((await t('PATCH', `/api/folders/${f}`, { name: '3 клас' })).status, 200);
  assert.equal((await t('DELETE', `/api/folders/${f}`)).status, 200); assert.deepEqual(new Set(Object.values(await where())), new Set([null])); assert.equal(Object.keys(await where()).length, 4);
});
test('спільна бібліотека: видно лише відкрите, копія має власні файли, скарги приховують', async () => {
  const t = await person('teacher', 'Олена Коваль'), o = await person('teacher'), s = await person('student');
  const pic = await t.upload('pic', PNG), content = { questions: [{ q: 'Що на фото?', pic: `my:${pic.id}`, options: ['Ліс', 'Море'], correct: 0 }] };
  const a = await act(t, { content }), secret = await act(t, { title: 'Таємна' });
  assert.equal((await o('GET', `/api/shared/${a}/preview`)).status, 404); assert.equal(await o.file(pic.id), 404);
  assert.equal((await o('POST', `/api/activities/${a}/publish`)).status, 404);
  assert.equal((await t('POST', `/api/activities/${a}/publish`)).status, 200);
  const list = (await o('GET', '/api/shared')).body.rows; assert.deepEqual(list.map((x) => [x.id, x.author, x.mine]), [[a, 'Олена Коваль', false]]);
  const view = (await o('GET', `/api/shared/${a}/preview`)).body; assert.ok(!('answer' in view.items[0])); assert.equal((await o('GET', `/api/shared/${secret}/preview`)).status, 404);
  assert.equal(await o.file(pic.id), 200); assert.equal(await client().file(pic.id), 404); assert.equal(await s.file(pic.id), 404); assert.equal((await s('GET', '/api/shared')).status, 403); assert.equal((await client()('GET', '/api/shared')).status, 401);
  const mine = (await o('POST', `/api/shared/${a}/add`)).body.id, got = (await o('GET', `/api/activities/${mine}`)).body, own = got.content.questions[0].pic.slice(3);
  assert.notEqual(own, pic.id); assert.equal(got.content.names[`my:${own}`], 'pic');
  // Друга копія не дублює файл.
  await o('POST', `/api/shared/${a}/add`); assert.equal((await o('GET', '/api/files')).body.files.length, 1);
  assert.equal((await t('GET', '/api/activities')).body.find((x) => x.id === a).taken, 2);
  assert.equal((await t('GET', '/api/activities')).body.find((x) => x.id === mine), undefined);
  // Автор прибрав вправу й картинку, копія працює.
  await t('POST', `/api/activities/${a}/publish`, { on: false }); assert.equal(await o.file(pic.id), 404); await t('DELETE', `/api/activities/${a}`); await t('DELETE', '/api/trash'); assert.equal((await t('DELETE', `/api/files/${pic.id}`)).status, 200); assert.equal(await o.file(own), 200);
  // Чужу копію без змін і готову вправу вдруге не викласти.
  const c = await act(t, { content: quiz(['5 + 5', '10', '11']) }); await t('POST', `/api/activities/${c}/publish`);
  const copy = (await o('POST', `/api/shared/${c}/add`)).body.id; assert.equal((await o('POST', `/api/activities/${copy}/publish`)).status, 409);
  const lib = (await o('POST', '/api/library/0/add')).body.id; assert.equal((await o('POST', `/api/activities/${lib}/publish`)).status, 409);
  assert.equal((await t('POST', `/api/shared/${c}/report`, { reason: 'Х' })).status, 409);
  const third = await person('teacher'), fourth = await person('teacher'), fifth = await person('teacher');
  await o('POST', `/api/shared/${c}/report`, { reason: 'Помилки' }); await o('POST', `/api/shared/${c}/report`, { reason: 'Помилки' });
  assert.equal((await o('GET', '/api/shared')).body.total, 0); assert.equal((await fifth('GET', '/api/shared')).body.total, 1);
  for (const x of [third, fourth]) await x('POST', `/api/shared/${c}/report`, { reason: 'Помилки' });
  assert.equal((await fifth('GET', '/api/shared')).body.total, 0); assert.equal((await fifth('GET', `/api/shared/${c}/preview`)).status, 404); assert.equal((await t('GET', '/api/activities')).body.find((x) => x.id === c).hidden, true);
});

const solve = async (s, asg, answers) => { const id = (await s('POST', `/api/my/assignments/${asg}/start`)).body.id; for (const [i, v] of answers.entries()) if (v) await s('POST', `/api/my/attempts/${id}/answer`, { item: i, answer: v }); await s('POST', `/api/my/attempts/${id}/finish`); };
test('помилки з різних вправ збираються разом і зникають після двох правильних відповідей з перервою', async () => {
  const t = await person('teacher'), s = await person('student'), cls = (await t('POST', '/api/classes', { name: '5-А' })).body; await s('POST', '/api/join', { code: cls.code });
  const give = async (body, extra) => (await t('POST', '/api/assignments', { activity: await act(t, body), class: cls.id, attempts: 0, ...extra })).body.id;
  const q = await give({ content: quiz(['2 + 2', '4', '5'], ['3 + 3', '6', '7']) }), g = await give({ title: 'Столиці', type: 'gaps', content: { text: 'Столиця — [Київ], ріка — [Дніпро], море — [Чорне].' } });
  const hidden = await give({ title: 'Контрольна', content: quiz(['9 + 9', '18', '19']) }, { showAnswers: false });
  assert.deepEqual((await s('GET', '/api/my/mistakes')).body, { now: 0, later: 0, fixed: 0, next: null, topics: [] }); assert.equal((await s('GET', '/api/my/mistakes/preview')).status, 404);
  await solve(s, q, ['4', '7']); await solve(s, g, ['Дніпро', null, 'Чорне']); await solve(s, hidden, ['19']);
  assert.equal((await s('GET', '/api/my/mistakes')).body.now, 3);
  const v = (await s('GET', '/api/my/mistakes/preview')).body, text = JSON.stringify(v);
  assert.equal(v.items.length, 3); assert.ok(!text.includes('"answer"')); assert.ok(!text.includes('9 + 9')); assert.equal(new Set(v.items.slice(0, 2).map((x) => x.from)).size, 2);
  const six = v.items.find((x) => x.prompt === '3 + 3'), city = v.items.find((x) => /^Столиця/.test(x.prompt)); assert.ok(city.options.includes('Київ'));
  const say = (i, answer) => s('POST', '/api/my/mistakes/check', { item: i, answer }), left = async () => { const { now, later, fixed } = (await s('GET', '/api/my/mistakes')).body; return [now, later, fixed]; };
  const before = (await s('GET', '/api/my/stats')).body.avg;
  assert.deepEqual((await say(six.i, '7')).body, { correct: false, answer: '6' }); assert.deepEqual(await left(), [3, 0, 0]);
  assert.equal((await say(six.i, '6')).body.correct, true); assert.deepEqual(await left(), [2, 1, 0]);
  // Друга правильна відповідь одразу після першої не рахується.
  await say(six.i, '6'); assert.deepEqual(await left(), [2, 1, 0]);
  db.run('UPDATE drills SET at = at - ?', GAP + 1); db.run('UPDATE attempts SET started = started - ?, finished = finished - ?', GAP + 9e5, GAP + 9e5);
  assert.deepEqual(await left(), [3, 0, 0]); await say(six.i, '6'); assert.deepEqual(await left(), [2, 0, 1]);
  assert.equal((await s('GET', '/api/my/stats')).body.avg, before); assert.deepEqual((await t('GET', `/api/students/${s.id}`)).body.drill, { left: 2, fixed: 1 });
  // Нова спроба з тією самою помилкою починає відлік знову, а без помилок прибирає її.
  await solve(s, q, ['4', '7']); assert.deepEqual(await left(), [3, 0, 0]); await solve(s, q, ['4', '6']); assert.deepEqual(await left(), [2, 0, 0]);
  const stranger = await person('student'); assert.equal((await stranger('POST', '/api/my/mistakes/check', { item: six.i, answer: '6' })).status, 404);
  assert.equal((await say(hidden * 1000, '18')).status, 404);
});
test('кожен вид вправи дає окреме запитання, яке можна розв’язати й де не видно відповіді', () => {
  const seen = new Set();
  for (const a of LIBRARY.filter((x) => canDrill(x.type))) itemsOf(a.type, a.content).forEach((it, i) => {
    const x = drillItem(a.type, a.content, i, 5); seen.add(a.type);
    assert.ok(x.prompt && x.kind, a.type); assert.ok(!('answer' in x) && !('back' in x), a.type);
    if (x.options) { const o = x.options.map((v) => v.v ?? v); assert.ok(o.includes(it.answer), `${a.title}: ${it.answer}`); assert.ok(o.length > 1); assert.equal(new Set(o).size, o.length); } else assert.ok(x.cards || x.steps || x.ticks || x.words || ['typing', 'anagram'].includes(x.kind), a.type);
  });
  assert.ok(seen.size >= 16, [...seen].join());
});
test('ціль тижня й нагороди: три дні дають монети один раз, минуле зараховується без них, повтор нічого не множить', async () => {
  const { award, pathOf, mondayOf } = await import('../server/path.js'), { GIFT } = await import('../public/js/badges.js'), DAY = 864e5;
  assert.equal(mondayOf('2026-12-27'), '2026-12-21', 'неділя належить до тижня, що почався в понеділок'); assert.equal(mondayOf('2026-12-28'), '2026-12-28');
  const t = await person('teacher'), s = await person('student'), cls = (await t('POST', '/api/classes', { name: 'Тиждень' })).body; await s('POST', '/api/join', { code: cls.code });
  const work = async () => {
    const id = await act(t), r = await t('POST', '/api/assignments', { activity: id, class: cls.id }); assert.equal(r.status, 200, r.body.error);
    const a = (await s('GET', '/api/my')).body.assignments.find((x) => !x.best && !x.open), run = (await s('POST', `/api/my/assignments/${a.id}/start`)).body.id;
    assert.equal((await s('POST', `/api/my/attempts/${run}/answer`, { item: 0, answer: '4' })).body.correct, true);
    await s('POST', `/api/my/attempts/${run}/finish`); return { run, done: (await s('GET', `/api/my/attempts/${run}`)).body };
  };
  const one = await work();
  assert.deepEqual(one.done.badges, ['first', 'clean1']); assert.equal(one.done.gift, 0);
  const path = (await s('GET', '/api/my/path')).body;
  assert.equal(path.week.length, 7); assert.equal(path.done, 1); assert.equal(path.met, false); assert.equal(path.week.filter((d) => d.today && d.on).length, 1);
  assert.equal(path.badges.find((b) => b.id === 'works10').have, 1);
  const two = await work(), three = await work(), purse = () => db.get('SELECT coins FROM users WHERE id = ?', s.id).coins;
  // Середа о дванадцятій: понеділок, вівторок і середа цього тижня.
  const wed = Date.parse('2026-12-23T12:00:00Z'); db.run('DELETE FROM weeks WHERE user_id = ?', s.id);
  for (const [x, at] of [[one, wed - 2 * DAY], [two, wed - DAY], [three, wed]]) db.run('UPDATE attempts SET finished = ? WHERE id = ?', at, x.run);
  const before = purse(); award(db, s.id, three.run, wed); assert.equal(purse(), before + GIFT); award(db, s.id, three.run, wed); assert.equal(purse(), before + GIFT, 'удруге монет немає');
  assert.equal((await s('GET', `/api/my/attempts/${three.run}`)).body.gift, GIFT);
  const now = pathOf(db, s.id, wed); assert.equal(now.met, true); assert.equal(now.row, 1); assert.ok(now.badges.find((b) => b.id === 'week1').at);
  // Через тиждень ціль ще попереду, але тижні поспіль не згоріли; через два — лічба з нуля, нагорода лишається.
  assert.equal(pathOf(db, s.id, wed + 7 * DAY).row, 1); const later = pathOf(db, s.id, wed + 14 * DAY); assert.equal(later.row, 0); assert.ok(later.badges.find((b) => b.id === 'week1').at);
  db.run('DELETE FROM weeks WHERE user_id = ?', s.id); award(db, s.id, null, wed + 14 * DAY); assert.equal(purse(), before + GIFT, 'за минулий тиждень монет не додано'); assert.equal(db.get('SELECT COUNT(*) n FROM weeks WHERE user_id = ?', s.id).n, 1);
  assert.equal((await t('GET', '/api/my/path')).status, 403);
});
test('день рахується за годинником пристрою, а невідомий пояс не ламає запит', async () => {
  const { inRequest, dayOf } = await import('../server/lang.js'), late = Date.parse('2026-12-24T23:30:00Z');
  assert.equal(inRequest('uk', () => dayOf(late), 'Europe/Kyiv'), '2026-12-25'); assert.equal(inRequest('uk', () => dayOf(late), 'America/New_York'), '2026-12-24');
  assert.equal(inRequest('uk', () => dayOf(late), 'Марс/Олімп'), '2026-12-25'); assert.equal(inRequest('uk', () => dayOf(late), undefined), '2026-12-25');
});
test('завдання: кілька класів одразу, відкладений початок, слово вчителя й коментар до роботи', async () => {
  const t = await person('teacher'), o = await person('teacher'), s = await person('student', 'Ткач Назар'), a = await act(t);
  const one = (await t('POST', '/api/classes', { name: '5-А' })).body, two = (await t('POST', '/api/classes', { name: '5-Б' })).body, alien = (await o('POST', '/api/classes', { name: 'Чужий' })).body;
  await s('POST', '/api/join', { code: one.code });
  assert.equal((await t('POST', '/api/assignments', { activity: a, classes: [] })).status, 400);
  assert.equal((await t('POST', '/api/assignments', { activity: a, classes: [one.id, alien.id] })).status, 404);
  assert.equal((await t('GET', '/api/assignments')).body.length, 0, 'якщо один клас чужий, не задається нікому');
  const soon = Date.now() + 36e5, day = Date.now() + 864e5;
  assert.equal((await t('POST', '/api/assignments', { activity: a, classes: [one.id], opens: day, due: soon })).status, 400, 'відкрити після терміну не можна');
  const r = await t('POST', '/api/assignments', { activity: a, classes: [one.id, two.id, one.id], opens: soon, due: day, note: '  Повторіть   правило ' });
  assert.equal(r.status, 200, r.body.error); assert.equal(r.body.ids.length, 2);
  const id = r.body.id, mine = async () => (await s('GET', '/api/my')).body.assignments[0];
  let x = await mine(); assert.deepEqual([x.opens, x.note, x.comment], [soon, 'Повторіть правило', null]);
  assert.equal((await s('POST', `/api/my/assignments/${id}/start`)).status, 409, 'раніше часу почати не можна');
  assert.equal((await o('PATCH', `/api/assignments/${id}`, { opens: null })).status, 404);
  assert.equal((await t('PATCH', `/api/assignments/${id}`, { opens: null })).status, 200);
  x = await mine(); assert.deepEqual([x.opens, x.due, x.note], [null, day, 'Повторіть правило'], 'решта лишається');
  const run = (await s('POST', `/api/my/assignments/${id}/start`)).body.id;
  assert.equal((await s('GET', `/api/my/attempts/${run}`)).body.note, 'Повторіть правило');
  await s('POST', `/api/my/attempts/${run}/answer`, { item: 0, answer: '4' }); await s('POST', `/api/my/attempts/${run}/finish`);
  const say = (c, uid, text) => c('PUT', `/api/assignments/${id}/comments/${uid}`, { text });
  assert.equal((await say(o, s.id, 'чуже')).status, 404); assert.equal((await say(t, o.id, 'не учень')).status, 404); assert.equal((await say(s, s.id, 'сам собі')).status, 403);
  assert.equal((await say(t, s.id, 'я'.repeat(501))).status, 400);
  assert.equal((await say(t, s.id, 'Чудова робота!')).status, 200);
  const row = async () => (await t('GET', `/api/assignments/${id}`)).body.students[0];
  assert.deepEqual([(await row()).comment, (await row()).read], ['Чудова робота!', false]);
  x = await mine(); assert.deepEqual([x.comment, x.fresh], ['Чудова робота!', 1]); assert.equal((await mine()).fresh, 1, 'лишається новим, доки не прочитано');
  await s('POST', '/api/my/comments/seen'); assert.equal((await mine()).fresh, 0);
  assert.equal((await row()).read, true);
  assert.equal((await s('GET', `/api/my/attempts/${run}`)).body.comment.text, 'Чудова робота!');
  assert.equal((await t('GET', `/api/students/${s.id}/month`)).body.said[0].text, 'Чудова робота!');
  await say(t, s.id, ''); assert.equal((await row()).comment, null);
});
test('добірка: ім’я один раз, наступна вправа, найкращий результат, таблиця вчителеві, чужим закрито', async () => {
  const t = await person('teacher'), other = await person('teacher'), g = client(), f = (await t('POST', '/api/folders', { name: 'Повторення' })).body;
  assert.equal((await t('POST', `/api/folders/${f.id}/share`, { on: true })).status, 400, 'порожню папку не відкрити');
  const a = await act(t, { title: 'Перша', folder: f.id }), b = await act(t, { title: 'Друга', folder: f.id }), out = await act(t, { title: 'Поза папкою' });
  const id = (x) => x.id ?? x;
  assert.equal((await other('POST', `/api/folders/${f.id}/share`, { on: true })).status, 404);
  const s = (await t('POST', `/api/folders/${f.id}/share`, { on: true, order: [id(b), id(a)] })).body;
  assert.match(s.code, /^[A-Z2-9]{8}$/); assert.deepEqual(s.items.map((x) => x.title), ['Друга', 'Перша']);
  assert.equal((await t('POST', `/api/folders/${f.id}/share`, { on: true })).body.code, s.code, 'код не змінюється');
  const at = `/api/kit/${s.code}`; let k = (await g('GET', at)).body;
  assert.deepEqual([k.title, k.name, k.items.length], ['Повторення', null, 2]); assert.ok(!JSON.stringify(k).includes('correct'));
  assert.equal((await g('POST', `${at}/start`, { activity: id(a), name: ' ' })).status, 400); assert.equal((await g('POST', `${at}/start`, { activity: id(out), name: 'Лісова Анна' })).status, 404);
  const r = (await g('POST', `${at}/start`, { activity: id(b), name: 'Лісова Анна' })).body;
  assert.equal((await g('POST', `${at}/start`, { activity: id(b), visit: r.visit })).body.token, r.token, 'розпочате продовжується');
  const play = async (token, answer) => { await g('POST', `/api/run/${token}/answer`, { item: 0, answer }); await g('POST', `/api/run/${token}/finish`); return (await g('GET', `/api/run/${token}`)).body; };
  const right = '4', wrong = '5', first = await play(r.token, wrong);
  assert.deepEqual([first.kit.done, first.kit.total, first.kit.next.title], [1, 2, 'Перша']);
  const again = (await g('POST', `${at}/start`, { activity: id(b), visit: r.visit })).body; await play(again.token, right);
  k = (await g('GET', `${at}?visit=${r.visit}`)).body; assert.equal(k.name, 'Лісова Анна'); assert.equal(k.items[0].mine.score, 1, 'рахується найкраще'); assert.equal(k.items[1].mine, null);
  const last = (await g('POST', `${at}/start`, { activity: id(a), visit: r.visit })).body; assert.equal((await play(last.token, right)).kit.next, null);
  const table = (await t('GET', `/api/folders/${f.id}/runs`)).body; assert.equal(table.rows.length, 1); assert.deepEqual([table.rows[0].name, table.rows[0].done], ['Лісова Анна', 2]);
  assert.equal((await other('GET', `/api/folders/${f.id}/runs`)).status, 404); assert.equal((await g('GET', `/api/folders/${f.id}/runs`)).status, 401);
  const pic = await t.upload('bg', PNG); await t('PUT', `/api/activities/${id(a)}`, { title: 'Перша', subject: 'Математика', type: 'quiz', content: quiz(['2 + 2', '4', '5']), look: { bg: `my:${pic.id}` } });
  assert.equal(await g.file(pic.id), 200, 'свій фон видно за посиланням на добірку');
  await t('POST', `/api/folders/${f.id}/share`, { on: false }); assert.equal((await g('GET', at)).status, 404); assert.equal(await g.file(pic.id), 404);
});
test('вправу, відкриту у двох вкладках, друга вкладка не затирає мовчки', async () => {
  const t = await person('teacher'), x = await act(t, { title: 'Перша' }), id = x.id ?? x, was = (await t('GET', `/api/activities/${id}`)).body;
  const put = (title, seen) => t('PUT', `/api/activities/${id}`, { title, subject: was.subject, type: was.type, content: was.content, look: was.look, seen });
  await new Promise((ok) => setTimeout(ok, 5)); assert.equal((await put('З дому', was.updated)).status, 200);
  const late = await put('Зі школи', was.updated); assert.equal(late.status, 409); assert.match(late.body.error, /іншій вкладці/); assert.equal((await t('GET', `/api/activities/${id}`)).body.title, 'З дому');
  assert.equal((await put('Зі школи', null)).status, 200, 'учитель погодився замінити'); assert.equal((await t('GET', `/api/activities/${id}`)).body.title, 'Зі школи');
});
test('папку можна задати класу за один раз: кожна вправа стає окремим завданням', async () => {
  const t = await person('teacher'), s = await person('student'), other = await person('teacher'), c = (await t('POST', '/api/classes', { name: '4-Б' })).body, c2 = (await t('POST', '/api/classes', { name: '4-В' })).body;
  const ids = []; for (const title of ['А', 'Б', 'В']) { const x = await act(t, { title }); ids.push(x.id ?? x); }
  const cls = (await t('GET', `/api/classes/${c.id}`)).body; await s('POST', '/api/my/classes', { code: cls.code });
  const r = await t('POST', '/api/assignments', { activities: ids, classes: [c.id, c2.id], attempts: 1 }); assert.equal(r.status, 200, r.body.error); assert.equal(r.body.ids.length, 6);
  assert.deepEqual((await t('GET', '/api/assignments')).body.length, 6);
  assert.equal((await t('POST', '/api/assignments', { activities: [], classes: [c.id] })).status, 400);
  assert.equal((await other('POST', '/api/assignments', { activities: ids, classes: [c.id] })).status, 404);
});

test('найважчі пункти: рахує база, пропущені всіма пункти теж потрапляють до списку', async () => {
  const { openDb } = await import('../server/db.js'), { overview } = await import('../server/stats.js'), db = openDb(':memory:');
  const user = (role, n) => db.insert('INSERT INTO users (role,name,login,pass,created) VALUES (?,?,?,?,?)', role, n, n, 'x', 1), t = user('teacher', 'вчитель');
  const c = db.insert('INSERT INTO classes (teacher_id,name,code,created) VALUES (?,?,?,?)', t, '5-А', 'AAAAAA', 1), content = JSON.stringify({ questions: ['а', 'б', 'в', 'г'].map((q) => ({ q, options: ['так', 'ні'], correct: 0 })) });
  const a = db.insert('INSERT INTO activities (title,subject,type,content,teacher_id,updated) VALUES (?,?,?,?,?,?)', 'Проба', 'Математика', 'quiz', content, t, 1);
  const asg = db.insert('INSERT INTO assignments (class_id,activity_id,title,subject,type,content,due,max_attempts,time_limit,show_answers,created) VALUES (?,?,?,?,?,?,?,?,?,?,?)', c, a, 'Проба', 'Математика', 'quiz', content, null, 3, null, 1, 1);
  // Пункт 0 — усі правильно, 1 — двоє з трьох помилилися, 2 — усі пропустили, 3 — помилився один. Друга спроба не враховується.
  for (const [k, marks] of [[1, 0, null, 1], [1, 0, null, 1], [1, 1, null, 0]].entries()) {
    const u = user('student', `учень${k}`); db.run('INSERT INTO members VALUES (?,?,?)', c, u, 1);
    for (const m of [marks, [1, 1, 1, 1]]) { const at = db.insert('INSERT INTO attempts (assignment_id,user_id,started,finished,score,max) VALUES (?,?,?,?,?,?)', asg, u, 1, Date.now() - 1000, m.filter(Boolean).length, 4); m.forEach((ok, i) => ok !== null && db.run('INSERT INTO answers VALUES (?,?,?,?)', at, i, ok ? 'так' : 'ні', ok)); }
  }
  const { hardest } = overview(db, t, null, 0);
  assert.deepEqual(hardest.map((x) => [x.prompt, x.correct, x.total, x.skipped]), [['в', 0, 3, 3], ['б', 1, 3, 0]]);
  assert.deepEqual(hardest[1].topWrong, { answer: 'ні', count: 2 });
  db.close();
});

test('хто в чому помилився: відповіді з найкращої спроби, лише для свого вчителя', async () => {
  const [t, other] = [await person('teacher'), await person('teacher')], a = await person('student'), b = await person('student'), out = await person('student');
  const cls = (await t('POST', '/api/classes', { name: '6-Т' })).body;
  for (const s of [a, b]) await s('POST', '/api/join', { code: cls.code });
  const id0 = await act(t, { title: 'Столиці', type: 'typing', content: { pairs: [{ a: 'Париж', b: 'Франція' }, { a: 'Рим', b: 'Італія' }] } });
  await t('POST', '/api/assignments', { activity: id0, class: cls.id, attempts: 0 });
  const id = (await t('GET', '/api/assignments')).body[0].id;
  assert.deepEqual((await t('GET', `/api/assignments/${id}/answers`)).body, []);
  await solve(a, id, ['Ліон', 'Рим']); await solve(a, id, ['Париж', 'Рим']); await solve(b, id, ['Ніцца']);
  const [g] = (await t('GET', `/api/assignments/${id}/answers`)).body, of = (s) => g.students.find((x) => x.id === s.id).answers;
  assert.equal(g.level, null); assert.deepEqual(g.items.map((i) => i.answer), ['Париж', 'Рим']);
  assert.deepEqual(of(a), [[true, 'Париж'], [true, 'Рим']]);
  assert.deepEqual(of(b), [[false, 'Ніцца'], null]);
  assert.equal((await other('GET', `/api/assignments/${id}/answers`)).status, 404);
  assert.equal((await out('GET', `/api/assignments/${id}/answers`)).status, 403);
});

test('вправа з найважчих запитань класу', async () => {
  const t = await person('teacher'), cls = (await t('POST', '/api/classes', { name: '7-Т' })).body, kids = [await person('student'), await person('student')];
  for (const s of kids) await s('POST', '/api/join', { code: cls.code });
  const give = async (body) => (await t('POST', '/api/assignments', { activity: await act(t, body), class: cls.id })).body.id, view = async (id) => (await t('GET', `/api/assignments/${id}`)).body;
  const q = await give({ title: 'Дії', content: quiz(['2 + 2', '4', '5'], ['3 + 3', '6', '7'], ['4 + 4', '8', '9']) });
  assert.equal((await view(q)).hard, 0); assert.equal((await t('POST', `/api/assignments/${q}/hard`, {})).status, 400);
  await solve(kids[0], q, ['4', '7', '8']); await solve(kids[1], q, ['4', '7', '9']);
  assert.equal((await view(q)).hard, 2);
  const made = (await t('GET', `/api/activities/${(await t('POST', `/api/assignments/${q}/hard`, {})).body.id}`)).body;
  assert.equal(made.title, 'Повторення: Дії'); assert.deepEqual(made.content.questions.map((x) => x.q), ['3 + 3', '4 + 4']);
  // Для пар одного важкого пункту замало, тож додається наступний; пропуски в тексті поділити не можна.
  const pairs = await give({ type: 'typing', content: { pairs: [{ a: 'cat', b: 'кіт' }, { a: 'dog', b: 'пес' }, { a: 'fox', b: 'лис' }] } });
  for (const s of kids) await solve(s, pairs, ['cat', 'dog', 'no']);
  const two = (await t('GET', `/api/activities/${(await t('POST', `/api/assignments/${pairs}/hard`, {})).body.id}`)).body;
  assert.deepEqual(two.content.pairs.map((p) => p.a), ['cat', 'fox']);
  const text = await give({ type: 'gaps', content: { text: 'Столиця — [Київ]. Річка — [Дніпро].' } });
  for (const s of kids) await solve(s, text, ['ні', 'ні']);
  assert.equal((await view(text)).hard, 0);
  assert.equal((await (await person('teacher'))('POST', `/api/assignments/${q}/hard`, {})).status, 404);
});
test('порядок запитань: у кожного учня свій, оцінювання за номером запитання', async () => {
  const t = await person('teacher'), pupils = [], cls = (await t('POST', '/api/classes', { name: '7-П' })).body;
  for (let i = 0; i < 6; i++) { const s = await person('student'); await s('POST', '/api/join', { code: cls.code }); pupils.push(s); }
  const content = quiz(...Array.from({ length: 9 }, (_, i) => [`Запитання ${i}`, `так ${i}`, 'ні'])), plain = [0, 1, 2, 3, 4, 5, 6, 7, 8], give = async (order) => {
    const activity = await act(t, { title: `Порядок ${order}`, content, look: { order } });
    await t('POST', '/api/assignments', { activity, class: cls.id, attempts: 0 }); return (await t('GET', '/api/assignments')).body.find((x) => x.title === `Порядок ${order}`).id;
  };
  const seen = async (id) => { const out = []; for (const s of pupils) out.push((await s('GET', `/api/my/attempts/${(await s('POST', `/api/my/assignments/${id}/start`)).body.id}`)).body); return out; };
  const mixed = await give('mix'), views = await seen(mixed), orders = views.map((v) => v.items.map((x) => x.i));
  for (const [k, o] of orders.entries()) { assert.deepEqual([...o].sort((a, b) => a - b), plain); assert.deepEqual(views[k].items.map((x) => x.prompt), o.map((i) => `Запитання ${i}`)); }
  assert.ok(new Set(orders.map(String)).size > 3);
  assert.deepEqual((await seen(mixed)).map((v) => v.items.map((x) => x.i)), orders, 'після оновлення сторінки порядок той самий');
  const paper = (await t('GET', `/api/activities/${(await t('GET', '/api/activities')).body[0].id}/print`)).body, second = paper.second.items.map((x) => x.i);
  assert.notDeepEqual(second, plain); assert.deepEqual([...second].sort((a, b) => a - b), plain); assert.ok(paper.second.items.every((x) => x.prompt === `Запитання ${x.i}`));
  for (const v of await seen(await give('same'))) assert.deepEqual(v.items.map((x) => x.i), plain);
  await solve(pupils[0], mixed, plain.map((i) => `так ${i}`));
  assert.equal((await t('GET', `/api/assignments/${mixed}/answers`)).body[0].students[0].answers.every(([ok]) => ok), true);
});

test('журнал за період: лише завдання цього часу, середня теж за них', async () => {
  const t = await person('teacher'), s = await person('student'), cls = (await t('POST', '/api/classes', { name: '6-Б' })).body, a = await act(t); await s('POST', '/api/join', { code: cls.code });
  const day = (y, m, d) => new Date(y, m - 1, d).getTime(), ids = [];
  for (const [at, answer] of [[day(2026, 10, 5), '4'], [day(2027, 2, 10), '5']]) {
    const id = (await t('POST', '/api/assignments', { activity: a.id ?? a, class: cls.id })).body.id, p = (await s('POST', `/api/my/assignments/${id}/start`)).body.id;
    await s('POST', `/api/my/attempts/${p}/answer`, { item: 0, answer }); await s('POST', `/api/my/attempts/${p}/finish`); db.run('UPDATE assignments SET created = ? WHERE id = ?', at, id); ids.push(id);
  }
  const { spanOf, spanQuery } = await import('../public/js/terms.js'), now = new Date(2027, 2, 1), see = async (k) => { const [from, to] = spanOf(k, now), r = (await t('GET', `/api/classes/${cls.id}?${from === null ? '' : `from=${from}`}&${to === null ? '' : `to=${to}`}`)).body; return [r.all, r.assignments.map((x) => x.id), r.students[0].grades.length, r.students[0].avg]; };
  assert.deepEqual(await see('all'), [2, ids, 2, 6.5]); assert.deepEqual(await see('year'), [2, ids, 2, 6.5]);
  assert.deepEqual(await see('one'), [2, [ids[0]], 1, 12]); assert.deepEqual(await see('two'), [2, [ids[1]], 1, 1]); assert.deepEqual(await see('month'), [2, [ids[1]], 1, 1]);
  assert.deepEqual(spanOf('one', new Date(2026, 8, 1)), spanOf('one', now)); assert.equal(spanQuery('all'), '');
});

test('готову вправу можна надрукувати одразу з бібліотеки, але лише вчителеві: на аркуші є відповіді', async () => {
  const t = await person('teacher'), s = await person('student'), r = await t('GET', '/api/library/76/print');
  assert.equal(r.status, 200); assert.ok(r.body.items.every((x) => x.answer)); assert.ok(r.body.second); assert.equal(r.body.view.items.length, r.body.items.length);
  assert.equal((await s('GET', '/api/library/76/print')).status, 403); assert.equal((await client()('GET', '/api/library/76/print')).status, 401); assert.equal((await t('GET', '/api/library/99999/print')).status, 404);
  assert.equal((await fetch(`${base}/library/76/print`)).status, 200);
  // Дошкільний аркуш друкують і батьки без кабінету. Сторінка друку не потрібна пошуковикам.
  const kid = (await client()('GET', '/api/library/0/print')).body; assert.ok(kid.view.items.length && kid.items.every((x) => x.answer)); assert.equal((await s('GET', '/api/library/0/print')).status, 200);
  // Зошит для дошкільняти – відкрита сторінка, яку знаходять через пошук.
  const book = await fetch(`${base}/worksheets`); assert.equal(book.status, 200); const html = await book.text(); assert.match(html, /<title>Робочі аркуші з картинками/); assert.doesNotMatch(html, /noindex/);
  assert.match(await (await fetch(`${base}/sitemap.xml`)).text(), /\/worksheets/);
  const page = await fetch(`${base}/try/0/print`); assert.equal(page.status, 200); assert.match(await page.text(), /name="robots" content="noindex"/);
});

test('папку можна надрукувати робочим зошитом: у заданому порядку й лише свою', async () => {
  const t = await person('teacher'), other = await person('teacher'), s = await person('student');
  const f = (await t('POST', '/api/folders', { name: 'Готуємось до школи' })).body.id, ids = [];
  assert.deepEqual((await t('GET', `/api/folders/${f}/print`)).body, { name: 'Готуємось до школи', list: [] });
  for (const k of [0, 3, 76]) ids.push((await t('POST', `/api/library/${k}/add`, {})).body.id);
  await t('POST', '/api/activities/move', { ids, folder: f });
  const r = await t('GET', `/api/folders/${f}/print`); assert.equal(r.status, 200); assert.equal(r.body.list.length, 3);
  assert.ok(r.body.list.every((x) => x.title && x.view.items.length && x.items.every((i) => i.answer) && x.share === null));
  assert.equal((await other('GET', `/api/folders/${f}/print`)).status, 404); assert.equal((await s('GET', `/api/folders/${f}/print`)).status, 403);
  assert.equal((await fetch(`${base}/folders/${f}/print`)).status, 200);
});

test('чернетка вправи повертає той самий вміст', async () => {
  const kept = new Map(); globalThis.localStorage ??= { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v), removeItem: (k) => kept.delete(k) };
  const { draftOf, rowsOf } = await import('../public/js/draft.js'), d = draftOf(7, null);
  assert.equal(rowsOf(['так', 'авжеж']), 'так\nавжеж'); assert.equal(rowsOf(rowsOf(['так', 'авжеж'])), 'так\nавжеж', 'у чернетці варіанти вже записані текстом'); assert.equal(rowsOf(undefined), '');
  assert.equal(d.read(), null); d.keep({ title: 'Проба', levels: { base: { phrases: [{ q: '', text: 'Мама мила раму', also: 'Раму мила мама' }] } } });
  assert.equal(d.read().levels.base.phrases[0].also, 'Раму мила мама'); assert.equal(draftOf(8, null).read(), null, 'чернетка іншого вчителя не видна'); d.drop(); assert.equal(d.read(), null);
});
test('вхід скінчився посеред роботи: сторінка про це дізнається, а хибний пароль за це не вважається', async () => {
  const { api } = await import('../public/js/ui.js'), was = { window: globalThis.window, fetch: globalThis.fetch }; const heard = [];
  let status = 401; globalThis.window = { dispatchEvent: (e) => heard.push(e.type) }; globalThis.fetch = async () => new Response('{"error":"ні"}', { status });
  try {
    await assert.rejects(api('POST', '/my/attempts/5/answer', {}), { status: 401 }); assert.deepEqual(heard, ['klitynka-out']);
    await assert.rejects(api('POST', '/login', {}), { status: 401 }); assert.equal(heard.length, 1);
    status = 403; await assert.rejects(api('GET', '/classes'), { status: 403 }); assert.equal(heard.length, 2, 'у сусідній вкладці міг увійти інший');
    status = 404; await assert.rejects(api('GET', '/classes/5'), { status: 404 }); assert.equal(heard.length, 2);
  } finally { Object.assign(globalThis, was); if (!was.window) delete globalThis.window; }
});
