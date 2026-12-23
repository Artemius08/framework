// Формати вправ: перевірка введеного вчителем, розбиття на пункти, вигляд для учня без відповідей.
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
const GAP = /\[([^[\]]+)\]/g;

const TYPES = {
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

export const isType = (t) => Object.hasOwn(TYPES, t);
export const cleanContent = (type, c) => TYPES[type].clean(c && typeof c === 'object' ? c : {});
export const itemsOf = (type, content) => TYPES[type].items(content);
export const viewOf = (type, content, seed) => ({ type, ...TYPES[type].view(content, seeded(seed)) });
export const isCorrect = (type, expected, given) =>
  (TYPES[type].same ?? ((a, b) => norm(a) === norm(b)))(expected, given);
export const cleanText = text;
