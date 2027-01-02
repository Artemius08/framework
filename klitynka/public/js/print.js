// Аркуш для друку. У вікні друку браузера можна зберегти його і як PDF.
import { $, lang } from './i18n.js';
import { h, s, pl, link, btn, get, picture, rich, isKid, head, empty, SKILLS, skillOf } from './ui.js';
import { learnNames, bare } from './pics.js';
import { puzzlePart, wholePuzzle, dotsPaper, spotPaper } from './kidplay.js';
import { canvas } from './paint.js';
import { PAINTS } from './arts.js';
import { qr } from './qr.js';
import { siteBase, isLocal } from './share.js';

/** Сітка філворда для вчителя: літери знайдених слів виділено. */
function foundGrid(v) {
  const cells = [...v.grid], n = v.size, on = new Set();
  for (const { word } of v.items) {
    const w = [...word];
    find: for (let i = 0; i < cells.length; i++) for (const [dx, dy] of [[1, 0], [0, 1], [1, 1]]) {
      const x = i % n, y = Math.floor(i / n), path = w.map((_, k) => (y + dy * k) * n + x + dx * k);
      if (x + dx * (w.length - 1) >= n || y + dy * (w.length - 1) >= n || !path.every((at, k) => cells[at].toLowerCase() === w[k].toLowerCase())) continue;
      for (const at of path) on.add(at);
      break find;
    }
  }
  return h('div', { class: 'p-search found', style: `--n:${n}` }, cells.map((c, i) => h('span', { class: on.has(i) ? 'on' : null }, c.toUpperCase())));
}

const line = (cls = '') => h('i', { class: `p-line ${cls}` });
const ABC = $('АБВГДЕ');
const opt = (o, k) => h('li', null, h('b', null, `${ABC[k]}) `), o.pics ? o.pics.map((p) => picture(p, '', '')) : o.pic ? picture(o.pic) : rich(o.text ?? o.v ?? o));
/** Варіант для того, хто ще не читає: без літери «А)», у рамці, яку зручно обвести. */
const ring = (o) => h('li', null, o.pics ? o.pics.map((p) => picture(p, '', '')) : o.pic ? picture(o.pic) : rich(o.text ?? o.v ?? o));
const scene = (x) => x?.peek ? h('div', { class: 'p-scene p-peek' }, h('div', null, x.peek.map((p) => picture(p, '', ''))), h('b', null, '→'), h('div', null, x.peek.map((p, i) => (i === x.out ? h('i', { class: 'p-box' }) : picture(p, '', ''))))) : x && h('div', { class: 'p-scene' }, x.shadow ? picture(x.shadow, 'shadow', $('Тінь')) : x.sum ? [Array.from({ length: x.sum.a }, () => picture(x.sum.pic, '', '')), h('b', null, x.sum.op === '-' ? `− ${x.sum.b}` : '+'), x.sum.op === '+' && Array.from({ length: x.sum.b }, () => picture(x.sum.pic, '', '')), h('b', null, '='), h('i', { class: 'p-box' })] : [(x.row ?? x.pics).map((p) => picture(p)), x.row && h('i', { class: 'p-box' })]);
function mazeSvg({ size: n, cells, hero, goal }) {
  const U = 60, walls = [];
  for (let i = 0; i < n * n; i++) { const x = (i % n) * U, y = Math.floor(i / n) * U; if (!(cells[i] & 1) && i % n < n - 1) walls.push(`M${x + U} ${y}v${U}`); if (!(cells[i] & 2) && i < n * (n - 1)) walls.push(`M${x} ${y + U}h${U}`); }
  const img = (p, c) => s('image', { href: picture(p).getAttribute('src'), x: c * U + 9, y: c * U + 9, width: 42, height: 42 });
  return s('svg', { viewBox: `-6 -6 ${n * U + 12} ${n * U + 12}`, class: 'p-maze' }, s('rect', { width: n * U, height: n * U, fill: '#fff', stroke: '#000', 'stroke-width': 6 }), s('path', { d: walls.join(''), stroke: '#000', 'stroke-width': 6, 'stroke-linecap': 'round', fill: 'none' }), img(hero, 0), img(goal, n - 1));
}
const cards = (list) => h('ul', { class: 'p-cards' }, list.map((x) => h('li', null, x)));
/** Короткі рядки у три стовпчики, згори вниз. Не columns: під час друку Safari їх не робить. */
const thirds = (cls, n) => ({ class: cls, style: `--r:${Math.ceil(n / 3)}` });
const two = (a, b) => h('div', { class: 'p-two' }, h('ol', null, a.map((x) => h('li', null, x))), h('ul', null, b.map((x) => h('li', null, x))));

/** Білий малюнок із номерами завдань або, для ключа, вже зафарбований. */
function numbered(v, items = null) {
  const c = canvas(v.art, v.flags);
  v.items.forEach((x) => { for (const k of x.cells) if (items) c.fill(k, v.paints[v.groups.indexOf(items[x.i].answer)]); else c.label(k, String(x.n)); });
  c.svg.classList.add('still'); return c.svg;
}
/** Дитячий аркуш: запитання один раз угорі, великі картинки, відповідь обводять. */
function kidBody(v) {
  const same = v.items.every((x) => x.prompt === v.items[0].prompt), sum = v.items.some((x) => x.scene?.sum);
  return [h('p', { class: 'p-task' }, same && [rich(v.items[0].prompt), ' '], sum ? $('Впиши число в клітинку.') : $('Обведи правильну відповідь.')),
    h('ol', { class: `p-list ws-list ws-${v.type}` }, v.items.map((x) => h('li', null, !same && h('div', { class: 'p-q' }, rich(x.prompt)), x.pic && h('div', { class: 'p-pic' }, picture(x.pic)), scene(x.scene), !sum && h('ul', { class: 'p-rings' }, x.options.map(ring)))))];
}
/** Зірочки в кінці: дитина сама розфарбовує, як їй вдалося. */
const praise = () => h('p', { class: 'p-stars' }, h('span', null, $('Розфарбуй зірочки. Як тобі вдалося?')), Array.from({ length: 3 }, () => s('svg', { viewBox: '0 0 24 24' }, s('path', { d: 'M12 2.6l2.9 6 6.5.9-4.7 4.6 1.1 6.5L12 17.5l-5.8 3.1 1.1-6.5L2.6 9.5l6.5-.9z', fill: '#fff', stroke: '#000', 'stroke-width': 1.2, 'stroke-linejoin': 'round' }))));
function body(v) {
  const seq = (fn) => h('ol', { class: 'p-list' }, v.items.map((x) => h('li', null, fn(x))));
  switch (v.type) {
    case 'match': return [h('p', { class: 'p-task' }, $('З’єднай лініями слово та пояснення.')), two(v.items.map((x) => rich(x.prompt)), v.pool.map(rich))];
    case 'groups': return [h('p', { class: 'p-task' }, $('Випиши слова у відповідні групи.')), h('p', { class: 'p-bank' }, v.items.map((x) => h('span', null, rich(x.prompt)))), h('div', { class: 'p-groups' }, v.groups.map((g) => h('div', null, h('h3', null, rich(g)))))];
    case 'paint': return [h('p', { class: 'p-task' }, $('Розв’яжи завдання. Знайди частину з таким самим номером і зафарбуй її кольором відповіді.')), h('ul', { class: 'p-paints' }, v.groups.map((g, i) => h('li', null, s('svg', { viewBox: '0 0 20 20' }, s('circle', { cx: 10, cy: 10, r: 8.5, fill: PAINTS[v.paints[i]][1], stroke: '#000', 'stroke-width': 1.2 })), h('b', null, rich(g)), ` — ${PAINTS[v.paints[i]][0]}`))),
      h('div', { class: 'p-art' }, numbered(v)), h('ol', thirds('p-tasks', v.items.length), v.items.map((x) => h('li', { value: x.n }, rich(x.prompt), line('short'))))];
    case 'gaps': return [h('p', { class: 'p-task' }, $('Встав пропущені слова.')), h('p', { class: 'p-bank' }, v.pool.map((x) => h('span', null, rich(x)))), h('p', { class: 'p-gaps' }, v.parts.map((p) => (typeof p === 'string' ? rich(p) : line())))];
    case 'anagram': return [h('p', { class: 'p-task' }, $('Склади слово з літер.')), seq((x) => [h('div', null, rich(x.prompt)), h('div', { class: 'p-letters' }, x.letters.map((c) => h('span', null, c.toUpperCase()))), h('div', { class: 'p-letters' }, x.letters.map(() => h('span', { class: 'void' })))])];
    case 'rank': return [h('p', { class: 'p-task' }, $('Постав номери по порядку.')), seq((x) => [rich(x.prompt), h('ul', { class: 'p-ranks' }, x.steps.map((t) => h('li', null, h('i', { class: 'p-box' }), rich(t))))])];
    case 'multi': return [h('p', { class: 'p-task' }, $('Познач усі правильні відповіді.')), seq((x) => [rich(x.prompt), h('ul', { class: 'p-ranks' }, x.ticks.map((t) => h('li', null, h('i', { class: 'p-box' }), rich(t))))])];
    case 'phrase': return [h('p', { class: 'p-task' }, $('Склади речення зі слів і запиши його.')), seq((x) => [h('div', null, rich(x.prompt)), h('p', { class: 'p-bank' }, x.words.map((w) => h('span', null, w))), line('wide')])];
    case 'guess': return [h('p', { class: 'p-task' }, $('Впиши слово по літерах.')), seq((x) => [h('div', null, rich(x.prompt)), h('div', { class: 'p-letters' }, x.slots.map((c) => (c.c ? h('b', null, c.c) : h('span', { class: 'void' }))))])];
    case 'twins': return [h('p', { class: 'p-task' }, $('Розріж картки, поклади написом донизу й шукай пари.')), h('div', { class: 'p-twins' }, cards(v.cards.map((x) => h('span', null, rich(x.t)))))];
    case 'typing': return [h('p', { class: 'p-task' }, $('Впиши слово.')), seq((x) => [rich(x.prompt), line('wide')])];
    case 'flash': return [h('p', { class: 'p-task' }, $('Розріж по лініях і склади картки навпіл.')), h('div', { class: 'p-flash' }, v.items.map((x) => h('div', null, h('b', null, rich(x.prompt)), h('span', null, rich(x.back)))))];
    case 'crossword': {
      const on = new Map();
      for (const x of v.items) for (let k = 0; k < x.len; k++) { const id = `${x.y + (x.down ? k : 0) + 1}/${x.x + (x.down ? 0 : k) + 1}`; on.set(id, on.get(id) || (k ? 0 : x.n)); }
      const clues = (down) => {
        const [first, ...rest] = v.items.filter((x) => x.down === down).sort((a, b) => a.n - b.n).map((x) => h('p', null, h('b', null, `${x.n}. `), rich(x.prompt)));
        // Заголовок іде на сторінку разом із першою підказкою.
        return first && h('div', null, h('div', { class: 'p-keep' }, h('h3', null, down ? $('По вертикалі') : $('По горизонталі')), first), rest);
      };
      return [h('div', { class: 'p-cross', style: `--w:${v.w}` }, [...on].map(([id, n]) => h('i', { style: `grid-area:${id}` }, n || ''))), h('div', { class: 'p-two' }, clues(false), clues(true))];
    }
    case 'wordsearch': return [h('p', { class: 'p-task' }, $('Знайди слова: вони йдуть праворуч, вниз і навскіс.')), h('div', { class: 'p-search', style: `--n:${v.size}` }, [...v.grid].map((c) => h('span', null, c.toUpperCase()))), h('p', { class: 'p-bank' }, v.items.map((x) => h('span', null, rich(x.prompt))))];
    case 'labels': return [h('p', { class: 'p-task' }, $('Підпиши позначки на малюнку.')), h('div', { class: 'p-pic' }, picture(v.pic), v.items.map((x, k) => h('b', { style: `left:${x.x}%;top:${x.y}%` }, String(k + 1)))), h('p', { class: 'p-bank' }, v.pool.map((x) => h('span', null, rich(x)))), h('ol', { class: 'p-names' }, v.items.map(() => h('li', null, line())))];
    case 'trace': return [h('p', { class: 'p-task' }, $('Обведи олівцем.')), h('div', { class: 'p-trace' }, v.items.map((x) => s('svg', { viewBox: '0 0 580 120' }, [60, 175, 290, 405, 520].map((cx, k) => s('text', { x: cx, y: 100, 'text-anchor': 'middle', class: k ? 'dash' : 'full' }, x.glyph)))))];
    case 'puzzle': return [h('p', { class: 'p-task' }, $('Розріж по лініях і склади картинку.')), v.items.map(({ puzzle: p }) => h('div', { class: 'p-puzzle' }, h('div', { class: 'p-parts', style: `--c:${p.cols}` }, p.parts.map((k) => puzzlePart(p, k))), wholePuzzle(p, 'p-whole')))];
    case 'diff': return [h('div', { class: 'p-spots' }, v.items.map((x) => h('div', null, h('p', { class: 'p-task' }, $`Знайди й обведи ${pl(x.diff.n, $('відмінність'), $('відмінності'), $('відмінностей'))}.`), h('div', null, spotPaper(x.diff, 'a'), spotPaper(x.diff, 'b')))))];
    case 'dots': {
      // Однакове завдання пишемо один раз: тоді п’ять картинок уміщаються на сторінку.
      const same = v.items.every((x) => x.prompt === v.items[0].prompt), task = (t) => h('p', { class: 'p-task' }, `${t}.`);
      return [same && task(v.items[0].prompt), h('div', { class: 'p-dotted' }, v.items.map((x) => h('div', null, !same && task(x.prompt), dotsPaper(x.dots))))].filter(Boolean);
    }
    case 'maze': return [h('p', { class: 'p-task' }, $('Проведи героя до мети.')), h('div', { class: 'p-mazes' }, v.items.map((x) => mazeSvg(x.maze)))];
    case 'memory': return [h('p', { class: 'p-task' }, $('Розріж картки, поклади малюнком донизу й шукай пари.')), cards(v.cards.map((p) => picture(p)))];
    case 'sort': return [h('p', { class: 'p-task' }, v.ask ? rich(v.ask) : $('Розклади по кошиках: проведи лінії.')), h('p', { class: 'p-pics' }, v.items.map((x) => picture(x.pic))), h('div', { class: 'p-groups' }, v.baskets.map((g) => h('div', null, h('h3', null, rich(g)))))];
    case 'links': return [h('p', { class: 'p-task' }, rich(v.ask), ' ', $('З’єднай лініями.')), h('div', { class: 'p-wires' }, h('ul', null, v.items.map((x) => h('li', null, picture(x.pic), h('i')))), h('ul', null, v.pool.map((p) => h('li', null, h('i'), picture(p)))))];
    case 'order': return [h('p', { class: 'p-task' }, $('Постав номери по порядку.')), seq((x) => [rich(x.prompt), h('div', { class: 'p-order' }, x.cards.map((p) => h('span', null, picture(p), h('i', { class: 'p-box' }))))])];
    default: if (isKid(v.type)) return kidBody(v); return seq((x) => [h('div', { class: 'p-q' }, rich(x.prompt)), x.pic && h('div', { class: 'p-pic' }, picture(x.pic)), scene(x.scene), !x.scene?.sum && h('ol', { class: `p-opts ${x.options.some((o) => bare(o.text ?? o.v ?? o).length > 26) ? 'long' : ''}` }, x.options.map(opt))]);
  }
}
/** Аркуші однієї вправи та ключ до них. want: both — два варіанти, code — QR-код, key — відповіді. */
function papers(r, online, want, later = false) {
  const type = r.view.type, both = want.both && r.second;
  // Буква правильного варіанта: за нею перевіряти швидше, ніж за текстом.
  const letter = (x, q) => { const k = isKid(type) ? -1 : (q?.options ?? []).findIndex((o) => (o.v ?? o) === x.answer); return k < 0 ? '' : `${ABC[k]}) `; };
  const answer = (x, q) => h('li', null, !['maze', 'gaps', 'wordsearch'].includes(type) && [rich(x.prompt), /[?!.:]$/.test(x.prompt) ? ' ' : ': '], h('b', null, letter(x, q), rich(x.answer)), x.why && h('span', { class: 'soft' }, '. ', rich(x.why)));
  const sheet = (v, n) => h('section', { translate: 'no', class: `paper ${isKid(type) ? 'p-kid' : ''} ${n > 1 || later === true ? 'p-next' : ''} ${later === 'flow' ? 'p-flow' : ''}` }, want.code && online && h('div', { class: 'p-code' }, qr(online), $('Те саме на екрані')), h('div', { class: 'p-top' }, h('span', null, $('Ім’я '), line()), h('span', null, $('Дата '), line('short'))), h('h2', null, r.title, n > 0 && h('span', { class: 'p-var' }, $`Варіант ${n}`)), body(v), isKid(type) && !['memory', 'puzzle'].includes(type) && praise());
  const key = want.key && [h('h2', null, $`Відповіді: ${r.title}`), type === 'wordsearch' && foundGrid(r.view), both && h('h3', null, $`Варіант ${1}`), type === 'paint' && h('div', { class: 'p-art key' }, numbered(r.view, r.items)), h('ol', ['gaps', 'wordsearch'].includes(type) ? thirds('p-brief', r.items.length) : null, type === 'paint' ? r.view.items.map((q) => Object.assign(answer(r.items[q.i], q), { value: q.n })) : r.items.map((x, i) => answer(x, r.view.items?.find((q) => q.i === i)))), both && h('h3', null, $`Варіант ${2}`), both && h('ol', type === 'gaps' ? thirds('p-brief', r.second.items.length) : null, r.second.items.map((q) => answer(r.items[q.i], q)))].filter(Boolean);
  return { sheets: both ? [sheet(r.view, 1), sheet(r.second, 2)] : [sheet(r.view, 0)], key };
}
/** Вправи, для яких відповіді не потрібні: їх видно з самого аркуша. */
const PLAIN = ['maze', 'puzzle', 'dots', 'diff'];
/** Код на аркуші веде до тієї самої вправи на екрані. Своя вправа отримує його, лише якщо вчитель уже відкрив її за посиланням. */
const onlineOf = (base, r) => (isLocal(base) || !r.share ? '' : `${base}/s/${r.share}`);
/** Сторінка друку: галочки вгорі, під ними папір. */
function printPage(back, title, checks, draw) {
  const out = h('div'), want = Object.fromEntries(checks.map(([k, , on]) => [k, on])), paint = () => out.replaceChildren(...draw(want));
  paint();
  return h('div', { class: 'page printing' }, h('div', { class: 'no-print' }, back, h('div', { class: 'head' }, h('div', null, h('h1', null, title), h('p', { class: 'soft' }, $('Щоб отримати PDF, оберіть у вікні друку «Зберегти як PDF»'))), h('div', { class: 'row' }, checks.map(([k, name, on]) => h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: on, onchange: (e) => { want[k] = e.target.checked; paint(); } }), name)), btn($('Друкувати'), () => { window.print(); }, 'main')))), out);
}
const answers = (keys) => (keys.length ? [h('section', { translate: 'no', class: 'paper answers' }, keys)] : []);
/** ready – готова вправа, open – її відкрили без кабінету. */
export async function sheetPage(id, ready = false, open = false) {
  const [r, base] = await Promise.all([get(`/${ready ? 'library' : 'activities'}/${id}/print`), siteBase()]), type = r.view.type;
  learnNames(r.view.names);
  const online = ready ? (isLocal(base) ? '' : `${base}/try/${id}`) : onlineOf(base, r);
  return printPage(link($('До вправи'), open ? `/try/${id}` : ready ? `/library/${id}` : `/activities/${id}/preview`, 'back'), $('Друк вправи'), [r.second && ['both', $('Два варіанти'), false], online && ['code', $('QR-код вправи'), isKid(type)], ['key', $('Окремий аркуш із відповідями'), !PLAIN.includes(type)]].filter(Boolean),
    (want) => { const { sheets, key } = papers(r, online, want); return [...sheets, ...answers(key || [])]; });
}
const cover = (name, sub, second, list) => h('section', { class: 'paper p-cover' }, picture('🎒', '', ''), h('h2', null, name), h('p', null, sub), h('div', { class: 'p-top' }, h('span', null, $('Ім’я '), line()), h('span', null, second, ' ', line('short'))), h('ol', null, list.map((r) => h('li', null, r.title))));
/** Робочий зошит: уся папка одним документом, з обкладинкою і відповідями в кінці. */
export async function bookPage(id) {
  const [f, base] = await Promise.all([get(`/folders/${id}/print`), siteBase()]);
  for (const r of f.list) learnNames(r.view.names);
  const back = link($('До моїх вправ'), '/activities', 'back');
  if (!f.list.length) return h('div', { class: 'page' }, back, head($('Робочий зошит')), empty($('У папці поки порожньо'), $('Покладіть у папку вправи, і вони стануть зошитом.')));
  return printPage(back, $`Робочий зошит «${f.name}»`, [['cover', $('Обкладинка'), true], f.list.some((r) => r.second) && ['both', $('Два варіанти'), false], f.list.some((r) => onlineOf(base, r)) && ['code', $('QR-код вправи'), true], f.list.filter((r) => !isKid(r.view.type)).length > 1 && ['flow', $('Економити папір'), false], ['key', $('Відповіді в кінці'), true]].filter(Boolean),
    (want) => {
      // Економно – коли шкільні вправи йдуть одна за одною, а не кожна з нової сторінки. Дитячі аркуші й два варіанти завжди окремо.
      const flow = (r, i) => want.flow && !want.both && i > 0 && !isKid(r.view.type) && !isKid(f.list[i - 1].view.type);
      const all = f.list.map((r, i) => papers(r, onlineOf(base, r), { ...want, key: want.key && !PLAIN.includes(r.view.type) }, flow(r, i) ? 'flow' : i > 0 || want.cover)); return [...(want.cover ? [cover(f.name, $('Робочий зошит'), $('Клас'), f.list)] : []), ...all.flatMap((x) => x.sheets), ...answers(all.flatMap((x) => x.key || []))]; });
}
/** Вправи, яким папір не підходить: картки й пазли треба спершу вирізати. */
const SCREEN = ['memory', 'puzzle'];
const mix = (a) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
/** Зошит для дошкільняти: батьки обирають, що тренувати, а сайт складає аркуші з готових вправ. Кабінет не потрібен. */
export async function kidBook() {
  const [all, base] = await Promise.all([get(`/library?lang=${lang()}`), siteBase()]), pool = all.filter((a) => a.kid && !SCREEN.includes(a.type));
  const on = new Set(Object.keys(SKILLS)), want = { cover: true, code: !isLocal(base), key: false }, out = h('div', { class: 'kb-out' }), saved = new Map(); let size = 10, order = mix(pool), turn = 0;
  // Навички йдуть по черзі, і однакові види вправ не стоять поруч, доки є з чого вибирати.
  const pick = () => {
    const rows = Object.keys(SKILLS).filter((k) => on.has(k)).map((k) => { const seen = {}; return order.filter((a) => skillOf(a.type) === k).map((a) => [seen[a.type] = (seen[a.type] ?? 0) + 1, a]).sort((x, y) => x[0] - y[0]).map((x) => x[1]); }), list = [];
    for (let i = 0; list.length < size && rows.some((r) => r.length > i); i++) for (const r of rows) if (r[i] && list.length < size) list.push(r[i]);
    return list;
  };
  const draw = async () => {
    const now = ++turn, list = pick();
    await Promise.all(list.filter((a) => !saved.has(a.id)).map(async (a) => { const r = await get(`/library/${a.id}/print`); learnNames(r.view.names); saved.set(a.id, r); }));
    if (now !== turn) return;
    const done = list.map((a, i) => papers(saved.get(a.id), isLocal(base) ? '' : `${base}/try/${a.id}`, { ...want, key: want.key && !PLAIN.includes(a.type) }, i > 0 || want.cover));
    out.replaceChildren(...(want.cover ? [cover($('Мої завдання'), $('Зошит із картинками'), $('Вік'), list)] : []), ...done.flatMap((x) => x.sheets), ...answers(done.flatMap((x) => x.key || [])));
  };
  const chips = Object.entries(SKILLS).map(([k, [name, icon]]) => h('button', { type: 'button', class: 'chip', 'aria-pressed': 'true', onclick: (e) => {
    if (on.has(k)) { if (on.size === 1) return; on.delete(k); } else on.add(k);
    e.currentTarget.setAttribute('aria-pressed', String(on.has(k))); draw();
  } }, picture(icon, '', ''), name));
  const tick = (k, name) => h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: want[k], onchange: (e) => { want[k] = e.target.checked; draw(); } }), name);
  await draw();
  return h('div', { class: 'page printing' }, h('div', { class: 'no-print' }, head($('Зошит із картинками'), $('Оберіть, що тренувати, і надрукуйте. Безкоштовно й без реєстрації.')),
    h('div', { class: 'chipset', role: 'group', 'aria-label': $('Що тренувати') }, chips),
    h('div', { class: 'row kb-row' }, h('label', { class: 'check' }, $('Скільки вправ'), ' ', h('select', { onchange: (e) => { size = Number(e.target.value); draw(); } }, [5, 10, 15, 20].map((n) => h('option', { value: n, selected: n === size }, String(n))))),
      tick('cover', $('Обкладинка')), !isLocal(base) && tick('code', $('QR-код вправи')), tick('key', $('Відповіді в кінці')), btn($('Інші вправи'), () => { order = mix(pool); return draw(); }), btn($('Друкувати'), () => { window.print(); }, 'main')),
    h('p', { class: 'small soft' }, $('Щоб отримати PDF, оберіть у вікні друку «Зберегти як PDF»'))), out);
}
