// Імпорт списком: питання з Excel, Word, тексту чи таблиці перетворюються на вміст вправи. Файл не залишає браузера.
import { $, lang } from './i18n.js';

const clean = (v) => String(v ?? '').replace(/[\u200b\u00ad\u2060\ufeff]/g, '').replace(/\s+/g, ' ').trim();
const MARK_BEFORE = /^\s*[*✓✔\u2611]\s*/, PLUS_BEFORE = /^\s*\+\s*/, MARK_AFTER = /\s*(?:\*|\(\+\)|✓|✔|\u2611|\s\+|\((?:правильно|правильна|вірно|вірна|correct|right|true)\))\s*$/i;
// «3.5» і «12.05.2024» це числа, а не третій і дванадцятий рядок списку: після крапки номера цифра не стоїть.
const NUM = /^\s*(?:№\s*\d{1,3}\s*[.):]?\s+|\d{1,3}\s*(?:\)|\.(?!\d))\s*)/, LETTER = /^\s*([a-zа-яіїєґ])\s*([.)])\s*/i, BULLET = /^\s*(?:[-–—•·▪◦●○■□►\uf0b7\uf0a7\uf0d8]\s+|[•▪◦●\uf0b7])/;
const HEAD = /^(?:питання|запитання|завдання|question|task)\s*(?:№\s*)?\d{1,3}\s*[.):]?\s*$/i, HEAD_IN = /^(?:питання|запитання|завдання|question|task)\s*(?:№\s*)?\d{1,3}\s*[.):]\s*/i;
/** Літери списку йдуть підряд: а, б, в або a, b, c. Інакше це ініціали: «Т. Шевченко», «І. Франко». */
const ABC = ['абвгґдеєжзиі', 'абвгдежзиік', 'абвгдеєжзиі', 'abcdefghij'], LAT = { а: 'a', в: 'b', с: 'c', е: 'e' };
const inOrder = (letters) => { const t = letters.join(''), lat = letters.map((c) => LAT[c] ?? c).join(''); return ABC.some((x) => x.startsWith(t) || x.startsWith(lat)); };
/** Рядок варіанта без позначок і чи позначено його правильним. У таблиці плюс є частиною відповіді: «+5». */
function option(line, table) {
  let t = line, star = false, right = false, plus = false, kept = null;
  const strip = () => { if (MARK_BEFORE.test(t)) { star = true; t = t.replace(MARK_BEFORE, ''); } if (!table && PLUS_BEFORE.test(t)) { plus = /^\s*\+\d/.test(t); right = true; t = t.replace(PLUS_BEFORE, ''); } };
  if (MARK_AFTER.test(t)) { star = true; t = t.replace(MARK_AFTER, ''); }
  strip(); t = t.replace(BULLET, ''); strip();
  const all = t, m = LETTER.exec(t), num = !m && NUM.test(t);
  if (m) { if (m[2] === '.') kept = t; t = t.slice(m[0].length); } else t = t.replace(NUM, '');
  strip();
  return { text: clean(t) || clean(all), right: right || star, star, plus, num, letter: m?.[1].toLowerCase(), kept: kept && clean(kept) };
}
/** «а) Київ б) Львів в) Одеса» одним рядком. Що стоїть перед першою літерою, те запитання. */
function inline(l) {
  const all = [...l.matchAll(/(?:^|\s)([*+]?\s*)([a-zа-яіїєґ]|\d{1,2}(?=\s*\)))\s*[.)]\s*(?=\S)/gi)].map((m) => ({ at: m.index, c: m[2].toLowerCase() }));
  for (const abc of [...ABC.map((x) => [...x]), ['1', '2', '3', '4', '5', '6', '7', '8']]) {
    const got = []; for (const x of all) if (x.c === abc[got.length]) got.push(x);
    if (got.length > 1) return { head: clean(l.slice(0, got[0].at)), opts: got.map((x, i) => option(clean(l.slice(x.at, got[i + 1]?.at)))) };
  }
  return null;
}
const columns = (l) => l.split('\t').map(clean);
// Нумерований список із Word копіюється як «1.», табуляція, текст: це не два стовпці.
const ITEM = /^(\s*(?:№?\s*\d{1,3}\s*[.)]|[a-zа-яіїєґ]\s*[.)]|[-–—•·▪◦●○■□►o\uf0b7\uf0a7\uf0d8]))\t+\s*/i;
const rowsOf = (text) => text.replace(/\r\n?|[\v\f\u2028\u2029]/g, '\n').split('\n').map((l) => l.slice(0, 2000).replace(ITEM, '$1 '));
const numOf = (l) => { const m = /^\s*(?:№\s*(\d{1,3})|(\d{1,3})\s*(\)|\.(?!\d)))/.exec(l); return m && { n: Number(m[1] ?? m[2]), how: m[3] ?? '№' }; };

/** Запитання з варіантами у звичайному тексті: [{ q, opts, extra }]. */
function questions(text) {
  const rows = rowsOf(text), lines = rows.map(clean), out = [];
  const marked = (l) => MARK_BEFORE.test(l) || PLUS_BEFORE.test(l) || LETTER.test(l) || BULLET.test(l), asks = (l) => /[?:…]$|_{2,}/.test(l.replace(/\s*\(\d+ бал\S*\)$/i, ''));
  // Word і сайти лишають порожній рядок після кожного абзацу. Тоді він нічого не розділяє, і нове запитання видно за знаком питання чи номером.
  const solid = lines.filter(Boolean), loose = solid.length > 2 && lines.every((l, i) => !l || !lines[i + 1]) && solid.some((l, i) => i && !asks(l)) && solid.some(asks);
  let cur = null, gap = true;
  // «Контрольна робота» перед першим питанням: заголовок, а не запитання. Варіанти «1) 2) 3)» ідуть підряд, номери запитань ні.
  const title = (l, i) => !!cur && !out.length && !cur.opts.length && !cur.num && !asks(cur.q) && numOf(l)?.n === 1 && numOf(lines.slice(i + 1).find(Boolean) ?? '')?.n !== 2;
  const nextOne = (l) => { const m = numOf(l); return !!m && !!cur?.num && cur.opts.length > 1 && m.n === cur.num.n + 1 && m.how === cur.num.how; };
  const done = () => { if (cur) out.push(cur); cur = null; }, start = (l) => { done(); cur = { q: clean(l.replace(HEAD_IN, '').replace(NUM, '')), num: numOf(l), opts: [], extra: {} }; };
  lines.forEach((l, i) => {
    if (!l) { gap = gap || !loose; return; }
    if (HEAD.test(l)) { done(); gap = true; return; }
    const key = /^(?:відповідь|правильна відповідь|правильні відповіді|(?:correct |right )?answers?)\s*[:–-]\s*(.+)$/i.exec(l), tip = /^(пояснення|підказка|explanation|hint)\s*[:–-]\s*(.+)$/i.exec(l);
    if (cur && key) {
      const v = clean(key[1]).replace(/[.)]$/, ''), many = v.split(/[\s,;]+/).filter(Boolean), same = cur.opts.findIndex((o) => o.text.toLowerCase() === v.toLowerCase());
      const at = (x) => { const c = x.toLowerCase(), k = cur.opts.findIndex((o) => o.letter === c); return k >= 0 ? k : /\d/.test(c) ? Number(c) - 1 : Math.max(...ABC.map((a) => a.indexOf(c))); };
      const short = many.every((x) => /^(?:[a-zа-яіїєґ]|\d{1,2})$/i.test(x)), byPlace = short && (same < 0 || cur.opts.every((o) => o.num || o.letter));
      const hits = (byPlace ? many.map(at) : [same]).filter((k) => k >= 0 && k < cur.opts.length);
      for (const [k, o] of cur.opts.entries()) o.right = o.star = hits.includes(k);
      if (!hits.length && v.length > 1) cur.opts.push({ text: v, right: true, star: true });
      gap = false; return;
    }
    if (cur && tip) { cur.extra[/^(поя|exp)/i.test(tip[1]) ? 'why' : 'hint'] = tip[2]; gap = false; return; }
    if (title(l, i)) { cur = null; gap = true; }
    const row = inline(l);
    if (row && (row.head || cur)) { if (row.head) start(row.head); cur.opts.push(...row.opts); gap = false; return; }
    if (cur && (marked(l) || !(loose ? asks(l) || nextOne(l) : gap || nextOne(l)))) cur.opts.push(...(rows[i].includes('\t') ? columns(rows[i]).filter(Boolean) : [l]).map((x) => option(x)));
    else start(l);
    gap = false;
  });
  done();
  for (const x of out) {
    const letters = x.opts.map((o) => o.letter), list = letters.every(Boolean) && inOrder(letters), pluses = x.opts.filter((o) => o.plus);
    // Кілька «+5» або «+5» поруч із зірочкою: плюс тут знак числа, а не позначка.
    const signs = pluses.length > 1 || (pluses.length && x.opts.some((o) => o.star || (o.right && !o.plus)));
    x.opts = x.opts.map((o) => ({ text: signs && o.plus ? `+${o.text}` : !list && o.kept ? o.kept : o.text, right: signs && o.plus ? o.star : o.right }));
    // «Київ+» без пробілу: позначка, якщо іншої немає і такий варіант один.
    const tails = x.opts.filter((o) => /[\p{L}\d]\+$/u.test(o.text)); if (tails.length === 1 && !x.opts.some((o) => o.right)) { tails[0].right = true; tails[0].text = tails[0].text.slice(0, -1); }
  }
  return out;
}
const unique = (opts, most) => { const seen = new Set(); return opts.filter((o) => o.text && !seen.has(o.text.toLowerCase()) && seen.add(o.text.toLowerCase())).slice(0, most); };

function quiz(text) {
  const lines = rowsOf(text), out = [], notes = [];
  const table = lines.filter((l) => columns(l).filter(Boolean).length >= 3).length, full = lines.filter((l) => clean(l)).length;
  const push = (q, opts, extra = {}, at) => {
    const list = unique(opts, 6);
    if (!q) return;
    if (list.length < 2) { notes.push($`«${q.slice(0, 40)}»: потрібно щонайменше два варіанти`); return; }
    let correct = list.findIndex((o) => o.right);
    if (correct < 0) { correct = 0; if (!at) notes.push($`«${q.slice(0, 40)}»: правильну не позначено, взято перший варіант`); }
    out.push({ q, options: list.map((o) => o.text), correct, ...extra });
  };
  if (table && table > full / 2) {
    // Таблиця: запитання, правильна відповідь, далі хибні. Перший рядок може бути заголовком.
    lines.filter((l) => clean(l)).forEach((l, i) => {
      const [q, ...rest] = columns(l);
      if (i === 0 && /^(№|питання|запитання|question)/i.test(q) && /відпов|варіант|правильн|запитання|питання|answer|option|question/i.test(rest[0] ?? '')) return;
      const [a, b] = /^\d+\.?$/.test(q) && rest.length > 2 ? [rest[0], rest.slice(1)] : [q, rest];
      push(a.replace(NUM, ''), b.filter(Boolean).map((x) => option(x, true)), {}, true);
    });
  } else for (const x of questions(text)) push(x.q, x.opts, x.extra);
  return { content: { questions: out }, n: out.length, notes };
}
const YES = /^(правда|так|вірно|правильно|true|yes|t|\+|1)$/i, NO = /^(неправда|ні|невірно|неправильно|хибно|хиба|false|no|f|[-–—]|0)$/i;
function truefalse(text) {
  const notes = [], out = [];
  for (const raw of rowsOf(text)) {
    if (!clean(raw)) continue;
    // Відповідь стоїть останнім словом рядка: «5 - 3 = 2 - правда».
    const l = clean(raw).replace(/не (?=(?:правда|вірно|правильно)\)?[.!]?$)/i, 'не'), m = raw.includes('\t') ? [null, ...columns(raw).filter(Boolean)] : /^(.*\S)\s*(?:;|\s[-–—=]|[(:,])\s*([^\s;()]+?)\s*\)?[.!]?$/.exec(l), first = /^([+–—-])\s+(.+)$/.exec(l);
    const v = clean(m?.[2]), ok = YES.test(v) || NO.test(v);
    if (ok) out.push({ q: clean(m[1]).replace(NUM, ''), answer: YES.test(v) });
    else if (first) out.push({ q: first[2], answer: first[1] === '+' });
    else if (!/^(твердження|statement)/i.test(clean(raw))) notes.push($`«${clean(raw).slice(0, 40)}»: не видно, правда це чи ні`);
  }
  return { content: { statements: out }, n: out.length, notes };
}
/** Слово і пояснення. «7 - 2 = 5» ділимо за знаком рівності. Там, де відповідь пишуть, нею є число: typed. */
function pairs(text, typed) {
  const notes = [], out = [];
  for (const raw of rowsOf(text)) {
    if (!clean(raw)) continue;
    const l = clean(raw).replace(BULLET, '').replace(NUM, ''), cols = raw.includes('\t') ? columns(raw).filter(Boolean) : null, sum = !cols && !l.includes(';') && /^(.*[\d½¼¾⅓⅔]\s*[-+–−·×*:/÷^²³(].*?|[√(].*?\d.*?)\s*=\s*([^=а-яіїєґ]+)$/i.exec(l);
    if (sum) { out.push(typed ? { a: clean(sum[2]), b: `${clean(sum[1])} = ?` } : { a: clean(sum[1]), b: clean(sum[2]) }); continue; }
    const m = cols ? cols.length > 1 && [null, ...(/^\d+\.?$/.test(cols[0]) && cols.length > 2 ? cols.slice(1) : cols)]
      // Формула з поясненням: «S = a · b; площа», «v = s : t - швидкість».
      : /^([^;]*=[^;]*?)\s*(?:;| [-–—] (?=[а-яіїєґa-z]{3}))\s*(.+)$/i.exec(l) ?? /^(.+?)(?:\s*;\s*|\s+[-–—=]\s+|\s*:\s+)(.+)$/.exec(l) ?? /^(\S.*?)\s{3,}(\S.*)$/.exec(raw.trim()) ?? /^([^–—]+)[–—]([^–—]+)$/.exec(l) ?? /^([a-z][a-z' ]*)\s*[-=]\s*([а-яіїєґ].*)$/i.exec(l) ?? /^([а-яіїєґ][а-яіїєґ'’ ]*)\s*[-=]\s*([a-z].*)$/i.exec(l);
    if (!m) { notes.push($`«${clean(raw).slice(0, 40)}»: між словом і поясненням потрібне тире, крапка з комою або окремий стовпець`); continue; }
    out.push({ a: clean(m[1]).replace(NUM, ''), b: clean(m[2]) });
  }
  return { content: { pairs: out }, n: out.length, notes };
}
/** «0,5; 0,7» ділимо за крапкою з комою, «0,5, 0,7» за комою з пробілом: кома всередині числа лишається. */
const parts = (t) => t.split(/[;\t]/.test(t) ? /[;\t]/ : /,\s/.test(t) ? /,\s+/ : /,/).map((w) => clean(w).replace(/,$/, '')).filter(Boolean);
function groups(text) {
  const lines = rowsOf(text).filter((l) => clean(l)), out = [], notes = [], colon = lines.some((l) => /^[^:]+:/.test(l));
  if (lines.length > 1 && lines.filter((l) => l.includes('\t')).length >= lines.length / 2 && !lines[0].includes(':')) {
    columns(lines[0]).forEach((name, k) => { if (name) out.push({ name, words: lines.slice(1).map((l) => columns(l)[k]).filter(Boolean) }); });
  } else {
    for (const l of lines) { const m = colon ? /^([^:]+):\s*(.*)$/.exec(l) : /^(.+?)\s+[-–—]\s+(.+)$/.exec(l); if (m) out.push({ name: clean(m[1]).replace(NUM, ''), words: parts(m[2]) }); else if (out.length) out.at(-1).words.push(...parts(l.replace(BULLET, ''))); else notes.push($`«${clean(l).slice(0, 40)}»: спершу назва групи з двокрапкою`); }
  }
  return { content: { groups: out }, n: out.reduce((n, g) => n + g.words.length, 0), notes };
}
const words = (text) => { const find = [...new Set(rowsOf(text).join('\n').split(/[\n,;\t]/).map((w) => clean(w).replace(NUM, '').replace(BULLET, '')).filter(Boolean))]; return { content: { find }, n: find.length, notes: [] }; };
const gaps = (text) => ({ content: { text: text.replace(/\t/g, ' ').trim() }, n: (text.match(/\[[^\]]+\]/g) ?? []).length, notes: /\[[^\]]+\]/.test(text) ? [] : [$('Візьміть слова, які треба сховати, у квадратні дужки: Столиця України [Київ]')] });

/** Перший рядок — завдання, під ним рядки в правильному порядку. Між завданнями порожній рядок. */
function ranks(text) {
  const out = [], notes = [];
  for (const block of rowsOf(text).join('\n').split(/\n\s*\n/)) {
    const lines = block.split('\n').flatMap((l) => (l.includes('\t') ? columns(l) : [l])).map(clean).filter(Boolean); if (!lines.length) continue;
    const seq = [...new Set(lines.slice(1).map((l) => l.replace(/^\d{1,2}\s*[.)]\s+/, '').replace(BULLET, '')))].slice(0, 8);
    if (seq.length < 3) { notes.push($`«${lines[0].slice(0, 40)}»: потрібно щонайменше три рядки`); continue; }
    out.push({ q: lines[0].replace(NUM, ''), seq });
  }
  return { content: { ranks: out }, n: out.length, notes };
}
/** Запитання, під ним варіанти; зірочкою позначено всі правильні. */
function choices(text) {
  const out = [], notes = [];
  for (const { q, opts, extra } of questions(text)) {
    const list = unique(opts, 8), right = list.flatMap((o, k) => (o.right ? [k] : []));
    if (list.length < 3) { notes.push($`«${q.slice(0, 40)}»: потрібно щонайменше три варіанти`); continue; }
    if (!right.length || right.length === list.length) { notes.push($`«${q.slice(0, 40)}»: позначте зірочкою правильні варіанти, але не всі`); continue; }
    out.push({ q, options: list.map((o) => o.text), right, ...extra });
  }
  return { content: { choices: out }, n: out.length, notes };
}
/** Речення, а після крапки з комою або в сусідньому стовпці його переклад чи завдання. */
function phrases(text) {
  const out = [], notes = [];
  for (const raw of rowsOf(text)) {
    const [t, q = ''] = (raw.includes('\t') ? columns(raw) : raw.split(/\s*;\s*/)).map(clean), line = (t ?? '').replace(NUM, ''); if (!line) continue;
    const n = line.split(/\s+/).length; if (n < 3 || n > 16) { notes.push($`«${line.slice(0, 40)}»: потрібно від 3 до 16 слів`); continue; }
    out.push({ q, text: line, also: '' });
  }
  return { content: { phrases: out }, n: out.length, notes };
}

const QUIZ = $('Столиця України?\n* Київ\nЛьвів\nОдеса\n\nСкільки днів у тижні?\n5\n* 7\n10');
const PAIRS = $('apple - яблуко\npear - груша');
/** Для яких шаблонів є імпорт: розбір, підказка про формат, приклад. */
export const IMPORTS = {
  quiz: [quiz, $('Запитання, під ним варіанти. Правильний позначте зірочкою або плюсом. Між запитаннями порожній рядок. У таблиці: запитання, правильна відповідь, далі хибні.'), QUIZ],
  wheel: [quiz, $('Запитання, під ним варіанти. Правильний позначте зірочкою або плюсом. Між запитаннями порожній рядок. У таблиці: запитання, правильна відповідь, далі хибні.'), QUIZ],
  multi: [choices, $('Запитання, під ним варіанти. Зірочкою або плюсом позначте всі правильні. Між запитаннями порожній рядок.'), $('Які з цих чисел парні?\n* 4\n7\n* 12\n15')],
  truefalse: [truefalse, $('Кожне твердження з нового рядка, після тире або в сусідньому стовпці: правда чи неправда.'), $('Земля обертається навколо Сонця - правда\nКит це риба - неправда')],
  ...Object.fromEntries(['match', 'twins', 'anagram', 'guess', 'typing', 'flash', 'crossword'].map((t) => [t, [(text) => pairs(text, t === 'typing'), $('Кожна пара з нового рядка: слово, тире, пояснення. Або два стовпці таблиці.'), PAIRS]])),
  groups: [groups, $('Назва групи, двокрапка, слова через кому. Або таблиця, де кожен стовпець є групою.'), $('Іменники: стіл, вікно, книга\nДієслова: бігти, читати')],
  paint: [groups, $('Відповідь, двокрапка, приклади через кому. Кожна відповідь дістане свою фарбу.'), $('5: 2 + 3, 4 + 1\n6: 3 + 3, 5 + 1\n7: 3 + 4, 6 + 1')],
  rank: [ranks, $('Перший рядок є завданням, під ним рядки в правильному порядку. Між завданнями порожній рядок.'), $('Розставте дні тижня\nпонеділок\nвівторок\nсереда')],
  phrase: [phrases, $('Кожне речення з нового рядка. Після крапки з комою або в сусідньому стовпці можна дати переклад чи завдання.'), $('She goes to school every day.; Вона щодня ходить до школи.')],
  wordsearch: [words, $('Слова через кому або кожне з нового рядка.'), $('Київ, Львів, Одеса')],
  gaps: [gaps, $('Текст, у якому сховані слова стоять у квадратних дужках.'), $('Столиця України [Київ]. Вона стоїть на річці [Дніпро].')],
};
export const parseList = (type, text) => IMPORTS[type][0](String(text));

// ── Файли: Excel і Word є архівами з XML, тож розбираємо їх самі, без сторонніх програм. ──
async function unzip(buf, want) {
  const v = new DataView(buf), bad = () => { throw new Error($('Не вдалося прочитати файл. Збережіть його ще раз або скопіюйте текст')); };
  let e = buf.byteLength - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) bad();
  const out = {}; let p = v.getUint32(e + 16, true);
  for (let i = 0, n = v.getUint16(e + 10, true); i < n; i++) {
    if (v.getUint32(p, true) !== 0x02014b50) bad();
    const how = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true), name = new TextDecoder().decode(new Uint8Array(buf, p + 46, nl)), at = v.getUint32(p + 42, true);
    p += 46 + nl + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
    if (!want(name)) continue;
    const from = at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true), raw = new Uint8Array(buf, from, size);
    if (how && typeof DecompressionStream === 'undefined') throw new Error($('Цей браузер застарий і таких файлів не відкриває. Скопіюйте текст із файлу й вставте його сюди'));
    out[name] = how === 0 ? new TextDecoder().decode(raw) : await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
  }
  return out;
}
const xml = (t) => new DOMParser().parseFromString(t, 'application/xml');
const tags = (el, name) => [...el.getElementsByTagName('*')].filter((x) => x.localName === name), child = (el, name) => [...(el?.childNodes ?? [])].find((x) => x.localName === name);
const val = (el, name = 'val') => [...(el?.attributes ?? [])].find((a) => a.localName === name)?.value;

/** Вбудовані вигляди чисел Excel, які важливі для змісту: відсотки, дроби, дати й час. */
const FORMATS = { 9: '0%', 10: '0.00%', 12: '# ?/?', 13: '# ??/??', 14: 'dd.mm.yyyy', 15: 'd.mm.yy', 16: 'd.mm', 17: 'mmm.yy', 18: 'h:mm', 19: 'h:mm:ss', 20: 'h:mm', 21: 'h:mm:ss', 22: 'd.mm.yy h:mm', 45: 'mm:ss', 46: 'h:mm:ss', 47: 'mm:ss' };
/** Число таким, яким його видно в таблиці. У файлі замість 1,1 лежить 1.1000000000000001, а замість дати її порядковий номер. */
export function shown(v, format = '') {
  const n = Number(v), f = format.replace(/"[^"]*"|\\.|\[[^\]]*\]/g, '').split(';')[0].toLowerCase();
  if (!String(v).trim() || !Number.isFinite(n)) return String(v);
  const two = (x) => String(x).padStart(2, '0'), dec = (x) => { const t = String(Number(x.toPrecision(15))); return lang() === 'en' ? t : t.replace('.', ','); };
  const time = /[hs]/.test(f), day = /[dy]|mmm/.test(f) || (/m/.test(f) && !time);
  if (day || time) { const d = new Date(Math.round((n - 25569) * 86400) * 1000); return [day && [two(d.getUTCDate()), two(d.getUTCMonth() + 1), ...(/y/.test(f) ? [d.getUTCFullYear()] : [])].join('.'), time && `${two(d.getUTCHours())}:${two(d.getUTCMinutes())}`].filter(Boolean).join(' '); }
  if (f.includes('%')) return `${dec(n * 100)}%`;
  if (/[?#\d]\/[?#\d]/.test(f)) for (let b = 1; b < 100; b++) { const a = Math.abs(n) * b; if (Math.abs(a - Math.round(a)) < 1e-6) { const all = Math.round(a), whole = Math.floor(all / b), rest = all % b; return (n < 0 ? '-' : '') + [whole || !rest ? whole : '', rest ? `${rest}/${b}` : ''].filter((x) => x !== '').join(' '); } }
  return dec(n);
}
async function readXlsx(buf) {
  const f = await unzip(buf, (n) => /^xl\/(sharedStrings\.xml|styles\.xml|worksheets\/sheet\d+\.xml)$/.test(n));
  const text = (el) => tags(el, 't').filter((t) => t.parentNode.localName !== 'rPh').map((t) => t.textContent).join('');
  const shared = f['xl/sharedStrings.xml'] ? tags(xml(f['xl/sharedStrings.xml']), 'si').map(text) : [];
  const look = f['xl/styles.xml'] && xml(f['xl/styles.xml']), own = look ? Object.fromEntries(tags(look, 'numFmt').map((x) => [val(x, 'numFmtId'), val(x, 'formatCode') ?? ''])) : {};
  const formats = look ? tags(tags(look, 'cellXfs')[0] ?? look, 'xf').map((x) => own[val(x, 'numFmtId')] ?? FORMATS[val(x, 'numFmtId')] ?? '') : [];
  const first = Object.keys(f).filter((n) => /sheet\d+/.test(n)).sort((a, b) => a.match(/\d+/)[0] - b.match(/\d+/)[0])[0];
  if (!first) throw new Error($('У файлі немає жодного аркуша'));
  return tags(xml(f[first]), 'row').map((r) => {
    const cells = [];
    for (const c of tags(r, 'c')) {
      const col = [...(c.getAttribute('r') ?? '').replace(/\d/g, '')].reduce((n, x) => n * 26 + x.charCodeAt(0) - 64, 0) - 1, t = c.getAttribute('t'), v = tags(c, 'v')[0]?.textContent ?? '';
      cells[col < 0 ? cells.length : col] = (t === 's' ? shared[Number(v)] ?? '' : t === 'inlineStr' ? text(c) : t === 'b' ? (v === '1' ? $('правда') : $('неправда')) : t === 'str' || t === 'e' ? v : shown(v, formats[c.getAttribute('s')])).replace(/[\t\n\r]+/g, ' ');
    }
    return Array.from(cells, (x) => x ?? '').join('\t');
  }).join('\n');
}

const UP = { ...Object.fromEntries([...'⁰¹²³⁴⁵⁶⁷⁸⁹'].map((c, i) => [i, c])), '-': '⁻', '−': '⁻', '+': '⁺', n: 'ⁿ' }, LOW = { ...Object.fromEntries([...'₀₁₂₃₄₅₆₇₈₉'].map((c, i) => [i, c])), '-': '₋', '−': '₋', '+': '₊' };
const small = (t, set) => ([...t].every((c) => c in set) ? [...t].map((c) => set[c]).join('') : t), wrap = (t) => (/[\s+\-−·*/=]/.test(t.trim()) ? `(${t.trim()})` : t.trim());
/** Текст Word: степені, індекси, дроби й корені з формул лишаються собою, а не зливаються в одне число. */
const flat = (el) => [...el.childNodes].map((x) => {
  const n = x.localName, kid = (name) => { const k = child(x, name); return k ? flat(k) : ''; };
  if (!n || /^(?:pPr|rPr|del|moveFrom|delText|instrText|drawing|pict|object|Fallback|softHyphen)$|^\w+Pr$/.test(n)) return '';
  if (n === 't') return x.textContent;
  if (n === 'tab') return ' ';
  if (n === 'br' || n === 'cr') return '\n';
  if (n === 'noBreakHyphen') return '-';
  if (n === 'f') return `${wrap(kid('num'))}/${wrap(kid('den'))}`;
  if (n === 'sSup') return kid('e') + small(kid('sup'), UP);
  if (n === 'sSub') return kid('e') + small(kid('sub'), LOW);
  if (n === 'rad') return `${small(kid('deg'), UP)}√${wrap(kid('e'))}`;
  if (n === 'r') { const t = flat(x), v = val(child(child(x, 'rPr'), 'vertAlign')); return v === 'superscript' ? small(t, UP) : v === 'subscript' ? small(t, LOW) : t; }
  return flat(x);
}).join('');
async function readDocx(buf) {
  const f = await unzip(buf, (n) => /^word\/(?:document|numbering|styles)\.xml$/.test(n)), body = f['word/document.xml'] && tags(xml(f['word/document.xml']), 'body')[0];
  if (!body) throw new Error($('Це не схоже на документ Word'));
  // Номери й літери списків Word малює сам, у тексті їх немає: відновлюємо, бо за ними видно, де нове запитання.
  const lists = {}, nums = f['word/numbering.xml'] ? xml(f['word/numbering.xml']) : null, counts = {};
  if (nums) { const kinds = Object.fromEntries(tags(nums, 'abstractNum').map((a) => [val(a, 'abstractNumId'), tags(a, 'lvl').map((l) => [val(child(l, 'numFmt')) ?? '', val(child(l, 'lvlText')) ?? ''])])); for (const n of tags(nums, 'num')) lists[val(n, 'numId')] = kinds[val(child(n, 'abstractNumId'))] ?? []; }
  const styled = f['word/styles.xml'] ? Object.fromEntries(tags(xml(f['word/styles.xml']), 'style').map((x) => [val(x, 'styleId'), child(child(x, 'pPr'), 'numPr')])) : {};
  const label = (p) => {
    const pr = child(p, 'pPr'), at = child(pr, 'numPr') ?? styled[val(child(pr, 'pStyle'))], id = val(child(at, 'numId')), lvl = Number(val(child(at, 'ilvl')) ?? 0), [kind, look] = lists[id]?.[lvl] ?? []; if (!kind || kind === 'none') return '';
    if (kind === 'bullet') return '• ';
    const c = counts[id] ??= []; c[lvl] = (c[lvl] ?? 0) + 1; c.length = lvl + 1;
    const end = look.trim().endsWith(')') ? ')' : '.', k = c[lvl] - 1;
    return `${/letter/i.test(kind) ? 'abcdefghij'[k] ?? k + 1 : /russian|ukrainian/i.test(kind) ? 'абвгдежзик'[k] ?? k + 1 : k + 1}${end} `;
  };
  /** Увесь рядок жирний, підкреслений чи виділений кольором. */
  const bold = (p) => { const runs = tags(p, 'r').filter((r) => flat(r).trim()); return runs.length > 0 && runs.every((r) => { const pr = child(r, 'rPr'); return ['b', 'u', 'highlight', 'shd'].some((k) => { const x = child(pr, k), v = val(x); return x && !['0', 'false', 'none', 'auto', 'FFFFFF'].includes(k === 'shd' ? val(x, 'fill') : v); }); }); };
  const rows = [], walk = (el) => { for (const x of el.childNodes) {
    if (x.localName === 'p') { const t = flat(x); rows.push({ t: t.trim() ? label(x) + t : t, bold: bold(x) }); } else if (x.localName === 'tbl') for (const r of tags(x, 'tr')) rows.push({ t: tags(r, 'tc').map((c) => tags(c, 'p').map((p) => flat(p)).join(' ').replace(/[\t\n]+/g, ' ')).join('\t') });
    else if (/^(?:sdt|sdtContent|ins|customXml|AlternateContent|Choice)$/.test(x.localName ?? '')) walk(x);
  } };
  walk(body);
  // Правильний варіант у Word часто просто жирний: якщо такий серед варіантів один, це і є позначка.
  for (let i = 0; i < rows.length; i++) { if (!LETTER.test(rows[i].t)) continue; let j = i; while (j < rows.length && LETTER.test(rows[j].t)) j++; const set = rows.slice(i, j), strong = set.filter((r) => r.bold); if (set.length > 1 && strong.length === 1 && !set.some((r) => option(clean(r.t)).right)) strong[0].t += ' *'; i = j - 1; }
  return rows.map((r) => r.t).join('\n');
}
/** CSV: роздільник визначаємо за першим рядком, лапки знімаємо. */
export function readCsv(text) {
  text = text.replace(/^\ufeff/, '');
  const head = text.split('\n')[0], sep = ['\t', ';', ','].sort((a, b) => head.split(b).length - head.split(a).length)[0];
  if (!head.includes(sep)) return text;
  let out = '', quoted = false;
  for (let i = 0; i < text.length; i++) { const c = text[i]; if (c === '"') { if (quoted && text[i + 1] === '"') { out += '"'; i++; } else quoted = !quoted; } else if (quoted && /[\n\r\t]/.test(c)) out += ' '; else out += !quoted && c === sep ? '\t' : c; }
  return out;
}
export async function readFile(file) {
  if (file.size > 10 * 1048576) throw new Error($('Файл завеликий: до 10 МБ'));
  const buf = await file.arrayBuffer(), ext = file.name.toLowerCase().split('.').pop();
  if (ext === 'xlsx') return readXlsx(buf);
  if (ext === 'docx') return readDocx(buf);
  if (!['txt', 'csv', 'tsv'].includes(ext)) throw new Error($('Підходять файли .xlsx, .docx, .csv і .txt. Старі .xls та .doc збережіть у новому форматі'));
  // «Текст Юнікод» з Excel і Блокнота має дві мітки на початку, старі файли збережено в кодуванні Windows.
  const [x, y] = new Uint8Array(buf, 0, Math.min(2, buf.byteLength)), wide = x === 255 && y === 254 ? 'utf-16le' : x === 254 && y === 255 ? 'utf-16be' : null;
  let t; try { t = new TextDecoder(wide ?? 'utf-8', { fatal: true }).decode(buf); } catch { t = new TextDecoder('windows-1251').decode(buf); }
  t = t.replace(/^\ufeff/, '');
  return ext === 'txt' ? t : readCsv(t);
}
