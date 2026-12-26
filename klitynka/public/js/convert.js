// Той самий зміст в іншому виді вправи: учитель склав вікторину — і вже має кросворд, картки й анаграми.
/** Те саме, що Object.groupBy, якого ще немає в браузерах, випущених до осені 2023 року. */
export const groupBy = (list, key) => list.reduce((all, x) => { (all[key(x)] ??= []).push(x); return all; }, {});
const GAP = /\[([^[\]]+)\]/g, HOLE = /_{2,}|…{1}(?=\s*$)/;
const PAIRED = ['match', 'twins', 'flash', 'typing', 'anagram', 'guess', 'crossword'];
/** Тут відповідей мало, а завдань на кожну багато. */
const SORTED = ['groups', 'paint'];
const YES = { uk: ['Правда', 'Неправда'], en: ['True', 'False'] };
const flat = (s) => String(s ?? '').normalize('NFC').toLowerCase().replace(/[’ʼ‘`´]/g, "'").replace(/\s+/g, ' ').trim();
const say = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
const cells = (s) => flat(s).replace(/[^\p{L}\d]/gu, '');
const mean = (list) => list.reduce((n, s) => n + s.length, 0) / list.length;
const uniq = (list, key) => { const seen = new Set(); return list.filter((x) => { const k = key(x); return k && !seen.has(k) && seen.add(k); }); };

/** Зміст як перелік пар «завдання — відповідь», хай би якою була вправа. */
function facts(type, c, lang) {
  if (PAIRED.includes(type)) return (c.pairs ?? []).map((p) => ({ word: say(p.a), text: say(p.b) })).filter((x) => x.word && x.text);
  if (type === 'quiz' || type === 'wheel') return (c.questions ?? []).map((x) => ({ text: say(x.q), word: say(x.options?.[x.correct]), wrong: (x.options ?? []).filter((_, i) => i !== x.correct).map(say).filter(Boolean), hint: x.hint, why: x.why, pic: x.pic })).filter((x) => x.word && x.text);
  if (type === 'multi') return (c.choices ?? []).flatMap((x) => { const right = (x.right ?? []).map((k) => say(x.options[k])).filter(Boolean), wrong = (x.options ?? []).filter((_, i) => !x.right?.includes(i)).map(say).filter(Boolean); return right.length ? [{ text: say(x.q), word: right[0], wrong, hint: x.hint, why: x.why, pic: x.pic }] : []; }).filter((x) => x.text);
  if (type === 'truefalse') return (c.statements ?? []).map((x) => { const [yes, no] = YES[lang] ?? YES.uk; return { text: say(x.q), word: x.answer ? yes : no, wrong: [x.answer ? no : yes], hint: x.hint, why: x.why, pic: x.pic }; }).filter((x) => x.text);
  if (type === 'groups' || type === 'paint') { const names = (c.groups ?? []).map((g) => say(g.name)); return (c.groups ?? []).flatMap((g) => (g.words ?? []).map((w) => ({ text: say(w), word: say(g.name), wrong: names.filter((n) => n && n !== say(g.name)) }))).filter((x) => x.word && x.text); }
  if (type === 'gaps') return String(c.text ?? '').split(/(?<=[.!?…])\s+|\n+/).flatMap((s) => [...s.matchAll(GAP)].map((m) => ({ word: say(m[1]), whole: say(s.replace(GAP, '$1')), text: say(`${s.slice(0, m.index).replace(/[[\]]/g, '')}___${s.slice(m.index + m[0].length).replace(/[[\]]/g, '')}`) })));
  if (type === 'phrase') return (c.phrases ?? []).map((x) => { const t = say(x.text), w = t.match(/[\p{L}'’ʼ-]+/gu)?.reduce((a, b) => (b.length > a.length ? b : a), ''); return w && { word: w, text: t.replace(w, '___'), whole: t, note: say(x.q), hint: x.hint, why: x.why }; }).filter(Boolean);
  return [];
}
const extras = (x) => ({ ...(x.pic && { pic: x.pic }), ...(x.hint && { hint: x.hint }), ...(x.why && { why: x.why }) });
/** «2 + 2 = ?» чи «She ___ to school» разом із відповіддю стають твердженням. */
const claim = (x, answer) => (HOLE.test(x.text) ? x.text.replace(HOLE, answer) : /= ?\?$/.test(x.text) ? x.text.replace(/\?$/, answer) : /[?.!…]$/.test(x.text) ? `${x.text} ${answer}` : `${x.text} — ${answer}`);

function make(from, list, to, lang) {
  // Тут правильних кілька, а запитання множинне: «Які з них річки?». Одну відповідь мають лише варіанти на вибір.
  if (from === 'multi' && !['quiz', 'wheel'].includes(to)) return null;
  // У парах «слово — пояснення» питаємо пояснення; якщо воно не довше за слово («Польща — Варшава»), питаємо слово.
  const pairs = PAIRED.includes(from), turn = pairs && mean(list.map((x) => x.text)) <= mean(list.map((x) => x.word)) * 1.5 + 2;
  const asked = turn ? list.map((x) => ({ ...x, text: x.word, word: x.text })) : list;
  const words = uniq(asked, (x) => flat(x.word)).map((x) => x.word);
  const others = (x, i) => (x.wrong?.length ? uniq(x.wrong, flat).filter((w) => flat(w) !== flat(x.word)) : [...words.slice(i + 1), ...words.slice(0, i + 1)].filter((w) => flat(w) !== flat(x.word)));
  if (to === 'quiz' || to === 'wheel') return { questions: asked.map((x, i) => {
    const options = others(x, i).slice(0, x.wrong?.length ? 5 : 3), correct = i % (options.length + 1); options.splice(correct, 0, x.word);
    return { q: x.text, options, correct, ...extras(x) };
  }).filter((x) => x.options.length > 1 && x.q.length <= 300 && x.options.every((o) => o.length <= 200)).slice(0, 60) };
  if (to === 'truefalse') return { statements: asked.map((x, i) => {
    const lie = i % 2 ? others(x, i)[0] : null;
    return { q: claim(x, lie ?? x.word), answer: !lie, ...(x.pic && { pic: x.pic }), ...((x.why || lie) && { why: x.why || claim(x, x.word) }) };
  }).filter((x) => x.q.length <= 300).slice(0, 60) };
  if (to === 'match' || to === 'flash') {
    if (from === 'truefalse' || SORTED.includes(from)) return null;
    const fits = list.every((x) => x.text.length <= 120);
    return { pairs: uniq(pairs ? list.map((x) => ({ a: x.word, b: x.text })) : list.map((x) => (fits ? { a: x.text, b: x.word } : { a: x.word, b: x.text })), (p) => flat(p.a)).filter((p) => p.a.length <= 120).slice(0, to === 'match' ? 12 : 40) };
  }
  if (to === 'twins') { const both = PAIRED.includes(from) || ['quiz', 'wheel', 'gaps', 'phrase'].includes(from); return both ? { pairs: uniq(uniq(list.map((x) => (pairs ? { a: x.word, b: x.text } : { a: x.text, b: x.word })), (p) => flat(p.a)), (p) => flat(p.b)).filter((p) => p.a.length <= 60 && p.b.length <= 60).slice(0, 10) } : null; }
  // Речення збираємо зі слів: із пропусків повертаємо слово на місце.
  if (to === 'phrase') {
    const full = from === 'gaps' ? uniq(list.map((x) => ({ text: x.whole })), (x) => x.text) : from === 'phrase' ? list : list.filter((x) => HOLE.test(x.text)).map((x) => ({ text: x.text.replace(HOLE, x.word), q: '' }));
    return { phrases: full.filter((x) => { const w = x.text.split(/\s+/); return w.length > 2 && w.length < 15 && x.text.length <= 200 && new Set(w.map(flat)).size > 1; }).slice(0, 40).map((x) => ({ q: x.q ?? '', text: x.text, also: [] })) };
  }
  if (from === 'truefalse' && !SORTED.includes(to)) return null;
  const single = (w) => /^[\p{L}'’ʼ-]+$/u.test(w), source = SORTED.includes(from) ? list.map((x) => ({ word: x.text, text: x.word })) : list;
  if (to === 'typing') return SORTED.includes(from) ? null : { pairs: uniq(source, (x) => flat(x.word)).filter((x) => x.word.length <= 60).slice(0, 40).map((x) => ({ a: x.word, b: x.text })) };
  if (to === 'anagram') return { pairs: uniq(source, (x) => flat(x.word)).filter((x) => single(x.word) && new Set(cells(x.word)).size > 1 && cells(x.word).length > 2 && x.word.length <= 24).slice(0, 40).map((x) => ({ a: x.word, b: x.text })) };
  if (to === 'guess') return { pairs: uniq(source, (x) => flat(x.word)).filter((x) => /\p{L}/u.test(x.word) && cells(x.word).length > 1 && cells(x.word).length < 25 && x.word.length <= 40).slice(0, 40).map((x) => ({ a: x.word, b: x.text })) };
  if (to === 'crossword') return SORTED.includes(from) ? null : { pairs: uniq(source, (x) => cells(x.word)).filter((x) => single(x.word) && cells(x.word).length > 1 && cells(x.word).length < 15).slice(0, 20).map((x) => ({ a: x.word, b: x.text })) };
  if (to === 'wordsearch') return { find: uniq(source, (x) => cells(x.word)).filter((x) => single(x.word) && cells(x.word).length > 2 && cells(x.word).length < 13).slice(0, 14).map((x) => x.word) };
  if (to === 'gaps') { const full = list.filter((x) => HOLE.test(x.text) && !/[[\]]/.test(x.text + x.word)).slice(0, 40); return { text: full.map((x) => x.text.replace(HOLE, `[${x.word}]`)).join('\n') }; }
  // Розмальовці досить, щоб відповідей було не більше ніж шість: кожна стає фарбою.
  if (to === 'paint') {
    const fit = uniq(list, (x) => flat(x.text)).filter((x) => x.text.length <= 60 && x.word.length <= 24), names = uniq(fit, (x) => flat(x.word)).slice(0, 6), most = Math.max(1, Math.floor(24 / (names.length || 1)));
    return names.length > 1 ? { groups: names.map(({ word }) => ({ name: word, words: fit.filter((x) => flat(x.word) === flat(word)).slice(0, most).map((x) => x.text) })) } : null;
  }
  if (to === 'groups') {
    // Лише коли в усіх запитань ті самі варіанти: «Правда чи неправда», «мʼякий чи твердий».
    const set = (x) => [x.word, ...(x.wrong ?? [])].map(flat).sort().join('|');
    if (!list.length || list[0].wrong?.length > 5 || list.some((x) => !x.wrong || set(x) !== set(list[0]))) return null;
    const groups = Object.entries(groupBy(uniq(list, (x) => flat(x.text)).filter((x) => x.text.length <= 80), (x) => x.word)).map(([name, xs]) => ({ name, words: xs.slice(0, 20).map((x) => x.text) }));
    return groups.length > 1 && groups.every((g) => g.name.length <= 60) ? { groups } : null;
  }
  return null;
}

// ── Підготовка до школи: спільним є набір картинок ──
const PICTURED = { memory: (c) => c.memory, shadow: (c) => c.shadows, letter: (c) => c.words?.map((x) => (typeof x === 'string' ? x : x?.pic)), count: (c) => c.counts?.map((x) => x.pic), compare: (c) => c.compares?.map((x) => x.pic), sums: (c) => c.sums?.map((x) => x.pic), sort: (c) => c.baskets?.flatMap((b) => b.pics) };
const DRAW = {
  memory: (p) => p.length > 1 && { memory: p.slice(0, 10) }, shadow: (p) => p.length > 2 && { shadows: p.slice(0, 20) }, letter: (p) => p.length && { words: p.slice(0, 20) },
  count: (p) => p.length && { counts: p.slice(0, 20).map((pic, i) => ({ pic, n: [3, 5, 2, 7, 4, 6, 1, 8, 9, 10][i % 10] })) },
  compare: (p) => p.length && { compares: p.slice(0, 20).map((pic, i) => ({ pic, a: [3, 6, 2, 7, 5][i % 5], b: [5, 4, 4, 5, 8][i % 5] })) },
};
const SCHOOL = ['quiz', 'multi', 'truefalse', 'match', 'groups', 'paint', 'gaps', 'phrase', 'typing', 'anagram', 'guess', 'crossword', 'wordsearch', 'twins', 'flash', 'wheel'];
const size = (c) => (c.text !== undefined ? [...c.text.matchAll(GAP)].length : c.groups ? c.groups.reduce((n, g) => n + g.words.length, 0) : Object.values(c)[0].length);
const LEAST = { quiz: 1, wheel: 1, truefalse: 1, gaps: 1, phrase: 1, groups: 2, paint: 4 };

/** { content, n, of } — новий зміст, скільки пунктів перенесено й скільки було. null, якщо цей вид не підходить. */
export function convert(from, content, to, lang = 'uk') {
  if (from === to) return null;
  if (PICTURED[from]) {
    const pics = [...new Set((PICTURED[from](content) ?? []).filter(Boolean))], made = DRAW[to]?.(pics);
    return made ? { content: made, n: size(made), of: pics.length } : null;
  }
  if (!SCHOOL.includes(from) || !SCHOOL.includes(to)) return null;
  // Ті самі пари: змінювати нічого не потрібно.
  const list = facts(from, content, lang);
  if (!list.length) return null;
  const made = make(from, list, to, lang), n = made ? size(made) : 0;
  return n >= (LEAST[to] ?? 2) ? { content: made, n, of: list.length } : null;
}
/** Усі види, у яких зміст має сенс: перенеслося щонайменше три пункти або половина. */
export const kindsFor = (from, content, lang) => [...SCHOOL, ...Object.keys(DRAW)].map((to) => [to, convert(from, content, to, lang)]).filter(([, r]) => r && (r.n >= r.of / 2 || r.n >= 5));

// ── Контрольна з кількох вправ ──
const mix = (xs) => { const a = [...xs]; for (let i = a.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); [a[i], a[k]] = [a[k], a[i]]; } return a; };
/** Запитання вправи: вікторина віддає свої, решта перетворюється на вікторину. */
export const questionsOf = (a) => (a.type === 'quiz' ? a.content.questions : convert(a.type, a.content, 'quiz', a.lang)?.content.questions ?? []);
/** n запитань порівну з кожної вправи; де запитань менше, решту добирають інші. Теми йдуть одна за одною. */
export function draw(sets, n) {
  const seen = new Set(), piles = sets.map((qs) => mix(qs).filter((q) => { const k = q.q.trim().toLowerCase(); return !seen.has(k) && seen.add(k); })), took = piles.map(() => 0), turn = mix(piles.keys());
  const all = piles.reduce((s, p) => s + p.length, 0);
  for (let left = Math.min(n, all); left > 0;) for (const i of turn) if (left > 0 && took[i] < piles[i].length) { took[i]++; left--; }
  return piles.flatMap((p, i) => p.slice(0, took[i]));
}
