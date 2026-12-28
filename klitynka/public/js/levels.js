// Легший і складніший рівні: сайт сам робить з основного змісту інший варіант, а вчитель за бажання його править.
import { $ } from './i18n.js';
import { PICS, bare } from './pics.js';
import { sizesOf } from './dots-by.js';
import { DIFFS } from './scenes-by.js';

const flat = (t) => String(t ?? '').toLowerCase().trim(), some = (list, n) => list.slice(0, Math.max(1, n));
const NUM = /^[-−]?\d+(?:[.,]\d+)?$/;
/** Схожі неправильні варіанти: для чисел — сусідні числа, для слів — відповіді інших запитань. */
function extra(x, rights, n, taken) {
  const right = x.options[x.correct ?? x.right?.[0]] ?? '', out = [];
  const add = (v) => { if (v && out.length < n && !taken.some((t) => flat(t) === flat(v)) && !out.some((t) => flat(t) === flat(v))) out.push(v); };
  if (NUM.test(right.trim())) { const v = Number(right.trim().replace('−', '-').replace(',', '.')), step = Number.isInteger(v) ? 1 : 0.1; for (const d of [1, -1, 2, -2, 10, -10, 3, -3]) { const q = Math.round((v + d * step) * 100) / 100; if (q >= 0 || v < 0) add(String(q).replace('.', right.includes('.') ? '.' : ',').replace('-', right.includes('−') ? '−' : '-')); } }
  else for (const v of rights) if (!NUM.test(v.trim())) add(v);
  return out;
}
/** Правильний варіант і кілька перших неправильних; місце правильного лишається випадковим для учня. */
const fewer = (x, n) => { const wrong = x.options.map((o, k) => [o, k]).filter(([o, k]) => k !== x.correct && o).slice(0, n - 1), keep = [...wrong.map(([o]) => o)]; keep.splice(Math.min(x.correct, keep.length), 0, x.options[x.correct]); return { ...x, options: keep, correct: Math.min(x.correct, wrong.length) }; };
const half = (n, least) => Math.max(least, Math.ceil(n * 0.6));
const spares = (used, n) => Object.keys(PICS).filter((p) => !used.includes(p)).slice(40, 40 + n);
const len = (w) => [...bare(w)].length;
const KEY = { match: 'pairs', flash: 'pairs', typing: 'pairs', anagram: 'pairs', guess: 'pairs', crossword: 'pairs', twins: 'pairs', truefalse: 'statements', multi: 'choices', rank: 'ranks', phrase: 'phrases', wordsearch: 'find', labels: 'marks', links: 'links', trace: 'glyphs' };
const LEAST = { match: 2, flash: 2, typing: 2, anagram: 2, guess: 2, crossword: 2, twins: 2, wordsearch: 2, labels: 2, links: 2 };
/** Види, де варіанти відповіді добирає сам сайт, тож їхню кількість можна змінити. */
export const PICKY = ['count', 'sums', 'pattern', 'peek', 'shadow', 'letter'];
export const OPTS = { min: 2, max: 6, usual: 3 };
/** Види, де працюють таймер, спроби й підказки. */
export const RULED = ['quiz', 'wheel', 'multi', 'truefalse', 'typing', 'anagram', 'guess', 'rank', 'phrase', 'count', 'compare', 'pics', 'pattern', 'shadow', 'letter', 'sums', 'peek'];

/**
 * Інший рівень того самого змісту. Повертає { content, notes }: notes — що саме змінилося, словами для вчителя.
 * content — те, що надсилається на сервер; незаповнені місця лишаються незаповненими.
 */
export function levelOf(type, base, level, kid = false) {
  const c = structuredClone(base), easy = level === 'easy', notes = [], rules = {};
  delete c.rules;
  const say = (t) => notes.push(t), opts = (n) => { c.opts = n; say($`Варіантів відповіді: ${n}`); };
  if (type === 'quiz' || type === 'wheel' || type === 'pics') {
    const k = type === 'pics' ? 'cards' : 'questions', all = c[k], rights = all.map((x) => x.options[x.correct]).filter(Boolean);
    if (easy) { c[k] = all.map((x) => fewer(x, 2)); say($('У кожному запитанні лише два варіанти')); }
    else { let n = 0; c[k] = all.map((x, i) => { const full = x.options.filter(Boolean); if (full.length < 2) return x; const more = type === 'pics' ? [...rights.slice(i + 1), ...rights.slice(0, i)].filter((v) => !full.includes(v)).slice(0, 5 - full.length) : extra(x, [...rights.slice(i + 1), ...rights.slice(0, i)], Math.min(2, 6 - x.options.length), full); n += more.length; return { ...x, options: [...x.options, ...new Set(more)] }; });
      if (n) say($('Додано неправильні варіанти. Перегляньте, чи всі підходять')); }
  } else if (type === 'count') {
    c.counts = c.counts.map((x) => ({ ...x, n: easy ? Math.max(1, x.n > 5 ? x.n - 4 : Math.min(x.n, 4)) : Math.min(10, x.n + (x.n > 6 ? 2 : 4)) })); say(easy ? $('Предметів менше: до п’яти') : $('Предметів більше: до десяти')); opts(easy ? 2 : 5);
  } else if (type === 'compare') {
    c.compares = c.compares.map((x) => { const more = Math.max(x.a, x.b), less = Math.min(x.a, x.b), [hi, lo] = easy ? [Math.min(6, Math.max(4, more)), 1 + (less % 2)] : more < 10 ? [Math.max(6, more + 1), Math.max(5, more)] : [10, 9]; return { ...x, a: x.a > x.b ? hi : lo, b: x.a > x.b ? lo : hi }; }); say(easy ? $('Різниця велика, її видно одразу') : $('Різниця лише в один предмет'));
  } else if (type === 'sums') {
    c.sums = c.sums.map((x) => { if (easy) { const a = Math.max(1, Math.min(4, x.op === '-' ? Math.max(x.a, x.b) : x.a)), b = x.op === '-' ? Math.min(x.b, a) : Math.max(1, Math.min(x.b, 5 - a)); return { ...x, a, b }; } return x.op === '-' ? { ...x, a: Math.min(10, x.a + 4), b: Math.min(x.b + 2, x.a + 4, 10) } : { ...x, a: Math.min(8, x.a + 3), b: Math.max(2, Math.min(x.b + 2, 10 - Math.min(8, x.a + 3))) }; });
    say(easy ? $('Числа в межах п’яти') : $('Більші числа, до десяти')); opts(easy ? 2 : 5);
  } else if (['pattern', 'shadow', 'letter'].includes(type)) {
    opts(easy ? 2 : 5);
    if (type === 'letter') c.words = c.words.map((x) => (x?.wrong?.length ? { ...x, wrong: easy ? x.wrong.slice(0, 1) : x.wrong } : x));
    if (type === 'shadow' && !easy && c.shadows.length >= 3 && c.shadows.length < 5) { c.shadows.push(...spares(c.shadows, 5 - c.shadows.length)); say($('Додано ще картинки')); }
  } else if (type === 'peek') {
    c.peeks = c.peeks.map((x) => { if (x.pics.some((p) => !p)) return x; if (easy) { const out = x.pics[x.out], pics = [...x.pics.filter((p) => p !== out).slice(0, 2), out]; return { pics, out: pics.length - 1 }; } return { ...x, pics: [...x.pics, ...spares(x.pics, 6 - x.pics.length)] }; }); say(easy ? $('У наборі три картинки') : $('У наборі шість картинок')); opts(easy ? 2 : 5);
  } else if (type === 'maze') {
    c.mazes = c.mazes.map((x) => ({ ...x, size: easy ? 4 : x.size < 7 ? 7 : 9 })); say(easy ? $('Лабіринти маленькі') : $('Лабіринти більші й заплутаніші'));
  } else if (type === 'puzzle') {
    c.puzzles = c.puzzles.map((x) => ({ ...x, size: easy ? 4 : 9 })); say(easy ? $('Пазли з чотирьох частин') : $('Пазли з дев’яти частин'));
    if (easy && base.puzzles.every((x) => x.size === 4) && base.puzzles.length > 1) { c.puzzles = some(c.puzzles, half(c.puzzles.length, 1)); say($('Завдань менше')); }
  } else if (type === 'dots') {
    c.dots = c.dots.map((x) => { const s = sizesOf(x.pic); return { ...x, n: easy ? s[0] : s.at(-1), ...(easy && { by: 'one' }) }; }); say(easy ? $('Крапок менше, рахунок по одному') : $('Крапок якнайбільше'));
  } else if (type === 'diff') {
    c.scenes = c.scenes.map((x) => ({ ...x, n: easy ? DIFFS[0] : DIFFS.at(-1) })); say(easy ? $`Відмінностей: ${DIFFS[0]}` : $`Відмінностей: ${DIFFS.at(-1)}`);
  } else if (type === 'memory') {
    const n = c.memory.length; c.memory = easy ? c.memory.slice(0, Math.max(2, Math.min(4, Math.ceil(n / 2)))) : n > 1 ? [...c.memory, ...spares(c.memory, Math.max(0, Math.min(10, n + 4) - n))] : c.memory; if (n > 1) say($`Пар на полі: ${c.memory.length}`);
  } else if (type === 'order') {
    if (easy && c.orders.some((x) => x.seq.length > 3)) { c.orders = c.orders.map((x) => ({ ...x, seq: x.seq.slice(0, 3) })); say($('У кожному завданні три кроки')); }
    else if (easy) { c.orders = some(c.orders, half(c.orders.length, 1)); if (c.orders.length < base.orders.length) say($('Завдань менше')); }
  } else if (type === 'sort' || type === 'groups' || type === 'paint') {
    const [k, w] = type === 'sort' ? ['baskets', 'pics'] : ['groups', 'words'];
    if (easy) { c[k] = c[k].map((g) => ({ ...g, [w]: g[w].slice(0, half(g[w].length, 1)) })); if (c[k].some((g, i) => g[w].length < base[k][i][w].length)) say(type === 'sort' ? $('Картинок менше') : $('Слів менше')); else { rules.lives = 'none'; say($('Спроби без обмежень')); } }
  } else if (type === 'gaps') {
    if (easy) { let n = 0; c.text = c.text.replace(/\[([^[\]]+)\]/g, (m, w) => (n++ % 2 ? w : m)); if (n > 1) say($('Половину слів уже вставлено')); }
    else { const had = new Set([...c.text.matchAll(/\[([^[\]]+)\]/g)].map((m) => flat(m[1]))); let n = 0, left = Math.max(2, had.size), depth = 0;
      c.text = c.text.replace(/\[[^\]]*\]|my:[a-f0-9]{32}|[\p{L}’'ʼ]{5,}/gu, (m) => { if (m[0] === '[' || m.startsWith('my:') || !left || had.has(flat(m)) || n++ % 3 !== 1) return m; had.add(flat(m)); left--; depth++; return `[${m}]`; }); if (depth) say($`Додано пропусків: ${depth}. Перегляньте, чи вдалі`); }
  } else if (KEY[type]) {
    const k = KEY[type], n = c[k].length;
    if (easy) {
      if (type === 'rank') { if (c.ranks.some((x) => x.seq.filter(Boolean).length > 3)) { c.ranks = c.ranks.map((x) => ({ ...x, seq: x.seq.filter(Boolean).slice(0, Math.max(3, Math.ceil(x.seq.length / 2))) })); say($('Рядків у завданні менше')); } }
      else if (type === 'multi') { c.choices = c.choices.map((x) => { const wrong = x.options.map((_, i) => i).filter((i) => !x.right.includes(i)).slice(0, 1), keep = x.options.map((_, i) => i).filter((i) => x.right.includes(i) || wrong.includes(i)); while (keep.length < 3 && keep.length < x.options.length) keep.push(x.options.map((_, i) => i).find((i) => !keep.includes(i))); keep.sort((a, b) => a - b); return { ...x, options: keep.map((i) => x.options[i]), right: x.right.map((i) => keep.indexOf(i)) }; }); say($('Неправильних варіантів менше')); }
      const word = { anagram: 'a', guess: 'a', typing: 'a', crossword: 'a' }[type], size = type === 'phrase' ? (x) => len(x.text) : type === 'wordsearch' ? len : word && ((x) => len(x[word]));
      if (!['rank', 'multi'].includes(type) && n > (LEAST[type] ?? 1)) {
        const keep = size ? new Set([...c[k]].map((x, i) => [size(x), i]).sort((a, b) => a[0] - b[0]).slice(0, half(n, LEAST[type] ?? 1)).map(([, i]) => i)) : null;
        c[k] = keep ? c[k].filter((_, i) => keep.has(i)) : c[k].slice(0, half(n, LEAST[type] ?? 1));
        if (c[k].length < n) say(size ? $`Лишилися найкоротші: ${c[k].length} з ${n}` : $`Завдань менше: ${c[k].length} з ${n}`);
      }
    } else if (type === 'trace') { const g = c.glyphs[0] ?? '', row = /\d/.test(g) ? '0123456789' : /[A-Z]/.test(g) ? 'ABCDEFGHIJKLMNOPQRSTUVWXYZ' : 'АБВГДЕЖЗИКЛМНОПРСТУФХЦЧШЩЮЯ', more = [...row].filter((x) => !c.glyphs.includes(x)).slice(0, 4); if (n) { c.glyphs = [...c.glyphs, ...more].slice(0, 20); say($`Додано: ${more.join(' ')}`); }
    } else if (type === 'flash') { c.pairs = c.pairs.map((p) => ({ ...p, a: p.b.includes('my:') ? p.b : p.b.slice(0, 120), b: p.a })); say($('Картки перевернуто: спершу видно пояснення, а згадати треба слово'));
    } else if (type === 'wordsearch') { c.veil = true; say($('У списку видно лише перші літери слів'));
    } else if (type === 'multi') { const pool = c.choices.flatMap((x) => x.right.map((i) => x.options[i])); let added = 0; c.choices = c.choices.map((x) => { const full = x.options.filter((o) => o.trim()); if (full.length < 3 || x.right.length === 0) return x; const more = extra(x, pool.filter((v) => !full.includes(v)), Math.min(2, 8 - x.options.length), full); added += more.length; return { ...x, options: [...x.options, ...more] }; }); if (added) say($('Додано неправильні варіанти. Перегляньте, чи всі підходять')); }
  }
  // Шкільним видам рівень задає ще й темп; дошкільнят не квапимо.
  if (RULED.includes(type)) {
    if (easy) { rules.hint = 'on'; rules.timer = 'none'; rules.lives = 'none'; say($('Є підказка, час і спроби без обмежень')); }
    else if (!kid) { rules.hint = 'off'; rules.timer = ['phrase', 'rank', 'typing', 'anagram', 'guess', 'multi'].includes(type) ? '60' : '20'; say($`Без підказок, час на запитання: ${rules.timer} с`); }
    else if (['pics', 'compare'].includes(type)) { rules.lives = '3'; say($('Помилитися можна тричі')); }
  }
  if (!easy && ['match', 'groups', 'paint', 'gaps', 'labels', 'crossword', 'sort', 'links', 'order'].includes(type)) { rules.lives = '3'; say($('Помилитися можна тричі')); }
  if (Object.keys(rules).length) c.rules = rules;
  return { content: c, notes };
}
