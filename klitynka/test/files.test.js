import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../server/app.js';
import { openDb } from '../server/db.js';
import { sniff, range } from '../server/files.js';
import { polish, wav } from '../public/js/record-wav.js';
import { lineId } from '../public/js/lines.js';

const db = openDb(':memory:'), srv = createApp(db, { generator: null });
await new Promise((r) => srv.listen(0, r));
const base = `http://localhost:${srv.address().port}`;
test.after(() => { srv.closeAllConnections(); srv.close(); });
let n = 0;
async function person(role) {
  const r = await fetch(`${base}/api/register`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ role, name: 'Ім’я', login: `file${++n}`, password: 'secret-1', agree: true }) });
  const cookie = r.headers.get('set-cookie').split(';')[0];
  const call = (method, path, body, headers = {}) => fetch(base + path, { method, headers: { cookie, ...(body && !Buffer.isBuffer(body) && { 'Content-Type': 'application/json' }), ...headers }, body: Buffer.isBuffer(body) ? body : body && JSON.stringify(body) });
  call.json = async (...a) => (await call(...a)).json();
  call.put = (kind, buf, type = 'application/octet-stream') => call('POST', `/api/files?kind=${kind}&name=${encodeURIComponent('Моє')}`, buf, { 'Content-Type': type });
  return call;
}
const png = Buffer.concat([Buffer.from('\x89PNG\r\n\x1a\n', 'latin1'), Buffer.alloc(200, 7)]);
const mp3 = Buffer.concat([Buffer.from('ID3'), Buffer.from(Array.from({ length: 1000 }, (_, i) => i % 256))]);

test('тип файлу визначається за вмістом', () => {
  assert.equal(sniff('bg', png), 'image/png');
  assert.equal(sniff('music', png), null);
  assert.equal(sniff('bg', Buffer.from('<svg onload="alert(1)">')), null);
  assert.equal(sniff('bg', Buffer.alloc(0)), null);
  assert.equal(sniff('music', Buffer.from([0xff, 0xfb, 0x90, 0])), 'audio/mpeg');
  assert.deepEqual(range('bytes=-100', 1000), { from: 900, to: 999, part: true });
  assert.equal(range('bytes=1000-', 1000), null);
});

test('завантаження, доступ, частини файлу й видалення', async () => {
  const t = await person('teacher'), other = await person('teacher'), s = await person('student'), stranger = await person('student');
  assert.equal((await s.put('bg', png)).status, 403);
  assert.equal((await t.put('bg', Buffer.from('<svg/>'))).status, 400);
  assert.equal((await t.put('bg', png, 'text/plain')).status, 415);
  assert.equal((await t.put('bg', Buffer.alloc(5 * 1024 * 1024 + 1))).status, 413);
  const bg = await (await t.put('bg', png)).json(), music = await (await t.put('music', mp3)).json();
  assert.equal((await t.json('GET', '/api/files')).files.length, 2);

  const look = { bg: `my:${bg.id}`, music: `my:${music.id}`, hero: 'none', game: 'race', pick: 'cards', fx: 'stars', motion: 'on', timer: 'none', lives: 'none', points: 'off', hint: 'off', order: 'same', hear: 'both', pace: 'auto', wait: '1.5', waitBad: '3.5' };
  const body = { title: 'Своє', subject: 'Лічба', type: 'count', content: { counts: [{ pic: '🍎', n: 2 }] }, look };
  assert.equal((await other('POST', '/api/activities', body)).status, 400, 'чужий файл не можна вставити');
  assert.equal((await t('POST', '/api/activities', { ...body, look: { ...look, bg: `my:${music.id}` } })).status, 400, 'музика не може бути фоном');
  const { id } = await t.json('POST', '/api/activities', body);
  const c = await t.json('POST', '/api/classes', { name: 'Група' });
  await t('POST', '/api/assignments', { activity: id, class: c.id });
  assert.equal((await s('GET', `/api/files/${bg.id}`)).status, 404, 'поки не в класі, доступу немає');
  await s('POST', '/api/join', { code: c.code });

  const r = await s('GET', `/api/files/${bg.id}`);
  assert.equal(r.headers.get('content-type'), 'image/png');
  assert.deepEqual(Buffer.from(await r.arrayBuffer()), png);
  const part = await s('GET', `/api/files/${music.id}`, null, { range: 'bytes=10-19' });
  assert.equal(part.status, 206);
  assert.equal(part.headers.get('content-range'), `bytes 10-19/${mp3.length}`);
  assert.deepEqual(Buffer.from(await part.arrayBuffer()), mp3.subarray(10, 20));
  assert.equal((await s('GET', `/api/files/${music.id}`, null, { range: 'bytes=99999-' })).status, 416);
  for (const x of [other, stranger]) assert.equal((await x('GET', `/api/files/${bg.id}`)).status, 404);
  assert.equal((await fetch(`${base}/api/files/${bg.id}`)).status, 404, 'без входу файл не відкривається й не видає себе');

  assert.deepEqual((await s.json('GET', '/api/my')).assignments[0].look, look);
  assert.equal((await other('DELETE', `/api/files/${bg.id}`, {})).status, 404);
  assert.equal((await t('DELETE', `/api/files/${bg.id}`, {})).status, 200);
  assert.deepEqual((await s.json('GET', '/api/my')).assignments[0].look, { ...look, bg: 'meadow' });
  assert.equal((await t.json('GET', `/api/activities/${id}`)).look.bg, 'meadow');
});

test('голос учителя: запис короткий, без тиші й рівний за гучністю', () => {
  const rate = 22050, x = new Float32Array(rate * 3); for (let i = rate; i < rate * 1.5; i++) x[i] = 0.1 * Math.sin(i / 8);
  const y = polish(x.slice(), rate); assert.ok(y.length > rate * 0.5 && y.length < rate * 0.8, String(y.length)); assert.ok(Math.max(...y) > 0.8 && Math.max(...y) <= 0.9);
  assert.equal(polish(new Float32Array(rate), rate), null, 'тиша — не запис');
  const f = Buffer.from(wav(y, rate)); assert.equal(sniff('voice', f), 'audio/wav'); assert.equal(f.length, 44 + y.length * 2); assert.equal(sniff('voice', mp3), null);
});

test('голос учителя: лише свій запис, лише для фраз цієї вправи, чути учневі й гостю за посиланням', async () => {
  const t = await person('teacher'), o = await person('teacher'), s = await person('student'), rec = Buffer.from(wav(new Float32Array(500).fill(0.3)));
  assert.equal((await t.put('voice', mp3)).status, 400); assert.equal((await t.put('voice', Buffer.concat([rec, Buffer.alloc(1024 * 1024)]))).status, 413);
  const put = async (who) => `my:${(await (await who.put('voice', rec)).json()).id}`, mine = await put(t), spare = await put(t), alien = await put(o);
  const q = lineId('uk', 'Напишіть: жовтень'), w = lineId('uk', 'Напишіть: травень'), pairs = [{ a: 'жовтень', b: 'Напишіть: жовтень' }, { a: 'травень', b: 'Напишіть: травень' }];
  const body = { title: 'Диктант', subject: 'Мова', type: 'typing', lang: 'uk', content: { pairs }, look: { hear: 'ear' }, voices: { [q]: mine, [w]: alien, [lineId('uk', 'Чуже')]: spare, __proto__: spare } };
  const v = await t.json('POST', '/api/draft/view', body); assert.deepEqual(v.voices, { [q]: mine }); assert.deepEqual(v.lines.map((x) => x.id), [q, w]);
  const { id } = await t.json('POST', '/api/activities', body), a = await t.json('GET', `/api/activities/${id}`); assert.deepEqual(a.content.voices, { [q]: mine }); assert.equal(a.look.hear, 'ear');
  const url = `/api/files/${mine.slice(3)}`; assert.equal((await fetch(base + url)).status, 404); assert.equal((await s('GET', url)).status, 404);
  await t('POST', `/api/activities/${id}/share`, {}); assert.equal((await fetch(base + url)).status, 200, 'за посиланням запис чути без входу');
  assert.equal((await t('DELETE', url, {})).status, 409, 'потрібний запис не видалити випадково'); assert.equal((await t('DELETE', `/api/files/${spare.slice(3)}`, {})).status, 200);
  const c = await t.json('POST', '/api/classes', { name: 'Клас' }); await t('POST', '/api/assignments', { activity: id, class: c.id }); await s('POST', '/api/join', { code: c.code });
  const as = (await s.json('GET', '/api/my')).assignments[0].id, at = await s.json('POST', `/api/my/assignments/${as}/start`, {}); assert.deepEqual((await s.json('GET', `/api/my/attempts/${at.id}`)).voices, { [q]: mine }); assert.equal((await s('GET', url)).status, 200);
  await t('POST', `/api/activities/${id}/publish`, {}); const copy = await o.json('POST', `/api/shared/${id}/add`, {}), own = (await o.json('GET', `/api/activities/${copy.id}`)).content.voices[q]; assert.notEqual(own, mine); assert.equal((await o('GET', `/api/files/${own.slice(3)}`)).status, 200);
  // Перезаписане й ніде не вжите прибирається за тиждень, потрібне лишається.
  const old = await put(t); db.run('UPDATE files SET created = 1 WHERE teacher_id = (SELECT teacher_id FROM activities WHERE id = ?)', id); await put(t);
  assert.equal((await t('GET', `/api/files/${old.slice(3)}`)).status, 404); assert.equal((await t('GET', url)).status, 200);
});
