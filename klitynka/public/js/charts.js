import { $, lang, locale } from './i18n.js';
import { h, s, fmt, day, gradeText, pl } from './ui.js';
import { scale, ticks, gradeView, levelOfGrade } from './scale.js';

const RANGES = { 12: ['10–12', '7–9', '4–6', '1–3'], 100: ['90–100%', '70–89%', '50–69%', '0–49%'], 5: ['4,5–5', '3,5–4,4', '2,5–3,4', '1–2,4'], af: ['90–100%', '70–89%', '50–69%', '0–49%'] };
const levels = () => [$('Високий'), $('Достатній'), $('Середній рівень'), $('Початковий')].map((n, i) => `${n}, ${lang() === 'en' ? RANGES[scale()][i].replaceAll(',', '.') : RANGES[scale()][i]}`);

/** rows: [{label, value, note, title}] */
export function bars(rows, max = Math.max(1, ...rows.map((r) => r.value))) {
  return h('div', { class: 'bars' }, rows.map((r, i) => h('div', { class: 'b', title: r.title },
    h('span', null, r.label),
    h('div', { class: 'track' }, h('div', { class: 'fill', style: `width:${(r.value / max) * 100}%;--i:${i}` })),
    h('span', { class: 'num' }, r.note ?? fmt(r.value)))));
}
export const levelBars = (lv) => {
  const total = lv.reduce((a, b) => a + b, 0), names = levels();
  return bars([...lv].reverse().map((n, i) => ({
    label: names[i], value: n, note: String(n), title: `${names[i]}: ${n} (${total ? Math.round((n / total) * 100) : 0}%)`,
  })));
};

/** Оцінки в часі. points: [{t, v, title}]. even — рівний крок між точками. */
export function gradeLine(points, { even = false, label }) {
  const box = h('div', { class: 'chart' });
  const low = scale() === '12' ? 1 : 0, H = 220, L = scale() === '100' ? 44 : 28, R = 26, T = 14, B = 26;
  const y = (v) => T + (1 - (v - low) / (12 - low)) * (H - T - B);
  let first = true;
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
      tip.replaceChildren(h('b', null, gradeText(p.v, !even)), ` ${p.title}`);
      tip.style.left = `${Math.min(W - 80, Math.max(80, x(i)))}px`; tip.style.top = `${y(p.v)}px`;
    };
    const hide = () => { tip.hidden = true; cross.setAttribute('visibility', 'hidden'); dot.setAttribute('visibility', 'hidden'); };
    const every = Math.ceil(n / Math.max(2, Math.floor((W - L) / 80)));
    const svg = s('svg', {
      viewBox: `0 0 ${W} ${H}`, height: H, role: 'img', 'aria-label': $`${label}. Дані є в таблиці нижче`,
      onpointermove: (e) => {
        const px = e.clientX - box.getBoundingClientRect().left;
        show(points.reduce((b, _, i) => (Math.abs(x(i) - px) < Math.abs(x(b) - px) ? i : b), 0));
      }, onpointerleave: hide,
    },
    s('rect', { width: W, height: H, fill: 'transparent' }),
    ticks().map((g) => [s('line', { x1: L, x2: W - R, y1: y(g), y2: y(g), stroke: '#d5e4f5' }),
      s('text', { x: L - 8, y: y(g) + 4, 'text-anchor': 'end' }, String(gradeView(g)))]),
    points.map((p, i) => ((n - 1 - i) % every ? null : s('text', { x: x(i), y: H - 6, 'text-anchor': 'middle' }, day(p.t)))),
    cross,
    n > 1 && s('path', { d: `M${x(0)} ${H - B}${points.map((p, i) => `L${x(i)} ${y(p.v)}`).join('')}L${x(n - 1)} ${H - B}z`, class: `wash ${first ? 'draw' : ''}` }),
    s('polyline', { points: points.map((p, i) => `${x(i)},${y(p.v)}`).join(' '), fill: 'none', stroke: '#2447d8', 'stroke-width': 2.5, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', pathLength: 1, class: first ? 'draw' : '' }),
    points.map((p, i) => (n < 25 || i === n - 1) && s('circle', { cx: x(i), cy: y(p.v), r: 4, fill: '#2447d8', stroke: '#fff', 'stroke-width': 2 })),
    dot);
    box.replaceChildren(svg, tip); first = false;
  }
  let w = 0;
  new ResizeObserver(() => { if (box.clientWidth !== w) { w = box.clientWidth; draw(); } }).observe(box);
  return h('div', null, box, h('details', null, h('summary', null, $('Показати таблицею')), h('table', null,
    h('thead', null, h('tr', null, h('th', null, $('Дата')), h('th', null, $('Що')), h('th', { class: 'r' }, $('Оцінка')))),
    h('tbody', null, points.map((p) => h('tr', null, h('td', null, day(p.t)), h('td', null, p.title), h('td', { class: 'r num' }, gradeText(p.v, !even))))))));
}
/** Відтінок синього за оцінкою: чим вища, тим темніше. */
export const shade = (g) => {
  const [bg, fg] = [['#e6ecfd', '#16224f'], ['#b9c8f8', '#16224f'], ['#5f7ce8', '#fff'], ['#2447d8', '#fff']][levelOfGrade(g)];
  return `background:${bg};color:${fg === '#fff' && bg === '#5f7ce8' ? '#0b1333' : fg}`;
};

const DAY = 864e5, noon = (d) => new Date(`${d}T12:00:00`), iso = (t) => new Date(t).toISOString().slice(0, 10);
/** Пів року занять: клітинка – день, рядок – день тижня. Натиснута чи наведена клітинка розповідає про себе під календарем. */
export function daysBoard(c, title) {
  if (!c) return null;
  const start = Date.parse(`${c.from}T00:00:00Z`), list = Array.from({ length: (Date.parse(`${c.today}T00:00:00Z`) - start) / DAY + 1 }, (_, i) => iso(start + i * DAY)), all = list.map((d) => c.days[d]).filter(Boolean), sum = (i) => all.reduce((n, x) => n + x[i], 0);
  if (!all.length) return null;
  const load = (x) => (x ? Math.min(4, x[0] + (x[1] > 0) + (x[3] > 0)) : 0);
  const about = (d) => { const x = c.days[d], when = noon(d).toLocaleDateString(locale(), { weekday: 'long', day: 'numeric', month: 'long' }); return `${when}: ${x ? [x[0] > 0 && pl(x[0], $('робота'), $('роботи'), $('робіт')), x[1] > 0 && $`виправлення: ${x[1]}`, x[3] > 0 && $`розминка ${x[2]} з ${x[3]}`].filter(Boolean).join(', ') : $('без занять')}`; };
  const hint = $('Клітинка – це день. Темніша – більше зроблено.'), note = h('p', { class: 'small soft', role: 'status' }, hint), weeks = Math.ceil(list.length / 7);
  const cell = (d, i) => h('i', { class: `l${load(c.days[d])}${d === c.today ? ' now' : ''}`, style: `grid-column:${Math.floor(i / 7) + 1};grid-row:${(i % 7) + 2}`, 'data-d': d });
  // Назва місяця стоїть над тижнем, у якому місяць починається.
  const months = Array.from({ length: weeks }, (_, w) => { const m = noon(list[w * 7]), was = w && noon(list[(w - 1) * 7]); return w < weeks - 1 && (!w || m.getMonth() !== was.getMonth()) && (w || noon(list[21] ?? list.at(-1)).getMonth() === m.getMonth()) && h('span', { style: `grid-column:${w + 1}/span 3` }, m.toLocaleDateString(locale(), { month: 'short' }).replace('.', '')); });
  const show = (e) => { const d = e.target.dataset?.d; note.textContent = d ? about(d) : hint; };
  return h('section', { class: 'sheet days' }, h('h2', null, title), h('div', { class: 'days-in' },
    h('div', { class: 'days-cal', role: 'img', 'aria-label': $`${pl(all.length, $('день'), $('дні'), $('днів'))} із заняттями за пів року` }, h('div', { class: 'days-w', 'aria-hidden': 'true' }, [0, 2, 4, 6].map((i) => h('span', { style: `grid-row:${i + 2}` }, noon(iso(start + i * DAY)).toLocaleDateString(locale(), { weekday: 'short' })))),
      h('div', { class: 'days-win' }, h('div', { class: 'days-grid', 'aria-hidden': 'true', onpointerover: show, onpointerdown: show, onpointerleave: (e) => { if (e.pointerType === 'mouse') note.textContent = hint; } }, months, list.map(cell)))),
    h('ul', null, [[all.length, pl(all.length, $('день'), $('дні'), $('днів')).replace(/^\S+\s/, ''), $('із заняттями')], [sum(0), pl(sum(0), $('робота'), $('роботи'), $('робіт')).replace(/^\S+\s/, ''), $('здано')], sum(3) > 0 && [sum(2), $`із ${sum(3)}`, $('пригадано в розминках')]].filter(Boolean).map(([n, a, b]) => h('li', null, h('b', { class: 'num' }, String(n)), h('span', null, `${a} ${b}`))))), note);
}
