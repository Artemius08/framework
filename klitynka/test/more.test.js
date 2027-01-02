import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { openDb } from '../server/db.js';
import { createApp } from '../server/app.js';
import { parseList, readCsv, shown, IMPORTS } from '../public/js/import.js';
import { cleanContent, viewOf, judge, itemsOf, isCorrect, hintFor } from '../server/content.js';
import { canDrill, drillItem } from '../server/drill.js';
import { BGS } from '../public/js/looks.js';
import { LIBRARY } from '../server/library.js';
import { CHARS, ITEMS, PETS, priceOf, cleanHero } from '../public/js/heroes.js';
import { convert, kindsFor, questionsOf, draw } from '../public/js/convert.js';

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
async function person(role) { const c = client(), r = await c('POST', '/api/register', { role, name: `Особа ${++n}`, login: `more${n}`, password: 'secret-1', agree: true }); assert.equal(r.status, 200); return Object.assign(c, { id: r.body.id }); }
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
  // Улюбленця теж спершу треба відкрити; відпустити можна будь-коли.
  assert.ok(!('pet' in (await a('POST', '/api/my/hero', { kind: 'bear', wear: [], pet: 'chick' })).body.hero)); assert.equal((await a('POST', '/api/my/hero/buy', { id: 'chick' })).status, 409);
  const own = (pet) => cleanHero({ kind: 'fox', wear: [], pet }, ['chick']); assert.equal(own('chick').pet, 'chick'); for (const x of ['star', 'constructor', null, 'cap']) assert.ok(!('pet' in own(x)), String(x));
  for (const id of Object.keys(PETS)) { assert.ok(priceOf(id) > 0, id); assert.ok(existsSync(new URL(`../public/game/pet-${id}.webp`, import.meta.url)), id); assert.ok(!Object.hasOwn(CHARS, id) && !Object.hasOwn(ITEMS, id), id); }
});
test('звіт для батьків відкривається за посиланням, доки його не скасовано', async () => {
  const { t, a, cls, asg } = await levelled(); await solve(a, asg, ['4', '6']);
  const m = (await t('GET', `/api/students/${a.id}/month`)).body; assert.equal(m.works.length, 1); assert.equal(m.avg, 12); assert.equal(m.subjects[0].key, 'Математика');
  const { key } = (await t('POST', `/api/students/${a.id}/parent`, { on: true })).body, guest = client();
  const open = (await guest('GET', `/api/parent/${key}`)).body; assert.equal(open.works.length, 1); assert.ok(!('key' in open)); assert.ok(!/login|more\d/.test(JSON.stringify(open)));
  const other = await person('teacher');
  // До зборів – увесь клас одразу: по звіту на учня, і лише для вчителя цього класу.
  const whole = (await t('GET', `/api/classes/${cls.id}/reports`)).body; assert.equal(whole.name, '3-Б'); assert.deepEqual(whole.list.map((x) => x.works.length).sort(), [0, 1]);
  assert.equal((await other('GET', `/api/classes/${cls.id}/reports`)).status, 404); assert.equal((await a('GET', `/api/classes/${cls.id}/reports`)).status, 403);
  assert.equal((await other('GET', `/api/students/${a.id}/month`)).status, 404); assert.equal((await other('POST', `/api/students/${a.id}/parent`, { on: true })).status, 404); assert.equal((await a('GET', `/api/students/${a.id}/month`)).status, 403);
  await t('POST', `/api/students/${a.id}/parent`, { on: false }); assert.equal((await guest('GET', `/api/parent/${key}`)).status, 404);
});
test('імпорт: списки й таблиці такі, якими їх копіюють із Word, Excel і сайтів', () => {
  const quiz = (t) => parseList('quiz', t).content.questions.map((x) => `${x.q} → ${x.options.map((o, i) => (i === x.correct ? '*' : '') + o).join(' / ')}`), pairs = (t, k = 'match') => parseList(k, t).content.pairs.map((x) => `${x.a} | ${x.b}`);
  for (const [text, want] of [
    ['Скільки буде 1.2 + 2.3?\n3.6\n3.5*\n4.5', ['Скільки буде 1.2 + 2.3? → 3.6 / *3.5 / 4.5']],
    ['2.5 · 2 = ?\n*5\n4.5\n\nКоли День Незалежності?\n24.08.1991*\n16.07.1990', ['2.5 · 2 = ? → *5 / 4.5', 'Коли День Незалежності? → *24.08.1991 / 16.07.1990']],
    ['Хто написав «Кобзар»?\nТ. Шевченко*\nІ. Франко\nЛ. Українка', ['Хто написав «Кобзар»? → *Т. Шевченко / І. Франко / Л. Українка']],
    ['1. Столиця Франції? а) Лондон б) Париж* в) Рим\n2. Автор «Мойсея»? а) Т. Шевченко б) І. Франко*', ['Столиця Франції? → Лондон / *Париж / Рим', 'Автор «Мойсея»? → Т. Шевченко / *І. Франко']],
    ['1.\tСтолиця?\na)\tКиїв*\nb)\tЛьвів\n2.\tРічка?\na)\tДон\nb)\tДніпро*', ['Столиця? → *Київ / Львів', 'Річка? → Дон / *Дніпро']],
    ['Контрольна робота\n1. Столиця України\nКиїв +\nЛьвів\n2. Столиця Польщі\nВаршава+\nКраків', ['Столиця України → *Київ / Львів', 'Столиця Польщі → *Варшава / Краків']],
    ['1. Столиця України?\n\nКиїв*\n\nЛьвів\n\n2. Найдовша річка?\n\nДніпро*\n\nДон\n', ['Столиця України? → *Київ / Львів', 'Найдовша річка? → *Дніпро / Дон']],
    ['Запитання 1\nСтолиця України?\nКиїв*\nЛьвів\nЗапитання 2\nСтолиця Польщі?\nВаршава*\nКраків', ['Столиця України? → *Київ / Львів', 'Столиця Польщі? → *Варшава / Краків']],
    ['Протилежне до −5?\n* +5\n-5\n+10', ['Протилежне до −5? → *+5 / -5 / +10']], ['2+3?\n4\n+5\n6', ['2+3? → 4 / *5 / 6']],
    ['Запитання\tВідповідь\tХибна\tХибна\n|-3|\t3\t-3\t+33', ['|-3| → *3 / -3 / +33']], ['Столиця?\n1) Львів\n2) Київ\n3) Одеса\nВідповідь: 2', ['Столиця? → Львів / *Київ / Одеса']],
  ]) assert.deepEqual(quiz(text), want);
  assert.deepEqual(parseList('multi', 'Парні числа?\nа) 2\nб) 3\nв) 4\nВідповідь: а, в').content.choices[0].right, [0, 2]);
  assert.deepEqual(pairs('1.\tcat - кіт\n•\tsun — сонце\nice-cream - морозиво\ncow-корова\n3.5 - три з половиною\nS = a · b; площа\ndog      собака'), ['cat | кіт', 'sun | сонце', 'ice-cream | морозиво', 'cow | корова', '3.5 | три з половиною', 'S = a · b | площа', 'dog | собака']);
  assert.deepEqual(pairs('7 - 2 = 5\n1.5 + 1 = 2.5', 'typing'), ['5 | 7 - 2 = ?', '2.5 | 1.5 + 1 = ?']); assert.deepEqual(pairs('7 - 2 = 5'), ['7 - 2 | 5']);
  assert.deepEqual(parseList('groups', 'Менші: 0,5; 0,7\nБільші: 1,5, 2,7\nЦілі: 1,2,3').content.groups.map((g) => g.words), [['0,5', '0,7'], ['1,5', '2,7'], ['1', '2', '3']]);
  assert.deepEqual(parseList('truefalse', '5 - 3 = 2 - правда\nКит це риба - не правда.\n1.5 більше за 2 (неправда)\n+ Сніг білий').content.statements, [{ q: '5 - 3 = 2', answer: true }, { q: 'Кит це риба', answer: false }, { q: '1.5 більше за 2', answer: false }, { q: 'Сніг білий', answer: true }]);
  // Число з Excel таким, яким його видно в таблиці.
  assert.deepEqual([shown('1.1000000000000001'), shown('45292', 'dd.mm.yyyy'), shown('0.25', '0%'), shown('1.5', '# ?/?'), shown('12.5', '0.0 "грн"'), shown('0.5', 'h:mm'), shown('7')], ['1,1', '01.01.2024', '25%', '1 1/2', '12,5', '12:00', '7']);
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
  const as = (path, headers) => fetch(base + path, { headers }), page = await (await as('/')).text(), main = /modulepreload" href="(\/v\/[a-f0-9]{10}\/js\/main\.js)"/.exec(page)[1];
  assert.match(page, /<script type="module" src="\/v\/[a-f0-9]{10}\/js\/begin\.js">/);
  const r = await as(main, { 'accept-encoding': 'gzip' }), tag = r.headers.get('etag'); assert.equal(r.headers.get('content-encoding'), 'gzip'); assert.ok(tag); assert.match(r.headers.get('cache-control'), /immutable/); await r.text();
  assert.equal((await as(main, { 'accept-encoding': 'gzip, br' })).headers.get('content-encoding'), 'br'); assert.equal((await as(main, { 'If-None-Match': tag })).status, 304);
  // Адресу старої версії відкривають вкладки, що пережили оновлення: файл є, але на рік його не зберігаємо.
  const old = await as('/v/0123456789/js/main.js'); assert.equal(old.status, 200); assert.equal(old.headers.get('cache-control'), 'no-cache'); await old.text();
  for (const bad of ['/v/0123456789/js/../../../server/app.js', '/v/0123456789/js/%2e%2e/%2e%2e/%2e%2e/server/app.js', '/v/0123456789/sw.js', '/index.html', '/js/nosuch.js']) assert.equal((await as(bad)).status, 404, bad);
  const pic = await as('/bg/meadow.webp', { accept: 'image/avif,image/webp' }), plain = await as('/bg/meadow.webp', { accept: 'image/webp' }); assert.equal(pic.headers.get('content-type'), 'image/avif'); assert.match(pic.headers.get('vary'), /Accept\b/); assert.equal(plain.headers.get('content-type'), 'image/webp'); assert.ok((await pic.arrayBuffer()).byteLength < (await plain.arrayBuffer()).byteLength);
  const sw = await (await as('/sw.js')).text(), all = [...readdirSync(new URL('../public/js', import.meta.url)).filter((f) => f.endsWith('.js')), ...readdirSync(new URL('../public/js/world', import.meta.url)).map((f) => `world/${f}`)];
  for (const f of all) assert.ok(sw.includes(`'${f.slice(0, -3)}'`), f);
  const files = new Function('self', `${sw.slice(0, sw.indexOf('/** Що з даних'))}; return { FILES, SHELL };`)({}); assert.match(files.SHELL, /^klitynka-[a-f0-9]{10}$/); assert.ok(files.FILES.length > 60);
  for (const f of files.FILES) assert.equal((await as(f)).status, 200, f);
});
test('сторінки мають свої адреси: назва й опис для пошуковиків, картинка для месенджерів, закрите не показуємо', async () => {
  const page = async (path) => { const r = await fetch(base + path), html = await r.text(); return { status: r.status, html, title: /<title>(.*?)<\/title>/.exec(html)?.[1], has: (x) => html.includes(x) }; };
  const home = await page('/'), en = await page('/?lang=en');
  assert.equal(home.status, 200); assert.match(home.title, /Клітинка/); assert.match(en.title, /Klitynka/); assert.ok(en.has('<html lang="en">')); assert.ok(home.has('rel="canonical"') && home.has('hreflang="en"')); assert.ok(home.has(`${base}/og/uk.jpg`));
  const quiz = await page('/try/26'), other = await page('/try/126');
  assert.match(quiz.title, /^Дії з дробами: вікторина/); assert.ok(quiz.has('1/2 + 1/4') && quiz.has('/og/space.jpg') && quiz.has('LearningResource')); assert.match(other.title, /^Count in space: /); assert.ok(other.has('<html lang="en">'));
  // Кабінети відкриваються, але для пошуку закриті; вигадана адреса чесно каже «немає».
  const mine = await page('/activities/5/edit'); assert.equal(mine.status, 200); assert.ok(mine.has('content="noindex"') && !mine.has('canonical')); assert.equal((await page('/try/99999')).status, 404); assert.equal((await page('/nosuch')).status, 404);
  const map = await (await fetch(`${base}/sitemap.xml`)).text(); assert.ok(map.includes(`${base}/try/26<`) && !map.includes('/activities')); assert.match(await (await fetch(`${base}/robots.txt`)).text(), /Disallow: \/api\/[\s\S]*sitemap\.xml/);
  const app = await (await fetch(`${base}/manifest.webmanifest`)).json(); for (const i of app.icons) assert.equal((await fetch(base + i.src)).status, 200, i.src);
  for (const f of ['uk', 'en', ...Object.keys(BGS)]) assert.equal((await fetch(`${base}/og/${f}.jpg`)).status, 200, f);
});
test('назва вправи за посиланням потрапляє в перегляд посилання й не може стати розміткою', async () => {
  const t = (await person('teacher')), a = (await t('POST', '/api/activities', { title: '<b>"Столиці"</b>', subject: 'Географія', type: 'quiz', content: { questions: [{ q: 'Столиця Франції?', options: ['Париж', 'Ліон'], correct: 0 }] }, look: { bg: 'sea' } })).body;
  const { share } = (await t('POST', `/api/activities/${a.id}/share`, { on: true })).body; assert.match(share, /^[A-Z2-9]{8}$/);
  const html = await (await fetch(`${base}/s/${share}`)).text(); assert.ok(html.includes('&lt;b&gt;&quot;Столиці&quot;&lt;/b&gt;') && !html.includes('<b>"Столиці"')); assert.ok(html.includes('/og/sea.jpg') && html.includes('content="noindex"'));
  assert.ok(!html.includes('Столиця Франції'), 'запитання до початку не показуємо');
});

test('інший вид вправи: зміст кожної готової вправи переноситься без помилок', () => {
  let made = 0;
  for (const a of LIBRARY) for (const [to, r] of kindsFor(a.type, a.content, a.lang)) {
    assert.doesNotThrow(() => cleanContent(to, r.content), `${a.title}: ${a.type} → ${to}`); made += 1;
  }
  assert.ok(made > 1000);
  const quiz = { questions: [{ q: 'Столиця Франції?', options: ['Рим', 'Париж'], correct: 1 }, { q: '2 + 2 = ?', options: ['4', '5'], correct: 0 }, { q: 'She ___ to school.', options: ['goes', 'go'], correct: 0 }, { q: '', options: ['', ''], correct: 0 }] };
  assert.deepEqual(convert('quiz', quiz, 'match').content.pairs[0], { a: 'Столиця Франції?', b: 'Париж' });
  assert.deepEqual(convert('quiz', quiz, 'crossword').content.pairs.map((p) => p.a), ['Париж', 'goes'], 'число в кросворд не потрапляє');
  const facts = convert('quiz', quiz, 'truefalse').content.statements;
  assert.deepEqual(facts.map((x) => [x.q, x.answer]), [['Столиця Франції? Париж', true], ['2 + 2 = 5', false], ['She goes to school.', true]]);
  assert.equal(facts[1].why, '2 + 2 = 4');
  assert.equal(convert('quiz', { questions: [{ q: '', options: ['', ''], correct: 0 }] }, 'match'), null, 'порожню вправу переносити нікуди');
  assert.deepEqual(convert('gaps', { text: 'Небо [синє]. Трава [зелена].' }, 'typing').content.pairs, [{ a: 'синє', b: 'Небо ___.' }, { a: 'зелена', b: 'Трава ___.' }]);
  assert.equal(convert('truefalse', { statements: [{ q: 'A', answer: true }, { q: 'B', answer: false }] }, 'groups', 'en').content.groups[0].name, 'True');
});

test('порядок і речення: перевірка змісту, оцінювання, інший правильний порядок, імпорт', async () => {
  const rank = { ranks: [{ q: 'Від найменшого', seq: ['1', '2', '3'] }] }, phrase = { phrases: [{ text: 'She goes to school every day.', q: 'Переклад', also: ['Every day she goes to school'] }, { text: 'Сонце світить дуже яскраво!' }] };
  assert.throws(() => cleanContent('rank', { ranks: [{ q: 'а', seq: ['1', '2'] }] })); assert.throws(() => cleanContent('rank', { ranks: [{ q: 'а', seq: ['1', '2', '1'] }] }));
  assert.throws(() => cleanContent('phrase', { phrases: [{ text: 'два слова' }] })); assert.throws(() => cleanContent('phrase', { phrases: [{ text: 'ха ха ха' }] })); assert.throws(() => cleanContent('phrase', { phrases: [{ text: 'She goes to school', also: ['She goes home now'] }] }));
  const r = cleanContent('rank', rank), p = cleanContent('phrase', phrase), v = viewOf('phrase', p, 3).items;
  assert.notEqual(viewOf('rank', r, 5).items[0].steps.join(), '1,2,3'); assert.deepEqual([v[0].tail, v[1].tail, v[1].prompt], ['.', '!', 'Склади речення зі слів']); assert.ok(!v[0].words.some((w) => w.includes('.')), 'крапка не видає останнього слова');
  assert.ok(!JSON.stringify(viewOf('phrase', p, 3)).includes('Every day she'), 'інший порядок учневі не надсилаємо');
  assert.equal(judge('rank', r, 0, '1 → 2 → 3').correct, true); assert.equal(judge('rank', r, 0, '2 → 1 → 3').correct, false);
  assert.equal(judge('phrase', p, 0, 'She goes to school every day').correct, true); assert.equal(judge('phrase', p, 0, 'every day She goes to school').correct, true); assert.equal(judge('phrase', p, 0, 'She goes every day to school').correct, false);
  assert.deepEqual(parseList('rank', 'Числа\n1. 0,3\n2. 0,5\n3. 1.5\n\nМало\nа').content.ranks, [{ q: 'Числа', seq: ['0,3', '0,5', '1.5'] }]);
  assert.deepEqual(parseList('phrase', '1. I like green apples; Я люблю зелені яблука\nкоротке').content.phrases, [{ q: 'Я люблю зелені яблука', text: 'I like green apples', also: '' }]);
});
test('приклади з математики: обчислення правильні, числа в межах, зміст проходить перевірку', async () => {
  const { listFor, contentOf, MATHS } = await import('../public/js/maths.js');
  for (const max of [10, 20, 100, 1000]) for (const hole of [false, true]) {
    const opts = { ops: ['add', 'sub', 'mul', 'div'], max, n: 20, hole }, list = listFor('quiz', opts), same = listFor('paint', opts); assert.ok(list.length >= 8 && same.length >= 8, `${max}`);
    for (const x of [...list, ...same]) {
      const m = /^(\?|\d+) ([+−·:]) (\?|\d+)(?: = (\d+))?$/.exec(x.text), n = (v) => (v === '?' ? x.answer : Number(v)), a = n(m[1]), b = n(m[3]), r = m[4] ? Number(m[4]) : x.answer;
      assert.equal({ '+': a + b, '−': a - b, '·': a * b, ':': a / b }[m[2]], r, x.text); assert.ok([a, b, r].every((v) => Number.isInteger(v) && v >= 0 && v <= max), x.text); assert.ok(!x.near.includes(x.answer) && x.near.length > 2);
    }
    for (const type of MATHS) { const c = cleanContent(type, contentOf(type, type === 'paint' ? same : list, hole)); assert.ok(c); if (type === 'truefalse') for (const [i, s] of c.statements.entries()) assert.equal(s.q === (hole ? list[i].text.replace('?', list[i].answer) : `${list[i].text} = ${list[i].answer}`), s.answer); }
  }
});

test('вгадай слово: слова у відповіді сервера не видно, але правильну літеру сторінка впізнає; пари на картках', async () => {
  const { seal } = await import('../public/js/seal.js'), c = cleanContent('guess', { pairs: [{ a: 'Нова Пошта', b: 'служба' }, { a: 'п’ять', b: 'число' }] }), v = viewOf('guess', c, 9), [x, y] = v.items;
  assert.ok(!/нова|пошта|п.ять/i.test(JSON.stringify(v))); assert.deepEqual([x.slots.length, x.slots[4], y.slots[1]], [10, { c: ' ' }, { c: '’' }]);
  assert.equal(x.slots.map((s, k) => s.c ?? [...x.abc].find((l) => seal(x.salt, k, l) === s.m)).join(''), 'нова пошта', 'слово складається з літер на клавішах');
  assert.notEqual(x.slots[1].m, x.slots[6].m, 'однакові літери мають різні печатки'); assert.equal(judge('guess', c, 0, 'нова пошта').correct, true); assert.equal(judge('guess', c, 0, 'нова пош_а').correct, false);
  assert.throws(() => cleanContent('guess', { pairs: [{ a: '12', b: 'а' }, { a: 'дім', b: 'б' }] }));
  const p = cleanContent('twins', { pairs: [{ a: 'go', b: 'went' }, { a: 'see', b: 'saw' }] }), t = viewOf('twins', p, 3); assert.equal(t.cards.length, 4); assert.deepEqual(t.cards.filter((k) => k.i === 1).map((k) => k.t).sort(), ['saw', 'see']); assert.equal(judge('twins', p, 1, 'saw').correct, true);
  assert.throws(() => cleanContent('twins', { pairs: [{ a: 'go', b: 'x' }, { a: 'see', b: 'x' }] })); assert.throws(() => cleanContent('twins', { pairs: Array.from({ length: 11 }, (_, i) => ({ a: `a${i}`, b: `b${i}` })) }));
});
test('зміна виду: пропуски стають реченнями, речення пропусками, пари — картками й словом по літерах', () => {
  const gaps = convert('gaps', { text: 'Восени листя [жовтіє] і падає. Взимку [йде] сніг.' }, 'phrase').content; assert.deepEqual(gaps.phrases.map((x) => x.text), ['Восени листя жовтіє і падає.', 'Взимку йде сніг.']); assert.ok(cleanContent('phrase', gaps));
  const back = convert('phrase', { phrases: [{ text: 'She goes to school.', q: 'x' }] }, 'gaps'); assert.equal(back.content.text, 'She goes to [school].'); assert.ok(cleanContent('gaps', convert('phrase', { phrases: [{ text: 'She goes to school.', q: 'x' }, { text: 'We like green apples.', q: '' }] }, 'gaps').content));
  const pairs = { pairs: [{ a: 'сонце', b: 'зоря' }, { a: 'місяць', b: 'супутник' }, { a: '1991', b: 'рік' }] }; assert.equal(convert('match', pairs, 'twins').n, 3); assert.equal(convert('match', pairs, 'guess').n, 2);
  // Кожне перетворення готових вправ має проходити ту саму перевірку, що й вправа вчителя.
  for (const a of LIBRARY.filter((x) => !x.kid)) for (const [to, r] of kindsFor(a.type, a.content, a.lang)) if (['phrase', 'twins', 'guess', 'gaps'].includes(to)) assert.doesNotThrow(() => cleanContent(to, { ...r.content, lang: a.lang }), `${a.title} → ${to}`);
});
test('картки, що перевертаються, не мають фільтрів: фільтр робить їх пласкими, і видно лише сорочку', () => {
  const css = ['style.css', 'play.css', 'home.css', 'arcade.css'].map((f) => readFileSync(new URL(`../public/${f}`, import.meta.url), 'utf8')).join('\n').replace(/\/\*[\s\S]*?\*\//g, '');
  for (const [, sel, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) if (sel.split(',').some((s) => /\.(flip|flashcard)(\.[\w-]+|:[\w-]+(\([^)]*\))?)*$/.test(s.trim()))) assert.ok(!/(^|;)(filter|opacity|overflow|mix-blend-mode|clip-path|mask):/.test(body.replace(/\s/g, '')), `${sel.trim()} { ${body} }`);
});
test('кожна картинка, яку показує сайт, справді лежить у теці', async () => {
  const { picUrl } = await import('../public/js/pics.js'), have = new Set(readdirSync(new URL('../public/pics/', import.meta.url))), lost = new Set();
  const js = readdirSync(new URL('../public/js/', import.meta.url)).filter((f) => f.endsWith('.js') && f !== 'en.js');
  for (const f of [...js.map((x) => `../public/js/${x}`), ...readdirSync(new URL('../server/', import.meta.url)).filter((x) => x.endsWith('.js')).map((x) => `../server/${x}`)]) {
    const code = readFileSync(new URL(f, import.meta.url), 'utf8').replace(/^\s*\/\/.*$/gm, '');
    for (const [m] of code.matchAll(/\p{Extended_Pictographic}(\u200d\p{Extended_Pictographic})*/gu)) if (!'✔▪♥©'.includes(m) && !have.has(picUrl(m).split('/').pop())) lost.add(`${f}: ${m}`);
  }
  assert.deepEqual([...lost], []);
});
test('інструменти для уроку мають свої адреси, назви двома мовами й місце в карті сайту', async () => {
  const { pageOf, FOUND } = await import('../server/pages.js'), { TOOLS, toolPath } = await import('../public/js/types.js');
  assert.equal(Object.keys(TOOLS).length, 4);
  for (const k of Object.keys(TOOLS)) assert.ok(FOUND.includes(toolPath(k)), k);
  assert.equal(typeof pageOf, 'function');
  const code = readFileSync(new URL('../public/js/lesson.js', import.meta.url), 'utf8'), howMany = new Function(`${/const howMany = .*;/.exec(code)[0]} return howMany;`)();
  // Жодної групи з однієї дитини, якщо дітей вистачає на пари.
  for (let n = 2; n <= 40; n++) for (let size = 2; size <= 10; size++) { const g = howMany(n, size); assert.ok(g >= 1 && Math.floor(n / g) >= 2, `${n} по ${size}: груп ${g}`); }
});
test('класи видів вправ (t-…) належать лише вправам: інші сторінки їх не чіпають', async () => {
  // Гравець дає полю клас t-<вид>. Однойменний стиль з іншої сторінки ламає вправу.
  const { TYPES, KID_TYPES } = await import('../public/js/types.js'), types = [...Object.keys(TYPES), ...Object.keys(KID_TYPES)].join('|');
  for (const f of ['style', 'home', 'print']) { const css = readFileSync(new URL(`../public/${f}.css`, import.meta.url), 'utf8'); assert.deepEqual(css.match(new RegExp(`\\.t-(${types})\\b`, 'g')) ?? [], [], f); }
});
test('пошук вправ розуміє інші закінчення, порядок слів і апострофи', async () => {
  const { finder } = await import('../public/js/catalog.js'), has = (q, text) => finder(q)(text);
  assert.ok(has('квадратне рівняння', 'Квадратні рівняння, 8 клас')); assert.ok(has('рівняння квадратні', 'Квадратні рівняння, 8 клас'));
  assert.ok(has('пам\'ять', 'Пари Пам’ять')); assert.ok(has('дроб', 'Дії з дробами')); assert.ok(has('5 клас', 'Кути, 5 клас')); assert.ok(has('', 'будь-що'));
  assert.ok(!has('5 клас', 'Кути, 15 клас')); assert.ok(!has('хімія', 'Біологія')); assert.ok(!has('квадратні корені', 'Квадратні рівняння'));
});
test('клас із назви вправи: один, діапазон або жодного; фільтри каталогу вміщаються в адресу', async () => {
  globalThis.document ??= { documentElement: { classList: { contains: () => false } }, addEventListener() {}, querySelector: () => null }; globalThis.location ??= { hash: '', pathname: '/', search: '' };
  const { gradesIn, listPath } = await import('../public/js/catalog.js'), g = (title) => gradesIn({ title });
  assert.deepEqual(g('Відсотки, 6 клас'), [6]); assert.deepEqual(g('Книжки та їхні автори, 5–7 клас'), [5, 6, 7]); assert.deepEqual(g('Лінія часу: світ, 8–10 клас'), [8, 9, 10]);
  assert.deepEqual(g('Додавання до 10, 1 клас'), [1]); assert.deepEqual(g('Перша допомога'), []);
  assert.equal(listPath(), '/training'); assert.equal(listPath({ grade: 5, cat: 'school:math' }), '/training?s=math&g=5'); assert.equal(listPath({ cat: 'kid:count', q: ' ' }), '/training?s=kid%3Acount');
});

test('крапки: контур не перетинає себе, написи не злипаються, порядок лічби правильний в обох мовах', async () => {
  const { SHAPES, DOTS_BY, sizesOf, ringOf } = await import('../public/js/dots-by.js'), { isPic } = await import('../public/js/pics.js');
  const side = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
  for (const pic of Object.keys(SHAPES)) {
    assert.ok(isPic(pic), pic); assert.ok(sizesOf(pic).length >= 3, pic);
    for (const n of sizesOf(pic)) {
      const at = ringOf(pic, n); assert.equal(at.length, n, pic);
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
        assert.ok(Math.hypot(at[i][0] - at[j][0], at[i][1] - at[j][1]) >= 8.9, `${pic}: крапки ${i + 1} і ${j + 1} заблизько одна до одної`);
        const [a, b, c, d] = [at[i], at[(i + 1) % n], at[j], at[(j + 1) % n]];
        if (n === 10 || n === at.length) assert.ok(j === i + 1 || (i === 0 && j === n - 1) || !(side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0), `${pic} ${n}: лінія перетинає себе`);
      }
    }
  }
  const c = cleanContent('dots', { dots: [{ pic: '🐟', n: 10, by: 'two' }, { pic: '🐳', n: 8, by: 'хтозна' }, { pic: '🐐', n: 8, by: 'back' }].slice(0, 2) });
  assert.deepEqual(c.dots.map((x) => x.by), ['two', 'one']);
  assert.throws(() => cleanContent('dots', { dots: [{ pic: '🐐', n: 8, by: 'one' }] })); assert.throws(() => cleanContent('dots', { dots: [{ pic: '🐟', n: 99, by: 'one' }] })); assert.throws(() => cleanContent('dots', { dots: [{ pic: 'toString', n: 8, by: 'one' }] }));
  assert.deepEqual(viewOf('dots', c, 1).items[0].dots.names, ['2', '4', '6', '8', '10', '12', '14', '16', '18', '20']);
  assert.deepEqual(DOTS_BY.back.names(4), ['4', '3', '2', '1']); assert.equal(DOTS_BY.abc.names(20, 'uk').length, 20); assert.equal(DOTS_BY.abc.names(20, 'en').at(-1), 'T');
  const v = viewOf('dots', { ...c, lang: 'en' }, 1); assert.equal(v.items[0].prompt, 'Connect the dots, count in twos');
  assert.equal(isCorrect('dots', itemsOf('dots', c)[0].answer, viewOf('dots', c, 1).items[0].dots.done), true);
});

test('пазли: частини перемішано, розмір і тло перевіряються, відповіді на друк немає', () => {
  const c = cleanContent('puzzle', { puzzles: [{ pic: '🐱', bg: 'sea', size: 9 }, { pic: '🐶', bg: 'хтозна', size: 5 }, { pic: '🦁', size: 6 }] });
  assert.deepEqual(c.puzzles.map((x) => [x.bg, x.size]), [['sea', 9], ['meadow', 4], ['meadow', 6]]);
  for (let seed = 1; seed < 40; seed++) for (const { puzzle: p } of viewOf('puzzle', c, seed).items) {
    const n = p.cols * p.rows, plain = Array.from({ length: n }, (_, k) => k);
    assert.deepEqual([...p.parts].sort((a, b) => a - b), plain); assert.notDeepEqual(p.parts, plain);
  }
  assert.throws(() => cleanContent('puzzle', { puzzles: [] })); assert.throws(() => cleanContent('puzzle', { puzzles: [{ pic: 'не картинка' }] }));
  const done = viewOf('puzzle', c, 1).items[0].puzzle.done;
  assert.equal(isCorrect('puzzle', itemsOf('puzzle', c)[0].answer, done), true);
});

test('контрольна: запитання з різних вправ, порівну й без повторів', () => {
  const quiz = (n, from = 0) => ({ type: 'quiz', lang: 'uk', content: { questions: Array.from({ length: n }, (_, i) => ({ q: `З${from + i}`, options: ['а', 'б'], correct: 0 })) } });
  const pairs = { type: 'match', lang: 'uk', content: { pairs: ['Франція=Париж', 'Польща=Варшава', 'Італія=Рим', 'Чехія=Прага'].map((x) => { const [a, b] = x.split('='); return { a, b }; }) } };
  const sets = [quiz(10), quiz(2, 100), pairs].map(questionsOf);
  assert.equal(sets[2].length, 4);
  const got = draw(sets, 9), kind = (q) => (!q.q.startsWith('З') ? 'пари' : Number(q.q.slice(1)) < 100 ? 'перша' : 'друга');
  assert.equal(got.length, 9); assert.equal(new Set(got.map((q) => q.q)).size, 9);
  const by = Object.groupBy(got, kind); assert.equal(by['друга'].length, 2); assert.ok(by['перша'].length >= 3 && by['пари'].length >= 3);
  assert.equal(draw(sets, 60).length, 16); assert.equal(draw([quiz(3), quiz(3)].map(questionsOf), 60).length, 3);
  assert.equal(cleanContent('quiz', { questions: got }).questions.length, 9);
});

test('сюжети гри: у кожного є картинка, тривимірна сцена, смужка й готові вправи', async () => {
  const { GAMES } = await import('../public/js/looks.js');
  const read = (p) => readFileSync(new URL(`../public/${p}`, import.meta.url), 'utf8'), scenes = ['world', 'plots', 'shows'].map((f) => read(`js/world/${f}.js`)).join('\n'), strips = read('js/game.js');
  for (const [k, [name, about, pic]] of Object.entries(GAMES)) {
    if (k === 'none') continue;
    assert.ok(name && about, k); assert.ok(existsSync(new URL(`../public/game/${pic}.webp`, import.meta.url)), `${k}: картинка ${pic}`);
    assert.match(scenes, new RegExp(`(plot_|^  )${k}\\(\\) \\{`, 'm'), `${k}: сцена`); assert.ok(k === 'build' || strips.includes(`game === '${k}'`), `${k}: смужка`);
    assert.ok(LIBRARY.filter((a) => a.look?.game === k).length >= 8, `${k}: готові вправи`);
  }
  for (const a of LIBRARY) if (a.look?.game) assert.ok(GAMES[a.look.game], a.title);
});

test('знайди відмінності: їх рівно стільки, скільки задано, а картинки не злипаються', async () => {
  const { SCENES, DIFFS, sceneOf, pairOf, gapsOf } = await import('../public/js/scenes-by.js'), { isPic } = await import('../public/js/pics.js'), { PUZZLE_BGS } = await import('../public/js/looks.js');
  assert.deepEqual(Object.keys(SCENES).sort(), [...PUZZLE_BGS].sort());
  for (const bg of Object.keys(SCENES)) {
    const pics = sceneOf(bg); assert.equal(new Set(pics).size, pics.length, bg); assert.deepEqual(pics.filter((p) => !isPic(p)), [], bg); assert.ok(pics.length >= 14, bg);
    for (const n of DIFFS) for (let seed = 1; seed < 25; seed++) {
      const { diff: d } = viewOf('diff', { scenes: [{ bg, n }] }, seed).items[0], gaps = gapsOf(d);
      assert.equal(gaps.length, n, `${bg} ${n} ${seed}`);
      for (const side of ['a', 'b']) {
        const on = d[side].filter(Boolean); assert.ok(on.length >= 5);
        assert.equal(new Set(on.map((x) => x.pic)).size, on.length, 'однакових предметів немає');
        on.forEach((x, i) => on.slice(i + 1).forEach((y) => assert.ok(Math.hypot(x.x - y.x, x.y - y.y) > 62, 'предмети не перекриваються')));
        assert.ok(on.every((x) => x.x > 36 && x.x < 364 && x.y > 36 && x.y < 264));
      }
      // Різницю має бути видно: іншу картинку, порожнє місце, розмір або поворот догори дриґом.
      for (const i of gaps) { const [x, y] = [d.a[i], d.b[i]]; assert.ok(!x || !y || x.pic !== y.pic || Math.abs(x.turn - y.turn) === 180 || Math.max(x.size, y.size) / Math.min(x.size, y.size) > 1.6); }
    }
  }
  const c = cleanContent('diff', { scenes: [{ bg: 'toString', n: 4 }, { bg: 'sea', n: 5 }] }); assert.deepEqual(c.scenes, [{ bg: 'meadow', n: 4 }, { bg: 'sea', n: 5 }]);
  assert.throws(() => cleanContent('diff', { scenes: [{ bg: 'sea', n: 99 }] })); assert.throws(() => cleanContent('diff', { scenes: [] }));
  assert.equal(isCorrect('diff', itemsOf('diff', c)[0].answer, viewOf('diff', c, 3).items[0].diff.done), true);
});

test('кожна річ намальована на кожному героєві, і кожен герой має всі свої картинки', async () => {
  const { CHARS, ITEMS, PETS } = await import('../public/js/heroes.js'), has = (n) => existsSync(new URL(`../public/game/${n}.webp`, import.meta.url));
  const need = [...Object.keys(CHARS).flatMap((k) => [`h-${k}`, `big-${k}`, `rear-${k}`, ...Object.keys(ITEMS).map((w) => `w-${k}-${w}`)]), ...Object.keys(PETS).map((k) => `pet-${k}`)];
  assert.deepEqual(need.filter((n) => !has(n)), []);
});

test('що зникло: рівно одна картинка зі столу серед варіантів, місця перемішані, гра з класом вимкнена', async () => {
  const { canLive } = await import('../server/live.js'); assert.equal(canLive('peek'), false); assert.equal(canLive('quiz'), true);
  const c = cleanContent('peek', { peeks: [{ pics: ['🐶', '🐱', '🐰'], out: 1 }, { pics: ['🍎', '🍌', '🍇', '🍓'], out: 3 }] }), right = itemsOf('peek', c).map((x) => x.answer), seen = new Set();
  assert.deepEqual(right, ['🐱', '🍓']);
  for (let seed = 1; seed < 40; seed++) for (const it of viewOf('peek', c, seed).items) {
    assert.equal(it.scene.peek[it.scene.out], right[it.i]); assert.deepEqual([...it.scene.peek].sort(), [...c.peeks[it.i].pics].sort());
    assert.equal(it.options.length, 3); assert.deepEqual(it.options.map((o) => o.v).filter((p) => it.scene.peek.includes(p)), [right[it.i]]);
    seen.add(it.scene.out);
  }
  assert.ok(seen.size > 2);
  for (const bad of [{ pics: ['🐶', '🐶', '🐰'], out: 0 }, { pics: ['🐶', '🐱'], out: 0 }, { pics: ['🐶', '🐱', '🐰'], out: 3 }]) assert.throws(() => cleanContent('peek', { peeks: [bad] }));
});

test('кілька правильних: лише повний набір без зайвого, порядок не важить', () => {
  const raw = { choices: [{ q: 'Які числа парні?', options: ['4', '7', '12', '15'], right: [2, 0, 0], why: 'Діляться на 2' }] }, c = cleanContent('multi', raw), v = viewOf('multi', c, 5).items[0], ok = (x) => judge('multi', c, 0, x).correct;
  assert.deepEqual(c.choices[0].right, [0, 2]); assert.deepEqual([...v.ticks].sort(), ['12', '15', '4', '7']); assert.ok(!('right' in v) && !('many' in v), 'правильні й їх кількість учневі не надсилаємо');
  assert.ok(ok('12; 4') && ok('4; 12')); for (const x of ['4', '4; 12; 7', '4; 7', '', '4; 4']) assert.equal(ok(x), false, x);
  assert.equal(hintFor('multi', c, 0).text, 'Правильних відповідей тут 2');
  for (const right of [[], [0, 1, 2, 3], [9], null]) assert.throws(() => cleanContent('multi', { choices: [{ q: 'x', options: ['1', '2', '3', '4'], right }] }));
  assert.throws(() => cleanContent('multi', { choices: [{ q: 'x', options: ['1', '2'], right: [0] }] }));
  const got = parseList('multi', '1. Які з них річки?\n* Дніпро\nКиїв\n+ Десна\nПояснення: Київ це місто\n\nБез позначок?\nа\nб\nв'); assert.deepEqual(got.content.choices, [{ q: 'Які з них річки?', options: ['Дніпро', 'Київ', 'Десна'], right: [0, 2], why: 'Київ це місто' }]); assert.equal(got.notes.length, 1);
  const quiz = convert('multi', c, 'quiz').content; assert.equal(quiz.questions[0].options[quiz.questions[0].correct], '4'); assert.ok(!quiz.questions[0].options.includes('12'), 'друга правильна не стає хибною'); assert.equal(convert('multi', c, 'truefalse'), null); assert.equal(convert('quiz', quiz, 'multi'), null);
  assert.ok(canDrill('multi')); assert.ok(drillItem('multi', c, 0, 3).ticks.length === 4);
});

test('інструкція з розміщення: усі налаштування справді є в коді, а файли, на які вона посилається, на місці', () => {
  const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'), code = ['index', 'app', 'ai', 'mail', 'backup', 'offsite', 'first-owner'].map((f) => read(`server/${f}.js`)).join('\n');
  const names = [...read('deploy/klitynka.env.example').matchAll(/^#?([A-Z_]+)=/gm)].map((m) => m[1]); assert.ok(names.length >= 8);
  for (const n of names) assert.match(code, new RegExp(`\\b${n}\\b`), n);
  for (const f of read('deploy/README.md').match(/deploy\/[\w.]+|Caddyfile/g)) assert.ok(read(f.startsWith('deploy/') ? f : `deploy/${f}`).length > 50, f);
  assert.match(read('deploy/klitynka.service'), /EnvironmentFile=\/etc\/klitynka\.env[\s\S]*server\/index\.js[\s\S]*StateDirectory=klitynka/);
});

test('добірки за класом і предметом: свої адреси, назви двома мовами, список посилань без JavaScript', async () => {
  const { shelves, slugOf } = await import('../public/js/shelves.js'), { pageOf, FOUND } = await import('../server/pages.js');
  assert.equal(slugOf('Здоров’я й безпека'), 'zdorovia-y-bezpeka'); assert.equal(slugOf('Українська мова'), 'ukrainska-mova'); assert.equal(slugOf('Art and music'), 'art-and-music'); assert.equal(slugOf('Їжа, згин і щастя'), 'yizha-zghyn-i-shchastia');
  const own = FOUND.filter((p) => p.startsWith('/training/')); assert.ok(own.length > 35); assert.equal(new Set(own).size, own.length); for (const p of own) assert.match(p, /^\/training\/[a-z\d-]{2,60}$/);
  const uk = shelves(LIBRARY.filter((a) => a.lang === 'uk'), 'uk'); assert.ok(uk.every((x) => x.items.length >= 4)); assert.deepEqual(uk.filter((x) => x.kind === 'grade').map((x) => x.value), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  const page = (p) => pageOf(new URL(`https://x.test${p}`), 'https://x.test', {}, { v: '1', first: [] });
  const five = page('/training/5-klas'), art = page('/training/art-and-music');
  assert.equal(five.status, 200); assert.match(five.html, /<html lang="uk">[\s\S]*<title>Інтерактивні вправи для 5 класу/); assert.match(five.html, /<noscript>[\s\S]*<li><a href="\/try\/\d+">[\s\S]*<\/noscript>/); assert.match(five.html, /"@type":"ItemList"/); assert.doesNotMatch(five.html, /noindex/);
  assert.match(art.html, /<html lang="en">[\s\S]*<title>Art and music: interactive exercises online/); assert.equal(page('/training/nemaie-takoho').status, 404);
});

test('схожі вправи: той самий предмет і вік, без повтору самої вправи, різні види', async () => {
  const { alike } = await import('../public/js/shelves.js'), { isKid } = await import('../server/content.js');
  for (const l of ['uk', 'en']) {
    const list = LIBRARY.map((a, id) => ({ ...a, id, kid: isKid(a.type) })).filter((a) => a.lang === l), sub = (a) => a.subject; let same = 0;
    for (const a of list) { const near = alike(list, a.id, sub); assert.equal(near.length, 4, a.title); assert.ok(near.every((x) => x.id !== a.id && x.kid === a.kid), a.title); assert.equal(new Set(near).size, 4); same += near.filter((x) => x.subject === a.subject).length; }
    assert.ok(same / list.length > 2.4, `${l}: ${same / list.length}`);
  }
  assert.deepEqual(alike([], 5, () => 1), []);
});

test('правила з :has() стоять окремо: старий Firefox викидає весь список, де побачив незнайоме', () => {
  const split = (list) => { let depth = 0, part = ''; const out = []; for (const c of list) { if ('(['.includes(c)) depth++; if (')]'.includes(c)) depth--; if (c === ',' && !depth) { out.push(part); part = ''; } else part += c; } return [...out, part]; };
  for (const f of ['style', 'play', 'home', 'arcade', 'print']) {
    const css = readFileSync(new URL(`../public/${f}.css`, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    const mixed = [...css.matchAll(/([^{};]+)\{/g)].map((m) => m[1].trim()).filter((x) => x.includes(':has(') && !x.startsWith('@')).filter((x) => split(x).some((one) => !one.includes(':has(')));
    assert.deepEqual(mixed, [], f);
  }
});

test('стилі світів і стилі ігор не ділять тих самих назв: інакше літак стає завбільшки з пташку', () => {
  // Назви, що стоять у правилі самі, без уточнення: саме вони зачіпають чужі елементи.
  const alone = (f) => { const css = readFileSync(new URL(`../public/${f}.css`, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/:(is|not|where|has)\([^()]*(\([^()]*\)[^()]*)*\)/g, ':x'); return new Set([...css.matchAll(/([^{}]+)\{/g)].flatMap((m) => m[1].split(',')).map((x) => /^\s*\.([\w-]+)\s*$/.exec(x)?.[1]).filter(Boolean)); };
  const games = alone('arcade'); assert.ok(games.has('flyer'));
  for (const f of ['play', 'style', 'home', 'print']) assert.deepEqual([...alone(f)].filter((c) => games.has(c)), [], f);
});
