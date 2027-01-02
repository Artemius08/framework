// Гонитва лабіринтом: герой біжить до куточка з відповіддю, а привидики заважають.
// Керування: стрілки, дотик чи перетягування. Кнопки з відповідями над полем працюють самі, тож вправу можна пройти й без гри.
import { h, leader } from './ui.js';
import { sfx } from './audio.js';
import { pilot } from './game.js';

const DIRS = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], KeyW: [0, -1], KeyS: [0, 1], KeyA: [-1, 0], KeyD: [1, 0] }, AROUND = [[0, -1], [0, 1], [-1, 0], [1, 0]];
const SPOTS = { 2: [[0, 0.5], [1, 0.5]], 3: [[0, 0], [1, 0], [0.5, 1]], 4: [[0, 0], [1, 0], [0, 1], [1, 1]], 5: [[0, 0], [1, 0], [0, 1], [1, 1], [0.5, 0]], 6: [[0, 0], [1, 0], [0, 1], [1, 1], [0.5, 0], [0.5, 1]] };
const pick = (l) => l[Math.floor(Math.random() * l.length)];

/** Лабіринт без глухих кутів: до кожного куточка можна дійти, не зачепивши інших. */
export function layout(C, R, n) {
  const X = (C - 1) / 2, Y = (R - 1) / 2, at = (x, y) => y * C + x, room = ([u, v]) => at(Math.round(u * (X - 1)) * 2 + 1, Math.round(v * (Y - 1)) * 2 + 1);
  for (let tries = 0; ; tries++) {
    const wall = new Uint8Array(C * R).fill(1), seen = new Set(), go = (x, y) => { seen.add(at(x, y)); wall[at(x, y)] = 0; for (const [a, b] of [...AROUND].sort(() => Math.random() - 0.5)) { const u = x + a * 2, v = y + b * 2; if (u > 0 && v > 0 && u < C - 1 && v < R - 1 && !seen.has(at(u, v))) { wall[at(x + a, y + b)] = 0; go(u, v); } } };
    const start = room([0.5, n === 3 ? 0 : 0.5]), zones = SPOTS[n].map(room); go(1, 1);
    for (let y = 1; y < R; y += 2) for (let x = 1; x < C; x += 2) { const shut = AROUND.filter(([a, b]) => wall[at(x + a, y + b)] && x + a > 0 && y + b > 0 && x + a < C - 1 && y + b < R - 1), open = AROUND.filter(([a, b]) => !wall[at(x + a, y + b)]).length; if (open < 2 && shut.length && !zones.includes(at(x, y))) { const [a, b] = pick(shut); wall[at(x + a, y + b)] = 0; } }
    // Що більше куточків, то більше додаткових проходів.
    for (let k = 0; k < n; k++) { const x = 1 + 2 * Math.floor(Math.random() * X), y = 1 + 2 * Math.floor(Math.random() * Y), [a, b] = pick(AROUND); if (x + a > 0 && y + b > 0 && x + a < C - 1 && y + b < R - 1) wall[at(x + a, y + b)] = 0; }
    const maze = { C, R, wall, start, zones }; if (tries > 500 || (!zones.includes(start) && zones.every((z) => route(maze, start, z)))) return maze;
  }
}
/** Найкоротша дорога; чужі куточки обминаємо. */
export function route({ C, wall, zones }, from, to) {
  const back = new Map([[from, -1]]), q = [from];
  for (const c of q) { if (c === to) { const way = []; for (let k = c; k !== from; k = back.get(k)) way.unshift(k); return way; } if (c !== from && zones.includes(c)) continue; for (const [a, b] of AROUND) { const k = c + a + b * C; if (!wall[k] && !back.has(k)) { back.set(k, c); q.push(k); } } }
  return null;
}

export function chase({ look, buttons, kid, cls }) {
  const small = innerWidth < 641, [C, R] = small ? [9, 7] : [17, 7], M = layout(C, R, buttons.length), calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const spot = (k) => [k % C, Math.floor(k / C)], place = (el, k) => { const [x, y] = spot(k); el.style.transform = `translate(${x * 100}%,${y * 100}%)`; el.style.zIndex = y * 2 + 1; return el; };
  const face = (b, k) => { const pics = b.querySelectorAll('.lab .pic'), t = b.querySelector('.lab>span')?.textContent.trim() ?? ''; return pics.length === 1 ? pics[0].cloneNode(true) : t && t.length < 5 ? t : String(k + 1); };
  const zones = M.zones.map((z, k) => place(h('span', { class: 'c-zone', style: `--tone:${buttons[k].style.getPropertyValue('--tone')}` }, h('b', null, face(buttons[k], k))), z));
  const dots = new Map(), walls = []; M.wall.forEach((w, k) => { if (w) walls.push(place(h('i', { class: 'c-wall' }), k)); else if (k !== M.start && !M.zones.includes(k)) { const d = place(h('i', { class: 'c-dot' }), k); dots.set(k, d); } });
  const hero = place(h('span', { class: 'c-hero' }, pilot(look)), M.start), free = [...dots.keys()].filter((k) => { const [x, y] = spot(k), [a, b] = spot(M.start); return Math.abs(x - a) + Math.abs(y - b) > (small ? 3 : 5); });
  const foes = calm ? [] : Array.from({ length: kid ? 1 : 2 }, (_, i) => { const at = free.splice(Math.floor(Math.random() * free.length), 1)[0]; return { at, was: at, el: place(h('span', { class: 'c-foe' }, h('img', { src: `/game/ghost-${i}.webp`, alt: '', draggable: 'false' })), at) }; });
  const board = h('div', { class: 'c-board', 'aria-hidden': 'true', style: `--c:${C};--r:${R}` }, zones, [...dots.values()], walls, foes.map((f) => f.el), hero), el = h('div', { class: cls }, h('div', { class: 'c-row' }, buttons), board);
  let me = M.start, was = me, way = [], held = null, busy = false, hurt = 0, tick = 0;
  // Гра зупиняється, щойно вибір зроблено: кнопки вимикає сама вправа, а куточок повторює їхній стан.
  const watch = new MutationObserver(() => buttons.forEach((b, k) => { zones[k].classList.toggle('y', b.classList.contains('y')); zones[k].classList.toggle('n', b.classList.contains('n')); zones[k].classList.toggle('off', b.classList.contains('gone-opt')); })); buttons.forEach((b) => watch.observe(b, { attributes: true, attributeFilter: ['class'] }));
  const step = (to) => { const [x] = spot(me), [u] = spot(to); if (u !== x) hero.style.setProperty('--turn', u > x ? 1 : -1); was = me; me = to; place(hero, me); const d = dots.get(me); if (d) { dots.delete(me); d.classList.add('eaten'); } };
  const ouch = () => { hurt = 9; way = []; sfx('bump'); hero.classList.add('ouch'); setTimeout(() => { me = was = M.start; hero.classList.add('jump0'); place(hero, me); setTimeout(() => hero.classList.remove('ouch', 'jump0'), 260); }, 420); };
  const met = () => { if (hurt <= 0 && foes.some((f) => f.at === me || (f.at === was && f.was === me))) ouch(); };
  const loop = () => {
    if (!el.isConnected && tick > 4) return end(); setTimeout(loop, 170); tick++; if (busy || !el.isConnected || buttons.every((b) => b.disabled) || document.querySelector('dialog[open]')) return; if (hurt > 0) hurt--;
    if (hurt < 5) { const [a, b] = held ?? [0, 0], next = held ? me + a + b * C : way.shift(); if (next !== undefined && next !== me && !M.wall[next]) { step(next); const z = M.zones.indexOf(me); if (z >= 0 && !buttons[z].disabled) { way = []; held = null; buttons[z].click(); return; } } }
    met(); if (tick < 7 || tick % (kid ? 3 : 2)) return;
    for (const f of foes) {
      const from = f.at, open = AROUND.map(([a, b]) => from + a + b * C).filter((k) => !M.wall[k] && !M.zones.includes(k) && k !== M.start && !foes.some((o) => o !== f && o.at === k)), fresh = open.filter((k) => k !== f.was), hunt = Math.random() < (kid ? 0.2 : 0.42) ? route(M, from, me)?.[0] : null;
      const to = hunt && open.includes(hunt) ? hunt : pick(fresh.length ? fresh : open); f.was = from; if (to === undefined) continue; f.at = to; f.el.style.setProperty('--turn', spot(to)[0] < spot(from)[0] ? -1 : 1); place(f.el, to);
    }
    met();
  };
  const key = (e) => { const d = DIRS[e.code]; if (!d || !el.isConnected || busy || buttons.every((b) => b.disabled) || e.ctrlKey || e.metaKey || e.altKey || e.target.matches?.('input,textarea,select') || document.querySelector('dialog[open]')) return; e.preventDefault(); if (e.type === 'keydown') { held = d; way = []; } else if (held && held[0] === d[0] && held[1] === d[1]) held = null; };
  const end = () => { document.removeEventListener('keydown', key); document.removeEventListener('keyup', key); watch.disconnect(); };
  document.addEventListener('keydown', key); document.addEventListener('keyup', key);
  // Дотик: герой іде до найближчої вільної клітинки під пальцем.
  const own = leader(), point = (e) => { if (busy || (e.type === 'pointermove' && !e.buttons)) return; e.preventDefault(); if (!(e.type === 'pointerdown' ? own.take(e) : own.is(e))) return; const b = board.getBoundingClientRect(), x = (e.clientX - b.left) / b.width * C - 0.5, y = (e.clientY - b.top) / b.height * R - 0.5; let best = null, far = 2.6; for (let k = 0; k < C * R; k++) if (!M.wall[k]) { const [u, v] = spot(k), d = Math.hypot(u - x, v - y); if (d < far) { far = d; best = k; } } if (best !== null && best !== me) { held = null; way = route(M, me, best) ?? way; } };
  board.addEventListener('pointerdown', point); board.addEventListener('pointermove', point); board.addEventListener('pointerup', own.free); board.addEventListener('pointercancel', own.free); setTimeout(loop, 500);
  return {
    el,
    go: async (k) => {
      busy = true; buttons[k].classList.add('hit'); if (calm) { place(hero, M.zones[k]); return; }
      const path = me === M.zones[k] ? [] : route(M, me, M.zones[k]) ?? [M.zones[k]], pause = Math.min(90, 620 / (path.length || 1)); hero.style.setProperty('--sec', `${pause / 1000}s`);
      for (const c of path) { step(c); await new Promise((ok) => { setTimeout(ok, pause); }); } hero.style.removeProperty('--sec');
    },
    back: (k) => { buttons[k].classList.remove('hit'); busy = false; ouch(); },
  };
}
