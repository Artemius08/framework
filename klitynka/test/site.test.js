import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Script } from 'node:vm';
import { openDb } from '../server/db.js';
import { createApp } from '../server/app.js';
import { createBackups } from '../server/backup.js';
import { createVoice } from '../server/voice.js';
import { prepare as prepareText, polish } from '../server/voice-engine.js';
import { pack, linesOf } from '../server/voice-lines.js';
import { LIBRARY } from '../server/library.js';
import { itemsOf, viewOf } from '../server/content.js';
import EN from '../public/js/en.js';
import { lineId } from '../public/js/lines.js';
import { gradeView } from '../public/js/scale.js';
import { inScale } from '../server/lang.js';
import { hashPassword, DEMO_PASS } from '../server/auth.js';
import { demoUsers, guests, dropDemo } from '../server/demo.js';
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { gunzipSync, brotliDecompressSync } from 'node:zlib';
import { freeIn, keepFree } from '../server/space.js';
import { packOnce } from '../server/assets.js';
import { createOffsite, unseal } from '../server/offsite.js';
import { firstOwner } from '../server/first-owner.js';

let space = Infinity;

const dir = mkdtempSync(join(tmpdir(), 'klitynka-')), db = openDb(join(dir, 'site.db')), letters = [], recorded = [];
const voice = createVoice(join(dir, 'voice'), { make: async (line, file) => { recorded.push(line); writeFileSync(file, 'mp3'); } });
const server = createApp(db, { base: 'https://klitynka.test', mail: async (m) => { letters.push(m); }, backups: createBackups(db, join(dir, 'backups'), { keep: 2 }), voice, free: () => space });
await new Promise((r) => server.listen(0, r));
const base = `http://localhost:${server.address().port}`;
test.after(() => { server.closeAllConnections(); server.close(); db.close(); rmSync(dir, { recursive: true, force: true }); });
function client(lang) {
  let cookie = '';
  const c = async (method, path, body) => {
    const r = await fetch(base + path, { method, headers: { cookie, ...(lang && { 'X-Lang': lang }), ...(method !== 'GET' && { 'Content-Type': 'application/json' }) }, body: method === 'GET' ? undefined : JSON.stringify(body ?? {}) });
    const set = r.headers.get('set-cookie'); if (set) cookie = set.split(';')[0];
    return { status: r.status, body: await r.json().catch(() => null) };
  };
  c.raw = (path, { headers, ...rest } = {}) => fetch(base + path, { ...rest, headers: { cookie, ...headers } });
  return c;
}
let n = 0;
async function person(role, extra = {}, lang) { const c = client(lang), login = `site${++n}`, r = await c('POST', '/api/register', { role, name: `Особа ${n}`, login, password: 'secret-1', agree: true, ...extra }); assert.equal(r.status, 200, r.body.error); return Object.assign(c, { id: r.body.id, login }); }
const quiz = (...q) => ({ questions: q.map(([text, ...options]) => ({ q: text, options, correct: 0 })) });
const make = (t, extra = {}) => t('POST', '/api/activities', { title: 'Вправа', subject: 'Математика', type: 'quiz', content: quiz(['2 + 2', '4', '5']), ...extra });
const until = async (ok) => { for (let i = 0; i < 100 && !ok(); i++) await new Promise((r) => setTimeout(r, 20)); assert.ok(ok()); };

/** Усі рядки в $('…') та $`…`. Ключ шаблону: змінні замінено на {0}, {1}… */
function keysOf(src) {
  const keys = new Set(), quoted = /\$\('((?:[^'\\]|\\.)*)'/g; let m;
  while ((m = quoted.exec(src))) keys.add(m[1].replace(/\\n/g, '\n').replace(/\\(.)/g, '$1'));
  const skip = (i) => { // стоїмо після «${»: повертає позицію після відповідної «}»
    for (let depth = 1; ; i++) {
      if (src[i] === '`') i = template(i + 1).end - 1;
      else if (src[i] === "'") { for (i++; src[i] !== "'"; i++) if (src[i] === '\\') i++; }
      else if (src[i] === '{') depth++; else if (src[i] === '}' && !--depth) return i + 1;
    }
  };
  const template = (i) => { let key = '', k = 0; while (src[i] !== '`') { if (src[i] === '\\') { key += src[i + 1] === 'n' ? '\n' : src[i + 1]; i += 2; } else if (src[i] === '$' && src[i + 1] === '{') { key += `{${k++}}`; i = skip(i + 2); } else key += src[i++]; } return { key, end: i + 1 }; };
  for (const t of src.matchAll(/(?<![\w$})\]])\$`/g)) keys.add(template(t.index + 2).key);
  return keys;
}

test('англійський словник повний, зайвих рядків і втрачених змінних немає', () => {
  const used = new Set();
  for (const d of ['../public/js/', '../server/']) for (const f of readdirSync(new URL(d, import.meta.url))) if (f.endsWith('.js') && !['en.js', 'i18n.js'].includes(f)) for (const k of keysOf(readFileSync(new URL(d + f, import.meta.url), 'utf8'))) used.add(k);
  assert.ok(used.size > 1300, String(used.size));
  assert.deepEqual([...used].filter((k) => !Object.hasOwn(EN, k)), []); assert.deepEqual(Object.keys(EN).filter((k) => !used.has(k)), []);
  const vars = (s) => (s.match(/\{\d+\}/g) ?? []).sort().join();
  for (const [k, v] of Object.entries(EN)) { assert.equal(vars(v), vars(k), k); assert.ok(!/[а-яіїєґ]/i.test(v), v); }
});
// Safari віддає такі модулі недоробленими, коли розділ просять двічі, і зависає, коли зі сторінки йдуть під час очікування.
test('модулі сайту не чекають на мережу самі, лише всередині функцій', () => {
  const at = (d) => readdirSync(new URL(d, import.meta.url)).filter((f) => f.endsWith('.js')).map((f) => d + f);
  for (const f of [...at('../public/js/'), ...at('../public/js/world/'), ...at('../tools/proba/')]) {
    const code = readFileSync(new URL(f, import.meta.url), 'utf8').replace(/^(?:import|export)\b[^;'"(=]*?from '[^']+';|^import '[^']+';/gm, '').replace(/^export (default )?/gm, (_, x) => (x ? 'void ' : '')).replace(/^(?:void )?\{[^}]*\};$/gm, '').replace(/import\.meta/g, '({})');
    assert.doesNotThrow(() => new Script(code), f);
  }
});
// Сервер пробної версії теж працює в браузері. iPhone до iOS 16.4 не розуміє такого запису й не запускає нічого.
test('вирази в коді не заглядають назад: старий Safari через це не відкриває сайт', () => {
  for (const d of ['../public/js/', '../public/js/world/', '../server/', '../tools/proba/']) for (const f of readdirSync(new URL(d, import.meta.url))) if (f.endsWith('.js')) assert.doesNotMatch(readFileSync(new URL(d + f, import.meta.url), 'utf8'), /\(\?<[=!]/, f);
});
// Забутий імпорт не видно одразу: код падає лише тоді, коли до нього доходить. Так мовчало «Інтернет повільний».
test('кожен файл сайту імпортує спільні функції, якими користується', () => {
  const at = new URL('../public/js/', import.meta.url), read = (f) => readFileSync(new URL(f, at), 'utf8'), names = [...read('ui.js').matchAll(/^export (?:async )?(?:const|function|let) ([\w$]+)/gm)].map((m) => m[1]);
  assert.ok(names.includes('toast') && names.length > 40);
  for (const f of readdirSync(at).filter((x) => x.endsWith('.js') && x !== 'ui.js')) {
    const src = read(f), code = src.replace(/^import .*$/gm, ''), known = (src.match(/^import .*$/gm) ?? []).join('\n');
    for (const n of names) if (new RegExp(`(?<![.\\w$'"\`\\-])${n}\\(`).test(code) && !new RegExp(`\\b${n}\\b`).test(known)) assert.match(code, new RegExp(`(?:const|let|function|[,({\\[]) *${n}(?= *[=,()}\\]:])|(?<![.\\w$])${n} =>`), `${f}: ${n}`);
  }
});
// Вправа в рамці на чужому сайті або Safari, де блокують файли cookie: там помилку дає вже саме звернення до пам’яті.
test('пам’ять браузера може бути заборонена: до неї звертаються лише всередині try', () => {
  const at = new URL('../public/js/', import.meta.url);
  for (const f of readdirSync(at, { recursive: true }).filter((x) => x.endsWith('.js'))) for (const line of readFileSync(new URL(f, at), 'utf8').split('\n')) for (const m of line.matchAll(/(?<!['"`\w])(?:local|session)Storage\b/g)) assert.match(line.slice(0, m.index), /try \{(?:(?!\} catch).)*$/, `${f}: ${line.slice(Math.max(0, m.index - 40), m.index + 40)}`);
});
test('готові вправи: англійські без кирилиці, у кожної мови є дошкільні й шкільні', () => {
  const text = (a) => JSON.stringify([a.title, a.subject, itemsOf(a.type, a.content), viewOf(a.type, a.content, 1)]);
  const en = LIBRARY.filter((a) => a.content.lang === 'en'), uk = LIBRARY.filter((a) => a.content.lang !== 'en');
  assert.ok(en.length >= 80 && uk.length >= 80);
  for (const a of en) assert.ok(!/[а-яіїєґ]/i.test(text(a)), a.title + text(a).match(/.{0,30}[а-яіїєґ].{0,30}/i)?.[0]);
});
test('кабінет: ім’я, мова, шкала, пароль; пошту й пароль змінює лише той, хто знає старий', async () => {
  const t = await person('teacher', { email: 'Olena@Example.com' }), other = client();
  assert.equal((await t('GET', '/api/account')).body.email, 'olena@example.com');
  assert.equal((await other('POST', '/api/login', { login: t.login, password: 'secret-1', agree: true })).status, 200);
  const me = (await t('PATCH', '/api/account', { name: 'Олена Нова', lang: 'en', scale: '100' })).body; assert.deepEqual([me.name, me.lang, me.scale], ['Олена Нова', 'en', '100']);
  for (const bad of [{ lang: 'xx' }, { scale: '7' }, { name: ' ' }]) assert.equal((await t('PATCH', '/api/account', bad)).status, 400);
  assert.equal((await t('PATCH', '/api/account', { email: 'new@example.com', old: 'не той' })).status, 403); assert.equal((await t('PATCH', '/api/account', { email: 'new@example.com', old: 'secret-1' })).status, 200);
  assert.equal((await t('POST', '/api/account/password', { old: 'не той', password: 'secret-2' })).status, 403); assert.equal((await t('POST', '/api/account/password', { old: 'secret-1', password: '12' })).status, 400);
  assert.equal((await t('POST', '/api/account/password', { old: 'secret-1', password: 'secret-2' })).status, 200);
  assert.equal((await t('GET', '/api/account')).status, 200); assert.equal((await other('GET', '/api/account')).status, 401);
  assert.equal((await client()('POST', '/api/login', { login: t.login, password: 'secret-1', agree: true })).status, 401);
  const s = await person('student', { email: 'child@example.com' }); assert.equal(db.get('SELECT email FROM users WHERE id = ?', s.id).email, null);
  assert.equal((await s('PATCH', '/api/account', { email: 'child@example.com', old: 'secret-1' })).status, 403); assert.equal((await s('PATCH', '/api/account', { scale: '5' })).status, 403);
  assert.equal((await client()('GET', '/api/account')).status, 401);
});
test('відновлення пароля: лист мовою вчителя, посилання одноразове, відповідь не видає, чи є такий користувач', async () => {
  const t = await person('teacher', { email: 'lost@example.com' }); await t('PATCH', '/api/account', { lang: 'en' }); const g = client('uk');
  assert.deepEqual((await g('POST', '/api/forgot', { who: 'nobody@example.com' })).body, (await g('POST', '/api/forgot', { who: 'LOST@example.com' })).body);
  await until(() => letters.length > 0); assert.equal(letters.length, 1); const [m] = letters; assert.equal(m.to, 'lost@example.com'); assert.ok(!/[а-яіїєґ]/i.test(m.subject), m.subject);
  const token = /https:\/\/klitynka\.test\/#\/reset\?t=(\S+)/.exec(m.text)[1];
  assert.equal((await g('POST', '/api/reset', { token: `${token}x`, password: 'fresh123' })).status, 410); assert.equal((await g('POST', '/api/reset', { token, password: '1' })).status, 400);
  assert.deepEqual((await g('POST', '/api/reset', { token, password: 'fresh123' })).body, { login: t.login }); assert.equal((await g('POST', '/api/reset', { token, password: 'fresh456' })).status, 410);
  assert.equal((await t('GET', '/api/account')).status, 401); assert.equal((await g('POST', '/api/login', { login: t.login, password: 'fresh123' })).status, 200);
  // Прострочене посилання не діє.
  await g('POST', '/api/forgot', { who: t.login }); await until(() => letters.length > 1); db.run('UPDATE resets SET expires = 1'); assert.equal((await g('POST', '/api/reset', { token: /t=(\S+)/.exec(letters[1].text)[1], password: 'fresh789' })).status, 410);
});
test('видалення: учитель забирає з собою лише дітей, яких додав сам; дані можна зберегти файлом', async () => {
  const t = await person('teacher'), o = await person('teacher'), self = await person('student'), a = (await make(t)).body.id;
  const cls = (await t('POST', '/api/classes', { name: '1-А' })).body, cls2 = (await o('POST', '/api/classes', { name: '1-Б' })).body; await self('POST', '/api/join', { code: cls.code });
  const cards = (await t('POST', `/api/classes/${cls.id}/students`, { names: ['Мак Іван', 'Мак Олег', 'Мак Юрій'], agree: true })).body.cards, kid = await Promise.all(cards.map(async (c) => { const k = client(); k.id = (await k('POST', '/api/login', c)).body.id; return k; }));
  assert.equal((await kid[0]('POST', '/api/account/delete', { old: cards[0].password })).status, 403); await kid[1]('POST', '/api/join', { code: cls2.code });
  const file = await t.raw('/api/account/export'), text = await file.text(); assert.match(file.headers.get('content-disposition'), /attachment/); assert.ok(!text.includes('scrypt') && !/"pass"/.test(text)); assert.equal(JSON.parse(text).activities[0].id, a); assert.equal(JSON.parse(text).classes[0].students.length, 4);
  // Окремого учня вчитель видаляє сам, але не того, хто зареєструвався без нього.
  assert.equal((await t('POST', `/api/classes/${cls.id}/students/${self.id}/delete`)).status, 403); assert.equal((await o('POST', `/api/classes/${cls.id}/students/${kid[2].id}/delete`)).status, 404);
  assert.equal((await t('POST', `/api/classes/${cls.id}/students/${kid[2].id}/delete`)).status, 200); assert.equal((await kid[2]('GET', '/api/account')).status, 401);
  assert.equal((await t('POST', '/api/account/delete', { old: 'не той' })).status, 403); assert.equal((await t('POST', '/api/account/delete', { old: 'secret-1' })).status, 200);
  const left = (id) => !!db.get('SELECT 1 FROM users WHERE id = ?', id); assert.deepEqual([t.id, kid[0].id, kid[1].id, kid[2].id, self.id].map(left), [false, false, true, false, true]);
  assert.equal(db.get('SELECT COUNT(*) n FROM activities WHERE id = ?', a).n, 0); assert.equal((await self('GET', '/api/my')).status, 200);
});
test('власник: сторінка закрита для інших, скидання пароля, блокування, обмеження безкоштовного тарифу', async () => {
  const w = await person('teacher'), t = await person('teacher'), s = await person('student'); db.run('UPDATE users SET owner = 1 WHERE id = ?', w.id);
  for (const c of [t, s]) for (const p of ['/api/owner', '/api/owner/users?q=', '/api/owner/backups/klitynka-2026-01-01-000000.db']) assert.equal((await c('GET', p)).status, 403, p);
  assert.equal((await client()('GET', '/api/owner')).status, 401); assert.equal((await w('GET', '/api/owner')).status, 200);
  // Дітей не видно в загальному пошуку, лише за точним логіном.
  const find = async (q) => (await w('GET', `/api/owner/users?q=${encodeURIComponent(q)}`)).body.map((x) => x.id); assert.ok(!(await find('')).includes(s.id)); assert.ok(!(await find('site')).includes(s.id)); assert.ok((await find(s.login)).includes(s.id));
  const { token } = (await w('POST', `/api/owner/users/${s.id}/reset`)).body; assert.equal((await client()('POST', '/api/reset', { token, password: 'novyi123' })).status, 200);
  await w('PATCH', `/api/owner/users/${t.id}`, { blocked: true }); assert.equal((await t('GET', '/api/account')).status, 401); assert.notEqual((await t('POST', '/api/login', { login: t.login, password: 'secret-1', agree: true })).status, 200);
  await w('PATCH', `/api/owner/users/${t.id}`, { blocked: false }); assert.equal((await t('POST', '/api/login', { login: t.login, password: 'secret-1', agree: true })).status, 200);
  // Обмеження: 10 власних вправ і один клас; готові не рахуються, створене не зникає.
  for (let i = 0; i < 9; i++) assert.equal((await make(t)).status, 200);
  await w('PATCH', '/api/owner/settings', { limits: true }); assert.equal((await make(t)).status, 200); assert.equal((await make(t)).status, 402);
  const lib = (await t('POST', '/api/library/0/add')).body.id; assert.ok(lib); assert.equal((await t('POST', `/api/activities/${lib}/copy`)).status, 402);
  assert.equal((await t('POST', '/api/classes', { name: 'А' })).status, 200); assert.equal((await t('POST', '/api/classes', { name: 'Б' })).status, 402); assert.equal((await t('GET', '/api/activities')).body.length, 11);
  await w('PATCH', `/api/owner/users/${t.id}`, { plan: 'pro' }); assert.equal((await make(t)).status, 200); assert.equal((await t('POST', '/api/classes', { name: 'Б' })).status, 200);
  const self = await person('student');
  // Запит учителя: потрібна пошта, власник бачить запит, вмикає на термін, а після нього тариф закінчується сам.
  await w('PATCH', `/api/owner/users/${t.id}`, { plan: null }); assert.equal((await t('POST', '/api/classes', { name: 'В' })).status, 402);
  assert.equal((await t('POST', '/api/account/upgrade')).status, 400); assert.equal((await self('POST', '/api/account/upgrade')).status, 403);
  await t('PATCH', '/api/account', { email: 'plan@example.com', old: 'secret-1' }); assert.equal((await t('POST', '/api/account/upgrade')).status, 200);
  assert.deepEqual((await w('GET', '/api/owner')).body.wants.map((x) => x.id), [t.id]); assert.ok((await t('GET', '/api/account')).body.tariff.asked);
  assert.equal((await w('PATCH', `/api/owner/users/${t.id}`, { plan: 'pro', until: Date.now() - 1 })).status, 400);
  await w('PATCH', `/api/owner/users/${t.id}`, { plan: 'pro', until: Date.now() + 864e5 }); assert.equal((await t('GET', '/api/account')).body.tariff.plan, 'pro'); assert.equal((await w('GET', '/api/owner')).body.wants.length, 0);
  db.run('UPDATE users SET plan_until = ? WHERE id = ?', Date.now() - 1, t.id); assert.equal((await t('GET', '/api/account')).body.tariff.plan, 'free'); assert.equal((await t('POST', '/api/classes', { name: 'В' })).status, 402);
  // Дані про сайт бачать усі, змінює лише власник, а вимикач обмежень від них не залежить.
  assert.equal((await t('PATCH', '/api/owner/settings', { operator: 'Чужий' })).status, 403); await w('PATCH', '/api/owner/settings', { operator: 'Зразок', contact: 'help@example.com', price: '' });
  const about = (await client()('GET', '/api/about')).body; assert.deepEqual([about.operator, about.contact, about.price, about.limits], ['Зразок', 'help@example.com', null, true]);
  for (const p of ['/pricing', '/help', '/privacy', '/terms']) { const r = await client().raw(p); assert.equal(r.status, 200); assert.ok(!(await r.text()).includes('noindex'), p); }
  await w('PATCH', '/api/owner/settings', { limits: false });
});
test('резервні копії: справжня база, зберігаються лише останні, чужого файлу за назвою не віддає', async () => {
  const w = await person('teacher'); db.run('UPDATE users SET owner = 1 WHERE id = ?', w.id);
  const names = []; for (let i = 0; i < 3; i++) { const r = await w('POST', '/api/owner/backups'); assert.equal(r.status, 200, r.body?.error); names.push(readdirSync(join(dir, 'backups')).sort().at(-1)); await new Promise((ok) => setTimeout(ok, 1050)); }
  const list = readdirSync(join(dir, 'backups')).sort(); assert.deepEqual(list, names.slice(1));
  const r = await w.raw(`/api/owner/backups/${list[1]}`), copy = join(dir, 'restored.db'); writeFileSync(copy, Buffer.from(await r.arrayBuffer()));
  const old = openDb(copy); assert.ok(old.get('SELECT 1 FROM users WHERE id = ?', w.id)); old.close();
  assert.equal((await w.raw(`/api/owner/backups/${names[0]}`)).status, 404); assert.equal((await w.raw('/api/owner/backups/site.db')).status, 404);
});
test('спільна бібліотека: пошук за назвою й автором, вид, мова, порядок, сторінки', async () => {
  const t = await person('teacher', { name: 'Ґанна Їжак' }), o = await person('teacher');
  const put = async (x) => { const r = await make(t, x), id = r.body.id; assert.equal(r.status, 200, r.body.error); assert.equal((await t('POST', `/api/activities/${id}/publish`)).body.error, undefined); return id; };
  const a = await put({ title: 'Їжаки восени' }), b = await put({ title: 'Farm words', subject: 'English', lang: 'en', content: quiz(['A cow says', 'moo', 'baa']) }), c = await put({ title: 'Порахуй', type: 'count', subject: 'Лічба', content: { counts: [{ pic: '🍎', n: 3 }] } });
  const find = async (q) => { const r = await o('GET', `/api/shared?${new URLSearchParams(q)}`); assert.equal(r.status, 200, r.body.error); return r.body; }, ids = async (q) => (await find(q)).rows.map((x) => x.id);
  assert.deepEqual(await ids({ q: 'ЇЖАКИ' }), [a]); assert.equal((await ids({ q: 'ґанна' })).length, 3); assert.deepEqual(await ids({ lang: 'en' }), [b]); assert.deepEqual(await ids({ who: 'kid' }), [c]); assert.deepEqual(await ids({ type: 'quiz', lang: 'uk' }), [a]); assert.deepEqual(await ids({ subject: 'english' }), [b]);
  const d = await put({ title: 'М’яч і п’ять воріт' }); for (const q of ["м'яч", 'МʼЯЧ', 'п`ять', 'мяч']) assert.deepEqual(await ids({ q }), [d], q); assert.equal((await ids({ q: 'ганна' })).length, 4); await t('DELETE', `/api/activities/${d}`);
  assert.deepEqual(await ids({ q: '%' }), []); assert.equal((await find({ q: "' OR 1=1 --" })).total, 0);
  await o('POST', `/api/shared/${a}/add`); assert.equal((await ids({ sort: 'popular' }))[0], a); assert.equal((await ids({ sort: 'fresh' }))[0], c);
  for (let i = 0; i < 30; i++) await put({ title: `Сторінка ${i}` });
  const p1 = await find({ q: 'сторінка', page: 1 }), p2 = await find({ q: 'сторінка', page: 2 }); assert.equal(p1.total, 30); assert.ok(p1.pages >= 2); assert.equal(p1.rows.filter((x) => p2.rows.some((y) => y.id === x.id)).length, 0);
});
test('шкали: одна оцінка в чотирьох виглядах', () => {
  const at = (s, g) => inScale(s, () => String(gradeView(g)));
  assert.equal(at('12', 12), '12'); assert.match(at('100', 12), /^100/); assert.equal(at('5', 12), '5'); assert.equal(at('af', 12), 'A'); assert.equal(at('af', 1), 'F');
});
test('голос: сервер дописує лише тексти, яких немає в готовому наборі; чужий шлях не відкрити', async () => {
  const t = await person('teacher'); recorded.length = 0;
  const body = { title: 'Своє', type: 'pics', subject: 'Увага', content: { cards: [{ q: 'Хто живе в дуплі?', options: ['🦉', '🐟', '🐶'], correct: 0 }] } }, r = await make(t, body); assert.equal(r.status, 200, r.body.error);
  const own = linesOf('pics', JSON.parse(db.get('SELECT content FROM activities WHERE id = ?', r.body.id).content)).find((x) => x.text.includes('дуплі')), id = lineId('uk', own.text);
  await until(() => recorded.length > 0 && voice.state().waiting === 0); assert.ok(recorded.some((x) => x.id === id));
  const f = await fetch(`${base}/voice/uk/${id}.mp3`); assert.equal(f.status, 200); assert.equal(f.headers.get('content-type'), 'audio/mpeg');
  const before = recorded.length; assert.equal((await t('PUT', `/api/activities/${r.body.id}`, { ...body, title: 'Інша назва' })).status, 200); await new Promise((ok) => setTimeout(ok, 60)); assert.equal(recorded.length, before);
  assert.equal((await fetch(`${base}/voice/uk/${'0'.repeat(16)}.mp3`)).status, 204); assert.equal((await fetch(`${base}/voice/uk/..%2f..%2fsite.mp3`)).status, 404);
  assert.equal(prepareText('Де  «котик» —  тут 🐱', 'uk').normalize('NFC'), '<uk>Де "котик" - тут.</uk>');
  const quiet = polish(Float32Array.from({ length: 48000 }, (_, i) => (i > 20000 && i < 30000 ? Math.sin(i / 20) * 0.01 : 0)), 24000); assert.ok(quiet.length < 16000); assert.ok(Math.max(...quiet) > 0.1);
});
test('голос: кожна фраза набору має запис', { skip: !existsSync(new URL('../public/voice/en', import.meta.url)) && 'набір ще не записано' }, () => {
  const all = pack(), files = new Set(['uk', 'en'].flatMap((l) => readdirSync(new URL(`../public/voice/${l}`, import.meta.url)).map((f) => `${l}/${f}`)));
  assert.deepEqual(all.filter((x) => !files.has(`${x.lang}/${x.id}.mp3`)).map((x) => x.text), []); assert.equal(files.size, all.length);
});
test('журнал збоїв: повтори складаються, ключів і параметрів немає, бачить лише власник', async () => {
  const g = client(), text = 'TypeError: x is null\nat f (https://klitynka.test/v/0123456789/js/player.js:5:1)';
  for (let i = 0; i < 3; i++) assert.equal((await g('POST', '/api/oops', { text, place: `/r/${'a'.repeat(32)}?t=secret` })).status, 200);
  await g('POST', '/api/oops', { text: '' });
  const t = await person('teacher'); assert.equal((await t('DELETE', '/api/owner/problems')).status, 403);
  db.run('UPDATE users SET owner = 1 WHERE id = ?', t.id);
  const [x, ...rest] = (await t('GET', '/api/owner')).body.problems; assert.equal(rest.length, 0); assert.equal(x.n, 3); assert.equal(x.place, '/r/…'); assert.ok(!/klitynka\.test|0123456789|secret/.test(JSON.stringify(x)));
  assert.equal((await t('DELETE', '/api/owner/problems')).status, 200); assert.equal((await t('GET', '/api/owner')).body.problems.length, 0);
  assert.deepEqual((await g('GET', '/api/health')).body, { ok: true });
});
test('вставити на чужий сайт можна лише вправу за посиланням; заблокований учитель поширювати не може', async () => {
  const t = await person('teacher'), a = (await make(t)).body, { share } = (await t('POST', `/api/activities/${a.id}/share`, { on: true })).body, csp = async (p) => (await t.raw(p)).headers.get('content-security-policy');
  assert.match(await csp(`/s/${share}`), /frame-ancestors \*/); for (const p of ['/', '/activities', `/s/${share}/x`, '/login']) assert.match(await csp(p), /frame-ancestors 'none'/, p);
  assert.equal((await client()('GET', `/api/share/${share}`)).status, 200); db.run('UPDATE users SET blocked = 1 WHERE id = ?', t.id);
  assert.equal((await client()('GET', `/api/share/${share}`)).status, 404); assert.ok(!(await (await t.raw(`/s/${share}`)).text()).includes('Вправа'));
});
test('великі відповіді стискаються, підказку без дозволу вчителя за посиланням не дають', async () => {
  const r = await fetch(`${base}/api/library`, { headers: { 'accept-encoding': 'br' } }); assert.equal(r.headers.get('content-encoding'), 'br'); assert.ok((await r.json()).length > 50);
  const t = await person('teacher'), a = (await make(t, { look: { hint: 'off' } })).body, { share } = (await t('POST', `/api/activities/${a.id}/share`, { on: true })).body, g = client(), { token } = (await g('POST', `/api/share/${share}/start`, { name: 'Оля' })).body;
  assert.equal((await g('POST', `/api/run/${token}/hint`, { item: 0, options: ['4', '5'] })).status, 409);
});

test('кожна готова вправа відкривається за прямим посиланням і має опис для пошуковиків', async () => {
  const c = client(), bad = [];
  for (let i = 0; i < LIBRARY.length; i++) { const r = await c.raw(`/try/${i}`), html = r.status === 200 ? await r.text() : ''; if (!html.includes('og:image') || html.includes('noindex')) bad.push(`${i} ${LIBRARY[i].title}: ${r.status}`); }
  assert.deepEqual(bad, []);
});

test('заставка до запуску: пояснення для старого браузера не залежить від решти сайту', async () => {
  const html = await (await fetch(`${base}/`)).text(), src = /<script src="([^"]*boot\.js)">/.exec(html)?.[1];
  assert.match(html, /<main[^>]*><div class="boot">/); assert.match(src, /^\/v\/\w+\/js\/boot\.js$/);
  const code = await (await fetch(base + src)).text();
  assert.doesNotMatch(code, /=>|\bconst\b|\blet\b|`|\?\?|\?\./, 'лише синтаксис, який розуміють старі браузери');
});
test('паролі: учителеві від 8 символів і не з найпростіших, учневі досить 6', async () => {
  const reg = (role, login, password) => client()('POST', '/api/register', { role, name: 'Проба', login, password, agree: true }).then((r) => r.status);
  for (const p of ['short-1', '12345678', '87654321', 'qwertyui', 'aaaaaaaa', 'password1', 'Пароль123', 'klitynka2026', 'weakone1']) assert.equal(await reg('teacher', 'weakone', p), 400, p);
  assert.equal(await reg('teacher', 'weakone', 'дощ і сонце'), 200); assert.equal(await reg('student', 'weakkid', 'k4m9xt'), 200); assert.equal(await reg('student', 'weakkid2', 'demo123'), 400);
  const t = await person('teacher'); assert.equal((await t('POST', '/api/account/password', { old: 'secret-1', password: '12345678' })).status, 400);
  await t('POST', '/api/account/password', { old: 'secret-1', password: 'дощ і сонце' }); assert.equal((await client()('POST', '/api/login', { login: t.login, password: 'дощ і сонце' })).status, 200);
});
test('демокабінети: на хостингу пароль не діє, на ноутбуці діє, команда прибирає лише незмінені', async () => {
  const d = openDb(join(dir, 'demo.db')), pass = await hashPassword(DEMO_PASS), own = await hashPassword('secret-1');
  const add = (role, login, p) => d.insert('INSERT INTO users (role,name,login,pass,created) VALUES (?,?,?,?,1)', role, login, login, p), t = add('teacher', 'teacher', pass); add('student', 'student1', pass); add('student', 'student2', own); const real = add('student', 'real', own);
  const c = d.insert("INSERT INTO classes (teacher_id,name,code,created) VALUES (?,'А','ABCDEF',1)", t); d.run('INSERT INTO members VALUES (?,?,1)', c, real);
  const enter = async (hosted, login, password) => { const s = createApp(d, { hosted }); await new Promise((ok) => s.listen(0, '127.0.0.1', ok)); const r = await fetch(`http://127.0.0.1:${s.address().port}/api/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ login, password }) }); await r.arrayBuffer(); s.closeAllConnections(); s.close(); return r.status; };
  assert.deepEqual([await enter(true, 'teacher', DEMO_PASS), await enter(false, 'teacher', DEMO_PASS), await enter(true, 'student2', 'secret-1')], [403, 200, 200]);
  const demo = await demoUsers(d); assert.deepEqual(demo.map((u) => u.login), ['teacher', 'student1']); assert.deepEqual(guests(d, demo), ['real']);
  dropDemo(d, demo); assert.deepEqual(d.all('SELECT login FROM users ORDER BY id').map((u) => u.login), ['student2', 'real']); d.close();
});
test('мало місця: старі копії поступаються новій, остання лишається, файли не приймаються', async () => {
  const d = openDb(join(dir, 'space.db')), at = join(dir, 'space'); let room = Infinity; const b = createBackups(d, at, { keep: 5, free: () => room });
  const files = () => readdirSync(at).sort(), old = ['01', '02', '03'].map((x) => `klitynka-2026-01-${x}-000000.db`);
  await b.make(); const size = b.list()[0].size; for (const f of old) writeFileSync(join(at, f), Buffer.alloc(size)); const [fresh] = files().slice(-1);
  // Місця не вистачить, навіть якщо прибрати все: нічого не чіпаємо.
  room = 0; assert.equal(b.short(), true); await assert.rejects(b.make()); assert.equal(files().length, 4); assert.equal(b.failed(), true);
  // Бракує рівно однієї копії: зникає найстаріша.
  let gone = size * 11.1 - size / 2; const c = createBackups(d, at, { keep: 5, free: () => gone + (4 - files().filter((f) => !f.endsWith('.part')).length) * size });
  await new Promise((ok) => setTimeout(ok, 1050)); await c.make(); assert.deepEqual(files().slice(0, 3), [old[1], old[2], fresh]); assert.equal(files().length, 4); assert.equal(c.failed(), false); d.close();
  const t = await person('teacher'), png = Buffer.concat([Buffer.from('\x89PNG\r\n\x1a\n', 'latin1'), Buffer.alloc(100)]), send = () => t.raw('/api/files?kind=pic&name=a', { method: 'POST', body: png, headers: { 'Content-Type': 'application/octet-stream' } });
  assert.equal((await send()).status, 200); space = 100 * 1048576; assert.equal((await send()).status, 507); space = Infinity;
});
test('копії поза сервером: зашифровані, за днями тижня, відкриваються лише з паролем, збій видно', async () => {
  const at = join(dir, 'off'), d = openDb(join(dir, 'off.db')), got = []; let answer = 200;
  const store = createServer(async (req, res) => { const b = []; for await (const c of req) b.push(c); got.push({ url: req.url, headers: req.headers, body: Buffer.concat(b) }); res.writeHead(answer).end(answer === 200 ? '' : '<Error><Code>AccessDenied</Code></Error>'); });
  await new Promise((ok) => store.listen(0, '127.0.0.1', ok));
  const env = { BACKUP_S3_ENDPOINT: `http://127.0.0.1:${store.address().port}`, BACKUP_S3_BUCKET: 'kopii', BACKUP_S3_KEY: 'k', BACKUP_S3_SECRET: 's', BACKUP_S3_PASS: 'довгий пароль копій' };
  assert.equal(createOffsite({}), null); assert.match(createOffsite({ ...env, BACKUP_S3_KEY: '' }).state.error, /не всі/); assert.match(createOffsite({ ...env, BACKUP_S3_PASS: 'short' }).state.error, /12/);
  const b = createBackups(d, at, { offsite: createOffsite(env) }); const { name } = await b.make();
  answer = 403; await b.share(); assert.match(b.offsite.error, /403 AccessDenied/); assert.equal(b.offsite.at, null);
  answer = 200; await b.share(); await b.share(); assert.equal(got.length, 2, 'ту саму копію двічі не надсилаємо'); assert.equal(b.offsite.error, null);
  const x = got[1]; assert.match(x.url, /^\/kopii\/klitynka-den-[1-7]\.enc$/); assert.equal(x.headers['x-amz-content-sha256'], createHash('sha256').update(x.body).digest('hex')); assert.ok(!x.body.includes('SQLite format'));
  const enc = join(dir, 'copy.enc'), out = join(dir, 'copy.db'); writeFileSync(enc, x.body);
  await assert.rejects(unseal(enc, out, 'інший пароль тут'), /пароль/); assert.ok(!existsSync(out)); await unseal(enc, out, env.BACKUP_S3_PASS); assert.deepEqual(readFileSync(out), readFileSync(join(at, name)));
  x.body[x.body.length - 30] ^= 1; writeFileSync(enc, x.body); await assert.rejects(unseal(enc, `${out}2`, env.BACKUP_S3_PASS)); store.close(); d.close();
});
test('перший власник: з налаштувань, один раз, чужий кабінет власником не стає', async () => {
  const d = openDb(':memory:'); assert.equal(await firstOwner(d, {}), null); assert.equal(await firstOwner(d, { OWNER_LOGIN: 'artem', OWNER_PASSWORD: '12345678' }), null);
  d.run("INSERT INTO users (role,name,login,pass,created) VALUES ('teacher','Чужий','artem','x',1)"); assert.equal(await firstOwner(d, { OWNER_LOGIN: 'artem', OWNER_PASSWORD: 'дощ і сонце' }), null);
  assert.ok(await firstOwner(d, { OWNER_LOGIN: 'Vlasnyk', OWNER_PASSWORD: 'дощ і сонце' })); assert.equal(await firstOwner(d, { OWNER_LOGIN: 'druhyi', OWNER_PASSWORD: 'дощ і сонце' }), null);
  assert.deepEqual(d.all('SELECT login FROM users WHERE owner = 1').map((u) => u.login), ['vlasnyk']); d.close();
});
test('спільний хостинг: місце рахуємо за дозволеним, стиснене береться з диска', async () => {
  const at = mkdtempSync(join(dir, 'quota-')), keep = { ...process.env }; writeFileSync(join(at, 'a'), Buffer.alloc(3 * 1048576)); mkdirSync(join(at, 'b')); writeFileSync(join(at, 'b', 'c'), Buffer.alloc(1048576));
  try {
    process.env.DISK_LIMIT_MB = '8'; assert.equal(freeIn(at), 4 * 1048576); assert.equal(keepFree(), 1048576); process.env.DISK_LIMIT_MB = '1'; assert.equal(freeIn(at), 0);
    process.env.PACK_DIR = join(at, 'pack'); const body = Buffer.from('слово '.repeat(500)), one = await packOnce(body), files = readdirSync(process.env.PACK_DIR); assert.equal(files.length, 2);
    assert.deepEqual(await packOnce(body), one); assert.equal(gunzipSync(one.gzip).toString(), body.toString()); assert.equal(brotliDecompressSync(one.br).toString(), body.toString());
  } finally { for (const k of ['DISK_LIMIT_MB', 'PACK_DIR']) if (k in keep) process.env[k] = keep[k]; else delete process.env[k]; }
});
test('кабінет учня й список класу потребують згоди батьків, а «Приватність» знає, де лежать дані', async () => {
  const kid = (more) => client()('POST', '/api/register', { role: 'student', name: 'Мак Іван', login: `zgoda${++n}`, password: 'secret-1', ...more });
  assert.equal((await kid({})).status, 400); assert.equal((await kid({ agree: 'on' })).status, 400); assert.equal((await kid({ agree: true })).status, 200);
  assert.equal((await client()('POST', '/api/register', { role: 'teacher', name: 'Коваль Ірина', login: `zgoda${++n}`, password: 'secret-1' })).status, 200);
  const t = await person('teacher'), cls = (await t('POST', '/api/classes', { name: '5-А' })).body, add = (more) => t('POST', `/api/classes/${cls.id}/students`, { names: ['Мак І.'], ...more });
  assert.equal((await add({})).status, 400); assert.equal((await add({ agree: true })).status, 200);
  assert.ok('host' in (await client()('GET', '/api/about')).body);
});
