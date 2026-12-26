// Приклади з математики: учитель обирає дії й межі, а сайт складає запитання для обраного виду вправи.
import { $ } from './i18n.js';
import { h, field, modal, toast } from './ui.js';
import { groupBy } from './convert.js';

const SIGNS = { uk: { add: '+', sub: '−', mul: '·', div: ':' }, en: { add: '+', sub: '−', mul: '×', div: '÷' } };
const between = (a, b, rnd) => a + Math.floor(rnd() * (b - a + 1));
/** Одна дія в межах max: усі числа цілі, від’ємних немає. */
function one(op, max, rnd) {
  if (op === 'add') { const sum = between(Math.min(3, max), max, rnd), a = between(1, sum - 1, rnd); return [a, sum - a, sum]; }
  if (op === 'sub') { const a = between(2, max, rnd), b = between(1, a, rnd); return [a, b, a - b]; }
  // Множимо одноцифрове на одноцифрове, а в межах тисячі ще й на двоцифрове.
  const x = between(2, Math.min(max > 100 ? 99 : 10, Math.floor(max / 2)), rnd), y = between(2, Math.max(2, Math.min(10, Math.floor(max / x))), rnd);
  return op === 'mul' ? (rnd() < 0.5 ? [x, y, x * y] : [y, x, x * y]) : [x * y, y, x];
}
/** Приклади без повторів. hole — невідоме стоїть усередині: 7 + ? = 12. */
export function examples({ ops, max, n, hole = false, lang = 'uk' }, rnd = Math.random) {
  const out = [], seen = new Set();
  for (let tries = 0; out.length < n && tries < n * 60; tries++) {
    const op = ops[out.length % ops.length], [a, b, r] = one(op, max, rnd), sign = SIGNS[lang][op], first = hole && rnd() < 0.5;
    const text = hole ? `${first ? '?' : a} ${sign} ${first ? b : '?'} = ${r}` : `${a} ${sign} ${b}`; if (r > max || seen.has(text)) continue;
    // 0 : ? або ? · 0 мали б безліч відповідей, проте нуль тут буває лише в різниці.
    seen.add(text); const answer = hole ? (first ? a : b) : r;
    const near = [answer + 1, answer - 1, answer + 10, answer - 10, answer + 2, answer - 2, ...(op === 'mul' && !hole ? [r + a, r - a, r + b, r - b] : [])].filter((x) => x >= 0 && x !== answer);
    out.push({ text, answer, near: [...new Set(near)].sort(() => rnd() - 0.5) });
  }
  return out;
}
export const MATHS = ['quiz', 'wheel', 'typing', 'truefalse', 'match', 'paint'];
/** Для розмальовки приклади мають збігатися відповідями: добираємо кілька чисел і до кожного по кілька прикладів. */
export function alike({ n, ...opts }, rnd = Math.random) {
  const by = new Map(); for (const x of examples({ ...opts, n: 400 }, rnd)) by.set(x.answer, [...(by.get(x.answer) ?? []), x]);
  const want = Math.min(24, n), colours = Math.min(6, Math.max(2, Math.round(want / 3))), each = Math.ceil(want / colours);
  const best = [...by.values()].map((l) => l.slice(0, each)).sort((a, b) => b.length - a.length || rnd() - 0.5).slice(0, colours).sort((a, b) => a[0].answer - b[0].answer);
  return Array.from({ length: each }, (_, k) => best.map((l) => l[k])).flat().filter(Boolean).slice(0, want);
}
/** Приклади, що пасують виду вправи. */
export const listFor = (type, opts, rnd) => (type === 'paint' ? alike : examples)(opts, rnd);
/** Зміст вправи обраного виду. */
export function contentOf(type, list, hole, rnd = Math.random) {
  const ask = (x) => (hole ? x.text : `${x.text} = ?`);
  if (type === 'paint') return { groups: Object.entries(groupBy(list, (x) => x.answer)).map(([name, xs]) => ({ name, words: xs.map((x) => x.text) })) };
  if (type === 'typing') return { pairs: list.map((x) => ({ a: String(x.answer), b: ask(x) })) };
  if (type === 'match') return { pairs: list.map((x) => ({ a: x.text, b: String(x.answer) })) };
  if (type === 'truefalse') return { statements: list.map((x, i) => { const ok = (i + (rnd() < 0.3)) % 2 === 0, v = ok ? x.answer : x.near[0]; return { q: hole ? x.text.replace('?', v) : `${x.text} = ${v}`, answer: ok }; }) };
  return { questions: list.map((x) => ({ q: ask(x), options: [x.answer, ...x.near.slice(0, 3)].map(String), correct: 0 })) };
}

/** Діалог в редакторі. done(content, скільки) додає приклади до вправи. */
export function mathDialog(type, lang, done) {
  const NAMES = [['add', $('Додавання')], ['sub', $('Віднімання')], ['mul', $('Множення')], ['div', $('Ділення')]];
  const ops = NAMES.map(([v, t], i) => { const box = h('input', { type: 'checkbox', value: v, checked: i < 2, onchange: () => show() }); return { v, box, el: h('label', { class: 'pick-op' }, box, h('b', { 'aria-hidden': 'true' }, SIGNS[lang][v]), t) }; });
  const max = h('select', { onchange: () => show() }, [10, 20, 100, 1000].map((v) => h('option', { value: v, selected: v === 100 }, $`до ${v}`)));
  const count = h('input', { type: 'number', min: 2, max: type === 'paint' ? 24 : 40, value: type === 'paint' ? 16 : 10, oninput: () => show() }), hole = h('input', { type: 'checkbox', onchange: () => show() });
  const view = h('p', { class: 'math-view', role: 'status' }); let list = [];
  const show = () => {
    const chosen = ops.filter((o) => o.box.checked).map((o) => o.v);
    list = chosen.length ? listFor(type, { ops: chosen, max: Number(max.value), n: Math.min(40, Math.max(2, Number(count.value) || 2)), hole: hole.checked, lang }) : [];
    view.replaceChildren(...(list.length ? [...list.slice(0, 6).map((x) => h('span', { class: 'num' }, hole.checked ? x.text : `${x.text} = ${x.answer}`)), list.length > 6 && h('span', { class: 'soft' }, $`і ще ${list.length - 6}`)].filter(Boolean) : [h('span', { class: 'soft' }, $('Оберіть хоча б одну дію'))]));
  };
  show();
  modal($('Приклади з математики'), h('div', { class: 'stack' }, h('fieldset', { class: 'pick-ops' }, h('legend', { class: 'sr' }, $('Дії')), ops.map((o) => o.el)),
    h('div', { class: 'two-in' }, field($('Усі числа'), max), field($('Скільки прикладів'), count)), h('label', { class: 'check' }, hole, h('span', null, $('Шукати невідоме число: 7 + ? = 12'))), view), {
    ok: $('Додати до вправи'), onok: () => {
      if (!list.length) throw new Error($('Оберіть хоча б одну дію'));
      const wants = Math.min(type === 'paint' ? 24 : 40, Math.max(2, Number(count.value) || 2)); done(contentOf(type, list, hole.checked), list.length);
      toast(list.length < wants ? $`У цих межах є лише ${list.length} різних прикладів` : $`Додано прикладів: ${list.length}`);
    } }).classList.add('mid-dialog');
}
