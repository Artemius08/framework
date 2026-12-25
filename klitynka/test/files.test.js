import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../server/app.js';
import { openDb } from '../server/db.js';
import { sniff, range } from '../server/files.js';

const db = openDb(':memory:'), srv = createApp(db, { generator: null });
await new Promise((r) => srv.listen(0, r));
const base = `http://localhost:${srv.address().port}`;
test.after(() => { srv.closeAllConnections(); srv.close(); });
let n = 0;
async function person(role) {
  const r = await fetch(`${base}/api/register`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ role, name: 'Ім’я', login: `file${++n}`, password: 'secret1' }) });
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

  const look = { bg: `my:${bg.id}`, music: `my:${music.id}`, hero: 'none', game: 'race', pick: 'cards', fx: 'stars', motion: 'on', timer: 'none', lives: 'none', points: 'off', hint: 'off', order: 'same', pace: 'auto', wait: '1.5', waitBad: '3.5' };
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
