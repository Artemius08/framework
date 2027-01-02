import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { mkdtempSync, rmSync, existsSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDb } from '../server/db.js';
import { createApp } from '../server/app.js';
import { cleanContent, itemsOf, viewOf, hintFor } from '../server/content.js';
import { crossword } from '../server/grids.js';
import { LIBRARY } from '../server/library.js';
import { canLive, liveView } from '../server/live.js';
import { levelOf } from '../public/js/levels.js';
import { textPic } from '../public/js/pics.js';
import { cleanLook, PICKS, GAMES, HEROES } from '../public/js/looks.js';
import { CHARS } from '../public/js/heroes.js';

const server = createApp(openDb(':memory:'), { grace: 400 });
await new Promise((r) => server.listen(0, r));
const base = `http://localhost:${server.address().port}`;
test.after(() => { server.closeAllConnections(); server.close(); });

function client() {
  let cookie = '';
  const call = (method, path, body) => fetch(base + path, { method, headers: { cookie, ...(method !== 'GET' && { 'Content-Type': 'application/json' }) }, body: method === 'GET' ? undefined : JSON.stringify(body ?? {}) });
  const c = async (...a) => { const r = await call(...a), set = r.headers.get('set-cookie'); if (set) cookie = set.split(';')[0]; return { status: r.status, body: await r.json() }; };
  c.raw = call;
  c.put = async (kind, bytes) => (await fetch(`${base}/api/files?kind=${kind}&name=a.png`, { method: 'POST', headers: { cookie, 'Content-Type': 'application/octet-stream' }, body: bytes })).json();
  return c;
}
let n = 0;
async function person(role) { const c = client(); assert.equal((await c('POST', '/api/register', { role, name: `Ім’я ${++n}`, login: `p${role}${n}`, password: 'secret-1', agree: true })).status, 200); return c; }
const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(200, 7)]);
const Q = { questions: [{ q: '2+2', options: ['4', '5', '6'], correct: 0, hint: 'Парне', why: 'Бо два і два' }, { q: '3+3', options: ['7', '6', '8'], correct: 1 }] };
const make = async (t, over = {}) => (await t('POST', '/api/activities', { title: 'Гра', subject: 'Математика', type: 'quiz', content: Q, ...over })).body.id;

/** Читає потік подій: next() чекає на стан, що підходить. */
async function listen(c, path) {
  const r = await c.raw('GET', path);
  assert.equal(r.status, 200);
  const it = r.body.pipeThrough(new TextDecoderStream())[Symbol.asyncIterator]();
  let buf = '';
  return { async next(ok) { for (;;) { const i = buf.indexOf('\n\n'); if (i >= 0) { const m = buf.slice(0, i); buf = buf.slice(i + 2); if (m.startsWith('data: ')) { const v = JSON.parse(m.slice(6)); if (ok(v)) return v; } continue; } const { value, done } = await it.next(); if (done) throw new Error('потік закрито'); buf += value; } }, close: () => it.return() };
}

test('усі готові вправи коректні, а учневі не видно відповідей', () => {
  for (const a of LIBRARY) {
    const c = cleanContent(a.type, a.content), v = viewOf(a.type, c, 5);
    assert.ok(v.items.length, a.title);
    assert.ok(itemsOf(a.type, c).every((x) => x.answer !== undefined), a.title);
    for (const x of v.items) assert.ok(!('answer' in x) && !('why' in x) && !('hint' in x), a.title);
  }
});

test('рівні складності: кожна готова вправа справді змінюється й лишається правильною', () => {
  const same = [];
  for (const a of LIBRARY) for (const level of ['easy', 'hard']) {
    const base = cleanContent(a.type, a.content), { content, notes } = levelOf(a.type, base, level, false), c = cleanContent(a.type, content), v = viewOf(a.type, c, 5);
    assert.ok(v.items.length && (notes.length || a.type === 'twins'), `${a.title}: ${level}`);
    if (JSON.stringify(c) === JSON.stringify(base)) same.push(`${a.type} ${level}`);
  }
  assert.deepEqual([...new Set(same)].filter((x) => x !== 'twins hard'), []);
});

test('свої відповіді: слово, літера чи цифра замість картинки', () => {
  const c = cleanContent('shadow', { shadows: ['🐱', textPic('Мій кіт'), textPic('7')] }), v = viewOf('shadow', c, 3);
  assert.deepEqual(itemsOf('shadow', c).map((x) => x.answer), ['🐱', textPic('Мій кіт'), textPic('7')]);
  assert.ok(v.items.every((x) => x.options.length === 3));
  const l = cleanContent('letter', { words: ['🐱', { word: 'Шко', right: 'Ш', wrong: ['С', 'Щ'] }] }), w = viewOf('letter', l, 3).items[1];
  assert.deepEqual(w.options.map((o) => o.text).sort(), ['С', 'Ш', 'Щ'].sort());
  assert.throws(() => cleanContent('shadow', { shadows: ['🐱', '🐶', 'txt:<b> x'] }));
});

test('у вправі одна гра: спосіб відповідати вимикає сюжет, герої лише персонажі', () => {
  for (const pick of Object.keys(PICKS).filter((k) => k !== 'cards')) assert.equal(cleanLook({ pick, game: 'race', hero: 'fox' }, true).game, 'none', pick);
  for (const game of Object.keys(GAMES)) assert.equal(cleanLook({ pick: 'cards', game }, true).game, game);
  for (const old of ['train', 'boat', 'rocket']) assert.equal(cleanLook({ hero: old, pick: 'cards', game: 'quest' }, true).hero, 'local');
  assert.deepEqual(Object.keys(HEROES).filter((k) => !['local', 'none'].includes(k)), Object.keys(CHARS));
});

test('приклади рівнів у «Тренуванні» й мініатюра для кожного шаблону', async () => {
  const c = client(), i = LIBRARY.findIndex((a) => a.type === 'maze'), at = async (l) => (await c('GET', `/api/library/${i}/preview?level=${l}`));
  for (const l of ['easy', 'hard']) assert.equal((await at(l)).status, 200);
  for (const type of new Set(LIBRARY.map((a) => a.type))) assert.ok(existsSync(new URL(`../public/tpl/${type}.webp`, import.meta.url)), type);
  const r = await fetch(`${base}/tpl/quiz.webp`); assert.equal(r.status, 200); assert.equal(r.headers.get('content-type'), 'image/webp'); await r.arrayBuffer();
});

test('кросворд, пошук слів і підписи: сітка містить слова, помилки вчителя помічено', () => {
  for (let seed = 0; seed < 60; seed++) {
    const words = ['київ', 'львів', 'одеса', 'полтава'], v = viewOf('wordsearch', cleanContent('wordsearch', { find: words }), seed);
    const size = v.size, rows = Array.from({ length: size }, (_, y) => [...v.grid.slice(y * size, y * size + size)]);
    for (const w of words) {
      const found = rows.some((r, y) => r.some((_, x) => [[1, 0], [0, 1], [1, 1]].some(([dx, dy]) => [...w].every((ch, k) => y + dy * k < size && rows[y + dy * k][x + dx * k] === ch))));
      assert.ok(found, `${w} є в сітці, seed ${seed}`);
    }
  }
  assert.throws(() => cleanContent('labels', { pic: '🏠', marks: [{ x: 500, y: 1, name: 'дах' }, { x: 1, y: 1, name: 'димар' }] }));
  assert.throws(() => cleanContent('crossword', { pairs: [{ a: 'а', b: 'щось' }, { a: 'кит', b: 'щось' }, { a: 'тік', b: 'щось' }] }));
});

test('кросворд: слова лише перетинаються, а сітка не ширша, ніж видно на телефоні', () => {
  const words = 'перпендикуляр географія материк річка гора вулкан океан пустеля клімат рівнина острів півострів течія водоспад долина гирло притока екватор меридіан паралель'.split(' ');
  for (let n = 2; n <= words.length; n++) {
    const set = words.slice(0, n), g = crossword(set), at = new Map(), runs = [];
    g.places.forEach((p, i) => [...set[i]].forEach((ch, k) => {
      const id = `${p.x + (p.down ? 0 : k)},${p.y + (p.down ? k : 0)}`;
      assert.equal(at.get(id) ?? ch, ch, `${n} слів: у клітинці ${id} дві різні літери`); at.set(id, ch);
    }));
    // Кожні дві сусідні літери мають належати слову, інакше в сітці читалося б зайве.
    for (const [lines, size, key] of [[g.h, g.w, (a, b) => `${b},${a}`], [g.w, g.h, (a, b) => `${a},${b}`]]) for (let a = 0; a < lines; a++) runs.push(...Array.from({ length: size }, (_, b) => at.get(key(a, b)) ?? ' ').join('').split(/ +/).filter((r) => r.length > 1));
    assert.deepEqual(runs.sort(), [...set].sort(), `${n} слів`);
    assert.ok(g.w <= 15 && g.h <= 24, `${n} слів: сітка ${g.w}×${g.h}`);
  }
});

test('підказка вчителя або мінус неправильний варіант, але ніколи не відповідь', () => {
  const c = cleanContent('quiz', Q);
  assert.deepEqual(hintFor('quiz', c, 0, ['4', '5', '6']), { text: 'Парне', own: true });
  for (let i = 0; i < 30; i++) { const { drop } = hintFor('quiz', c, 1, ['7', '6', '8']); assert.ok([drop].flat().length && ![drop].flat().includes('6')); }
});

test('за посиланням: гість проходить без реєстрації, учитель бачить результат, доступ можна закрити', async () => {
  const t = await person('teacher'), other = await person('teacher'), g = client(), id = await make(t);
  assert.equal((await other('POST', `/api/activities/${id}/share`)).status, 404);
  const { share } = (await t('POST', `/api/activities/${id}/share`)).body;
  assert.equal((await t('POST', `/api/activities/${id}/share`)).body.share, share, 'посилання постійне');
  assert.equal((await g('GET', `/api/share/${share}`)).body.items, 2);
  assert.equal((await g('POST', `/api/share/${share}/start`, { name: '  ' })).status, 400);
  const { token } = (await g('POST', `/api/share/${share}/start`, { name: 'Оля' })).body;
  const open = await g('GET', `/api/run/${token}`);
  assert.equal(open.body.state, 'open'); assert.ok(!JSON.stringify(open.body).includes('Бо два'));
  const a = (await g('POST', `/api/run/${token}/answer`, { item: 0, answer: '5' })).body;
  assert.deepEqual([a.correct, a.answer, a.why], [false, '4', 'Бо два і два']);
  assert.equal((await g('POST', `/api/run/${token}/answer`, { item: 0, answer: '4' })).body.correct, false, 'відповідь не можна змінити');
  await g('POST', `/api/run/${token}/answer`, { item: 1, answer: '6' });
  await g('POST', `/api/run/${token}/finish`);
  assert.equal((await g('POST', `/api/run/${token}/answer`, { item: 1, answer: '7' })).status, 409);
  const done = (await g('GET', `/api/run/${token}`)).body;
  assert.deepEqual([done.state, done.score, done.max, done.grade], ['done', 1, 2, 6]);
  const { runs } = (await t('GET', `/api/activities/${id}/runs`)).body;
  assert.deepEqual([runs.length, runs[0].name, runs[0].wrong.length], [1, 'Оля', 1]);
  assert.equal((await other('GET', `/api/activities/${id}/runs`)).status, 404);
  await t('POST', `/api/activities/${id}/share`, { on: false });
  assert.equal((await g('GET', `/api/share/${share}`)).status, 404);
  await t('DELETE', `/api/activities/${id}/runs/${token}`);
  assert.equal((await g('GET', `/api/run/${token}`)).status, 404);
});

test('своя картинка: гостю видно лише в спільній вправі, використану не видалити', async () => {
  const t = await person('teacher'), other = await person('teacher'), g = client(), { id: pic } = await t.put('pic', png);
  const content = { questions: [{ q: 'Що це?', pic: `my:${pic}`, options: ['Кіт', 'Пес'], correct: 0 }] };
  assert.equal((await other('POST', '/api/activities', { title: 'Чуже', subject: 'х', type: 'quiz', content })).status, 400);
  const id = await make(t, { content }), file = async (c) => (await c.raw('GET', `/api/files/${pic}`)).status;
  assert.deepEqual([await file(t), await file(g), await file(other)], [200, 404, 404]);
  await t('POST', `/api/activities/${id}/share`);
  assert.equal(await file(g), 200);
  await t('POST', `/api/activities/${id}/share`, { on: false });
  assert.equal(await file(g), 404);
  assert.equal((await t('DELETE', `/api/files/${pic}`)).status, 409);
  // Доки вправа в кошику, картинка ще може знадобитися.
  await t('DELETE', `/api/activities/${id}`); assert.equal((await t('DELETE', `/api/files/${pic}`)).status, 409);
  await t('DELETE', '/api/trash'); assert.equal((await t('DELETE', `/api/files/${pic}`)).status, 200);
});

test('жива гра: код, відповіді з телефонів, бали за швидкість, п’єдестал', async () => {
  const t = await person('teacher'), other = await person('teacher'), a = client(), b = client(), id = await make(t);
  const bad = await make(t, { type: 'wordsearch', content: { find: ['сонце', 'місяць', 'зоря'] } });
  assert.equal((await t('POST', '/api/live', { activity: bad, seconds: 20 })).status, 400); assert.equal((await t('POST', '/api/live', { activity: id, seconds: 20, limit: 7 })).status, 400);
  const { code } = (await t('POST', '/api/live', { activity: id, seconds: 20 })).body;
  assert.match(code, /^\d{6}$/); assert.equal((await t('GET', '/api/live')).body, null, 'без учнів повертатися нема до чого');
  assert.equal((await t('POST', `/api/live/${code}/next`)).status, 409, 'без учнів не почати');
  assert.equal((await a('POST', '/api/live/join', { code: '000000', name: 'Х' })).status, 404);
  const ta = (await a('POST', '/api/live/join', { code: `${code.slice(0, 3)} ${code.slice(3)}`, name: 'Марко' })).body.token;
  assert.equal((await b('POST', '/api/live/join', { code, name: 'марко' })).status, 409);
  const tb = (await b('POST', '/api/live/join', { code, name: 'Софія' })).body.token;
  assert.deepEqual((await t('GET', '/api/live')).body, { code, title: 'Гра' }); assert.equal((await other('GET', '/api/live')).body, null);
  assert.equal((await other.raw('GET', `/api/live/${code}/host`)).status, 404);
  const host = await listen(t, `/api/live/${code}/host`), pa = await listen(a, `/api/live/play/${ta}`), pb = await listen(b, `/api/live/play/${tb}`);
  await host.next((v) => v.players.length === 2 && v.players.every((p) => p.on));
  assert.equal((await other('POST', `/api/live/${code}/next`)).status, 404);
  for (const right of ['4', '6']) {
    await t('POST', `/api/live/${code}/next`);
    const ask = await pa.next((v) => v.phase === 'ask');
    assert.ok(!('answer' in ask) && !('why' in ask), 'відповідь не видно до розкриття');
    assert.equal((await a('POST', `/api/live/play/${ta}`, { answer: 'вигадка' })).status, 400);
    await a('POST', `/api/live/play/${ta}`, { answer: right });
    await b('POST', `/api/live/play/${tb}`, { answer: ask.question.options.find((o) => o.v !== right).v });
    const rev = await host.next((v) => v.phase === 'reveal');
    assert.equal(rev.answer, right); assert.equal(rev.votes[right], 1);
    assert.equal((await a('POST', `/api/live/play/${ta}`, { answer: right })).status, 409);
    assert.equal((await pb.next((v) => v.phase === 'reveal')).correct, false);
  }
  await t('POST', `/api/live/${code}/next`);
  const end = await host.next((v) => v.phase === 'end');
  assert.equal(end.players[0].name, 'Марко'); assert.ok(end.players[0].score > 1500 && end.players[0].score <= 2050); assert.equal(end.players[1].score, 0);
  assert.equal((await pb.next((v) => v.phase === 'end')).place, 2);
  await t('DELETE', `/api/live/${code}`);
  assert.equal((await a('POST', '/api/live/join', { code, name: 'Новий' })).status, 404);
  await Promise.allSettled([host.close(), pa.close(), pb.close()]);
});

test('повторення: лише помилки, оцінка не змінюється; підказки лише за дозволом', async () => {
  const t = await person('teacher'), s = await person('student'), id = await make(t);
  const c = (await t('POST', '/api/classes', { name: '5-А' })).body; await s('POST', '/api/join', { code: c.code });
  const asg = (await t('POST', '/api/assignments', { activity: id, class: c.id })).body.id;
  const at = (await s('POST', `/api/my/assignments/${asg}/start`)).body.id, u = `/api/my/attempts/${at}`;
  assert.equal((await s('POST', `${u}/hint`, { item: 0 })).status, 409);
  assert.equal((await s('GET', `${u}/repeat/preview`)).status, 404, 'до здачі повторення немає');
  await s('POST', `${u}/answer`, { item: 0, answer: '4' }); await s('POST', `${u}/answer`, { item: 1, answer: '7' }); await s('POST', `${u}/finish`);
  assert.deepEqual((await s('GET', `${u}/repeat/preview`)).body.items.map((x) => x.i), [1]);
  assert.equal((await s('POST', `${u}/repeat/check`, { item: 1, answer: '6' })).body.correct, true);
  assert.equal((await s('GET', u)).body.score, 1);
});

test('друк: аркуш учителя має відповіді, чужому й учневі закрито', async () => {
  const t = await person('teacher'), other = await person('teacher'), s = await person('student'), id = await make(t);
  const p = (await t('GET', `/api/activities/${id}/print`)).body;
  // QR-код на аркуші з’являється лише для вправи, яку вчитель уже відкрив за посиланням.
  assert.equal(p.share, null); const opened = (await t('POST', `/api/activities/${id}/share`, { on: true })).body.share;
  assert.equal((await t('GET', `/api/activities/${id}/print`)).body.share, opened); await t('POST', `/api/activities/${id}/share`, { on: false });
  assert.equal((await t('GET', `/api/activities/${id}/print`)).body.share, null);
  assert.deepEqual(p.items.map((x) => x.answer), ['4', '6']);
  if (p.second) { const o = p.second.items.map((x) => x.i); assert.notDeepEqual(o, p.view.items.map((x) => x.i)); assert.deepEqual([...o].sort((a, b) => a - b), p.view.items.map((x) => x.i)); }
  assert.equal((await other('GET', `/api/activities/${id}/print`)).status, 404);
  assert.equal((await s('GET', `/api/activities/${id}/print`)).status, 403);
});

test('база з попередньої версії відкривається без втрати даних', () => {
  const dir = mkdtempSync(join(tmpdir(), 'klitynka-')), file = join(dir, 'old.db');
  try {
    openDb(file);
    const raw = new DatabaseSync(file), index = raw.prepare("SELECT name FROM sqlite_master WHERE type = 'index' AND sql LIKE '%share%'").get().name;
    raw.exec(`DROP TABLE runs; DROP INDEX ${index}; ALTER TABLE activities DROP COLUMN share`);
    raw.exec("PRAGMA foreign_keys = OFF; INSERT INTO activities (title, subject, type, content, teacher_id, updated) VALUES ('Стара', 'х', 'quiz', '{}', 1, 1)");
    raw.close();
    const db = openDb(file);
    assert.ok(db.all('PRAGMA table_info(activities)').some((c) => c.name === 'share'));
    assert.equal(db.get('SELECT COUNT(*) n FROM runs').n, 0);
    assert.equal(db.get('SELECT title FROM activities').title, 'Стара');
    openDb(file);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
test('жива гра: планшет, що зник посеред запитання, не заважає іншим; чужі відповіді зайвого не розсилають', async () => {
  const t = await person('teacher'), guests = [client(), client(), client()], id = (await t('POST', '/api/activities', { title: 'Гра', subject: 'Математика', type: 'quiz', content: { questions: [{ q: '2 + 2', options: ['4', '5'], correct: 0 }, { q: '3 + 3', options: ['6', '7'], correct: 0 }] } })).body.id;
  const { code } = (await t('POST', '/api/live', { activity: id, seconds: 20 })).body, keys = [];
  for (const [i, g] of guests.entries()) keys.push((await g('POST', '/api/live/join', { code, name: `Учень ${i}` })).body.token);
  // Рахуємо повідомлення кожного гравця власним читачем, щоб один можна було обірвати.
  const lines = [0, 0, 0], cut = [];
  for (const [i, k] of keys.entries()) {
    const stop = new AbortController(), r = await fetch(`${base}/api/live/play/${k}`, { signal: stop.signal }); cut.push(stop);
    (async () => { for await (const part of r.body) lines[i] += (Buffer.from(part).toString().match(/^data:/gm) ?? []).length; })().catch(() => {});
  }
  const settled = () => new Promise((r) => setTimeout(r, 120));
  await t('POST', `/api/live/${code}/next`); await settled(); const before = [...lines];
  await guests[0]('POST', `/api/live/play/${keys[0]}`, { answer: '4' }); await settled();
  assert.equal(lines[0], before[0] + 1, 'той, хто відповів, бачить свою відповідь'); assert.equal(lines[1], before[1], 'іншим нічого не надіслано');
  cut[2].abort(); await settled();
  await guests[1]('POST', `/api/live/play/${keys[1]}`, { answer: '5' }); await settled();
  assert.equal(lines[1], before[1] + 1, 'зв’язок щойно зник: на третього ще чекаємо, другий бачить лише свою відповідь');
  await new Promise((r) => setTimeout(r, 450)); assert.equal(lines[1], before[1] + 2, 'третій не повернувся: усі, хто на зв’язку, відповіли, тож видно правильну');
  assert.equal((await t('POST', `/api/live/${code}/next`)).status, 200); await settled(); assert.equal(lines[1], before[1] + 3); assert.equal((await t('DELETE', `/api/live/${code}`)).status, 200);
});
test('таблиця результатів за посиланням: вимкнена, доки вчитель не ввімкне; імена скорочено, від кожного найкраща спроба', async () => {
  const t = await person('teacher'), id = (await t('POST', '/api/activities', { title: 'Рахунок', subject: 'Математика', type: 'quiz', content: { questions: [{ q: '2 + 2', options: ['4', '5'], correct: 0 }, { q: '3 + 3', options: ['6', '7'], correct: 0 }] } })).body.id;
  const { share, board } = (await t('POST', `/api/activities/${id}/share`, { on: true })).body; assert.equal(board, false);
  const go = async (name, answers) => { const g = client(), { token } = (await g('POST', `/api/share/${share}/start`, { name })).body; for (const [item, answer] of answers.entries()) await g('POST', `/api/run/${token}/answer`, { item, answer }); await g('POST', `/api/run/${token}/finish`); return (await g('GET', `/api/run/${token}`)).body; };
  assert.equal((await go('Бондар Софія', ['4', '7'])).board, undefined);
  assert.equal((await t('POST', `/api/activities/${id}/share`, { on: true, board: true })).body.board, true); assert.equal((await client()('GET', `/api/share/${share}`)).body.board, true);
  const second = (await go('Гнатюк Марко', ['4', '6'])).board; assert.deepEqual(second.rows.map((x) => [x.place, x.name, x.score, x.me]), [[1, 'Марко Г.', 2, true], [2, 'Софія Б.', 1, false]]);
  // Софія пройшла ще раз і краще: у таблиці вона одна, а повного прізвища немає ніде.
  const third = await go('  бондар   софія ', ['4', '6']); assert.equal(third.board.total, 2); assert.equal(third.board.rows.filter((x) => x.me).length, 1); assert.ok(!JSON.stringify(third.board).toLowerCase().includes('бондар'));
  for (let i = 0; i < 11; i++) await go(`Учень${i}`, ['4', '6']);
  const last = (await go('Останній', ['5', '7'])).board; assert.equal(last.total, 14); assert.equal(last.rows.length, 11); assert.deepEqual([last.rows.at(-1).place, last.rows.at(-1).me], [14, true]);
  assert.equal((await t('POST', `/api/activities/${id}/share`, { on: true })).body.board, true, 'повторне відкриття вікна не змінює вибору');
});
test('перші кроки: огляд каже, що вже зроблено', async () => {
  const t = await person('teacher'), start = async () => (await t('GET', '/api/overview')).body.start;
  assert.deepEqual(await start(), { students: false, activities: false, assignments: false, results: false, shared: null });
  const id = await make(t), cls = (await t('POST', '/api/classes', { name: '1-А' })).body; await t('POST', `/api/classes/${cls.id}/students`, { names: ['Бондар Софія'], agree: true });
  await t('POST', '/api/assignments', { activity: id, class: cls.id }); assert.deepEqual(await start(), { students: true, activities: true, assignments: true, results: false, shared: null });
});

test('жива гра без варіантів: впиши слово, порядок, підсумок учителя й ще одна гра з тими самими учнями', async () => {
  const t = await person('teacher'), a = client(), b = client();
  const id = await make(t, { type: 'typing', content: { pairs: [{ a: 'cat', b: 'кіт' }, { a: 'dog', b: 'пес' }] } }), { code } = (await t('POST', '/api/live', { activity: id, seconds: 20 })).body, right = { кіт: 'cat', пес: 'dog' };
  const [ka, kb] = [(await a('POST', '/api/live/join', { code, name: 'Аня' })).body.token, (await b('POST', '/api/live/join', { code, name: 'Боря' })).body.token];
  const host = await listen(t, `/api/live/${code}/host`), pa = await listen(a, `/api/live/play/${ka}`), pb = await listen(b, `/api/live/play/${kb}`); await host.next((v) => v.players.every((p) => p.on));
  assert.equal((await t('POST', `/api/live/${code}/again`)).status, 409, 'гра ще не закінчилася');
  for (const k of [0, 1]) {
    await t('POST', `/api/live/${code}/next`); const q = await pa.next((v) => v.phase === 'ask' && v.at === k); assert.ok(!q.question.options && !JSON.stringify(q).includes(right[q.question.prompt]), 'відповіді не видно');
    assert.equal((await a('POST', `/api/live/play/${ka}`, { answer: '' })).status, 400); await a('POST', `/api/live/play/${ka}`, { answer: ` ${right[q.question.prompt].toUpperCase()} ` }); await b('POST', `/api/live/play/${kb}`, { answer: 'bird' });
    const done = await host.next((v) => v.phase === 'reveal' && v.at === k); assert.deepEqual([done.right, done.answer], [1, right[q.question.prompt]]);
  }
  await t('POST', `/api/live/${code}/next`); const { report } = await host.next((v) => v.phase === 'end');
  assert.deepEqual(report.asks.map((x) => [x.right, x.of, x.trap]), [[1, 2, undefined], [1, 2, undefined]]); assert.deepEqual(report.players.map((p) => [p.name, p.marks.map((m) => m.ok)]), [['Аня', [true, true]], ['Боря', [false, false]]]);
  assert.ok(!('report' in (await pb.next((v) => v.phase === 'end'))), 'учні підсумку не бачать');
  await t('POST', `/api/live/${code}/again`); const lobby = await host.next((v) => v.phase === 'lobby' && v.at === -1); assert.deepEqual(lobby.players.map((p) => p.score), [0, 0]);
  await t('DELETE', `/api/live/${code}`);
});
test('жива гра: кожен придатний вид дає запитання, а правильний варіант не стоїть на одному місці', () => {
  for (const x of LIBRARY.filter((v) => canLive(v.type))) {
    const v = liveView(x.type, x.content, 11), items = itemsOf(x.type, x.content); assert.equal(v.items.length, items.length, x.title);
    for (const q of v.items) if (q.options) { const o = q.options.map((y) => y.v ?? y); assert.ok(o.length <= 6 && o.includes(items[q.i].answer), `${x.title}: ${q.prompt}`); }
  }
  const pairs = LIBRARY.find((x) => x.type === 'match' && x.content.pairs.length > 5), spots = new Set(liveView('match', pairs.content, 5).items.map((q) => q.options.indexOf(itemsOf('match', pairs.content)[q.i].answer))); assert.ok(spots.size > 1);
  const long = LIBRARY.find((x) => itemsOf(x.type, x.content).length > 5 && x.type === 'quiz'); assert.deepEqual([liveView('quiz', long.content, 3, 5).items.length, new Set(liveView('quiz', long.content, 3, 5).items.map((q) => q.i)).size], [5, 5]);
});

test('кабінет учня: малюнок змінюється за порою року, прикраси лише на свята', async () => {
  const { seasonOf, festive, skyOf } = await import('../public/js/season.js'), d = (m, n) => new Date(2027, m - 1, n);
  assert.deepEqual([1, 4, 7, 10, 12].map((m) => seasonOf(d(m, 20))), ['winter', 'spring', 'summer', 'autumn', 'winter']);
  assert.ok(festive(d(12, 1)) && festive(d(1, 14)) && !festive(d(1, 15)) && !festive(d(11, 30)));
  assert.deepEqual([d(12, 26), d(2, 1), d(5, 1), d(8, 1), d(9, 1)].map(skyOf), ['yule', 'winter', 'meadow', 'meadow', 'autumn']);
  for (const n of ['yule', 'winter', 'meadow', 'autumn']) for (const x of ['webp', 'avif']) assert.ok(existsSync(new URL(`../public/bg/${n}.${x}`, import.meta.url)), n);
});
test('фото замість тексту: завдання й відповіді різних видів, чуже фото відхиляється, гість бачить його за посиланням', async () => {
  const t = await person('teacher'), other = await person('teacher'), g = client(), { id: pic } = await t.put('pic', png), my = `my:${pic}`;
  const all = {
    quiz: { questions: [{ q: my, options: [my, 'Пес'], correct: 0 }] }, multi: { choices: [{ q: my, options: [my, 'два', 'три'], right: [0, 1] }] },
    match: { pairs: [{ a: my, b: 'кіт' }, { a: 'два', b: 'two' }] }, groups: { groups: [{ name: my, words: ['а', 'б'] }, { name: 'Друга', words: [my, 'в'] }] },
    truefalse: { statements: [{ q: my, answer: true }] }, paint: { art: 'butterfly', groups: [{ name: my, words: ['2 + 3'] }, { name: '6', words: [my] }] },
  };
  for (const [type, content] of Object.entries(all)) {
    assert.equal((await other('POST', '/api/activities', { title: 'Чуже', subject: 'х', type, content })).status, 400, type);
    const id = await make(t, { type, content }); assert.equal((await g.raw('GET', `/api/files/${pic}`)).status, 404, type);
    await t('POST', `/api/activities/${id}/share`); assert.equal((await g.raw('GET', `/api/files/${pic}`)).status, 200, type);
    await t('DELETE', `/api/activities/${id}`);
  }
  // Відповідь, яку пишуть по літерах, лишається словом.
  assert.equal((await t('POST', '/api/activities', { title: 'Анаграма', subject: 'х', type: 'anagram', content: { pairs: [{ a: 'Хто це?', b: my }] } })).status, 400);
});
test('вид вправи змінюється, а завдання лишається: перегляд, заміна, копія з добірки', async () => {
  const t = await person('teacher'), other = await person('teacher');
  const id = await make(t, { type: 'quiz', content: { questions: [{ q: '2 + 2', options: ['чотири', 'п’ять'], correct: 0 }, { q: '3 + 3', options: ['шість', 'сім'], correct: 0 }] } });
  const recast = (body, who = t) => who('POST', `/api/activities/${id}/recast`, body), read = async (k) => (await t('GET', `/api/activities/${k}`)).body;
  const copyId = (await recast({ to: 'anagram' })).body.id; assert.notEqual(copyId, id); assert.equal((await read(copyId)).type, 'anagram'); assert.equal((await read(id)).type, 'quiz');
  assert.equal((await recast({ to: 'dots' })).status, 404); assert.equal((await recast({ to: 'truefalse', replace: true }, other)).status, 404);
  assert.equal((await recast({ to: 'truefalse', replace: true })).body.id, id); const a = await read(id); assert.equal(a.type, 'truefalse'); assert.match(JSON.stringify(a.content), /2 \+ 2.*3 \+ 3/);
  const was = (await t('GET', '/api/library/76/preview')).body, to = was.kinds.map((k) => k[0]).find((k) => k !== was.type), now = (await t('GET', `/api/library/76/preview?as=${to}`)).body;
  assert.equal(now.type, to); assert.equal((await t('GET', '/api/library/76/preview?as=trace')).status, 404);
  const copy = (await t('POST', `/api/library/76/add?as=${to}`, {})).body.id; assert.equal((await t('GET', `/api/activities/${copy}`)).body.type, to);
});

test('мапа пригод: кожна добірка має острови без повторів, бос останній, відкривається лише наступний', async () => {
  const { maps, standing, lookAt, spots } = await import('../public/js/journey.js'), { shelves } = await import('../public/js/shelves.js'), { BOSSES } = await import('../public/js/looks.js');
  for (const l of ['uk', 'en']) {
    const list = (await client()('GET', `/api/library?lang=${l}`)).body; let n = 0;
    for (const x of shelves(list, l)) for (const m of maps(x)) {
      n++; assert.ok(m.stops.length >= 4 && m.stops.length <= 8, x.slug); assert.equal(new Set(m.stops.map((a) => a.id)).size, m.stops.length); assert.deepEqual(m.stops.map((a) => a.boss), m.stops.map((_, i) => i === m.stops.length - 1));
      const boss = lookAt(m.stops.at(-1)); assert.equal(boss.game, 'boss'); assert.ok(Object.hasOwn(BOSSES, boss.bg)); assert.ok(m.stops.every((a) => a.type !== 'flash')); assert.equal(spots(m.stops.length).length, m.stops.length);
      assert.equal(standing(m, {}).now, 0); assert.equal(standing(m, { [m.stops[0].id]: 2 }).now, 1); assert.deepEqual(standing(m, Object.fromEntries(m.stops.map((a) => [a.id, 3]))), { now: m.stops.length, stars: m.stops.length * 3, done: m.stops.length });
    }
    assert.ok(n > 6, String(n));
  }
});
test('зірки мапи зберігає кабінет учня: найкращий результат лишається, чуже й вигадане не приймаємо', async () => {
  const s = await person('student'), t = await person('teacher');
  assert.deepEqual((await s('GET', '/api/my/steps')).body, {});
  await s('POST', '/api/my/steps', { id: 3, stars: 3 }); await s('POST', '/api/my/steps', { id: 3, stars: 1 }); assert.deepEqual((await s('GET', '/api/my/steps')).body, { 3: 3 });
  for (const bad of [{ id: 3, stars: 4 }, { id: 3 }, { id: 3, stars: '2' }]) assert.equal((await s('POST', '/api/my/steps', bad)).status, 400);
  for (const id of [99999, -1, '3', 'length']) assert.equal((await s('POST', '/api/my/steps', { id, stars: 2 })).status, 404);
  assert.notEqual((await t('GET', '/api/my/steps')).status, 200); assert.equal((await client()('GET', '/api/my/steps')).status, 401);
});
test('перші хвилини вчителя: готова вправа, код, перший учень без жодного класу', async () => {
  const t = await person('teacher'), other = await person('teacher'), guest = client(), door = async () => (await t('GET', '/api/overview')).body.start.shared;
  const { id } = (await t('POST', '/api/library/0/add')).body; assert.equal(await door(), null);
  const { share } = (await t('POST', `/api/activities/${id}/share`, { on: true })).body; let d = await door(); assert.deepEqual([d.id, d.share, d.opened, d.done, d.names], [id, share, 0, 0, []]);
  await guest('POST', `/api/share/${share}/start`, { name: 'Марко Бойко' }); d = (await t('GET', `/api/activities/${id}/door`)).body;
  assert.deepEqual([d.opened, d.done, d.names[0].name, d.names[0].done], [1, 0, 'Марко Бойко', false]); assert.ok(!('token' in d.names[0]));
  assert.equal((await other('GET', `/api/activities/${id}/door`)).status, 404); assert.equal((await guest('GET', `/api/activities/${id}/door`)).status, 401);
});
test('двері з картинками: шар табличок не бере класу звичайної картинки, інакше стискається до її розміру', () => {
  const js = readFileSync(new URL('../public/js/player.js', import.meta.url), 'utf8'), css = readFileSync(new URL('../public/play.css', import.meta.url), 'utf8');
  assert.match(js, /gate\.pic \? 'imaged'/); assert.ok(css.includes('.gates.imaged') && !css.includes('.gates.pic'));
});
test('двері: на горизонтальному телефоні один ряд на всю ширину, а раннє «Далі» не губить героя', () => {
  const g = readFileSync(new URL('../public/js/world/gates.js', import.meta.url), 'utf8'), css = readFileSync(new URL('../public/play.css', import.meta.url), 'utf8');
  assert.match(g, /this\.wide = w > 560 && band < 215/); assert.match(g, /this\.wait \|\| \(this\.busy && k > here\)/); assert.match(css, /@media\(orientation:landscape\) and \(max-height:500px\)/);
});
test('відповіді у світі: кожна гра зі списку має свою ціль, довгі чи численні варіанти лишаються намальованими', () => {
  const t = readFileSync(new URL('../public/js/world/targets.js', import.meta.url), 'utf8'), p = readFileSync(new URL('../public/js/player.js', import.meta.url), 'utf8');
  const worlds = JSON.parse(/WORLDS = (\[[^\]]+\])/.exec(p)[1].replace(/'/g, '"')), kits = t.slice(t.indexOf('export const KITS')); assert.equal(worlds.length, 13);
  for (const k of worlds) assert.match(kits, new RegExp(`\\b${k}\\b`), k);
  assert.match(p, /o\.length > 4/); assert.match(p, /tight/);
});
