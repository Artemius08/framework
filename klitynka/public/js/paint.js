// «Розфарбуй за відповідями»: малюнок на полотні, фарби з відповідями й пензель.
import { $ } from './i18n.js';
import { h, s, rich, listen } from './ui.js';
import { unbroken } from './stage.js';
import { bare, named, hasOwn } from './pics.js';
import { ARTS, PAINTS, artFor } from './arts.js';

const sprite = (n) => h('img', { src: `/game/${n}.webp`, alt: '', width: 150, height: 150, draggable: 'false' });
let serial = 0;
const FLAG = (k, n) => { const x = 400 * (k + 0.5) / n - 13, sag = Math.sin((x / 400) * Math.PI) * 12; return [`M${x} ${-34 + sag}h26l-13 28z`, x + 13, -25 + sag]; };
const mix = (c, to, k) => { const n = (v) => [1, 3, 5].map((i) => parseInt(v.slice(i, i + 2), 16)), a = n(c), b = n(to); return `#${a.map((v, i) => Math.round(v + (b[i] - v) * k).toString(16).padStart(2, '0')).join('')}`; };
const INK = { eye: (x, y, r) => s('g', null, s('circle', { cx: x, cy: y, r, fill: '#fff' }), s('circle', { cx: x + r * 0.14, cy: y + r * 0.1, r: r * 0.66, fill: '#1c2340' }), s('circle', { cx: x - r * 0.14, cy: y - r * 0.26, r: r * 0.24, fill: '#fff' })),
  line: (d) => s('path', { d, class: 'pt-line' }), stem: (d) => s('path', { d, class: 'pt-stem' }), mast: (d) => s('path', { d, class: 'pt-mast' }), dot: (x, y, r) => s('circle', { cx: x, cy: y, r, fill: '#1c2340' }),
  bow: (x, y) => s('path', { d: `M${x} ${y}Q${x - 18} ${y - 16} ${x - 15} ${y + 1}Q${x - 12} ${y + 5} ${x} ${y}Q${x + 18} ${y - 16} ${x + 15} ${y + 1}Q${x + 12} ${y + 5} ${x} ${y}Z`, class: 'pt-bow' }), snow: (x, y) => s('circle', { cx: x, cy: y, r: 3.4, fill: '#fff' }) };
/** Опуклість, наче виліплено з пластиліну: м’яке світло згори ліворуч і відблиск. */
const puff = (id) => s('filter', { id, x: '-5%', y: '-5%', width: '110%', height: '110%', 'color-interpolation-filters': 'sRGB' },
  s('feGaussianBlur', { in: 'SourceAlpha', stdDeviation: 4.5, result: 'b' }),
  s('feDiffuseLighting', { in: 'b', surfaceScale: 7, diffuseConstant: 1.22, 'lighting-color': '#ffffff', result: 'd' }, s('feDistantLight', { azimuth: 238, elevation: 56 })),
  s('feBlend', { in: 'SourceGraphic', in2: 'd', mode: 'multiply', result: 'm' }),
  s('feSpecularLighting', { in: 'b', surfaceScale: 5, specularConstant: 0.55, specularExponent: 24, 'lighting-color': '#ffffff', result: 'g' }, s('feDistantLight', { azimuth: 238, elevation: 52 })),
  s('feComposite', { in: 'm', in2: 'g', operator: 'arithmetic', k1: 0, k2: 1, k3: 0.7, k4: 0, result: 'z' }), s('feComposite', { in: 'z', in2: 'SourceAlpha', operator: 'in' }));

/**
 * Полотно. Для кожної частини: { el, x, y }. fill(k, paint, live) зафарбовує, label(k, text) ставить номер: він потрібен лише на папері, на екрані частину видно за кольором.
 */
export function canvas(art, flags = 0) {
  const a = ARTS[artFor(art)], id = `pt${++serial}`, top = flags ? 40 : 0;
  const list = [...a.parts.map(([, d, x, y]) => [d, x, y]), ...Array.from({ length: Math.min(12, flags) }, (_, k) => FLAG(k, Math.min(12, flags)))];
  const parts = list.map(([d, x, y], k) => {
    const blob = s('circle', { cx: x, cy: y, r: 420, class: 'pt-blob', style: `transform-origin:${x}px ${y}px`, 'clip-path': `url(#${id}-${k})` }), num = s('g', { class: 'pt-num' });
    const el = s('g', { class: 'pt-part', 'data-k': k }, s('clipPath', { id: `${id}-${k}` }, s('path', { d })), s('path', { d, class: 'pt-base' }), s('g', { class: 'pt-ink' }, blob), s('path', { d, class: 'pt-edge' }));
    return { el, x, y, blob, num };
  });
  const svg = s('svg', { viewBox: `0 ${-top} 400 ${300 + top}`, class: 'pt-svg', role: 'img', 'aria-label': a.name }, s('defs', null, puff(`${id}-p`), s('linearGradient', { id: `${id}-s`, x1: 0, y1: 0, x2: 0, y2: 1 }, s('stop', { offset: 0, 'stop-color': a.sky[0] }), s('stop', { offset: 1, 'stop-color': a.sky[1] }))),
    s('rect', { x: 0, y: -top, width: 400, height: 300 + top, fill: `url(#${id}-s)` }), flags > 0 && s('path', { d: `M-4 -34Q200 -8 404 -34`, class: 'pt-rope' }),
    a.back && INK.stem(a.back), parts.map((p) => p.el), s('g', { class: 'pt-inks' }, a.ink.map(([k, ...v]) => INK[k](...v))), s('g', { class: 'pt-nums' }, parts.map((p) => p.num)));
  return { svg, parts, name: a.name,
    label: (k, text) => { const { num, x, y } = parts[k], small = k >= a.parts.length; num.replaceChildren(...(text ? [s('circle', { cx: x, cy: y, r: small ? 7.5 : 9.5 }), s('text', { x, y: y + (small ? 3.4 : 4), style: small ? 'font-size:9px' : null }, text)] : [])); },
    fill: (k, paint) => { const { el, blob } = parts[k], c = PAINTS[paint][1]; el.querySelector('.pt-ink').setAttribute('filter', `url(#${id}-p)`); blob.setAttribute('fill', c); el.style.setProperty('--edge', mix(c, '#1c2340', 0.42)); el.classList.add('on'); },
    mark: (k) => { const { num, x, y } = parts[k]; num.replaceChildren(s('circle', { cx: x, cy: y, r: 8, class: 'bad' }), s('path', { d: `M${x - 3} ${y - 3}l6 6m0 -6l-6 6`, class: 'pt-x' })); } };
}
/** Готовий малюнок: для редактора, обкладинки й ключа до друку. */
export function painted(art, paints = null) { const c = canvas(art); ARTS[artFor(art)].parts.forEach(([t], k) => c.fill(k, paints ? paints[k] : t)); c.svg.classList.add('still'); return c.svg; }

export function paint(view, { send, results, after, tap }) {
  const { items, groups, paints } = view, c = canvas(view.art, view.flags), left = () => items.filter((x) => !results.has(x.i));
  const owner = new Map(items.flatMap((x) => x.cells.map((k) => [k, { x }])));
  let now = null, busy = false;
  const ask = h('div', { class: 'pt-ask', 'aria-live': 'polite' }), brush = h('span', { class: 'pt-brush', 'aria-hidden': 'true' }, sprite('brush'));
  const pots = groups.map((g, i) => h('button', { type: 'button', class: 'pt-pot', 'aria-label': $`Відповідь ${named(g)}, фарба ${PAINTS[paints[i]][0]}`, onclick: () => use(i) }, sprite(`pot-${paints[i]}`), h('b', null, rich(g))));
  const choose = (x) => {
    now = x; for (const p of c.parts) p.el.classList.remove('now');
    if (x) for (const k of x.cells) c.parts[k].el.classList.add('now');
    ask.replaceChildren(...(x ? [h('span', { class: 'pt-q' }, rich(x.prompt))] : [h('span', { class: 'pt-q' }, $`Готово: ${c.name.toLowerCase()}!`)]));
  };
  /** Зафарбувати частини за результатом. Коли правильну відповідь не показують, лишається обрана фарба. */
  const settle = (x, r) => {
    const right = groups.indexOf(r.saved || r.correct ? r.given : r.answer ?? r.given);
    for (const k of x.cells) { if (right >= 0) c.fill(k, paints[right]); if (r.saved || r.correct) c.label(k, null); else c.mark(k); }
  };
  const dip = (i, x) => {
    const box = root.getBoundingClientRect(), from = pots[i].getBoundingClientRect(), p = c.parts[x.cells[0]], to = c.svg.getBoundingClientRect(), z = to.width / 400;
    const at = (l, t) => `translate(${l - box.left}px,${t - box.top}px)`, a = at(from.left + from.width / 2, from.top + from.height * 0.2), b = at(to.left + p.x * z, to.bottom - (300 - p.y) * z);
    return brush.animate?.([{ transform: `${a} rotate(-20deg) scale(.7)`, opacity: 0 }, { transform: `${a} rotate(8deg)`, opacity: 1, offset: 0.2 }, { transform: `${b} rotate(-14deg)`, opacity: 1, offset: 0.62 }, { transform: `${b} rotate(16deg)`, opacity: 1, offset: 0.76 }, { transform: `${b} rotate(-10deg)`, opacity: 1, offset: 0.88 }, { transform: `${b} rotate(0) scale(.8)`, opacity: 0 }], { duration: matchMedia('(prefers-reduced-motion:reduce)').matches ? 1 : 760, easing: 'ease-in-out' });
  };
  async function use(i) {
    if (busy || !now) return;
    busy = true; tap(); const x = now, fly = dip(i, x), r = await send(x.i, groups[i]);
    if (!r) { busy = false; return; }
    await Promise.race([new Promise((ok) => setTimeout(ok, 430)), fly?.finished ?? null].filter(Boolean)).catch(() => {});
    settle(x, r); busy = false;
    const rest = left(); choose(rest.find((y) => items.indexOf(y) > items.indexOf(x)) ?? rest[0] ?? null); done(); after(r);
  }
  const done = () => { const all = !left().length; root.classList.toggle('done', all); for (const b of pots) b.disabled = all; };
  for (const [k, { x }] of owner) {
    const { el } = c.parts[k];
    el.addEventListener('click', () => { if (!busy && !results.has(x.i)) { tap(); choose(x); } });
  }
  // З клавіатури: стрілки обирають частину, цифри — фарбу.
  const keys = (e) => {
    if (e.target.matches?.('input,textarea,select') || document.querySelector('dialog[open]')) return; if (!root.isConnected) return;
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key], n = Number(e.key);
    if (step && now) { e.preventDefault(); const rest = left(); choose(rest.at((rest.indexOf(now) + step + rest.length) % rest.length)); } else if (n > 0 && n <= pots.length) { e.preventDefault(); use(n - 1); }
  };
  const root = h('div', { class: `pt n${groups.length} ${view.mix ? 'mixed' : ''} ${groups.some(hasOwn) ? 'shots' : ''} ${groups.some((g) => bare(g).length > 6) ? 'wordy' : groups.length > 4 && groups.some((g) => bare(g).length > 3) ? 'mid' : ''}` }, h('div', { class: 'pt-paper' }, c.svg), h('div', { class: 'pt-side' }, ask, h('div', { class: 'pt-pots', role: 'group', 'aria-label': $('Фарби з відповідями') }, pots)), brush);
  listen(root, 'keydown', keys, window); unbroken(root, '.pt-pot b');
  for (const x of items) if (results.has(x.i)) settle(x, results.get(x.i));
  choose(left()[0] ?? null); done(); return h('div', { class: 'pt-box' }, root);
}
