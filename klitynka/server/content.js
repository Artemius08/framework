// Формати вправ: перевірка введеного вчителем, розбиття на пункти, вигляд для учня без відповідей.
import { PICS, isPic } from '../public/js/pics.js';

export class BadInput extends Error {}
const bad = (m) => { throw new BadInput(m); };

const text = (v, what, max = 300) => {
  if (typeof v !== 'string' || !v.trim()) bad(`${what}: заповніть поле`);
  v = v.trim().replace(/\s+/g, ' ');
  if (v.length > max) bad(`${what}: не більше ${max} символів`);
  return v;
};
const list = (v, what, min, max) => {
  if (!Array.isArray(v) || v.length < min) bad(`${what}: потрібно щонайменше ${min}`);
  if (v.length > max) bad(`${what}: не більше ${max}`);
  return v;
};
export const norm = (s) => String(s).normalize('NFC').toLowerCase()
  .replace(/[’ʼ‘`´]/g, "'").replace(/[–—]/g, '-').replace(/\s+/g, ' ').trim();
const letters = (s) => norm(s).replace(/ /g, '');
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

const cleanPairs = (c) => {
  const pairs = list(c.pairs, 'Пари', 2, 40).map((p, i) => ({
    a: text(p?.a, `Рядок ${i + 1}, слово`, 120), b: text(p?.b, `Рядок ${i + 1}, пояснення`),
  }));
  unique(pairs.map((p) => p.a), 'Слова в парах повторюються');
  return { pairs };
};
// ── Дошкільні шаблони: лише картинки, числа й літери. Запитання читає вголос браузер. ──
const pic = (v, what) => (isPic(v) ? v : bad(`${what}: оберіть картинку`));
const int = (v, what, min, max) => (Number.isInteger(v) && v >= min && v <= max ? v : bad(`${what}: число від ${min} до ${max}`));
const picOpt = (p) => ({ v: p, pic: p });
/** Правильний варіант і кілька інших без повторів, у випадковому порядку. */
const choices = (right, others, n, rng) => shuffle([right, ...shuffle([...new Set(others)].filter((x) => x !== right), rng).slice(0, n - 1)], rng);
const letterOf = (p) => PICS[p][0].toUpperCase();
const LEFT = 'Ліворуч', RIGHT = 'Праворуч';

const distinct = (v, what, min, max) => {
  const r = list(v, 'Картинки', min, max).map((p, i) => pic(p, `Картинка ${i + 1}`));
  if (new Set(r).size !== r.length) bad(`${what}: картинки повторюються`);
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
const DONE = 'Пройдено';

const KID_TYPES = {
  trace: {
    clean: (c) => ({ glyphs: list(c.glyphs, 'Літери й цифри', 1, 20).map((g) => (typeof g === 'string' && /^[А-ЩЬЮЯҐЄІЇA-Z0-9]$/u.test(g.toUpperCase()) ? g.toUpperCase() : bad('Обводити можна лише літери й цифри'))) }),
    items: (c) => c.glyphs.map((g) => ({ prompt: `Обвести ${g}`, answer: g })),
    view: (c) => ({ items: c.glyphs.map((g, i) => ({ i, prompt: `Обведи ${/\d/.test(g) ? 'цифру' : 'літеру'} ${g}`, glyph: g })) }),
  },
  sums: {
    clean: (c) => ({ sums: list(c.sums, 'Приклади', 1, 20).map((x, i) => {
      const w = `Приклад ${i + 1}`, r = { pic: pic(x?.pic, w), a: int(x.a, w, 1, 10), b: int(x.b, w, 1, 10), op: x.op === '-' ? '-' : '+' };
      if (r.op === '+' && r.a + r.b > 10) bad(`${w}: сума має бути не більша за 10`);
      if (r.op === '-' && r.b > r.a) bad(`${w}: не можна забрати більше, ніж є`);
      return r;
    }) }),
    items: (c) => c.sums.map((x) => ({ prompt: `${x.pic} ${x.a} ${x.op === '-' ? '−' : '+'} ${x.b}`, answer: String(x.op === '-' ? x.a - x.b : x.a + x.b) })),
    view: (c, rng) => ({ items: c.sums.map((x, i) => {
      const n = x.op === '-' ? x.a - x.b : x.a + x.b;
      return { i, prompt: x.op === '-' ? 'Скільки залишиться?' : 'Скільки разом?', scene: { sum: x },
        options: choices(n, [-2, -1, 1, 2].map((d) => n + d).filter((v) => v >= 0 && v <= 10), 3, rng).sort((a, b) => a - b).map((v) => ({ v: String(v), text: String(v) })) };
    }) }),
  },
  order: {
    clean: (c) => ({ orders: list(c.orders, 'Завдання', 1, 20).map((x, i) => ({ q: text(x?.q, `Завдання ${i + 1}`, 150), seq: distinct(x.seq, `Завдання ${i + 1}`, 3, 5) })) }),
    items: (c) => c.orders.map((x) => ({ prompt: x.q, answer: x.seq.join('') })),
    view: (c, rng) => ({ items: c.orders.map((x, i) => {
      let mixed;
      do mixed = shuffle(x.seq, rng); while (mixed.join('') === x.seq.join(''));
      return { i, prompt: x.q, cards: mixed };
    }) }),
  },
  maze: {
    clean: (c) => ({ mazes: list(c.mazes, 'Лабіринти', 1, 10).map((x, i) => ({ hero: pic(x?.hero, `Лабіринт ${i + 1}, герой`), goal: pic(x.goal, `Лабіринт ${i + 1}, мета`), size: int(x.size, `Лабіринт ${i + 1}, розмір`, 3, 9) })) }),
    items: (c) => c.mazes.map((x) => ({ prompt: `Лабіринт ${x.hero} ${x.goal}`, answer: DONE })),
    view: (c, rng) => ({ items: c.mazes.map((x, i) => ({ i, prompt: 'Проведи героя до мети', maze: { ...x, cells: carve(x.size, rng), done: DONE } })) }),
  },
  memory: {
    clean: (c) => ({ memory: distinct(c.memory, 'Пари', 2, 10) }),
    items: (c) => c.memory.map((p) => ({ prompt: `Пара ${p}`, answer: p })),
    view: (c, rng) => ({ ask: 'Знайди однакові картинки', items: c.memory.map((p, i) => ({ i, pic: p })), cards: shuffle([...c.memory, ...c.memory], rng) }),
  },
  sort: {
    clean: (c) => {
      const baskets = list(c.baskets, 'Кошики', 2, 3).map((b, i) => ({ name: text(b?.name, `Кошик ${i + 1}, назва`, 40), pics: list(b.pics, `Кошик ${i + 1}, картинки`, 1, 8).map((p) => pic(p, `Кошик ${i + 1}`)) }));
      unique(baskets.map((b) => b.name), 'Назви кошиків повторюються');
      const all = baskets.flatMap((b) => b.pics);
      if (new Set(all).size !== all.length) bad('Одна картинка лежить одразу в кількох місцях');
      return { baskets };
    },
    items: (c) => c.baskets.flatMap((b) => b.pics.map((p) => ({ prompt: `${p} ${PICS[p]}`, answer: b.name }))),
    view: (c, rng) => ({ ask: `Розклади: ${c.baskets.map((b) => b.name.toLowerCase()).join(', ')}`, baskets: c.baskets.map((b) => b.name), items: shuffle(c.baskets.flatMap((b) => b.pics).map((p, i) => ({ i, pic: p })), rng) }),
  },
  links: {
    clean: (c) => {
      const links = list(c.links, 'Пари', 2, 6).map((x, i) => ({ a: pic(x?.a, `Пара ${i + 1}`), b: pic(x.b, `Пара ${i + 1}`) }));
      for (const k of ['a', 'b']) if (new Set(links.map((x) => x[k])).size !== links.length) bad('Картинки в стовпчику повторюються');
      return { q: c.q ? text(c.q, 'Запитання', 150) : 'З’єднай пари', links };
    },
    items: (c) => c.links.map((x) => ({ prompt: `${x.a} ${PICS[x.a]}`, answer: x.b })),
    view: (c, rng) => ({ ask: c.q, items: c.links.map((x, i) => ({ i, pic: x.a })), pool: shuffle(c.links.map((x) => x.b), rng) }),
  },
  count: {
    clean: (c) => ({ counts: list(c.counts, 'Завдання', 1, 20).map((x, i) => ({ pic: pic(x?.pic, `Завдання ${i + 1}`), n: int(x.n, `Завдання ${i + 1}`, 1, 10) })) }),
    items: (c) => c.counts.map((x) => ({ prompt: `Скільки? ${x.pic} × ${x.n}`, answer: String(x.n) })),
    view: (c, rng) => ({ items: c.counts.map((x, i) => {
      const near = [-2, -1, 1, 2].map((d) => x.n + d).filter((v) => v >= 1 && v <= 10);
      return { i, prompt: 'Скільки тут предметів?', scene: { pics: Array(x.n).fill(x.pic) },
        options: choices(x.n, near, 3, rng).sort((a, b) => a - b).map((v) => ({ v: String(v), text: String(v) })) };
    }) }),
  },
  compare: {
    clean: (c) => ({ compares: list(c.compares, 'Завдання', 1, 20).map((x, i) => {
      const w = `Завдання ${i + 1}`, r = { pic: pic(x?.pic, w), a: int(x.a, w, 1, 10), b: int(x.b, w, 1, 10) };
      if (r.a === r.b) bad(`${w}: кількість має бути різною`);
      return r;
    }) }),
    items: (c) => c.compares.map((x) => ({ prompt: `Де більше? ${x.pic} ${x.a} і ${x.b}`, answer: x.a > x.b ? LEFT : RIGHT })),
    view: (c) => ({ items: c.compares.map((x, i) => ({ i, prompt: 'Де більше?', options: [{ v: LEFT, pics: Array(x.a).fill(x.pic) }, { v: RIGHT, pics: Array(x.b).fill(x.pic) }] })) }),
  },
  pics: {
    clean: (c) => ({ cards: list(c.cards, 'Запитання', 1, 30).map((x, i) => {
      const w = `Запитання ${i + 1}`, options = list(x?.options, `${w}, картинки`, 2, 6).map((o) => pic(o, w));
      if (new Set(options).size !== options.length) bad(`${w}: картинки повторюються`);
      if (!Number.isInteger(x.correct) || !options[x.correct]) bad(`${w}: позначте правильну картинку`);
      return { q: text(x.q, w, 150), options, correct: x.correct };
    }) }),
    items: (c) => c.cards.map((x) => ({ prompt: x.q, answer: x.options[x.correct] })),
    view: (c, rng) => ({ items: c.cards.map((x, i) => ({ i, prompt: x.q, options: shuffle(x.options, rng).map(picOpt) })) }),
  },
  pattern: {
    clean: (c) => ({ rows: list(c.rows, 'Ряди', 1, 20).map((x, i) => {
      const w = `Ряд ${i + 1}`, seq = list(x?.seq, `${w}, картинки`, 3, 8).map((p) => pic(p, w));
      if (new Set(seq).size < 2) bad(`${w}: потрібні щонайменше дві різні картинки`);
      return { seq, next: pic(x.next, `${w}, продовження`) };
    }) }),
    items: (c) => c.rows.map((x) => ({ prompt: `${x.seq.join('')} ?`, answer: x.next })),
    view: (c, rng) => ({ items: c.rows.map((x, i) => {
      const spare = Object.keys(PICS).filter((p) => !x.seq.includes(p) && p !== x.next);
      const near = [...new Set(x.seq)].filter((p) => p !== x.next);
      const others = near.length > 1 ? near : [...near, spare[Math.floor(rng() * spare.length)]];
      return { i, prompt: 'Що буде далі?', scene: { row: x.seq }, options: choices(x.next, others, 3, rng).map(picOpt) };
    }) }),
  },
  shadow: {
    clean: (c) => {
      const shadows = list(c.shadows, 'Картинки', 3, 20).map((p, i) => pic(p, `Картинка ${i + 1}`));
      if (new Set(shadows).size !== shadows.length) bad('Картинки повторюються');
      return { shadows };
    },
    items: (c) => c.shadows.map((p) => ({ prompt: `Чия тінь? (${PICS[p]})`, answer: p })),
    view: (c, rng) => ({ items: c.shadows.map((p, i) => ({ i, prompt: 'Чия це тінь?', scene: { shadow: p }, options: choices(p, c.shadows, 3, rng).map(picOpt) })) }),
  },
  letter: {
    clean: (c) => {
      const words = list(c.words, 'Картинки', 1, 20).map((p, i) => pic(p, `Картинка ${i + 1}`));
      if (new Set(words).size !== words.length) bad('Картинки повторюються');
      return { words };
    },
    items: (c) => c.words.map((p) => ({ prompt: `${p} ${PICS[p]}`, answer: letterOf(p) })),
    view: (c, rng) => ({ items: c.words.map((p, i) => ({ i, prompt: `З якої літери починається слово «${PICS[p]}»?`, scene: { pics: [p] },
      options: choices(letterOf(p), [...'АБВГДКЛМНОПРСТ'], 3, rng).map((v) => ({ v, text: v })) })) }),
  },
};

const GAP = /\[([^[\]]+)\]/g;

const TYPES = {
  ...KID_TYPES,
  quiz: {
    clean: (c) => ({
      questions: list(c.questions, 'Запитання', 1, 60).map((x, i) => {
        const w = `Запитання ${i + 1}`;
        const options = list(x?.options, `${w}, варіанти`, 2, 6).map((o) => text(o, `${w}, варіант`, 200));
        unique(options, `${w}: варіанти повторюються`);
        if (!Number.isInteger(x.correct) || !options[x.correct]) bad(`${w}: позначте правильний варіант`);
        return { q: text(x.q, w), options, correct: x.correct };
      }),
    }),
    items: (c) => c.questions.map((x) => ({ prompt: x.q, answer: x.options[x.correct] })),
    view: (c, rng) => ({ items: c.questions.map((x, i) => ({ i, prompt: x.q, options: shuffle(x.options, rng) })) }),
  },
  truefalse: {
    clean: (c) => ({
      statements: list(c.statements, 'Твердження', 1, 60).map((x, i) => ({
        q: text(x?.q, `Твердження ${i + 1}`), answer: x.answer === true,
      })),
    }),
    items: (c) => c.statements.map((x) => ({ prompt: x.q, answer: x.answer ? 'Правда' : 'Неправда' })),
    view: (c) => ({ items: c.statements.map((x, i) => ({ i, prompt: x.q, options: ['Правда', 'Неправда'] })) }),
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
      const r = cleanPairs(c);
      r.pairs.forEach((p, i) => {
        if (new Set(letters(p.a)).size < 2) bad(`Рядок ${i + 1}: у слові мають бути різні літери`);
        if (letters(p.a).length > 24) bad(`Рядок ${i + 1}: для анаграми слово має бути до 24 літер`);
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
  typing: {
    clean: cleanPairs,
    items: (c) => c.pairs.map((p) => ({ prompt: p.b, answer: p.a })),
    view: (c) => ({ items: c.pairs.map((p, i) => ({ i, prompt: p.b })) }),
  },
  groups: {
    clean: (c) => {
      const groups = list(c.groups, 'Групи', 2, 6).map((g, i) => ({
        name: text(g?.name, `Група ${i + 1}, назва`, 60),
        words: list(g.words, `Група ${i + 1}, слова`, 1, 20).map((w) => text(w, `Група ${i + 1}, слово`, 80)),
      }));
      unique(groups.map((g) => g.name), 'Назви груп повторюються');
      unique(groups.flatMap((g) => g.words), 'Одне слово є одразу в кількох місцях');
      return { groups };
    },
    items: (c) => c.groups.flatMap((g) => g.words.map((w) => ({ prompt: w, answer: g.name }))),
    view: (c, rng) => ({
      groups: c.groups.map((g) => g.name),
      items: shuffle(c.groups.flatMap((g) => g.words).map((w, i) => ({ i, prompt: w })), rng),
    }),
  },
  gaps: {
    clean: (c) => {
      if (typeof c.text !== 'string' || !c.text.trim()) bad('Введіть текст');
      const t = c.text.trim();
      if (t.length > 5000) bad('Текст: не більше 5000 символів');
      const words = [...t.matchAll(GAP)].map((m) => m[1].trim());
      if (!words.length || words.some((w) => !w)) bad('Візьміть хоча б одне слово у квадратні дужки: [слово]');
      if (words.length > 40) bad('Не більше 40 пропусків');
      return { text: t };
    },
    items: (c) => [...c.text.matchAll(GAP)].map((m) => {
      const from = c.text.slice(Math.max(0, m.index - 40), m.index).replace(/[[\]]/g, '');
      const end = m.index + m[0].length;
      const to = c.text.slice(end, end + 40).replace(/[[\]]/g, '');
      return {
        prompt: `${m.index > 40 ? '…' : ''}${from}____${to}${end + 40 < c.text.length ? '…' : ''}`.replace(/\s+/g, ' '),
        answer: m[1].trim(),
      };
    }),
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
export const coverPic = (type, c) => {
  if (!isKid(type) || type === 'trace') return null;
  const x = Object.values(c).find(Array.isArray)[0];
  return typeof x === 'string' ? x : x.pic ?? x.options?.[x.correct] ?? x.next ?? x.seq?.at(-1) ?? x.hero ?? x.pics?.[0] ?? x.a;
};
export const isType = (t) => Object.hasOwn(TYPES, t);
export const cleanContent = (type, c) => TYPES[type].clean(c && typeof c === 'object' ? c : {});
export const itemsOf = (type, content) => TYPES[type].items(content);
export const viewOf = (type, content, seed) => ({ type, kid: isKid(type), ...TYPES[type].view(content, seeded(seed)) });
export const isCorrect = (type, expected, given) =>
  (TYPES[type].same ?? ((a, b) => norm(a) === norm(b)))(expected, given);
export const cleanText = text;
