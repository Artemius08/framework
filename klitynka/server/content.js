// Формати вправ: перевірка введеного вчителем, розбиття на пункти, вигляд для учня без відповідей.
import { topicPic, hashOf } from './topics.js';
import { seal } from '../public/js/seal.js';
import { $, lang } from '../public/js/i18n.js';
import { PICS, picName, isPic, isOwn, isText, textOf, textPic, hasOwn, bare, splitPic } from '../public/js/pics.js';
import { PUZZLE_BGS, BGS, TIMER, LIVES, HINT } from '../public/js/looks.js';
import { PICKY, OPTS } from '../public/js/levels.js';
import { artFor, shares } from '../public/js/arts.js';
import { SHAPES, DOTS_BY, ringOf } from '../public/js/dots-by.js';
import { SCENES, DIFFS, pairOf, sceneOf } from '../public/js/scenes-by.js';
import { inLang } from './lang.js';
import { crossword, wordsearch } from './grids.js';

export class BadInput extends Error {}
const bad = (m) => { throw new BadInput(m); };

// Невидимі знаки з Word і чужих сторінок: м’який перенос, пробіл нульової ширини, напрям письма.
const GHOSTS = /[\u00ad\u200b\u200e\u200f\u2060\ufeff\u202a-\u202e\u2066-\u2069]/g;
// Літери двох абеток, однакові на вигляд.
const CYR = 'авеікмнорстухАВЕІКМНОРСТУХ', LAT = 'abeikmhopctyxABEIKMHOPCTYX', CROSS = { [LAT]: CYR, [CYR]: LAT };
const swap = (t, from) => [...t].map((c) => { const k = from.indexOf(c); return k < 0 ? c : CROSS[from][k]; }).join('');
/** «Kиїв» із латинською K чи «лiс» із латинською i: на вигляд те саме слово, а скласти чи набрати його неможливо. Лишаємо одну абетку, ту, якої в слові більше. */
export const oneAbc = (t) => t.replace(/[a-zа-яіїєґё]+/gi, (w) => {
  const lat = w.match(/[a-z]/gi)?.length ?? 0, cyr = w.length - lat;
  if (!lat || !cyr) return w;
  for (const from of cyr >= lat ? [LAT, CYR] : [CYR, LAT]) { const r = swap(w, from); if (!/[a-z]/i.test(r) || !/[а-яіїєґё]/i.test(r)) return r; }
  return w;
});
const text = (v, what, max = 300) => {
  if (typeof v === 'string') v = oneAbc(v.normalize('NFC').replace(GHOSTS, ''));
  if (typeof v !== 'string' || !v.trim()) bad($`${what}: заповніть поле`);
  v = v.trim().replace(/\s+/g, ' ');
  // Фото стоїть у тексті як my:номер. У довжину воно не входить, але більше двох на одне поле не вміститься.
  if (hasOwn(v)) { if (bare(v).length > max) bad($`${what}: не більше ${max} символів`); if (v.match(/my:[a-f0-9]{32}/g).length > 2) bad($`${what}: не більше двох фото`); return v; }
  if (v.length > max) bad($`${what}: не більше ${max} символів`);
  return v;
};
/** Слово, яке складають або пишуть по літерах: фото тут не підійде, його місце в завданні. */
const spelt = (v, what) => (hasOwn(v) ? bad($`${what}: відповідь пишуть по літерах, тож тут потрібне слово. Фото поставте в завдання`) : v);
const spelled = (r) => { r.pairs.forEach((p, i) => spelt(p.a, $`Рядок ${i + 1}, слово`)); return r; };
/** Запитання: текст, картинка або обидва. Коли є лише картинка, вона і є запитанням. */
const asked = (x, what, max) => (typeof x?.q === 'string' && !x.q.trim() && x.pic ? { q: pic(x.pic, what) } : { q: text(x?.q, what, max) });
const list = (v, what, min, max) => {
  if (!Array.isArray(v) || v.length < min) bad($`${what}: потрібно щонайменше ${min}`);
  if (v.length > max) bad($`${what}: не більше ${max}`);
  return v;
};
const APOS = /[’ʼ‘`´′‛ʹˈ]/g, DASH = /[\u2010-\u2015\u2212]/g;
export const norm = (s) => String(s).normalize('NFC').replace(GHOSTS, '').toLowerCase()
  .replace(APOS, "'").replace(DASH, '-').replace(/\s+/g, ' ').trim();
const letters = (s) => norm(oneAbc(String(s))).replace(/ /g, '');

// ── Відповідь, набрана на клавіатурі ──
// Те саме можна записати по-різному: 3,5 і 3.5, −5 і -5, 1 000 і 1000, x=4 і х = 4. Це клавіатура, а не помилка. Орфографія лишається суворою.
const plain = (s) => oneAbc(String(s).normalize('NFC').replace(GHOSTS, '')).replace(APOS, "'").replace(DASH, '-').replace(/[“”„‟«»]/g, '"').replace(/…/g, '...')
  .replace(/[·×⋅∙]/g, '*').replace(/÷/g, ':').replace(/≤/g, '<=').replace(/≥/g, '>=')
  .replace(/[\u00bc-\u00be\u2150-\u215e]/g, (c) => ` ${c.normalize('NFKC').replace('\u2044', '/')}`)
  .replace(/[⁰¹²³⁴-⁹]+/g, (c) => `^${c.normalize('NFKC')}`).replace(/[₀-₉]/g, (c) => c.normalize('NFKC'))
  .replace(/(^|[^\p{L}])\.(?=\d)/gu, '$1,').replace(/\s+/g, ' ')
  .replace(/(^|[^\d,])(\d{1,3}(?: \d{3})+)(?!\d)/g, (m, before, n) => before + n.replace(/ /g, ''))
  .replace(/ ?([^\p{L}\d ]) ?/gu, '$1').replace(/(\d) (?=\p{L})/gu, '$1').replace(/(\p{L}) (?=\d)/gu, '$1').trim();
const runs = (s) => s.match(/[a-zа-яіїєґё]+|[^a-zа-яіїєґё]+/gi) ?? [];
/** Позначення, а не слово: змінна, точка, одиниця, трикутник ABC, століття XIX. Тут «х» з української клавіатури не відрізнити від «x». */
const sign = (t) => t.length < 3 || t === t.toUpperCase() || /^[ivxlcdm]+$/i.test(swap(t, CYR));
const sameRuns = (a, b) => { const x = runs(a), y = runs(b); return x.length === y.length && x.every((t, i) => { const p = t.toLowerCase(), q = y[i].toLowerCase(); return p === q || (sign(t) && swap(p, CYR) === swap(q, CYR)); }); };
const NUMBER = /^(-?)0*(\d*)(?:,(\d+))?$/;
/** 3,50 замість 3,5 правильно. Навпаки ні: учитель міг просити саме два знаки після коми. */
const sameNumber = (a, b) => { const x = NUMBER.exec(a), y = NUMBER.exec(b), d = x?.[3] ?? '', e = y?.[3] ?? ''; return !!x && !!y && x[1] === y[1] && x[2] === y[2] && e.startsWith(d) && !/[^0]/.test(e.slice(d.length)); };
const typed = (want, got) => {
  if (norm(want) === norm(got)) return true;
  let a = plain(want), b = plain(got);
  if (!b.includes('\u0301')) a = a.replace(/\u0301/g, '');
  // Чого вчитель не писав, за те не караємо: лапки, крапка наприкінці (iPhone ставить її сам), плюс перед числом.
  if (!a.includes('"')) b = b.replace(/"/g, '');
  if (!/[.,!?;:]$/.test(a)) b = b.replace(/[.,!?;:]+$/, '');
  if (!a.startsWith('+')) b = b.replace(/^\+(?=\d)/, '');
  return b !== '' && (sameRuns(a, b) || sameNumber(a, b) || sameRuns(a.replace(/(\p{L})\^/gu, '$1'), b));
};
const unique = (arr, message) => { if (new Set(arr.map(norm)).size !== arr.length) bad(message); };

export function shuffle(arr, rng) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
// Однаковий порядок для однієї спроби, навіть якщо сторінку перезавантажили.
export function seeded(seed) {
  let s = (seed * 2654435761) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const cleanPairs = (c, key = (p) => p.a) => {
  const pairs = list(c.pairs, $('Пари'), 2, 40).map((p, i) => ({
    a: text(p?.a, $`Рядок ${i + 1}, слово`, 120), b: text(p?.b, $`Рядок ${i + 1}, пояснення`),
  }));
  unique(pairs.map(key), $('Слова в парах повторюються'));
  return { pairs };
};
// ── Дошкільні шаблони: лише картинки, числа й літери. Запитання читає вголос браузер. ──
/** Стандартна картинка або власна (my:номер); чи належить вона вчителю, перевіряє app.js. */
const pic = (v, what) => (isPic(v) || isOwn(v) ? v : bad($`${what}: оберіть картинку`));
const int = (v, what, min, max) => (Number.isInteger(v) && v >= min && v <= max ? v : bad($`${what}: число від ${min} до ${max}`));
const picOpt = (p) => ({ v: p, pic: p });
/** Правильний варіант і кілька інших без повторів, у випадковому порядку. */
const choices = (right, others, n, rng) => shuffle([right, ...shuffle([...new Set(others)].filter((x) => x !== right), rng).slice(0, n - 1)], rng);
const called = (c, p) => isText(p) ? textOf(p) : picName(p) ?? c.names?.[p] ?? $('картинка');
const ABC = { uk: 'АБВГДКЛМНОПРСТ', en: 'ABCDEFGHLMNOPRST' };
/** Скільки варіантів пропонувати там, де їх добирає сам сайт. */
const many = (c) => c.opts ?? OPTS.usual;
/** Числа поруч із правильним: спершу найближчі, а коли варіантів більше, то й дальші. */
const near = (n, from, c) => [-1, 1, -2, 2, -3, 3, -4, 4, -5, 5].map((d) => n + d).filter((v) => v >= from && v <= 10).slice(0, Math.max(4, many(c) - 1));
/** «Перша літера» з власними словами: { word, pic?, right?, wrong?, ask? }. Порожні поля сайт заповнює сам. */
function ownWord(x, what) {
  if (!x || typeof x !== 'object') return null;
  const r = { ...(x.pic && { pic: pic(x.pic, what) }) }, word = String(x.word ?? '').trim() || (x.pic && !isOwn(x.pic) ? null : bad($`${what}: впишіть слово або оберіть картинку`));
  if (word) r.word = text(word, what, 24);
  if (x.ask?.trim?.()) r.ask = text(x.ask, what, 150);
  if (x.right?.trim?.()) r.right = text(x.right, $`${what}, відповідь`, 24);
  const wrong = [...new Set((Array.isArray(x.wrong) ? x.wrong : []).filter((v) => typeof v === 'string' && v.trim()).map((v) => text(v, $`${what}, варіант`, 24)))].slice(0, 5);
  if (wrong.length) r.wrong = wrong;
  const answer = r.right ?? [...(r.word ?? picName(r.pic))].find((q) => /\p{L}/u.test(q)) ?? '?';
  if (wrong.some((v) => norm(v) === norm(answer))) bad($`${what}: правильна відповідь є і серед неправильних`);
  return r;
}
const wordOf = (c, x) => (typeof x === 'string' ? { pic: x, word: called(c, x), right: letterOf(c, x), wrong: [] } : { ...x, word: x.word ?? called(c, x.pic), right: x.right ?? ([...(x.word ?? called(c, x.pic))].find((q) => /\p{L}/u.test(q)) ?? '?').toUpperCase(), wrong: x.wrong ?? [] });
const letterOf = (c, p) => ([...called(c, p)].find((x) => /\p{L}/u.test(x)) ?? '?').toUpperCase();
// Відповіді зберігаються мовою вправи, тож беремо їх під час звернення, а не раз назавжди.
const LEFT = () => $('Ліворуч'), RIGHT = () => $('Праворуч');

const distinct = (v, what, min, max) => {
  const r = list(v, $('Картинки'), min, max).map((p, i) => pic(p, $`Картинка ${i + 1}`));
  if (new Set(r).size !== r.length) bad($`${what}: картинки повторюються`);
  return r;
};
/** Лабіринт без замкнених місць. Число клітинки: 1 — прохід праворуч, 2 — прохід униз. */
function carve(n, rng) {
  const cells = Array(n * n).fill(0), seen = new Set([0]), path = [0];
  while (path.length) {
    const at = path.at(-1), x = at % n, y = Math.floor(at / n);
    const free = [x + 1 < n && at + 1, x > 0 && at - 1, y + 1 < n && at + n, y > 0 && at - n].filter((c) => c !== false && !seen.has(c));
    if (!free.length) { path.pop(); continue; }
    const to = free[Math.floor(rng() * free.length)];
    cells[Math.min(at, to)] |= Math.abs(to - at) === 1 ? 1 : 2;
    seen.add(to); path.push(to);
  }
  return cells;
}
const DONE = () => $('Пройдено');
/** Пазл: скільки частин і як вони лежать, у стовпцях і рядках. Тло — одна зі сцен. */
const PUZZLES = { 4: [2, 2], 6: [3, 2], 9: [3, 3] };

export const KID_TYPES = {
  trace: {
    clean: (c) => ({ glyphs: list(c.glyphs, $('Літери й цифри'), 1, 20).map((g) => (typeof g === 'string' && /^[А-ЩЬЮЯҐЄІЇA-Z0-9]$/u.test(g.toUpperCase()) ? g.toUpperCase() : bad($('Обводити можна лише літери й цифри')))) }),
    items: (c) => c.glyphs.map((g) => ({ prompt: $`Обвести ${g}`, answer: g })),
    view: (c) => ({ items: c.glyphs.map((g, i) => ({ i, prompt: $`Обведи ${/\d/.test(g) ? $('цифру') : $('літеру')} ${g}`, glyph: g })) }),
  },
  sums: {
    clean: (c) => ({ sums: list(c.sums, $('Приклади'), 1, 20).map((x, i) => {
      const w = $`Приклад ${i + 1}`, r = { pic: pic(x?.pic, w), a: int(x.a, w, 1, 10), b: int(x.b, w, 1, 10), op: x.op === '-' ? '-' : '+' };
      if (r.op === '+' && r.a + r.b > 10) bad($`${w}: сума має бути не більша за 10`);
      if (r.op === '-' && r.b > r.a) bad($`${w}: не можна забрати більше, ніж є`);
      return r;
    }) }),
    items: (c) => c.sums.map((x) => ({ prompt: `${x.pic} ${x.a} ${x.op === '-' ? '−' : '+'} ${x.b}`, answer: String(x.op === '-' ? x.a - x.b : x.a + x.b) })),
    view: (c, rng) => ({ items: c.sums.map((x, i) => {
      const n = x.op === '-' ? x.a - x.b : x.a + x.b;
      return { i, prompt: x.op === '-' ? $('Скільки залишиться?') : $('Скільки разом?'), scene: { sum: x },
        options: choices(n, near(n, 0, c), many(c), rng).sort((a, b) => a - b).map((v) => ({ v: String(v), text: String(v) })) };
    }) }),
  },
  order: {
    clean: (c) => ({ orders: list(c.orders, $('Завдання'), 1, 20).map((x, i) => ({ q: text(x?.q, $`Завдання ${i + 1}`, 150), seq: distinct(x.seq, $`Завдання ${i + 1}`, 3, 5) })) }),
    items: (c) => c.orders.map((x) => ({ prompt: x.q, answer: x.seq.join('') })),
    view: (c, rng) => ({ items: c.orders.map((x, i) => {
      let mixed;
      do mixed = shuffle(x.seq, rng); while (mixed.join('') === x.seq.join(''));
      return { i, prompt: x.q, cards: mixed };
    }) }),
  },
  maze: {
    clean: (c) => ({ mazes: list(c.mazes, $('Лабіринти'), 1, 10).map((x, i) => ({ hero: pic(x?.hero, $`Лабіринт ${i + 1}, герой`), goal: pic(x.goal, $`Лабіринт ${i + 1}, мета`), size: int(x.size, $`Лабіринт ${i + 1}, розмір`, 3, 9) })) }),
    items: (c) => c.mazes.map((x) => ({ prompt: $`Лабіринт ${x.hero} ${x.goal}`, answer: DONE() })),
    view: (c, rng) => ({ items: c.mazes.map((x, i) => ({ i, prompt: $('Проведи героя до мети'), maze: { ...x, cells: carve(x.size, rng), done: DONE() } })) }),
  },
  // Пазл: частини перемішано на сервері, а складену картинку, як і пройдений лабіринт, підтверджує сама вправа.
  puzzle: {
    clean: (c) => ({ puzzles: list(c.puzzles, $('Картинки для пазлів'), 1, 10).map((x, i) => ({ pic: pic(x?.pic, $`Пазл ${i + 1}`), bg: PUZZLE_BGS.includes(x.bg) ? x.bg : 'meadow', size: Object.hasOwn(PUZZLES, x.size) ? Number(x.size) : 4 })) }),
    items: (c) => c.puzzles.map((x) => ({ prompt: $`Пазл ${x.pic} ${called(c, x.pic)}`, answer: DONE() })),
    view: (c, rng) => ({ items: c.puzzles.map((x, i) => {
      const [cols, rows] = PUZZLES[x.size], n = cols * rows, first = Array.from({ length: n }, (_, k) => k);
      let mixed;
      do mixed = shuffle(first, rng); while (mixed.join() === first.join());
      return { i, prompt: $('Склади картинку'), puzzle: { pic: x.pic, bg: x.bg, cols, rows, parts: mixed, done: DONE() } };
    }) }),
  },
  // Крапки: контур і написи складає сервер, а сама лінія, як і лабіринт, підтверджує себе в браузері.
  diff: {
    clean: (c) => ({ scenes: list(c.scenes, $('Сцени'), 1, 10).map((x, i) => ({ bg: Object.hasOwn(SCENES, x?.bg ?? '') ? x.bg : 'meadow', n: int(x?.n, $`Сцена ${i + 1}, скільки відмінностей`, DIFFS[0], DIFFS.at(-1)) })) }),
    items: (c) => c.scenes.map((x) => ({ prompt: $`Відмінності: ${$(BGS[x.bg])}`, answer: DONE() })),
    view: (c, rng) => ({ items: c.scenes.map((x, i) => ({ i, prompt: $('Знайди відмінності'), diff: { bg: x.bg, n: x.n, ...pairOf(sceneOf(x.bg), x.n, rng), done: DONE() } })) }),
  },
  dots: {
    clean: (c) => ({ dots: list(c.dots, $('Картинки для крапок'), 1, 10).map((x, i) => {
      if (!Object.hasOwn(SHAPES, x?.pic ?? '')) bad($`Картинка ${i + 1}: оберіть картинку, яку можна обвести крапками`);
      return { pic: x.pic, n: int(x.n, $`Картинка ${i + 1}, скільки крапок`, 6, 20), by: Object.hasOwn(DOTS_BY, x.by) ? x.by : 'one' };
    }) }),
    items: (c) => c.dots.map((x) => ({ prompt: $`Крапки: ${picName(x.pic)} ${x.pic}`, answer: DONE() })),
    view: (c) => ({ items: c.dots.map((x, i) => { const at = ringOf(x.pic, x.n); return { i, prompt: DOTS_BY[x.by].ask(), dots: { pic: x.pic, at, names: DOTS_BY[x.by].names(at.length, c.lang), done: DONE() } }; }) }),
  },
  memory: {
    clean: (c) => ({ memory: distinct(c.memory, $('Пари'), 2, 10) }),
    items: (c) => c.memory.map((p) => ({ prompt: $`Пара ${p}`, answer: p })),
    view: (c, rng) => ({ ask: $('Знайди однакові картинки'), items: c.memory.map((p, i) => ({ i, pic: p })), cards: shuffle([...c.memory, ...c.memory], rng) }),
  },
  sort: {
    clean: (c) => {
      const baskets = list(c.baskets, $('Кошики'), 2, 3).map((b, i) => ({ name: text(b?.name, $`Кошик ${i + 1}, назва`, 40), pics: list(b.pics, $`Кошик ${i + 1}, картинки`, 1, 8).map((p) => pic(p, $`Кошик ${i + 1}`)) }));
      unique(baskets.map((b) => b.name), $('Назви кошиків повторюються'));
      const all = baskets.flatMap((b) => b.pics);
      if (new Set(all).size !== all.length) bad($('Одна картинка лежить одразу в кількох місцях'));
      return { baskets };
    },
    items: (c) => c.baskets.flatMap((b) => b.pics.map((p) => ({ prompt: `${p} ${called(c, p)}`, answer: b.name }))),
    view: (c, rng) => ({ ask: $`Розклади: ${c.baskets.map((b) => (bare(b.name) || $('за зразком на кошику')).toLowerCase()).join(', ')}`, baskets: c.baskets.map((b) => b.name), items: shuffle(c.baskets.flatMap((b) => b.pics).map((p, i) => ({ i, pic: p })), rng) }),
  },
  links: {
    clean: (c) => {
      const links = list(c.links, $('Пари'), 2, 6).map((x, i) => ({ a: pic(x?.a, $`Пара ${i + 1}`), b: pic(x.b, $`Пара ${i + 1}`) }));
      for (const k of ['a', 'b']) if (new Set(links.map((x) => x[k])).size !== links.length) bad($('Картинки в стовпчику повторюються'));
      return { q: c.q ? text(c.q, $('Запитання'), 150) : '', links };
    },
    items: (c) => c.links.map((x) => ({ prompt: `${x.a} ${called(c, x.a)}`, answer: x.b })),
    view: (c, rng) => ({ ask: c.q || $('З’єднай пари'), items: c.links.map((x, i) => ({ i, pic: x.a })), pool: shuffle(c.links.map((x) => x.b), rng) }),
  },
  count: {
    clean: (c) => ({ counts: list(c.counts, $('Завдання'), 1, 20).map((x, i) => ({ pic: pic(x?.pic, $`Завдання ${i + 1}`), n: int(x.n, $`Завдання ${i + 1}`, 1, 10) })) }),
    items: (c) => c.counts.map((x) => ({ prompt: $`Скільки? ${x.pic} × ${x.n}`, answer: String(x.n) })),
    view: (c, rng) => ({ items: c.counts.map((x, i) => {
      return { i, prompt: $('Скільки тут предметів?'), scene: { pics: Array(x.n).fill(x.pic) },
        options: choices(x.n, near(x.n, 1, c), many(c), rng).sort((a, b) => a - b).map((v) => ({ v: String(v), text: String(v) })) };
    }) }),
  },
  compare: {
    clean: (c) => ({ compares: list(c.compares, $('Завдання'), 1, 20).map((x, i) => {
      const w = $`Завдання ${i + 1}`, r = { pic: pic(x?.pic, w), a: int(x.a, w, 1, 10), b: int(x.b, w, 1, 10) };
      if (r.a === r.b) bad($`${w}: кількість має бути різною`);
      return r;
    }) }),
    items: (c) => c.compares.map((x) => ({ prompt: $`Де більше? ${x.pic} ${x.a} і ${x.b}`, answer: x.a > x.b ? LEFT() : RIGHT() })),
    view: (c) => ({ items: c.compares.map((x, i) => ({ i, prompt: $('Де більше?'), options: [{ v: LEFT(), pics: Array(x.a).fill(x.pic) }, { v: RIGHT(), pics: Array(x.b).fill(x.pic) }] })) }),
  },
  pics: {
    clean: (c) => ({ cards: list(c.cards, $('Запитання'), 1, 30).map((x, i) => {
      const w = $`Запитання ${i + 1}`, options = list(x?.options, $`${w}, картинки`, 2, 6).map((o) => pic(o, w));
      if (new Set(options).size !== options.length) bad($`${w}: картинки повторюються`);
      if (!Number.isInteger(x.correct) || !options[x.correct]) bad($`${w}: позначте правильну картинку`);
      return { q: text(x.q, w, 150), options, correct: x.correct };
    }) }),
    items: (c) => c.cards.map((x) => ({ prompt: x.q, answer: x.options[x.correct] })),
    view: (c, rng) => ({ items: c.cards.map((x, i) => ({ i, prompt: x.q, options: shuffle(x.options, rng).map(picOpt) })) }),
  },
  pattern: {
    clean: (c) => ({ rows: list(c.rows, $('Ряди'), 1, 20).map((x, i) => {
      const w = $`Ряд ${i + 1}`, seq = list(x?.seq, $`${w}, картинки`, 3, 8).map((p) => pic(p, w));
      if (new Set(seq).size < 2) bad($`${w}: потрібні щонайменше дві різні картинки`);
      return { seq, next: pic(x.next, $`${w}, продовження`) };
    }) }),
    items: (c) => c.rows.map((x) => ({ prompt: `${x.seq.join('')} ?`, answer: x.next })),
    view: (c, rng) => ({ items: c.rows.map((x, i) => {
      const spare = Object.keys(PICS).filter((p) => !x.seq.includes(p) && p !== x.next);
      const near = [...new Set(x.seq)].filter((p) => p !== x.next);
      const others = near.length >= many(c) - 1 ? near : [...near, ...shuffle(spare, rng).slice(0, many(c) - 1 - near.length)];
      return { i, prompt: $('Що буде далі?'), scene: { row: x.seq }, options: choices(x.next, others, many(c), rng).map(picOpt) };
    }) }),
  },
  // «Що зникло?»: місця картинок щоразу інші, а серед варіантів лише одна справді була на столі.
  peek: {
    clean: (c) => ({ peeks: list(c.peeks, $('Набори картинок'), 1, 20).map((x, i) => {
      const w = $`Набір ${i + 1}`, pics = list(x?.pics, $`${w}, картинки`, 3, 6).map((p) => pic(p, w));
      if (new Set(pics).size !== pics.length) bad($`${w}: картинки повторюються`);
      return { pics, out: int(x.out, $`${w}, яка зникне`, 0, pics.length - 1) };
    }) }),
    items: (c) => c.peeks.map((x) => ({ prompt: $`Що зникло? ${x.pics.join(' ')}`, answer: x.pics[x.out] })),
    view: (c, rng) => ({ items: c.peeks.map((x, i) => {
      const pics = shuffle(x.pics, rng), near = [...new Set(c.peeks.flatMap((y) => y.pics))].filter((p) => !x.pics.includes(p)), spare = shuffle(Object.keys(PICS).filter((p) => !x.pics.includes(p) && !near.includes(p)), rng).slice(0, many(c) - 1);
      return { i, prompt: $('Запам’ятай картинки. Що зникло?'), scene: { peek: pics, out: pics.indexOf(x.pics[x.out]) }, options: choices(x.pics[x.out], near.length >= many(c) - 1 ? near : [...near, ...spare], many(c), rng).map(picOpt) };
    }) }),
  },
  shadow: {
    clean: (c) => {
      const shadows = list(c.shadows, $('Картинки'), 3, 20).map((p, i) => pic(p, $`Картинка ${i + 1}`));
      if (new Set(shadows).size !== shadows.length) bad($('Картинки повторюються'));
      return { shadows };
    },
    items: (c) => c.shadows.map((p) => ({ prompt: $`Чия тінь? (${called(c, p)})`, answer: p })),
    view: (c, rng) => ({ items: c.shadows.map((p, i) => ({ i, prompt: $('Чия це тінь?'), scene: { shadow: p }, options: choices(p, c.shadows, many(c), rng).map(picOpt) })) }),
  },
  letter: {
    clean: (c) => {
      const words = list(c.words, $('Картинки'), 1, 20).map((p, i) => ownWord(p, $`Завдання ${i + 1}`) ?? pic(p, $`Картинка ${i + 1}`));
      if (new Set(words.map((x) => (typeof x === 'string' ? x : `${x.pic ?? ''}|${norm(x.word)}`))).size !== words.length) bad($('Картинки повторюються'));
      return { words };
    },
    items: (c) => c.words.map((x) => { const w = wordOf(c, x); return { prompt: [w.pic, w.word].filter(Boolean).join(' '), answer: w.right }; }),
    // Без картинки показуємо слово, але відповідь у ньому сховано.
    view: (c, rng) => ({ items: c.words.map((x, i) => { const w = wordOf(c, x), alike = w.word.toLowerCase().startsWith(w.right.toLowerCase());
      return { i, prompt: w.ask ?? $`З якої літери починається слово «${w.word}»?`, scene: { pics: [w.pic ?? textPic(alike ? `_${w.word.slice(w.right.length)}` : w.word)] },
        options: (w.wrong.length ? shuffle([w.right, ...w.wrong], rng) : choices(w.right, [...ABC[lang()]], many(c), rng)).map((v) => ({ v, text: v })) }; }) }),
    // Велика й мала літери — різні відповіді.
    same: (a, b) => a === b,
  },
};

/** Необов’язкові поля запитання: картинка, підказка й пояснення. */
const extras = (x, what) => ({ ...(x.pic && x.q?.trim?.() && { pic: pic(x.pic, what) }), ...(x.hint?.trim?.() && { hint: text(x.hint, $`${what}, підказка`, 300) }), ...(x.why?.trim?.() && { why: text(x.why, $`${what}, пояснення`, 600) }) });
const quiz = {
  clean: (c) => ({
    questions: list(c.questions, $('Запитання'), 1, 60).map((x, i) => {
      const w = $`Запитання ${i + 1}`;
      const options = list(x?.options, $`${w}, варіанти`, 2, 6).map((o) => text(o, $`${w}, варіант`, 200));
      unique(options, $`${w}: варіанти повторюються`);
      if (!Number.isInteger(x.correct) || !options[x.correct]) bad($`${w}: позначте правильний варіант`);
      return { ...asked(x, w), options, correct: x.correct, ...extras(x, w) };
    }),
  }),
  items: (c) => c.questions.map((x) => ({ prompt: x.q, answer: x.options[x.correct], hint: x.hint, why: x.why })),
  view: (c, rng) => ({ items: c.questions.map((x, i) => ({ i, prompt: x.q, pic: x.pic, options: shuffle(x.options, rng) })) }),
};
// Сітка кросворда тримає лише літери, без апострофів і дефісів.
const cells = (w) => letters(w).replace(/[^\p{L}\d]/gu, '');

/** Фото в тексті на час роботи стає одним знаком: так уривок не розріже його навпіл. */
const folded = (text) => { const all = []; return { t: text.replace(/my:[a-f0-9]{32}/g, (x) => String.fromCharCode(0xe000 + all.push(x) - 1)), back: (v) => v.replace(/[\ue000-\uf8ff]/g, (x) => all[x.charCodeAt(0) - 0xe000] ?? '') }; };
const GAP = /\[([^[\]]+)\]/g;
const STEP = ' → ', MANY = '; ', TAIL = /[.!?…]+$/, wordsOf = (t) => t.trim().replace(TAIL, '').split(/\s+/).filter(Boolean);

const TYPES = {
  ...KID_TYPES,
  quiz,
  wheel: { ...quiz, view: (c, rng) => ({ ...quiz.view(c, rng), wheel: true }) },
  flash: {
    clean: cleanPairs,
    items: (c) => c.pairs.map((p) => ({ prompt: p.a, answer: p.b })),
    view: (c) => ({ items: c.pairs.map((p, i) => ({ i, prompt: p.a, back: p.b })) }),
  },
  crossword: {
    clean: (c) => {
      const r = spelled(cleanPairs(c));
      if (r.pairs.length > 20) bad($('Кросворд: не більше 20 слів'));
      r.pairs.forEach((p, i) => { const n = cells(p.a).length; if (n < 2 || n > 14) bad($`Рядок ${i + 1}: слово для кросворда має бути від 2 до 14 літер`); });
      unique(r.pairs.map((p) => cells(p.a)), $('Слова в кросворді повторюються'));
      return r;
    },
    items: (c) => c.pairs.map((p) => ({ prompt: p.b, answer: p.a })),
    view: (c) => { const g = crossword(c.pairs.map((p) => cells(p.a))); return { w: g.w, h: g.h, abc: ((all) => (/^[а-щьюяґєії]+$/.test(all) ? 'uk' : /^[a-z]+$/.test(all) ? 'en' : undefined))(c.pairs.map((p) => cells(p.a)).join('')), items: c.pairs.map((p, i) => ({ i, prompt: p.b, ...g.places[i] })) }; },
    // У клітинках великі літери, тож латинську С від української не відрізнити.
    same: (a, b) => swap(cells(a), CYR) === swap(cells(b), CYR),
  },
  wordsearch: {
    clean: (c) => {
      const find = list(c.find, $('Слова'), 2, 14).map((w, i) => { const t = text(w, $`Слово ${i + 1}`, 40), n = cells(bare(t)).length; if (n < 3 || n > 12) bad($`«${bare(t) || $('фото')}»: слово має бути від 3 до 12 літер`); return t; });
      unique(find.map((t) => cells(bare(t))), $('Слова повторюються'));
      return { find, ...(c.veil && { veil: true }) };
    },
    items: (c) => c.find.map((w) => ({ prompt: w, answer: bare(w) })),
    view: (c, rng) => { const g = wordsearch(c.find.map((w) => cells(bare(w))), rng); return { ...g, items: c.find.map((t, i) => { const w = bare(t), shot = splitPic(t).pic; return { i, prompt: hasOwn(t) ? shot : c.veil ? `${[...w][0].toUpperCase()}${' ·'.repeat(cells(w).length - 1)}` : w, word: cells(w) }; }) }; },
    same: (a, b) => cells(a) === cells(b),
  },
  // Розставити по порядку: рядки в правильному порядку, учень бачить їх перемішаними.
  rank: {
    clean: (c) => ({ ranks: list(c.ranks, $('Завдання'), 1, 30).map((x, i) => {
      const w = $`Завдання ${i + 1}`, seq = list(x?.seq, $`${w}, рядки`, 3, 8).map((t) => text(t, $`${w}, рядок`, 120));
      unique(seq, $`${w}: рядки повторюються`);
      return { ...asked(x, w), seq, ...extras(x, w) };
    }) }),
    items: (c) => c.ranks.map((x) => ({ prompt: x.q, answer: x.seq.join(STEP), hint: x.hint, why: x.why })),
    view: (c, rng) => ({ items: c.ranks.map((x, i) => {
      let mixed;
      do mixed = shuffle(x.seq, rng); while (mixed.join() === x.seq.join());
      return { i, prompt: x.q, pic: x.pic, steps: mixed };
    }) }),
  },
  // Кілька правильних: зараховуємо, коли позначено всі правильні й жодної зайвої.
  multi: {
    clean: (c) => ({ choices: list(c.choices, $('Запитання'), 1, 60).map((x, i) => {
      const w = $`Запитання ${i + 1}`, options = list(x?.options, $`${w}, варіанти`, 3, 8).map((o) => text(o, $`${w}, варіант`, 200));
      unique(options, $`${w}: варіанти повторюються`);
      const right = [...new Set(Array.isArray(x.right) ? x.right : [])].filter((k) => Number.isInteger(k) && options[k]).sort((a, b) => a - b);
      if (!right.length) bad($`${w}: позначте правильні варіанти`);
      if (right.length === options.length) bad($`${w}: хоча б один варіант має бути неправильним`);
      return { ...asked(x, w), options, right, ...extras(x, w) };
    }) }),
    items: (c) => c.choices.map((x) => ({ prompt: x.q, answer: x.right.map((k) => x.options[k]).join(MANY), hint: x.hint, why: x.why, many: x.right.length })),
    view: (c, rng) => ({ items: c.choices.map((x, i) => ({ i, prompt: x.q, pic: x.pic, ticks: shuffle(x.options, rng) })) }),
    same: (a, b) => { const set = (t) => String(t).split(MANY).map(norm).sort().join('\n'); return set(a) === set(b); },
  },
  // Скласти речення: крапку наприкінці ставимо самі, інакше вона видала б останнє слово.
  phrase: {
    clean: (c) => ({ phrases: list(c.phrases, $('Речення'), 1, 40).map((x, i) => {
      const w = $`Речення ${i + 1}`, t = text(x?.text, w, 200), words = wordsOf(t);
      if (words.length < 3 || words.length > 16) bad($`${w}: потрібно від 3 до 16 слів`);
      if (new Set(words.map(norm)).size < 2) bad($`${w}: слова мають бути різними`);
      const same = (a) => a.map(norm).sort().join('\n'), also = (Array.isArray(x.also) ? x.also : []).filter((v) => typeof v === 'string' && v.trim()).map((v) => text(v, w, 200)).slice(0, 4);
      for (const v of also) if (same(wordsOf(v)) !== same(words)) bad($`${w}: інший порядок має складатися з тих самих слів`);
      return { ...(x.q?.trim?.() && { q: text(x.q, $`${w}, завдання`, 200) }), text: spelt(t, w), ...(also.length && { also }), ...extras({ ...x, q: '-' }, w) };
    }) }),
    items: (c) => c.phrases.map((x, i) => ({ prompt: x.q ?? $`Речення ${i + 1}`, answer: x.text, also: x.also, hint: x.hint, why: x.why })),
    view: (c, rng) => ({ items: c.phrases.map((x, i) => {
      const words = wordsOf(x.text); let mixed;
      do mixed = shuffle(words, rng); while (mixed.join(' ') === words.join(' '));
      return { i, prompt: x.q ?? $('Склади речення зі слів'), pic: x.pic, words: mixed, tail: TAIL.exec(x.text)?.[0] ?? '' };
    }) }),
    same: (a, b) => norm(wordsOf(a).join(' ')) === norm(wordsOf(b).join(' ')),
  },
  labels: {
    clean: (c) => {
      const marks = list(c.marks, $('Позначки на малюнку'), 2, 12).map((m, i) => {
        const at = (v) => (Number.isFinite(v) && v >= 0 && v <= 100 ? Math.round(v * 10) / 10 : bad($`Позначка ${i + 1}: поставте її на малюнок`));
        return { x: at(m?.x), y: at(m?.y), name: text(m.name, $`Позначка ${i + 1}, підпис`, 60) };
      });
      unique(marks.map((m) => m.name), $('Підписи повторюються'));
      return { pic: pic(c.pic, $('Малюнок')), marks };
    },
    items: (c) => c.marks.map((m, i) => ({ prompt: $`Позначка ${i + 1}`, answer: m.name })),
    view: (c, rng) => ({ pic: c.pic, items: c.marks.map((m, i) => ({ i, prompt: $`Позначка ${i + 1}`, x: m.x, y: m.y })), pool: shuffle(c.marks.map((m) => m.name), rng) }),
  },
  truefalse: {
    clean: (c) => ({
      statements: list(c.statements, $('Твердження'), 1, 60).map((x, i) => ({
        ...asked(x, $`Твердження ${i + 1}`), answer: x.answer === true, ...extras(x, $`Твердження ${i + 1}`),
      })),
    }),
    items: (c) => c.statements.map((x) => ({ prompt: x.q, answer: x.answer ? $('Правда') : $('Неправда'), hint: x.hint, why: x.why })),
    view: (c) => ({ items: c.statements.map((x, i) => ({ i, prompt: x.q, pic: x.pic, options: [$('Правда'), $('Неправда')] })) }),
  },
  match: {
    clean: cleanPairs,
    items: (c) => c.pairs.map((p) => ({ prompt: p.a, answer: p.b })),
    view: (c, rng) => ({
      items: c.pairs.map((p, i) => ({ i, prompt: p.a })), pool: shuffle(c.pairs.map((p) => p.b), rng),
    }),
  },
  anagram: {
    clean: (c) => {
      const r = spelled(cleanPairs(c));
      r.pairs.forEach((p, i) => {
        if (new Set(letters(p.a)).size < 2) bad($`Рядок ${i + 1}: у слові мають бути різні літери`);
        if (letters(p.a).length > 24) bad($`Рядок ${i + 1}: для анаграми слово має бути до 24 літер`);
      });
      return r;
    },
    items: (c) => c.pairs.map((p) => ({ prompt: p.b, answer: p.a })),
    view: (c, rng) => ({
      items: c.pairs.map((p, i) => {
        const word = [...letters(p.a)];
        let mixed;
        do mixed = shuffle(word, rng); while (mixed.join('') === word.join(''));
        return { i, prompt: p.b, letters: mixed };
      }),
    }),
    same: (a, b) => letters(a) === letters(b),
  },
  guess: {
    clean: (c) => {
      const r = spelled(cleanPairs(c));
      r.pairs.forEach((p, i) => { const n = cells(p.a).length; if (n < 2 || n > 24 || [...p.a].length > 40) bad($`Рядок ${i + 1}: у слові має бути від 2 до 24 літер`); if (!/\p{L}/u.test(p.a)) bad($`Рядок ${i + 1}: потрібне слово, а не число`); });
      return r;
    },
    items: (c) => c.pairs.map((p) => ({ prompt: p.b, answer: p.a })),
    // Літери йдуть під печаткою: сторінка звіряє натиснуту, але слова не знає.
    view: (c, rng) => {
      const words = c.pairs.map((p) => [...oneAbc(p.a).toLowerCase()]), base = words.some((w) => w.some((x) => /[а-яіїєґ]/.test(x))) ? 'абвгґдеєжзиіїйклмнопрстуфхцчшщьюя' : 'abcdefghijklmnopqrstuvwxyz';
      const abc = base + [...new Set(words.flat().filter((x) => /\p{L}/u.test(x) && !base.includes(x)))].sort().join('');
      return { items: c.pairs.map((p, i) => { const salt = Math.floor(rng() * 1e9).toString(36); return { i, prompt: p.b, salt, abc, slots: words[i].map((x, k) => (/\p{L}/u.test(x) ? { m: seal(salt, k, x) } : { c: x })) }; }) };
    },
    same: (a, b) => letters(a) === letters(b),
  },
  twins: {
    clean: (c) => {
      const r = cleanPairs(c);
      if (r.pairs.length > 10) bad($('Пари на картках: не більше 10 пар'));
      r.pairs.forEach((p, i) => { if (bare(p.a).length > 60 || bare(p.b).length > 60) bad($`Рядок ${i + 1}: на картці вміщається до 60 символів`); });
      unique(r.pairs.map((p) => p.b), $('Пояснення в парах повторюються'));
      return r;
    },
    items: (c) => c.pairs.map((p) => ({ prompt: p.a, answer: p.b })),
    view: (c, rng) => ({ items: c.pairs.map((p, i) => ({ i, prompt: p.a })), cards: shuffle(c.pairs.flatMap((p, i) => [{ i, t: p.a }, { i, t: p.b, b: true }]), rng) }),
  },
  typing: {
    // Та сама відповідь на різні запитання можлива: 2 + 3 і 1 + 4.
    clean: (c) => spelled(cleanPairs(c, (p) => `${p.a}\n${p.b}`)),
    items: (c) => c.pairs.map((p) => ({ prompt: p.b, answer: p.a })),
    // Самі числа: телефон одразу показує цифри.
    view: (c) => ({ items: c.pairs.map((p, i) => ({ i, prompt: p.b })), ...(c.pairs.every((p) => /^\d[\d ]*([.,]\d+)?$/.test(p.a)) && { pad: c.pairs.some((p) => /[.,]/.test(p.a)) ? 'decimal' : 'numeric' }) }),
    same: typed,
  },
  groups: {
    clean: (c, most = 6) => {
      const groups = list(c.groups, $('Групи'), 2, most).map((g, i) => ({
        name: text(g?.name, $`Група ${i + 1}, назва`, 60),
        words: list(g.words, $`Група ${i + 1}, слова`, 1, 20).map((w) => text(w, $`Група ${i + 1}, слово`, 80)),
      }));
      unique(groups.map((g) => g.name), $('Назви груп повторюються'));
      unique(groups.flatMap((g) => g.words), $('Одне слово є одразу в кількох місцях'));
      return { groups };
    },
    items: (c) => c.groups.flatMap((g) => g.words.map((w) => ({ prompt: w, answer: g.name }))),
    view: (c, rng) => ({
      groups: c.groups.map((g) => g.name),
      items: shuffle(c.groups.flatMap((g) => g.words).map((w, i) => ({ i, prompt: w })), rng),
    }),
  },
  // Те саме групування, тільки кожна відповідь має свою фарбу, а кожне завдання — частину малюнка.
  paint: {
    clean: (c) => {
      const { groups } = TYPES.groups.clean({ groups: c.groups }, 8);
      if (groups.reduce((n, g) => n + g.words.length, 0) > 24) bad($('На малюнку вистачить місця для 24 завдань'));
      return { art: artFor(c.art), groups, ...(c.mix === true && { mix: true }) };
    },
    items: (c) => TYPES.groups.items(c),
    view: (c, rng) => { const { paints, cells, flags } = shares(c.art, c.groups.map((g) => g.words.length)), v = TYPES.groups.view(c, rng), own = c.groups.flatMap((g, k) => g.words.map(() => k + 1));
      // Пункт 1 має відповідь 1, пункт 2 — відповідь 2. Коли вчитель перемішав номери, вони йдуть просто підряд.
      const items = (c.mix ? v.items : [...v.items].sort((a, b) => a.i - b.i)).map((x, k) => ({ ...x, n: c.mix ? k + 1 : own[x.i], cells: cells[x.i] })); return { ...v, items, mix: !!c.mix, art: c.art, paints, flags }; },
  },
  gaps: {
    clean: (c) => {
      if (typeof c.text !== 'string' || !c.text.trim()) bad($('Введіть текст'));
      const t = c.text.trim();
      if (bare(t).length > 5000) bad($('Текст: не більше 5000 символів'));
      if ((t.match(/my:[a-f0-9]{32}/g) ?? []).length > 40) bad($('Текст: не більше 40 фото'));
      const words = [...t.matchAll(GAP)].map((m) => m[1].trim());
      if (!words.length || words.some((w) => !w)) bad($('Візьміть хоча б одне слово у квадратні дужки: [слово]'));
      if (words.length > 40) bad($('Не більше 40 пропусків'));
      return { text: t };
    },
    items: (c) => { const { t, back } = folded(c.text); return [...t.matchAll(GAP)].map((m) => {
      const from = t.slice(Math.max(0, m.index - 40), m.index).replace(/[[\]]/g, '');
      const end = m.index + m[0].length;
      const to = t.slice(end, end + 40).replace(/[[\]]/g, '');
      // Уривок починається й закінчується цілим словом.
      const head = m.index > 40 && /\S/.test(t[m.index - 41]) ? from.replace(/^\S+\s+/, '') : from, tail = end + 40 < t.length && /\S/.test(t[end + 40]) ? to.replace(/\s+\S+$/, '') : to;
      return {
        prompt: back(`${m.index > 40 ? '…' : ''}${head}____${tail}${end + 40 < t.length ? '…' : ''}`.replace(/\s+/g, ' ')),
        answer: back(m[1].trim()),
      };
    }); },
    view: (c, rng) => {
      const parts = c.text.split(GAP);
      const words = parts.filter((_, i) => i % 2);
      return {
        items: words.map((_, i) => ({ i })),
        parts: parts.map((p, i) => (i % 2 ? { gap: (i - 1) / 2 } : p)),
        pool: shuffle(words.map((w) => w.trim()), rng),
      };
    },
  },
};

export const isKid = (t) => Object.hasOwn(KID_TYPES, t);
/** Перша картинка вправи — для обкладинки. */
/** Картинка обкладинки. У шкільних вправах її підказує тема, у дошкільних — щоразу інша з картинок самої вправи. */
export const coverPic = (type, c, { title, subject } = {}) => {
  if (type === 'labels') return c.pic;
  if (type === 'paint') return `art:${c.art}`;
  if (type === 'trace') return null;
  if (!isKid(type)) return title === undefined ? null : topicPic(title, subject);
  const n = title ? hashOf(title) : 0, any = (list) => list[n % list.length];
  // Обкладинка сцени — її предмет: бджола для галявини, рибка для моря.
  if (type === 'diff') return any(sceneOf(c.scenes[0].bg).slice(0, 4));
  const x = any(Object.values(c).find(Array.isArray)); if (x?.word && !x.pic) return textPic(x.word);
  return typeof x === 'string' ? x : x.pic ?? x.options?.[x.correct] ?? x.next ?? x.seq?.at(-1) ?? x.hero ?? (x.pics && any(x.pics)) ?? x.a;
};
export const isType = (t) => Object.hasOwn(TYPES, t);
export const cleanContent = (type, c) => { const from = c && typeof c === 'object' ? c : {}, r = TYPES[type].clean(from); if (PICKY.includes(type) && Number.isInteger(from.opts) && from.opts !== OPTS.usual) r.opts = Math.min(OPTS.max, Math.max(OPTS.min, from.opts));
  // Правила рівня: легший дає підказку, складніший обмежує час. Решта оформлення спільна.
  const rules = Object.fromEntries(Object.entries({ timer: TIMER, lives: LIVES, hint: HINT }).filter(([k, set]) => Object.hasOwn(set, String(from.rules?.[k]))).map(([k]) => [k, String(from.rules[k])]));
  return Object.keys(rules).length ? { ...r, rules } : r; };
// Слова, які додає сам сайт («Скільки тут предметів?»), мають бути мовою вправи, а не мовою того, хто її відкрив.
export const itemsOf = (type, content) => inLang(content.lang, () => TYPES[type].items(content));
export const viewOf = (type, content, seed) => inLang(content.lang, () => ({ type, kid: isKid(type), names: content.names, voices: content.voices, rules: content.rules, lang: content.lang ?? 'uk', ...TYPES[type].view(content, seeded(seed)) }));
/** also — інші відповіді, які теж правильні. */
export const isCorrect = (type, expected, given, also = []) => [expected, ...also].some((x) => (TYPES[type].same ?? ((a, b) => (isText(a) || isText(b) ? a === b : norm(a) === norm(b))))(x, given));
export const cleanText = text;

/** Перевірка відповіді. show = false, якщо вчитель не показує правильні відповіді. */
export function judge(type, content, item, given, show = true) {
  const it = itemsOf(type, content)[item];
  return { correct: isCorrect(type, it.answer, given, it.also), ...(show && { answer: it.answer, why: it.why }) };
}
/** Підказка: текст учителя, інакше прибрати частину хибних варіантів або відкрити першу літеру. */
export function hintFor(type, content, item, options) {
  const it = itemsOf(type, content)[item];
  if (it.hint) return { text: it.hint, own: true };
  if (Array.isArray(options) && options.length > 2) {
    const wrong = options.filter((o) => typeof o === 'string' && !isCorrect(type, it.answer, o));
    return { drop: wrong.slice(0, Math.max(1, Math.floor(options.length / 2))) };
  }
  if (['anagram', 'typing', 'crossword', 'guess'].includes(type)) return { text: $`Перша літера: ${[...it.answer][0].toUpperCase()}` };
  if (type === 'rank') return { text: $`На першому місці: ${it.answer.split(STEP)[0]}` };
  if (type === 'multi') return { text: $`Правильних відповідей тут ${it.many}` };
  if (type === 'phrase') return { text: $`Перше слово: ${wordsOf(it.answer)[0]}` };
  return { text: $('Прочитай завдання ще раз і не поспішай') };
}
/** Де у вмісті лежить список, кожен елемент якого — один пункт. У решти видів пункти пов’язані між собою, тож частину взяти не можна. */
const LISTS = ['questions', 'choices', 'statements', 'ranks', 'phrases', 'pairs', 'find', 'marks', 'cards', 'glyphs', 'sums', 'orders', 'mazes', 'puzzles', 'dots', 'scenes', 'peeks', 'links', 'counts', 'compares', 'rows', 'shadows', 'words'];
/**
 * Нова вправа з частини пунктів. order — номери пунктів, найпотрібніші спершу; беремо перші n, а якщо для цього виду замало, то й наступні.
 * null, якщо вправу так поділити не можна.
 */
export function partOf(type, content, order, n) {
  const key = LISTS.find((k) => Array.isArray(content[k]) && content[k].length === itemsOf(type, content).length);
  if (!key && !content.groups) return null;
  for (let size = n; size <= order.length; size++) {
    const keep = new Set(order.slice(0, size)); let i = 0;
    const part = key ? { ...content, [key]: content[key].filter((_, at) => keep.has(at)) } : { ...content, groups: content.groups.map((g) => ({ ...g, words: g.words.filter(() => keep.has(i++)) })).filter((g) => g.words.length) };
    try { return cleanContent(type, part); } catch (e) { if (!(e instanceof BadInput)) throw e; }
  }
  return null;
}
/** Та сама вправа, але лише з пунктами, де були помилки. null, якщо так повторити не можна. */
export function onlyItems(view, keep) {
  if (['gaps', 'memory', 'twins', 'crossword', 'wordsearch', 'labels', 'paint'].includes(view.type)) return null;
  return { ...view, items: view.items.filter((x) => keep.has(x.i)) };
}
