// Той самий зміст в іншому виді вправи: учитель склав вікторину — і вже має кросворд, картки й анаграми.
/** Те саме, що Object.groupBy, якого ще немає в браузерах, випущених до осені 2023 року. */
export const groupBy = (list, key) => list.reduce((all, x) => { (all[key(x)] ??= []).push(x); return all; }, {});
import { PICS, picName, isLone, isOwn, hasOwn, bare, textOf, isText } from './pics.js';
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

/** Запитання без тексту — це сама його картинка. */
const ask = (x) => say(x.q) || x.pic || '', side = (x) => (say(x.q) ? x.pic : undefined);
/** Таке слово можна скласти чи написати по літерах. */
const spelt = (w) => !hasOwn(w) && !isLone(w) && !Object.keys(PICS).some((p) => w.includes(p));
/** Зміст як перелік пар «завдання — відповідь», хай би якою була вправа. */
function facts(type, c, lang) {
  if (PAIRED.includes(type)) return (c.pairs ?? []).map((p) => ({ word: say(p.a), text: say(p.b) })).filter((x) => x.word && x.text);
  if (type === 'quiz' || type === 'wheel') return (c.questions ?? []).map((x) => ({ text: ask(x), word: say(x.options?.[x.correct]), wrong: (x.options ?? []).filter((_, i) => i !== x.correct).map(say).filter(Boolean), hint: x.hint, why: x.why, pic: side(x) })).filter((x) => x.word && x.text);
  if (type === 'multi') return (c.choices ?? []).flatMap((x) => { const right = (x.right ?? []).map((k) => say(x.options[k])).filter(Boolean), wrong = (x.options ?? []).filter((_, i) => !x.right?.includes(i)).map(say).filter(Boolean); return right.length ? [{ text: ask(x), word: right[0], wrong, hint: x.hint, why: x.why, pic: side(x) }] : []; }).filter((x) => x.text);
  if (type === 'truefalse') return (c.statements ?? []).map((x) => { const [yes, no] = YES[lang] ?? YES.uk; return { text: ask(x), word: x.answer ? yes : no, wrong: [x.answer ? no : yes], hint: x.hint, why: x.why, pic: side(x) }; }).filter((x) => x.text);
  if (type === 'groups' || type === 'paint') { const names = (c.groups ?? []).map((g) => say(g.name)); return (c.groups ?? []).flatMap((g) => (g.words ?? []).map((w) => ({ text: say(w), word: say(g.name), wrong: names.filter((n) => n && n !== say(g.name)) }))).filter((x) => x.word && x.text); }
  if (type === 'gaps') return String(c.text ?? '').replace(/([.!?…])\s+/g, '$1\n').split(/\n+/).flatMap((s) => [...s.matchAll(GAP)].map((m) => ({ word: say(m[1]), whole: say(s.replace(GAP, '$1')), text: say(`${s.slice(0, m.index).replace(/[[\]]/g, '')}___${s.slice(m.index + m[0].length).replace(/[[\]]/g, '')}`) })));
  if (type === 'phrase') return (c.phrases ?? []).map((x) => { const t = say(x.text), w = t.match(/[\p{L}'’ʼ-]+/gu)?.reduce((a, b) => (b.length > a.length ? b : a), ''); return w && { word: w, text: t.replace(w, '___'), whole: t, note: say(x.q), hint: x.hint, why: x.why }; }).filter(Boolean);
  // Слова без пояснень можна лише скласти або вгадати. Якщо біля слова є фото, воно і є поясненням.
  if (type === 'wordsearch') return (c.find ?? []).map((t) => ({ word: bare(t), text: /my:[a-f0-9]{32}/.exec(t)?.[0] ?? (lang === 'en' ? 'Guess the word' : 'Відгадай слово') })).filter((x) => x.word);
  // Порядок: що йде одразу після чого.
  if (type === 'rank') return (c.ranks ?? []).flatMap((x) => { const seq = (x.seq ?? []).map(say).filter(Boolean); return seq.slice(1).map((w, i) => ({ text: `${say(x.q) ? `${say(x.q).replace(/[.:]$/, '')}. ` : ''}${lang === 'en' ? 'What comes right after' : 'Що йде одразу після'} «${seq[i]}»?`, word: w, wrong: seq.filter((_, k) => k !== i + 1 && k !== i), why: x.why })); }).filter((x) => x.wrong.length);
  return [];
}
const extras = (x) => ({ ...(x.pic && { pic: x.pic }), ...(x.hint && { hint: x.hint }), ...(x.why && { why: x.why }) });
/** «2 + 2 = ?» чи «She ___ to school» разом із відповіддю стають твердженням. */
const claim = (x, answer) => (HOLE.test(x.text) ? x.text.replace(HOLE, answer) : /= ?\?$/.test(x.text) ? x.text.replace(/\?$/, answer) : /[?.!…]$/.test(x.text) ? `${x.text} ${answer}` : `${x.text} — ${answer}`);

function make(from, list, to, lang) {
  // Тут правильних кілька, а запитання множинне: «Які з них річки?». Одну відповідь мають лише варіанти на вибір.
  if (from === 'multi' && !['quiz', 'wheel'].includes(to)) return null;
  if (from === 'wordsearch' && !['anagram', 'guess'].includes(to) && !list.every((x) => hasOwn(x.text))) return null;
  if (from === 'rank' && !['quiz', 'wheel', 'truefalse'].includes(to)) return null;
  // Кожна група стає запитанням «Що сюди належить?»: правильних кілька, зайві — з інших груп.
  if (to === 'multi') {
    if (!SORTED.includes(from)) return null;
    const names = uniq(list, (x) => flat(x.word)).map((x) => x.word);
    return { choices: names.map((name, i) => { const mine = list.filter((x) => x.word === name).slice(0, 5).map((x) => x.text), rest = list.filter((x) => x.word !== name).map((x) => x.text), other = Array.from({ length: Math.min(3, rest.length) }, (_, k) => rest[(i + k * Math.max(1, Math.floor(rest.length / 3))) % rest.length]);
      const options = uniq([...mine, ...other], flat); return { q: hasOwn(name) ? `${lang === 'en' ? 'What belongs here?' : 'Що сюди належить?'} ${name}` : lang === 'en' ? `Pick everything that belongs to “${name}”` : `Обери все, що належить до групи «${name}»`, options, right: mine.map((_, k) => k) }; }).filter((x) => x.options.length > 2 && x.right.length < x.options.length) };
  }
  // У парах «слово — пояснення» питаємо пояснення; якщо воно не довше за слово («Польща — Варшава»), питаємо слово.
  const pairs = PAIRED.includes(from) || from === 'wordsearch', turn = pairs && mean(list.map((x) => x.text)) <= mean(list.map((x) => x.word)) * 1.5 + 2;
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
  if (to === 'twins') { const both = PAIRED.includes(from) || ['quiz', 'wheel', 'gaps', 'phrase'].includes(from); return both ? { pairs: uniq(uniq(list.map((x) => (pairs ? { a: x.word, b: x.text } : { a: x.text, b: x.word })), (p) => flat(p.a)), (p) => flat(p.b)).filter((p) => bare(p.a).length <= 60 && bare(p.b).length <= 60).slice(0, 10) } : null; }
  // Речення збираємо зі слів: із пропусків повертаємо слово на місце.
  if (to === 'phrase') {
    const full = from === 'gaps' ? uniq(list.map((x) => ({ text: x.whole })), (x) => x.text) : from === 'phrase' ? list : list.filter((x) => HOLE.test(x.text) && spelt(x.word) && spelt(x.text)).map((x) => ({ text: x.text.replace(HOLE, x.word), q: '' }));
    return { phrases: full.filter((x) => { const w = x.text.split(/\s+/); return w.length > 2 && w.length < 15 && x.text.length <= 200 && new Set(w.map(flat)).size > 1; }).slice(0, 40).map((x) => ({ q: x.q ?? '', text: x.text, also: [] })) };
  }
  if (from === 'truefalse' && !SORTED.includes(to)) return null;
  const single = (w) => /^[\p{L}'’ʼ-]+$/u.test(w), source = SORTED.includes(from) ? list.map((x) => ({ word: x.text, text: x.word })) : list;
  if (to === 'typing') return SORTED.includes(from) ? null : { pairs: uniq(source, (x) => flat(x.word)).filter((x) => spelt(x.word) && x.word.length <= 60).slice(0, 40).map((x) => ({ a: x.word, b: x.text })) };
  if (to === 'anagram') return { pairs: uniq(source, (x) => flat(x.word)).filter((x) => single(x.word) && new Set(cells(x.word)).size > 1 && cells(x.word).length > 2 && x.word.length <= 24).slice(0, 40).map((x) => ({ a: x.word, b: x.text })) };
  if (to === 'guess') return { pairs: uniq(source, (x) => flat(x.word)).filter((x) => spelt(x.word) && /\p{L}/u.test(x.word) && cells(x.word).length > 1 && cells(x.word).length < 25 && x.word.length <= 40).slice(0, 40).map((x) => ({ a: x.word, b: x.text })) };
  if (to === 'crossword') return SORTED.includes(from) ? null : { pairs: uniq(source, (x) => cells(x.word)).filter((x) => single(x.word) && cells(x.word).length > 1 && cells(x.word).length < 15).slice(0, 20).map((x) => ({ a: x.word, b: x.text })) };
  if (to === 'wordsearch') return { find: uniq(source, (x) => cells(x.word)).filter((x) => single(x.word) && cells(x.word).length > 2 && cells(x.word).length < 13).slice(0, 14).map((x) => x.word) };
  if (to === 'gaps') { const full = list.filter((x) => HOLE.test(x.text) && !/[[\]]/.test(x.text + x.word)).slice(0, 40); return { text: full.map((x) => x.text.replace(HOLE, `[${x.word}]`)).join('\n') }; }
  // Розмальовці досить, щоб відповідей було не більше ніж вісім: кожна стає фарбою.
  if (to === 'paint') {
    const fit = uniq(list, (x) => flat(x.text)).filter((x) => x.text.length <= 60 && bare(x.word).length <= 24), names = uniq(fit, (x) => flat(x.word)).slice(0, 8), most = Math.max(1, Math.floor(24 / (names.length || 1)));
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

// ── Вправи з картинками ──
const SCHOOL = ['quiz', 'multi', 'truefalse', 'match', 'groups', 'paint', 'gaps', 'phrase', 'typing', 'anagram', 'guess', 'crossword', 'wordsearch', 'twins', 'flash', 'wheel', 'rank'];
/** Предмети, з яких складено вправу. */
const PICTURED = { memory: (c) => c.memory, shadow: (c) => c.shadows, letter: (c) => c.words?.map((x) => (typeof x === 'string' ? x : x?.pic)), count: (c) => c.counts?.map((x) => x.pic), compare: (c) => c.compares?.map((x) => x.pic), sums: (c) => c.sums?.map((x) => x.pic), sort: (c) => c.baskets?.flatMap((b) => b.pics),
  peek: (c) => c.peeks?.flatMap((x) => x.pics), puzzle: (c) => c.puzzles?.map((x) => x.pic), maze: (c) => c.mazes?.flatMap((x) => [x.hero, x.goal]), dots: (c) => c.dots?.map((x) => x.pic), pattern: (c) => c.rows?.flatMap((x) => x.seq), links: (c) => c.links?.flatMap((x) => [x.a, x.b]), pics: (c) => c.cards?.map((x) => x.options[x.correct]), order: (c) => c.orders?.flatMap((x) => x.seq) };
const DRAW = {
  memory: (p) => p.length > 1 && { memory: p.slice(0, 10) }, shadow: (p) => p.length > 2 && { shadows: p.slice(0, 20) }, letter: (p) => { const own = p.filter((x) => !isOwn(x)); return own.length && { words: own.slice(0, 20) }; },
  count: (p) => p.length && { counts: p.slice(0, 20).map((pic, i) => ({ pic, n: [3, 5, 2, 7, 4, 6, 1, 8, 9, 10][i % 10] })) },
  compare: (p) => p.length && { compares: p.slice(0, 20).map((pic, i) => ({ pic, a: [3, 6, 2, 7, 5][i % 5], b: [5, 4, 4, 5, 8][i % 5] })) },
  puzzle: (p) => p.length && { puzzles: p.slice(0, 10).map((pic, i) => ({ pic, bg: ['meadow', 'sea', 'forest', 'space'][i % 4], size: i % 3 === 2 ? 6 : 4 })) },
  peek: (p) => { const sets = Array.from({ length: Math.floor(p.length / 4) || (p.length > 2 ? 1 : 0) }, (_, i) => p.slice(i * 4, i * 4 + 4)); return sets.length && { peeks: sets.slice(0, 20).map((pics, i) => ({ pics, out: i % pics.length })) }; },
};
const nearby = (n, least) => [n + 1, n - 1, n + 2, n - 2].filter((v) => v >= least && v <= 10).slice(0, 3).map(String);
/** Дитяча вправа мовою шкільних видів: [вид, зміст]. Далі з нею працюють ті самі правила, що й з рештою. */
function plain(from, c, lang) {
  const en = lang === 'en', title = (p) => (isText(p) ? textOf(p) : picName(p, lang)), named = (list) => ({ pairs: uniq(list.filter((p) => p && title(p)), (p) => p).map((p) => ({ a: title(p), b: p })).filter((x) => !isText(x.b)) });
  if (from === 'pics') return ['quiz', { questions: (c.cards ?? []).map((x) => { const keep = x.options.map((o, k) => [o, k]).filter(([o]) => o); return { q: x.q, options: keep.map(([o]) => o), correct: keep.findIndex(([, k]) => k === x.correct) }; }) }];
  if (from === 'pattern') return ['quiz', { questions: (c.rows ?? []).filter((x) => x.next && x.seq.every((p) => p && !isOwn(p))).map((x) => { const wrong = [...new Set(x.seq)].filter((p) => p !== x.next); return { q: `${en ? 'What comes next?' : 'Що буде далі?'} ${x.seq.join(' ')} …`, options: [x.next, ...wrong].slice(0, 4), correct: 0 }; }) }];
  if (from === 'count') return ['quiz', { questions: (c.counts ?? []).filter((x) => x.pic && !isOwn(x.pic) && x.n > 0).map((x) => ({ q: `${en ? 'How many?' : 'Скільки?'} ${x.pic.repeat(x.n)}`, options: [String(x.n), ...nearby(x.n, 1)], correct: 0 })) }];
  if (from === 'sums') return ['quiz', { questions: (c.sums ?? []).map((x) => { const n = x.op === '-' ? x.a - x.b : x.a + x.b; return { q: `${x.a} ${x.op === '-' ? '−' : '+'} ${x.b} = ?`, options: [String(n), ...nearby(n, 0)], correct: 0 }; }) }];
  if (from === 'links') return ['match', { pairs: (c.links ?? []).filter((x) => x.a && x.b) }];
  if (from === 'sort') return ['groups', { groups: (c.baskets ?? []).map((b) => ({ name: b.name, words: b.pics })) }];
  if (from === 'order') return ['rank', { ranks: (c.orders ?? []).map((x) => ({ q: x.q, seq: x.seq.filter(Boolean) })) }];
  if (from === 'letter') return ['match', { pairs: (c.words ?? []).map((x) => (typeof x === 'string' ? { a: title(x) ?? '', b: x } : { a: x?.word?.trim() || (x?.pic && title(x.pic)) || '', b: x?.pic ?? '' })).filter((x) => x.a && x.b && !isText(x.b)) }];
  if (from === 'trace') return null;
  const all = PICTURED[from]?.(c); return all ? ['match', named(all)] : null;
}
/** Зміст дитячого виду зі шкільного: лише коли замість слів стоять картинки. */
function drawn(to, type, c, lang) {
  if (to === 'pics') {
    const qs = type === 'quiz' || type === 'wheel' ? c.questions : PAIRED.includes(type) ? make(type, facts(type, c, lang), 'quiz', lang)?.questions : null, all = qs?.filter((x) => (say(x.q) || x.pic) && x.options.filter(Boolean).every(isLone) && x.options.filter(Boolean).length > 1);
    return all?.length ? { cards: all.slice(0, 30).map((x) => ({ q: ask(x), options: x.options.filter(Boolean).slice(0, 6), correct: x.correct })) } : null;
  }
  if (to === 'links') { const p = PAIRED.includes(type) ? uniq(uniq((c.pairs ?? []).filter((x) => isLone(say(x.a)) && isLone(say(x.b))), (x) => x.a), (x) => x.b) : []; return p.length > 1 ? { q: '', links: p.slice(0, 6).map((x) => ({ a: say(x.a), b: say(x.b) })) } : null; }
  if (to === 'sort') { const g = SORTED.includes(type) ? (c.groups ?? []).map((x) => ({ name: x.name, pics: (x.words ?? []).filter((w) => isLone(say(w))).slice(0, 8) })).filter((x) => x.name && x.pics.length) : []; return g.length > 1 && g.length < 4 ? { baskets: g } : null; }
  if (to === 'order') { const all = type === 'rank' ? (c.ranks ?? []).filter((x) => x.seq.filter(Boolean).every(isLone) && x.seq.filter(Boolean).length < 6) : []; return all.length ? { orders: all.map((x) => ({ q: x.q || x.pic, seq: x.seq.filter(Boolean) })) } : null; }
  if (to === 'letter' && PAIRED.includes(type)) { const w = (c.pairs ?? []).filter((x) => isLone(say(x.b)) && spelt(say(x.a)) && /\p{L}/u.test(x.a) && x.a.length <= 24); return w.length ? { words: w.slice(0, 20).map((x) => (picName(x.b, lang) === say(x.a) ? x.b : { pic: say(x.b), word: say(x.a) })) } : null; }
  // Картки, пазли й тіні потребують лише самих картинок.
  const list = facts(type, c, lang), pics = [...new Set(list.flatMap((x) => [x.word, x.text].filter(isLone)))].filter((p) => !isText(p));
  return DRAW[to] && pics.length >= list.length / 2 ? DRAW[to](pics) || null : null;
}
const size = (c) => (c.text !== undefined ? [...c.text.matchAll(GAP)].length : c.groups ? c.groups.reduce((n, g) => n + g.words.length, 0) : c.baskets ? c.baskets.reduce((n, g) => n + g.pics.length, 0) : (c.links ?? Object.values(c)[0]).length);
const LEAST = { quiz: 1, wheel: 1, truefalse: 1, gaps: 1, phrase: 1, groups: 2, paint: 4, multi: 1, rank: 1, pics: 1, order: 1, puzzle: 1, count: 1, compare: 1, peek: 1, letter: 1 };
const KIDS = ['pics', 'links', 'sort', 'order', ...Object.keys(DRAW)];

/** { content, n, of } — новий зміст, скільки пунктів перенесено й скільки було. null, якщо цей вид не підходить. */
export function convert(from, content, to, lang = 'uk') {
  if (from === to) return null;
  const least = (made, of) => { const n = made ? size(made) : 0; return n >= (LEAST[to] ?? 2) ? { content: made, n, of } : null; };
  // З картинок у картинки: досить самого переліку предметів.
  if (PICTURED[from] && DRAW[to]) { const pics = [...new Set((PICTURED[from](content) ?? []).filter(Boolean))]; if (!(to === 'letter' && from === 'letter')) return least(DRAW[to](pics) || null, pics.length); }
  const [type, c] = SCHOOL.includes(from) ? [from, content] : plain(from, content, lang) ?? [];
  if (!type) return null;
  if (type === to) return least(c, size(c));
  if (KIDS.includes(to)) { const made = drawn(to, type, c, lang); return made && least(made, ['peek', 'multi'].includes(to) ? size(made) : Math.max(size(made), Math.min(size(c), 60))); }
  if (!SCHOOL.includes(to)) return null;
  // Ті самі пари: змінювати нічого не потрібно.
  const list = facts(type, c, lang);
  if (!list.length) return null;
  const made = make(type, list, to, lang); return least(made, to === 'multi' && made ? size(made) : list.length);
}
/** Усі види, у яких зміст має сенс: перенеслося щонайменше три пункти або половина. */
export const kindsFor = (from, content, lang) => [...SCHOOL, ...KIDS].map((to) => [to, convert(from, content, to, lang)]).filter(([, r]) => r && (r.n >= r.of / 2 || r.n >= 5));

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
