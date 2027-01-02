// Шкільні шаблони, що займають усе поле: колесо, картки, кросворд, пошук слів.
import { $ } from './i18n.js';
import { h, s, btn, rich, packed, toast, leader } from './ui.js';
import { named } from './pics.js';
import { snug } from './stage.js';
import { byKey, twin } from './layout.js';

const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
const TONES = ['#2447d8', '#ffc531', '#e8456b', '#1fa37a', '#7440c9', '#ff8a3d', '#1791c8'];

// ── Колесо ──
/** Об’ємне оздоблення колеса: золотий обід з лампочками, відблиск, маточина й стрілка. Спільне для вправи й колеса імен. */
export const WHEEL_BOX = '-120 -128 240 250';
export const dressed = (disc) => {
  const stops = (id, tag, at, list) => s(tag, { id, ...at }, list.map(([o, c, a = 1]) => s('stop', { offset: o, 'stop-color': c, 'stop-opacity': a })));
  const bulbs = Array.from({ length: 20 }, (_, k) => { const a = (k * 18 + 9) * Math.PI / 180; return s('circle', { class: k % 2 ? 'b1' : 'b2', cx: (107 * Math.sin(a)).toFixed(2), cy: (-107 * Math.cos(a)).toFixed(2), r: 3.6 }); });
  return [s('defs', null, stops('wh-rim', 'linearGradient', { x1: 0, y1: 0, x2: 0, y2: 1 }, [[0, '#ffe58a'], [0.45, '#ffb91f'], [1, '#b86a00']]), stops('wh-gloss', 'radialGradient', { cx: 0.36, cy: 0.24, r: 0.85 }, [[0, '#ffffff', 0.42], [0.42, '#ffffff', 0.06], [0.75, '#0b153a', 0], [1, '#0b153a', 0.34]]), stops('wh-hub', 'radialGradient', { cx: 0.36, cy: 0.28, r: 0.9 }, [[0, '#ffffff'], [0.55, '#ffd95a'], [1, '#c97a00']]), stops('wh-pin', 'linearGradient', { x1: 0, y1: 0, x2: 1, y2: 0 }, [[0, '#ff5d73'], [0.5, '#e0243f'], [1, '#97102a']])),
    s('circle', { cy: 5, r: 115, fill: '#7a4300' }), s('circle', { r: 115, fill: 'url(#wh-rim)' }), s('circle', { r: 101, fill: '#7a4300' }), disc, s('circle', { r: 98, fill: 'url(#wh-gloss)', 'pointer-events': 'none' }), s('g', { class: 'bulbs' }, bulbs),
    s('circle', { cy: 2.5, r: 17, fill: '#7a4300', opacity: 0.55 }), s('circle', { r: 16, fill: 'url(#wh-hub)' }), s('circle', { r: 6, fill: '#16224f' }), s('path', { d: 'M-14 -121Q0 -130 14 -121L3 -87Q0 -82 -3 -87Z', fill: 'url(#wh-pin)', stroke: '#fff', 'stroke-width': 2.5, 'stroke-linejoin': 'round' })];
};
/** Колесо з номерами запитань, що лишилися. Обіцяє запитання, на якому зупинилося. */
export function wheel(left, onpick, tick) {
  const n = left.length, step = 360 / n, at = (a, r) => { const t = ((a - 90) * Math.PI) / 180; return [r * Math.cos(t), r * Math.sin(t)].map((v) => v.toFixed(2)); };
  const disc = s('g', { class: 'disc' }, left.map((x, k) => {
    const color = TONES[(k + (k === n - 1 && k % TONES.length === 0 && n > 1 ? 1 : 0)) % TONES.length], [tx, ty] = at(step * (k + 0.5), n > 1 ? 70 : 0);
    return s('g', null, n === 1 ? s('circle', { r: 98, fill: color }) : s('path', { d: `M0 0L${at(step * k, 98)}A98 98 0 ${step > 180 ? 1 : 0} 1 ${at(step * (k + 1), 98)}Z`, fill: color }),
      s('text', { x: tx, y: ty, 'font-size': Math.max(7, Math.min(24, 150 / n + 6)), transform: `rotate(${n > 1 ? step * (k + 0.5) : 0} ${tx} ${ty})`, fill: color === '#ffc531' ? '#16224f' : '#fff' }, String(x.i + 1)));
  }));
  const go = btn($('Крутити'), async () => {
    const k = Math.floor(Math.random() * n), turn = 360 * 5 - step * (k + 0.5) + (Math.random() - 0.5) * step * 0.7;
    if (!calm()) { disc.style.transition = 'transform 3.2s cubic-bezier(.12,.7,.1,1)'; disc.style.transform = `rotate(${turn}deg)`; tick(); await wait(3500); }
    onpick(left[k]);
  }, 'main big');
  return h('div', { class: 'wheelbox' }, s('svg', { viewBox: WHEEL_BOX, class: 'wheel', role: 'img', 'aria-label': $`Колесо, запитань: ${n}` }, dressed(disc)), go);
}

// ── Картки ──
export function flash(item, answer, tap) {
  let up = false;
  const card = h('button', { type: 'button', class: 'flashcard', onclick: () => { up = !up; card.classList.toggle('up', up); tap(); draw(); } },
    h('span', { class: 'f1' }, packed(item.prompt)), h('span', { class: 'f2' }, packed(item.back)));
  const row = h('div', { class: 'row mid' });
  const draw = () => {
    card.setAttribute('aria-label', up ? $`Відповідь: ${named(item.back)}` : $`${named(item.prompt)}. Перевернути картку`);
    row.replaceChildren(...(up ? [btn($('Ще вчу'), () => answer($('Ще вчу'), () => {}), 'big'), btn($('Знаю'), () => answer(item.back, () => {}), 'main big')] : [h('p', { class: 'soft' }, $('Згадай відповідь і натисни на картку'))]));
  };
  draw();
  return h('div', { class: 'flashbox' }, h('div', { class: 'deck' }, snug(card)), row);
}

// ── Кросворд ──
export function crossword(view, { send, results, after, hint }) {
  const { w, h: rows, items } = view, cells = new Map(), at = (x, k) => `${x.x + (x.down ? 0 : k)},${x.y + (x.down ? k : 0)}`;
  const keys = (x) => Array.from({ length: x.len }, (_, k) => at(x, k));
  let cur = items.find((x) => !results.has(x.i)) ?? items[0], busy = false;
  for (const x of items) for (const [k, id] of keys(x).entries()) {
    const c = cells.get(id) ?? { words: [], n: 0 };
    c.words.push([x, k]); if (!k) c.n = x.n;
    cells.set(id, c);
  }
  const typed = (x) => keys(x).map((id) => cells.get(id).input.value).join('');
  const focus = (x, k) => cells.get(at(x, Math.max(0, Math.min(x.len - 1, k)))).input.focus();
  const select = (x, k) => { cur = x; draw(); if (k !== undefined) focus(x, k); };
  const grid = h('div', { class: 'xword', style: `--w:${w};--h:${rows}` });
  for (const [id, c] of cells) {
    const [x, y] = id.split(',').map(Number);
    /** Яка це літера вибраного слова. Якщо тим часом вибрали інше слово, далі пишемо те, що проходить через клітинку. */
    const mine = () => { const own = c.words.find(([q]) => q === cur) ?? c.words[0]; cur = own[0]; return own[1]; };
    const put = (t) => {
      const k = mine(); c.input.value = t.toUpperCase();
      // Відгадана літера не змінюється, але слово можна писати поспіль, не перестрибуючи її.
      if (c.lock) c.input.value = c.lock;
      if (t && k + 1 < cur.len) focus(cur, k + 1);
      draw();
    };
    c.input = h('input', { 'aria-label': $`Клітинка ${x + 1}, ${y + 1}`, maxlength: 2, autocomplete: 'off', autocapitalize: 'characters', autocorrect: 'off', spellcheck: 'false',
      onfocus: () => { if (!c.words.some(([q]) => q === cur)) { cur = (c.words.find(([q]) => !results.has(q.i)) ?? c.words[0])[0]; draw(); } c.input.select(); },
      onclick: () => { if (c.words.length > 1 && c.was) select(c.words.find(([q]) => q !== cur)[0]); c.was = true; }, onblur: () => { c.was = false; },
      oninput: (e) => {
        e.stopPropagation();
        // Safari після дотику знімає виділення, і нова літера стає перед старою: беремо саме ту, яку щойно набрали.
        const last = (text) => [...(text ?? '')].filter((t) => /[\p{L}\d]/u.test(t)).slice(-1).join('');
        put(twin(last(e.data) || last(c.input.value), view.abc));
      },
      onkeydown: (e) => {
        const other = byKey(e, view.abc); if (other) { e.preventDefault(); put(other); return; }
        const k = mine(), d = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[e.key];
        if (d) { e.preventDefault(); cells.get(`${x + d[0]},${y + d[1]}`)?.input.focus(); } else if (e.key === 'Backspace' && !c.input.value && k) focus(cur, k - 1); else if (e.key === 'Enter') { e.preventDefault(); if (!check.disabled) check.click(); }
      } });
    grid.append(h('label', { style: `grid-area:${y + 1}/${x + 1}` }, c.n > 0 && h('small', null, String(c.n)), c.input));
  }
  const settle = (x) => {
    const r = results.get(x.i), word = [...((r.correct ? r.given : r.answer) ?? '').replace(/[^\p{L}\d]/gu, '')];
    keys(x).forEach((id, k) => {
      const c = cells.get(id);
      if (word[k]) { c.lock = c.input.value = word[k].toUpperCase(); }
      if (!c.ok) c.ok = r.correct ? 'y' : 'n'; else if (r.correct) c.ok = 'y';
    });
  };
  items.filter((x) => results.has(x.i)).forEach(settle);
  const clue = h('p', { class: 'clue', 'aria-live': 'polite' });
  const check = btn($('Перевірити слово'), async () => {
    if (busy) return;
    busy = true;
    const x = cur, r = await send(x.i, typed(x));
    busy = false;
    // Після запиту кнопка сама вмикається: повертаємо їй правильний стан, бо наступне слово ще порожнє.
    setTimeout(draw, 0);
    if (!r) return;
    settle(x); after(r);
    cur = items.find((q) => !results.has(q.i)) ?? x; draw();
    if (!results.has(cur.i)) focus(cur, 0);
  }, 'main');
  const list = (down) => h('div', null, h('h3', null, down ? $('По вертикалі') : $('По горизонталі')), h('ol', null, items.filter((x) => x.down === down).sort((a, b) => a.n - b.n).map((x) => { const r = results.get(x.i); return h('li', null, h('button', { type: 'button', class: `${x === cur ? 'on' : ''} ${r ? (r.correct ? 'y' : 'n') : ''}`, onclick: () => select(x, 0) }, h('b', null, `${x.n}. `), rich(x.prompt))); })));
  const clues = h('div', { class: 'clues' });
  const draw = () => {
    const mine = new Set(keys(cur));
    for (const [id, c] of cells) { c.input.parentNode.className = `${mine.has(id) ? 'on' : ''} ${c.ok ?? ''}`; }
    clue.replaceChildren(h('b', null, `${cur.n} ${cur.down ? $('вниз') : $('праворуч')}. `), ...rich(cur.prompt));
    clues.replaceChildren(list(false), list(true));
    check.hidden = results.size === items.length;
    check.disabled = results.has(cur.i) || typed(cur).length < cur.len;
  };
  draw();
  return h('div', { class: 'crossbox' }, h('div', null, clue, h('div', { class: 'crossfit' }, grid), h('div', { class: 'row' }, check, hint && results.size < items.length && hint(() => cur))), clues);
}

// ── Пошук слів ──
export function wordsearch(view, { send, results, after }) {
  const { size: n, grid, items } = view, chars = [...grid];
  let from = null, busy = false, over = null;
  const line = (a, b) => {
    const dx = (b % n) - (a % n), dy = Math.floor(b / n) - Math.floor(a / n), len = Math.max(Math.abs(dx), Math.abs(dy));
    if (dx && dy && Math.abs(dx) !== Math.abs(dy)) return [a];
    return Array.from({ length: len + 1 }, (_, k) => a + k * (Math.sign(dx) + n * Math.sign(dy)));
  };
  const find = (word) => {
    const w = [...word];
    for (let p = 0; p < n * n; p++) for (const [dx, dy] of [[1, 0], [0, 1], [1, 1]]) {
      if ((p % n) + dx * (w.length - 1) >= n || Math.floor(p / n) + dy * (w.length - 1) >= n) continue;
      if (w.every((c, k) => chars[p + k * (dx + n * dy)] === c)) return w.map((_, k) => p + k * (dx + n * dy));
    }
    return [];
  };
  const tone = new Map();
  const paint = (x) => find(x.word).forEach((p) => tone.set(p, x.i % 7));
  items.filter((x) => results.has(x.i)).forEach(paint);
  const pick = async (path) => {
    const text = path.map((p) => chars[p]).join(''), back = [...text].reverse().join('');
    const x = items.find((q) => !results.has(q.i) && (q.word === text || q.word === back));
    if (!x) { if (path.length > 2) toast($('Такого слова в списку немає')); return; }
    busy = true;
    const r = await send(x.i, x.word);
    busy = false;
    if (r) { path.forEach((p) => tone.set(p, x.i % 7)); after(r); }
  };
  const tap = async (p) => {
    if (busy) return;
    if (from === null) { from = p; draw(); return; }
    const path = line(from, p); from = over = null; await pick(path); draw();
  };
  const buttons = chars.map((c, p) => h('button', { type: 'button', 'data-p': p, 'aria-label': $`${c}, рядок ${Math.floor(p / n) + 1}, стовпець ${(p % n) + 1}`,
    onkeydown: (e) => { const d = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: n, ArrowUp: -n }[e.key]; if (d) { e.preventDefault(); buttons[p + d]?.focus(); } else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tap(p); } } }, c.toUpperCase()));
  const under = (e) => { const b = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('[data-p]'); return b && board.contains(b) ? Number(b.dataset.p) : null; };
  const own = leader();
  let start = null, moved = false;
  const board = h('div', { class: 'search', style: `--n:${n}`,
    onpointerdown: (e) => { const p = under(e); if (p === null || busy || !own.take(e)) return; start = p; over = null; moved = false; board.setPointerCapture(e.pointerId); },
    onpointermove: (e) => { if (start === null || !own.is(e)) return; const p = under(e); if (p === null || p === start && !moved) return; moved = true; from = start; over = p; draw(); },
    onpointerup: async (e) => { if (!own.free(e) || start === null) return; const p = start; start = null; if (!moved) { tap(p); return; } const path = line(p, over); from = over = null; await pick(path); draw(); },
    onpointercancel: (e) => { if (own.free(e)) { start = from = over = null; draw(); } } }, buttons);
  const words = h('ul', { class: 'findlist' });
  const draw = () => {
    const now = new Set(from === null ? [] : line(from, over ?? from));
    buttons.forEach((b, p) => { b.className = `${now.has(p) ? 'on' : ''} ${tone.has(p) ? `t${tone.get(p)}` : ''}`; });
    words.replaceChildren(...items.map((x) => h('li', { class: results.has(x.i) ? `got t${x.i % 7}` : '' }, rich(x.prompt))));
  };
  draw();
  return h('div', { class: 'searchbox' }, board, h('div', null, words, h('p', { class: 'soft small' }, $('Проведи по слову або натисни першу й останню літери. Слова йдуть праворуч, вниз і навскіс.'))));
}
