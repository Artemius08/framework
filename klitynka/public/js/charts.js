import { h, s, fmt, day } from './ui.js';

export const LEVELS = ['Високий, 10–12', 'Достатній, 7–9', 'Середній, 4–6', 'Початковий, 1–3'];

/** rows: [{label, value, note, title}] */
export function bars(rows, max = Math.max(1, ...rows.map((r) => r.value))) {
  return h('div', { class: 'bars' }, rows.map((r) => h('div', { class: 'b', title: r.title },
    h('span', null, r.label),
    h('div', { class: 'track' }, h('div', { class: 'fill', style: `width:${(r.value / max) * 100}%` })),
    h('span', { class: 'num' }, r.note ?? fmt(r.value)))));
}
export const levelBars = (lv) => {
  const total = lv.reduce((a, b) => a + b, 0);
  return bars([...lv].reverse().map((n, i) => ({
    label: LEVELS[i], value: n, note: String(n), title: `${LEVELS[i]}: ${n} (${total ? Math.round((n / total) * 100) : 0}%)`,
  })));
};

/** Оцінки 1–12 у часі. points: [{t, v, title}]. even — рівний крок між точками. */
export function gradeLine(points, { even = false, label }) {
  const box = h('div', { class: 'chart' });
  const H = 220, L = 28, R = 26, T = 14, B = 26;
  const y = (v) => T + (1 - (v - 1) / 11) * (H - T - B);
  function draw() {
    const W = box.clientWidth;
    if (!W) return;
    const n = points.length, t0 = points[0].t, span = points[n - 1].t - t0;
    const x = (i) => (n === 1 ? (L + W - R) / 2 : L + (even || !span ? i / (n - 1) : (points[i].t - t0) / span) * (W - L - R));
    const tip = h('div', { class: 'tip', hidden: true });
    const cross = s('line', { y1: T, y2: H - B, stroke: '#8fa5c8', visibility: 'hidden' });
    const dot = s('circle', { r: 6, fill: '#2447d8', stroke: '#fff', 'stroke-width': 2, visibility: 'hidden' });
    const show = (i) => {
      const p = points[i];
      for (const el of [cross, dot]) el.setAttribute('visibility', 'visible');
      cross.setAttribute('x1', x(i)); cross.setAttribute('x2', x(i));
      dot.setAttribute('cx', x(i)); dot.setAttribute('cy', y(p.v));
      tip.hidden = false;
      tip.replaceChildren(h('b', null, fmt(p.v)), ` ${p.title}`);
      tip.style.left = `${Math.min(W - 80, Math.max(80, x(i)))}px`; tip.style.top = `${y(p.v)}px`;
    };
    const hide = () => { tip.hidden = true; cross.setAttribute('visibility', 'hidden'); dot.setAttribute('visibility', 'hidden'); };
    const every = Math.ceil(n / Math.max(2, Math.floor((W - L) / 80)));
    const svg = s('svg', {
      viewBox: `0 0 ${W} ${H}`, height: H, role: 'img', 'aria-label': `${label}. Дані є в таблиці нижче`,
      onpointermove: (e) => {
        const px = e.clientX - box.getBoundingClientRect().left;
        show(points.reduce((b, _, i) => (Math.abs(x(i) - px) < Math.abs(x(b) - px) ? i : b), 0));
      }, onpointerleave: hide,
    },
    s('rect', { width: W, height: H, fill: 'transparent' }),
    [1, 4, 7, 10, 12].map((g) => [s('line', { x1: L, x2: W - R, y1: y(g), y2: y(g), stroke: '#d5e4f5' }),
      s('text', { x: L - 8, y: y(g) + 4, 'text-anchor': 'end' }, String(g))]),
    points.map((p, i) => ((n - 1 - i) % every ? null : s('text', { x: x(i), y: H - 6, 'text-anchor': 'middle' }, day(p.t)))),
    cross,
    s('polyline', { points: points.map((p, i) => `${x(i)},${y(p.v)}`).join(' '), fill: 'none', stroke: '#2447d8', 'stroke-width': 2, 'stroke-linejoin': 'round' }),
    points.map((p, i) => (n < 25 || i === n - 1) && s('circle', { cx: x(i), cy: y(p.v), r: 4, fill: '#2447d8', stroke: '#fff', 'stroke-width': 2 })),
    dot);
    box.replaceChildren(svg, tip);
  }
  let w = 0;
  new ResizeObserver(() => { if (box.clientWidth !== w) { w = box.clientWidth; draw(); } }).observe(box);
  return h('div', null, box, h('details', null, h('summary', null, 'Показати таблицею'), h('table', null,
    h('thead', null, h('tr', null, h('th', null, 'Дата'), h('th', null, 'Що'), h('th', { class: 'r' }, 'Оцінка'))),
    h('tbody', null, points.map((p) => h('tr', null, h('td', null, day(p.t)), h('td', null, p.title), h('td', { class: 'r num' }, fmt(p.v))))))));
}
/** Відтінок синього за оцінкою: чим вища, тим темніше. */
export const shade = (g) => {
  const [bg, fg] = [['#e6ecfd', '#16224f'], ['#b9c8f8', '#16224f'], ['#5f7ce8', '#fff'], ['#2447d8', '#fff']][Math.min(3, Math.floor((g - 1) / 3))];
  return `background:${bg};color:${fg === '#fff' && bg === '#5f7ce8' ? '#0b1333' : fg}`;
};
