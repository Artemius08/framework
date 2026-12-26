// Імпорт списком: питання з Excel, Word, тексту чи таблиці перетворюються на вміст вправи. Файл не залишає браузера.
import { $ } from './i18n.js';

const clean = (v) => String(v ?? '').replace(/[\u00a0\u200b]/g, ' ').replace(/\s+/g, ' ').trim();
const MARK_BEFORE = /^\s*[*+✓✔]\s*/, MARK_AFTER = /\s*(?:\*|\(\+\)|✓|✔|\((?:правильно|правильна|вірно|вірна|correct|right|true)\))\s*$/i;
const NUM = /^\s*(?:№\s*)?\d{1,3}\s*[.)]\s*/, LETTER = /^\s*([a-zа-яіїєґ])\s*[.)]\s*/i, BULLET = /^\s*[-–—•▪◦]\s+/;
/** Рядок варіанта без позначок і чи позначено його правильним. */
function option(line) {
  let t = line, right = false;
  const strip = () => { if (MARK_BEFORE.test(t)) { right = true; t = t.replace(MARK_BEFORE, ''); } };
  strip(); t = t.replace(LETTER, '').replace(NUM, '').replace(BULLET, ''); strip();
  if (MARK_AFTER.test(t)) { right = true; t = t.replace(MARK_AFTER, ''); }
  return { text: clean(t), right };
}
const columns = (l) => l.split('\t').map(clean);
const rowsOf = (text) => text.replace(/\r/g, '').split('\n');

function quiz(text) {
  const lines = rowsOf(text), out = [], notes = [];
  const table = lines.filter((l) => columns(l).filter(Boolean).length >= 3).length, full = lines.filter((l) => clean(l)).length;
  const push = (q, opts, extra = {}, at) => {
    const seen = new Set(), list = opts.filter((o) => o.text && !seen.has(o.text.toLowerCase()) && seen.add(o.text.toLowerCase())).slice(0, 6);
    if (!q) return;
    if (list.length < 2) { notes.push($`«${q.slice(0, 40)}»: потрібно щонайменше два варіанти`); return; }
    let correct = list.findIndex((o) => o.right);
    if (correct < 0) { correct = 0; if (!at) notes.push($`«${q.slice(0, 40)}»: правильну не позначено, взято перший варіант`); }
    out.push({ q, options: list.map((o) => o.text), correct, ...extra });
  };
  if (table && table >= full / 2) {
    // Таблиця: запитання, правильна відповідь, далі хибні. Перший рядок може бути заголовком.
    lines.filter((l) => clean(l)).forEach((l, i) => {
      const [q, ...rest] = columns(l);
      if (i === 0 && /^(№|питання|запитання|question)/i.test(q) && /відпов|варіант|правильн|answer|option/i.test(rest[0] ?? '')) return;
      const [a, b] = /^\d+\.?$/.test(q) && rest.length > 2 ? [rest[0], rest.slice(1)] : [q, rest];
      push(a.replace(NUM, ''), b.map(option), {}, true);
    });
    return { content: { questions: out }, n: out.length, notes };
  }
  let cur = null, gap = true;
  const numOf = (l) => /^\s*(?:№\s*)?(\d{1,3})\s*([.)])/.exec(l);
  // Нове запитання без порожнього рядка: наступний номер у тому самому записі.
  const nextOne = (l) => { const m = numOf(l); return !!m && !!cur.num && cur.opts.length > 1 && Number(m[1]) === Number(cur.num[1]) + 1 && m[2] === cur.num[2]; };
  const done = () => { if (cur) push(cur.q, cur.opts, cur.extra); cur = null; };
  for (const raw of lines) {
    const l = clean(raw);
    if (!l) { gap = true; continue; }
    const key = /^(відповідь|правильна відповідь|(?:correct |right )?answer)\s*[:–-]\s*(.+)$/i.exec(l), tip = /^(пояснення|підказка|explanation|hint)\s*[:–-]\s*(.+)$/i.exec(l);
    if (cur && key) {
      const v = clean(key[2]).replace(/[.)]$/, ''), at = 'абвгдеєж'.indexOf(v.toLowerCase()), lat = 'abcdefgh'.indexOf(v.toLowerCase());
      const byLetter = v.length === 1 ? cur.opts.findIndex((o) => o.letter === v.toLowerCase()) : -1, k = byLetter >= 0 ? byLetter : cur.opts.findIndex((o) => o.text.toLowerCase() === v.toLowerCase());
      const hit = k >= 0 ? k : v.length === 1 ? Math.max(at, lat) : -1;
      cur.opts.forEach((o, i) => { o.right = i === hit; }); if (hit < 0 && v.length > 1) cur.opts.push({ text: v, right: true });
      gap = false; continue;
    }
    if (cur && tip) { cur.extra[/^(поя|exp)/i.test(tip[1]) ? 'why' : 'hint'] = tip[2]; gap = false; continue; }
    const marked = MARK_BEFORE.test(l) || LETTER.test(l) || BULLET.test(l);
    if (cur && (marked || (!gap && !nextOne(l)))) { cur.opts.push({ ...option(l), letter: LETTER.exec(l.replace(MARK_BEFORE, ''))?.[1].toLowerCase() }); gap = false; continue; }
    done(); cur = { q: clean(l.replace(NUM, '')), num: numOf(l), opts: [], extra: {} }; gap = false;
  }
  done();
  return { content: { questions: out }, n: out.length, notes };
}
const YES = /^(правда|так|вірно|правильно|true|yes|t|\+|1)$/i, NO = /^(неправда|ні|невірно|неправильно|хибно|false|no|f|[-–—]|0)$/i;
function truefalse(text) {
  const notes = [], out = [];
  for (const raw of rowsOf(text)) {
    if (!clean(raw)) continue;
    const m = raw.includes('\t') ? [null, ...columns(raw)] : /^(.+?)(?:\s*;\s*|\s+[-–—]\s+|\s*[(])([^;()]+)\)?\s*$/.exec(clean(raw)), v = clean(m?.[2]);
    if (!m || !(YES.test(v) || NO.test(v))) { if (!/^(твердження|statement)/i.test(clean(raw))) notes.push($`«${clean(raw).slice(0, 40)}»: не видно, правда це чи ні`); continue; }
    out.push({ q: clean(m[1]).replace(NUM, ''), answer: YES.test(v) });
  }
  return { content: { statements: out }, n: out.length, notes };
}
function pairs(text) {
  const notes = [], out = [];
  for (const raw of rowsOf(text)) {
    if (!clean(raw)) continue;
    const cols = raw.includes('\t') ? columns(raw).filter(Boolean) : null, m = cols ? cols.length > 1 && [null, ...(/^\d+\.?$/.test(cols[0]) && cols.length > 2 ? cols.slice(1) : cols)] : /^(.+?)(?:\s*;\s*|\s+[-–—=]\s+|\s*:\s+)(.+)$/.exec(clean(raw));
    if (!m) { notes.push($`«${clean(raw).slice(0, 40)}»: між словом і поясненням потрібне тире, крапка з комою або окремий стовпець`); continue; }
    out.push({ a: clean(m[1]).replace(NUM, ''), b: clean(m[2]) });
  }
  return { content: { pairs: out }, n: out.length, notes };
}
function groups(text) {
  const lines = rowsOf(text).filter((l) => clean(l)), out = [], notes = [];
  if (lines.length > 1 && lines.filter((l) => l.includes('\t')).length >= lines.length / 2 && !lines[0].includes(':')) {
    columns(lines[0]).forEach((name, k) => { if (name) out.push({ name, words: lines.slice(1).map((l) => columns(l)[k]).filter(Boolean) }); });
  } else {
    for (const l of lines) { const m = /^([^:]+):\s*(.*)$/.exec(l); if (m) out.push({ name: clean(m[1]), words: m[2].split(/[,;\t]/).map(clean).filter(Boolean) }); else if (out.length) out.at(-1).words.push(...l.split(/[,;\t]/).map((w) => clean(w.replace(BULLET, ''))).filter(Boolean)); else notes.push($`«${clean(l).slice(0, 40)}»: спершу назва групи з двокрапкою`); }
  }
  return { content: { groups: out }, n: out.reduce((n, g) => n + g.words.length, 0), notes };
}
const words = (text) => { const find = [...new Set(text.split(/[\n,;\t]/).map((w) => clean(w).replace(NUM, '')).filter(Boolean))]; return { content: { find }, n: find.length, notes: [] }; };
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
  for (const block of rowsOf(text).join('\n').split(/\n\s*\n/)) {
    const lines = block.split('\n').filter((l) => clean(l)); if (!lines.length) continue;
    const seen = new Set(), q = clean(lines[0]).replace(NUM, ''), extra = {}, opts = [];
    for (const l of lines.slice(1)) {
      const tip = /^(пояснення|підказка|explanation|hint)\s*[:–-]\s*(.+)$/i.exec(clean(l)); if (tip) { extra[/^(поя|exp)/i.test(tip[1]) ? 'why' : 'hint'] = tip[2]; continue; }
      const o = option(clean(l)); if (o.text && !seen.has(o.text.toLowerCase()) && opts.length < 8) { seen.add(o.text.toLowerCase()); opts.push(o); }
    }
    const right = opts.flatMap((o, k) => (o.right ? [k] : []));
    if (opts.length < 3) { notes.push($`«${q.slice(0, 40)}»: потрібно щонайменше три варіанти`); continue; }
    if (!right.length || right.length === opts.length) { notes.push($`«${q.slice(0, 40)}»: позначте зірочкою правильні варіанти, але не всі`); continue; }
    out.push({ q, options: opts.map((o) => o.text), right, ...extra });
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
  ...Object.fromEntries(['match', 'twins', 'anagram', 'guess', 'typing', 'flash', 'crossword'].map((t) => [t, [pairs, $('Кожна пара з нового рядка: слово, тире, пояснення. Або два стовпці таблиці.'), PAIRS]])),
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
    out[name] = how === 0 ? new TextDecoder().decode(raw) : await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
  }
  return out;
}
const xml = (t) => new DOMParser().parseFromString(t, 'application/xml');
const tags = (el, name) => [...el.getElementsByTagName('*')].filter((x) => x.localName === name);
async function readXlsx(buf) {
  const f = await unzip(buf, (n) => /^xl\/(sharedStrings\.xml|worksheets\/sheet\d+\.xml)$/.test(n));
  const text = (el) => tags(el, 't').filter((t) => t.parentNode.localName !== 'rPh').map((t) => t.textContent).join('');
  const shared = f['xl/sharedStrings.xml'] ? tags(xml(f['xl/sharedStrings.xml']), 'si').map(text) : [];
  const first = Object.keys(f).filter((n) => /sheet\d+/.test(n)).sort((a, b) => a.match(/\d+/)[0] - b.match(/\d+/)[0])[0];
  if (!first) throw new Error($('У файлі немає жодного аркуша'));
  return tags(xml(f[first]), 'row').map((r) => {
    const cells = [];
    for (const c of tags(r, 'c')) {
      const col = [...(c.getAttribute('r') ?? '').replace(/\d/g, '')].reduce((n, x) => n * 26 + x.charCodeAt(0) - 64, 0) - 1, t = c.getAttribute('t'), v = tags(c, 'v')[0]?.textContent ?? '';
      cells[col < 0 ? cells.length : col] = (t === 's' ? shared[Number(v)] : t === 'inlineStr' ? text(c) : t === 'b' ? (v === '1' ? $('правда') : $('неправда')) : v).replace(/[\t\n\r]+/g, ' ');
    }
    return Array.from(cells, (x) => x ?? '').join('\t');
  }).join('\n');
}
async function readDocx(buf) {
  const f = await unzip(buf, (n) => n === 'word/document.xml'), body = f['word/document.xml'] && tags(xml(f['word/document.xml']), 'body')[0];
  if (!body) throw new Error($('Це не схоже на документ Word'));
  const para = (p) => tags(p, 'r').map((r) => [...r.childNodes].map((x) => (x.localName === 't' ? x.textContent : x.localName === 'tab' ? ' ' : x.localName === 'br' ? '\n' : '')).join('')).join('');
  return [...body.childNodes].flatMap((x) => (x.localName === 'p' ? [para(x)] : x.localName === 'tbl' ? tags(x, 'tr').map((r) => tags(r, 'tc').map((c) => tags(c, 'p').map(para).join(' ')).join('\t')) : [])).join('\n');
}
/** CSV: роздільник визначаємо за першим рядком, лапки знімаємо. */
export function readCsv(text) {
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
  let t; try { t = new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch { t = new TextDecoder('windows-1251').decode(buf); }
  t = t.replace(/^\ufeff/, '');
  return ext === 'txt' ? t : readCsv(t);
}
