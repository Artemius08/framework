// Дошкільні вправи, де малюють, тягнуть і з’єднують. Кожну можна пройти й дотиком, і мишею, і з клавіатури.
import { $ } from './i18n.js';
import { h, s, picture, rich, toast, phone, leader, until } from './ui.js';
import { nameOf, isOwn, picUrl } from './pics.js';
import { SCENE, gapsOf } from './scenes-by.js';

/** Що гортається навколо картки: у повному екрані це поле вправи, інакше сторінка. */
const roller = (el) => { for (let e = el.parentElement; e && e !== document.body; e = e.parentElement) if (/auto|scroll/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight + 4) return e; return document.scrollingElement; };
/**
 * Перетягування для миші й пальця. Короткий дотик залишається звичайним натисканням.
 * Біля краю екрана сторінка гортається сама. Картки, які займають увесь екран (.loose), палець гортає, а щоб потягнути таку, її трохи притримують.
 */
export function draggable(el, { pick, drop, miss }) {
  let from = null, id = null, home = null, moved = false, z = 1, at, grab, go, free, box, loop = 0, hold = 0;
  // Картка лишається під пальцем, навіть коли сторінка під нею їде.
  const follow = () => {
    const b = el.getBoundingClientRect();
    go = [go[0] + (at[0] - grab[0] - b.left) / z, go[1] + (at[1] - grab[1] - b.top) / z];
    el.style.translate = `${go[0]}px ${go[1]}px`;
  };
  const lay = () => { clearTimeout(hold); cancelAnimationFrame(loop); from = null; el.classList.remove('dragging'); el.style.translate = ''; };
  const roll = () => {
    if (!from || !el.isConnected) return;
    // Сусід біля дошки поклав свою картку, і поле перемалювалося: цю тримаємо далі. Якщо пальця вже немає, вона лягає на місце.
    if (el.parentElement !== home) { home = el.parentElement; try { el.setPointerCapture(id); follow(); } catch { lay(); return; } }
    const y = at[1], v = y < 64 ? Math.max(-64, y - 64) : y > innerHeight - 64 ? Math.min(64, y - innerHeight + 64) : 0;
    // Узяли картку біля самого краю: це ще не привід гортати.
    if (!v) free = true; else if (free) { const was = box.scrollTop; box.scrollTop += v / 5; if (box.scrollTop !== was) follow(); }
    loop = requestAnimationFrame(roll);
  };
  const start = () => { moved = true; home = el.parentElement; go = [0, 0]; free = false; box = roller(el); el.classList.add('dragging'); pick(); follow(); roll(); };
  el.addEventListener('pointerdown', (e) => {
    // Другий палець на тій самій картці не перехоплює її.
    if (e.button || el.disabled || (from && !e.isPrimary)) return;
    if (from) lay();
    const b = el.getBoundingClientRect(); z = b.width / el.offsetWidth || 1; from = at = [e.clientX, e.clientY]; grab = [e.clientX - b.left, e.clientY - b.top]; moved = false; id = e.pointerId; el.setPointerCapture(id);
    clearTimeout(hold); hold = e.pointerType === 'touch' && el.closest('.loose') ? setTimeout(() => { hold = 0; if (from && !moved) start(); }, 260) : 0;
  });
  el.addEventListener('pointermove', (e) => {
    if (!from || e.pointerId !== id) return;
    at = [e.clientX, e.clientY];
    const dx = at[0] - from[0], dy = at[1] - from[1];
    if (!moved) {
      if (Math.hypot(dx, dy) < 9) return;
      if (hold && Math.abs(dy) > Math.abs(dx)) { clearTimeout(hold); from = null; return; }
      clearTimeout(hold); start();
    }
    follow();
  });
  const stop = (e) => {
    if (e.pointerId !== id) return;
    const held = from; lay();
    if (!held || !moved) return;
    setTimeout(() => { if (!from) moved = false; }, 80);
    el.style.pointerEvents = 'none';
    const to = e.type === 'pointerup' && document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-drop]');
    el.style.pointerEvents = '';
    // Двоє дітей тягнуть водночас: кладемо саме цю картку, а не ту, яку взяли останньою.
    if (to) { pick(); drop(to.dataset.drop); } else miss?.();
  };
  el.addEventListener('pointerup', stop); el.addEventListener('pointercancel', stop);
  // Картку вже тягнуть: сторінка під пальцем не гортається, а меню браузера від довгого дотику не з’являється.
  el.addEventListener('touchmove', (e) => { if (moved && from && e.cancelable) e.preventDefault(); }, { passive: false });
  el.addEventListener('contextmenu', (e) => { if (from) e.preventDefault(); });
  // Після перетягування браузер ще надсилає click: він не має змінити вибір.
  el.addEventListener('click', (e) => { if (moved) { e.stopImmediatePropagation(); moved = false; } }, true);
}

/**
 * Картки під рукою. Поле з довгим завданням вище за екран, тож невелика купка карток тримається його краю:
 * інакше довелося б гортати сторінку по кожну. Велику купку лишаємо на місці.
 */
export function handy(tiles) {
  const fit = () => {
    if (!tiles.isConnected || !tiles.offsetHeight) return;
    // У купці картки щільніші, тож міряємо вже складену.
    tiles.classList.add('tray'); tiles.classList.remove('loose');
    const part = (parseFloat(getComputedStyle(tiles).getPropertyValue('--z')) || 1) / innerHeight, high = tiles.offsetHeight * part;
    if (tiles.parentElement.offsetHeight * part < 0.8 || high > 0.46) tiles.classList.remove('tray');
    tiles.classList.toggle('loose', high > 0.52);
    // Два стовпці поруч: коротший супроводжує довгий, поки той гортають.
    const slots = tiles.parentElement.querySelector(':scope>.slots'), more = slots ? slots.offsetHeight - tiles.offsetHeight : 0;
    for (const [e, yes] of [[tiles, more > 90], [slots, more < -90]]) e?.classList.toggle('follow', yes && e.offsetHeight * part < 0.95);
  };
  const look = new ResizeObserver(() => requestAnimationFrame(fit));
  // Поле навколо росте й після карток: довантажуються картинки, міняється масштаб.
  queueMicrotask(() => { look.observe(tiles); if (tiles.parentElement) look.observe(tiles.parentElement); }); setTimeout(fit, 500);
  return tiles;
}

// ── Обведи ──
export function trace(item, answer) {
  const W = 640, H = 460, R = 26;
  const c = h('canvas', { width: W, height: H, class: 'trace', role: 'img', 'aria-label': $`Контур: ${item.glyph}` }), g = c.getContext('2d');
  // Фарба переливається від краю до краю, тож кожна літера виходить веселковою.
  const paint = g.createLinearGradient(140, 60, 500, 400); ['#ff5d73', '#ff9f43', '#ffc928', '#2fb573', '#2f8df0', '#8a5cf0'].forEach((c, k) => paint.addColorStop(k / 5, c));
  let points = [], hit = 0, off = 0, all = 0, last = null, over = false;
  const font = (w) => `${w} 380px Geologica, sans-serif`;
  const base = () => {
    g.clearRect(0, 0, W, H); g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.lineJoin = g.lineCap = 'round';
    g.font = font(100); g.strokeStyle = '#d3e2f7'; g.lineWidth = 58; g.strokeText(item.glyph, W / 2, 365);
    g.fillStyle = '#8aa4d0'; g.fillText(item.glyph, W / 2, 365);
    for (const p of points) p.done = false;
    hit = off = all = 0; last = null;
  };
  const measure = () => {
    const m = h('canvas', { width: W, height: H }).getContext('2d', { willReadFrequently: true });
    m.textAlign = 'center'; m.font = font(100); m.fillText(item.glyph, W / 2, 365);
    const d = m.getImageData(0, 0, W, H).data;
    points = [];
    for (let y = 0; y < H; y += 7) for (let x = 0; x < W; x += 7) if (d[(y * W + x) * 4 + 3] > 90) points.push({ x, y, done: false });
  };
  document.fonts.load(font(100), item.glyph).finally(() => { measure(); base(); });
  const own = leader(), pos = (e) => { const b = c.getBoundingClientRect(); return [((e.clientX - b.left) / b.width) * W, ((e.clientY - b.top) / b.height) * H]; };
  const stamp = (x, y) => {
    let near = false;
    for (const p of points) {
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < R + 10) near = true;
      if (d < R && !p.done) { p.done = true; hit++; }
    }
    all++; if (near) own.works(); else off++;
  };
  const move = (e) => {
    if (!last || over || !own.is(e)) return;
    const [x, y] = pos(e), steps = Math.max(1, Math.ceil(Math.hypot(x - last[0], y - last[1]) / 8));
    for (let k = 1; k <= steps; k++) stamp(last[0] + ((x - last[0]) * k) / steps, last[1] + ((y - last[1]) * k) / steps);
    g.strokeStyle = paint; g.lineWidth = 36; g.beginPath(); g.moveTo(...last); g.lineTo(x, y); g.stroke();
    last = [x, y];
  };
  const finish = (value, state) => { if (over) return; over = true; last = null; answer(value, () => { box.classList.add(state); tools.remove(); }); };
  c.addEventListener('pointerdown', (e) => { if (over || !points.length || !own.take(e)) return; c.setPointerCapture(e.pointerId); last = pos(e); move(e); });
  c.addEventListener('pointermove', move);
  const up = (e) => {
    if (!own.free(e) || !last || over) return;
    last = null;
    // Замалювати все поле не допоможе: зайвих мазків має бути небагато.
    if (off / all > 0.4 && all > 60) { toast($('Веди пальцем по світлій доріжці')); base(); } else if (hit / points.length > 0.92) finish(item.glyph, 'ok');
  };
  c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
  const tools = h('div', { class: 'row mid' }, h('button', { type: 'button', class: 'btn', onclick: base }, $('Стерти')), h('button', { type: 'button', class: 'btn quiet', onclick: () => finish($('Пропущено'), 'skip') }, $('Пропустити')));
  const box = h('div', { class: 'tracebox' }, c, tools);
  return box;
}

// ── Лабіринт ──
export function maze(item, answer) {
  const { size: n, cells, hero, goal, done } = item.maze, U = 60, end = n * n - 1;
  const walls = [];
  for (let i = 0; i < n * n; i++) {
    const x = (i % n) * U, y = Math.floor(i / n) * U;
    if (!(cells[i] & 1) && i % n < n - 1) walls.push(`M${x + U} ${y}v${U}`);
    if (!(cells[i] & 2) && i < n * (n - 1)) walls.push(`M${x} ${y + U}h${U}`);
  }
  const mid = (i) => [(i % n) * U + U / 2, Math.floor(i / n) * U + U / 2];
  const img = (p, i, cls) => { const [x, y] = mid(i); return s('g', { class: cls, style: `transform:translate(${x}px,${y}px)` }, s('ellipse', { cx: 0, cy: 19, rx: 17, ry: 5, class: 'spot' }), s('image', { href: picture(p).getAttribute('src'), x: -24, y: -27, width: 48, height: 48 })); };
  const who = img(hero, 0, 'walker'), line = s('polyline', { class: 'trail' }), dots = s('polyline', { class: 'trail dots' });
  // Дотики на полі: веде той, що ближче до героя, а долоня збоку ні.
  const fingers = new Map();
  let path = [0], over = false;
  const at = () => path.at(-1);
  const open = (a, b) => { const lo = Math.min(a, b), d = Math.abs(a - b); return d === 1 ? Math.floor(a / n) === Math.floor(b / n) && cells[lo] & 1 : d === n && cells[lo] & 2; };
  const step = (to) => {
    if (over || to < 0 || to > end || !open(at(), to)) return false;
    if (path.at(-2) === to) path.pop(); else path.push(to);
    const [x, y] = mid(to);
    who.style.transform = `translate(${x}px,${y}px)`;
    for (const l of [line, dots]) l.setAttribute('points', path.map((i) => mid(i).join()).join(' '));
    if (to === end) { over = true; answer(done, () => svg.classList.add('ok')); }
    return true;
  };
  const toward = (e) => {
    if (over || (e.type === 'pointermove' && !fingers.has(e.pointerId))) return;
    const b = svg.getBoundingClientRect(), f = (n * U + 20) / b.width;
    const x = Math.floor(((e.clientX - b.left) * f - 10) / U), y = Math.floor(((e.clientY - b.top) * f - 10) / U);
    fingers.set(e.pointerId, [x, y]);
    const far = ([a, c]) => Math.hypot(a - (at() % n), c - Math.floor(at() / n));
    if ([...fingers.values()].some((p) => far(p) < far([x, y]))) return;
    // Рухаємося прямо до пальця, доки не заважає стіна.
    for (let k = 0; k < n; k++) {
      const cx = at() % n, cy = Math.floor(at() / n), dx = Math.sign(x - cx), dy = Math.sign(y - cy);
      if (!dx && !dy) break;
      const first = Math.abs(x - cx) >= Math.abs(y - cy);
      if (!((first && dx && step(at() + dx)) || (dy && step(at() + dy * n)) || (!first && dx && step(at() + dx)))) break;
    }
  };
  const svg = s('svg', { viewBox: `-10 -10 ${n * U + 20} ${n * U + 26}`, class: 'maze', tabindex: 0, role: 'application', 'aria-label': $('Лабіринт. Рухайтеся стрілками або пальцем'),
    onpointerdown: (e) => { if (e.isPrimary) fingers.clear(); svg.setPointerCapture(e.pointerId); toward(e); }, onpointermove: toward, onpointerup: (e) => { fingers.delete(e.pointerId); }, onpointercancel: (e) => { fingers.delete(e.pointerId); },
    onkeydown: (e) => { const d = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: n, ArrowUp: -n }[e.key]; if (d) { e.preventDefault(); step(at() + d); } } },
  // Стіни складено з шарів: тінь, бік, верх і світла смужка. Так жива огорожа має висоту.
  s('rect', { x: 0, y: 0, width: n * U, height: n * U, rx: 14, class: 'ground' }), s('path', { d: Array.from({ length: n * n }, (_, i) => ((i + Math.floor(i / n)) % 2 ? '' : `M${(i % n) * U} ${Math.floor(i / n) * U}h${U}v${U}h${-U}z`)).join(''), class: 'checks' }), line, dots, img(goal, end, 'target'),
  ['shade', 'side', 'top', 'shine'].map((c) => s('path', { d: `${walls.join('')}M7 0H${n * U - 7}Q${n * U} 0 ${n * U} 7V${n * U - 7}Q${n * U} ${n * U} ${n * U - 7} ${n * U}H7Q0 ${n * U} 0 ${n * U - 7}V7Q0 0 7 0z`, class: `walls ${c}` })), who);
  return h('div', { class: 'mazebox' }, svg);
}

// ── Склади картинку ──
const EDGE = 22;
let cuts = 0;
/** Контур частини пазла: сторона 100, виступи й западини чергуються. */
function outline(k, cols, rows) {
  const x = k % cols, y = Math.floor(k / cols), X = x * 100, Y = y * 100, even = (x + y) % 2 ? -1 : 1;
  // Від кута вздовж сторони. out: 1 — виступ, -1 — западина, 0 — рівний край.
  const side = (ax, ay, ux, uy, out) => {
    const at = (a, b) => `${ax + ux * a + uy * b * out} ${ay + uy * a - ux * b * out}`;
    return out ? `L${at(38, 0)}C${at(43, 2)} ${at(41, 8)} ${at(38, 12)}C${at(32, 22)} ${at(68, 22)} ${at(62, 12)}C${at(59, 8)} ${at(57, 2)} ${at(62, 0)}L${at(100, 0)}` : `L${ax + ux * 100} ${ay + uy * 100}`;
  };
  return `M${X} ${Y}${side(X, Y, 1, 0, y ? even : 0)}${side(X + 100, Y, 0, 1, x < cols - 1 ? -even : 0)}${side(X + 100, Y + 100, -1, 0, y < rows - 1 ? even : 0)}${side(X, Y + 100, 0, -1, x ? -even : 0)}Z`;
}
/** Малюнок пазла: сцена, а на ній картинка. Власне фото вчителя займає все поле. */
const puzzlePicture = ({ pic, bg, cols, rows }) => {
  const W = cols * 100, H = rows * 100, a = Math.min(W, H) * 0.86, src = picUrl(pic);
  return isOwn(pic) ? [s('image', { href: src, width: W, height: H, preserveAspectRatio: 'xMidYMid slice' })]
    : [s('image', { href: `/bg/${bg}.webp`, width: W, height: H, preserveAspectRatio: 'xMidYMid slice' }), s('ellipse', { cx: W / 2, cy: H / 2 + a * 0.45, rx: a * 0.38, ry: a * 0.07, class: 'pz-shade' }), s('image', { href: src, x: (W - a) / 2, y: (H - a) / 2, width: a, height: a })];
};
export const wholePuzzle = (p, cls = '') => s('svg', { viewBox: `0 0 ${p.cols * 100} ${p.rows * 100}`, class: cls, role: 'img', 'aria-label': nameOf(p.pic) }, ...puzzlePicture(p));
export function puzzlePart(p, k) {
  const id = `pz${++cuts}`, d = outline(k, p.cols, p.rows), x = (k % p.cols) * 100, y = Math.floor(k / p.cols) * 100;
  return s('svg', { viewBox: `${x - EDGE} ${y - EDGE} ${100 + EDGE * 2} ${100 + EDGE * 2}`, class: 'pz-part', 'aria-hidden': 'true' }, s('clipPath', { id }, s('path', { d })), s('g', { 'clip-path': `url(#${id})` }, ...puzzlePicture(p)), s('path', { d, class: 'pz-line' }));
}
export function puzzle(item, answer, sound) {
  const p = item.puzzle, n = p.cols * p.rows, put = new Set();
  let picked = null, over = false;
  const choose = (k) => { picked = picked === k ? null : k; for (const b of tray.children) b.setAttribute('aria-pressed', String(Number(b.dataset.k) === picked)); board.classList.toggle('armed', picked !== null); };
  const place = (at) => {
    if (over || put.has(at)) return;
    if (picked === null) { toast($('Спершу обери частину')); return; }
    const k = picked, part = tray.querySelector(`[data-k="${k}"]`);
    choose(k);
    if (k !== at) { sound('no'); part.classList.remove('miss'); void part.offsetWidth; part.classList.add('miss'); return; }
    put.add(k); part.remove(); slots[at].append(puzzlePart(p, k)); slots[at].classList.add('full'); slots[at].disabled = true; sound('tap');
    if (put.size < n) { tray.querySelector('button')?.focus({ preventScroll: true }); return; }
    over = true; box.classList.add('ok'); setTimeout(() => answer(p.done, () => {}), 700);
  };
  const slots = Array.from({ length: n }, (_, at) => h('button', { type: 'button', class: 'pz-slot', 'data-drop': at, 'aria-label': $`Місце ${at + 1} з ${n}`, onclick: () => place(at) }));
  const tray = h('div', { class: 'pz-tray' }, p.parts.map((k, i) => {
    const b = h('button', { type: 'button', class: 'pz-piece', 'data-k': k, 'aria-pressed': 'false', 'aria-label': $`Частина ${i + 1}`, onclick: () => { if (!over) choose(k); } }, puzzlePart(p, k));
    draggable(b, { pick: () => { if (picked !== k) choose(k); }, drop: (at) => place(Number(at)) });
    return b;
  }));
  const board = h('div', { class: 'pz-board' }, wholePuzzle(p, 'pz-ghost'), h('div', { class: 'pz-slots' }, slots));
  const box = h('div', { class: `pz-box ${n > 4 ? 'many' : ''}`, style: `--c:${p.cols};--r:${p.rows}` }, h('div', { class: 'pz-in' }, board, tray));
  return box;
}

// ── З’єднай крапки ──
const TUNE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
/** Куди поставити напис: назовні від контуру, щоб лінія його не перекреслила. */
function beside(at, i) {
  const n = at.length, [x, y] = at[i], [ax, ay] = at[(i + n - 1) % n], [bx, by] = at[(i + 1) % n];
  const la = Math.hypot(ax - x, ay - y) || 1, lb = Math.hypot(bx - x, by - y) || 1;
  // Нормалі обох сторін дивляться назовні (контур іде за годинниковою стрілкою).
  let dx = (y - ay) / la + (by - y) / lb, dy = (ax - x) / la + (x - bx) / lb;
  const l = Math.hypot(dx, dy);
  if (l < 0.15) { dx = (x - ax) / la + (x - bx) / lb; dy = (y - ay) / la + (y - by) / lb; }
  const m = Math.hypot(dx, dy) || 1;
  return [x + (dx / m) * 6.6, y + (dy / m) * 6.6];
}
/** Аркуш із крапками: для гри й для друку. */
const dotsSheet = ({ pic, at, names }, attrs, ...inside) => s('svg', { viewBox: '-13 -13 126 126', ...attrs }, ...inside, at.map(([x, y], i) => { const [tx, ty] = beside(at, i); return s('g', { class: 'dt', 'data-i': i }, s('circle', { cx: x, cy: y, r: 5.4, class: 'dt-hit' }), s('circle', { cx: x, cy: y, r: 2.3, class: 'dt-dot' }), s('text', { x: tx, y: ty, 'text-anchor': 'middle', 'dominant-baseline': 'central', class: names[i].length > 2 ? 'long' : null }, names[i])); }));
export const dotsPaper = (d) => dotsSheet(d, { class: 'p-dots' });
export function dots(item, answer, sound) {
  const { pic, at, names, done } = item.dots, n = at.length, path = (list) => list.map(([x, y], i) => `${i ? 'L' : 'M'}${x} ${y}`).join('');
  let next = 0, over = false, last = null, slips = 0;
  const lines = ['shade', 'side', 'top'].map((c) => s('path', { class: `dt-line ${c}` })), rope = s('path', { class: 'dt-line rope' });
  const fill = s('path', { d: `${path(at)}Z`, class: 'dt-fill' }), art = s('image', { href: picUrl(pic), x: 0, y: 0, width: 100, height: 100, class: 'dt-art' });
  const svg = dotsSheet(item.dots, { class: 'dt-board', role: 'group', 'aria-label': $('Крапки. Натискайте їх по порядку') }, fill, art, ...lines, rope), marks = [...svg.querySelectorAll('.dt')];
  const help = () => marks.forEach((m, i) => { m.classList.toggle('next', i === next && (next === 0 || slips > 1)); m.classList.toggle('on', i < next); });
  const go = (i) => {
    if (over || i < next) return;
    if (i !== next) {
      slips++; sound('no'); const m = marks[i]; m.classList.remove('miss'); void m.getBoundingClientRect(); m.classList.add('miss'); help(); return;
    }
    next++; slips = 0; own.works(); sound(4 + TUNE[(next - 1) % TUNE.length] + (next > TUNE.length ? 5 : 0));
    const d = path(at.slice(0, next)) + (next === n ? 'Z' : '');
    for (const l of lines) l.setAttribute('d', d);
    help(); said.textContent = next < n ? $`Далі: ${names[next]}` : nameOf(pic);
    if (next < n) return;
    over = true; last = null; rope.removeAttribute('d'); box.classList.add('ok');
    setTimeout(() => { if (box.isConnected) sound('coin'); }, 350);
    setTimeout(() => answer(done, () => {}), 1300);
  };
  const own = leader(), pos = (e) => { const b = svg.getBoundingClientRect(), f = 126 / b.width; return [(e.clientX - b.left) * f - 13, (e.clientY - b.top) * f - 13]; };
  const closest = ([x, y], r) => { let best = -1, far = r; at.forEach(([a, b], i) => { const d = Math.hypot(a - x, b - y); if (d < far) { far = d; best = i; } }); return best; };
  svg.addEventListener('pointerdown', (e) => {
    if (over || e.button || !own.take(e)) return;
    const p = pos(e), i = closest(p, 8.5);
    svg.setPointerCapture(e.pointerId); last = p;
    if (i >= 0 && i !== next - 1) go(i);
  });
  svg.addEventListener('pointermove', (e) => {
    if (!last || over || !own.is(e)) return;
    last = pos(e);
    // Дорогою палець торкається й чужих крапок: зараховуємо лише потрібну, без докору за решту.
    if (closest(last, 5.6) === next) go(next);
    if (next && !over) rope.setAttribute('d', `M${at[next - 1].join(' ')}L${last.join(' ')}`);
  });
  const up = (e) => { if (!own.free(e)) return; last = null; rope.removeAttribute('d'); };
  svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', up);
  marks.forEach((m, i) => { m.setAttribute('role', 'button'); m.setAttribute('tabindex', '0'); m.setAttribute('aria-label', names[i]); m.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(i); marks[next]?.focus(); } }); });
  const said = h('span', { class: 'sr', role: 'status' }), box = h('div', { class: 'dt-box' }, svg, said);
  help();
  return box;
}

// ── Що спочатку ──
export function order(item, answer) {
  const n = item.cards.length;
  let picked = [], locked = false;
  const slots = h('div', { class: 'seq' }), src = h('div', { class: 'seq src' });
  const ready = h('button', { type: 'button', class: 'btn main big', onclick: () => answer(picked.join(''), (r) => {
    locked = true; draw(); ready.remove(); src.remove();
    slots.classList.add(r.correct ? 'y' : 'n');
    if (!r.correct && r.answer) box.append(h('div', { class: 'seq right' }, h('b', null, $('Правильно:')), rich(r.answer)));
  }) }, $('Готово'));
  const draw = () => {
    slots.replaceChildren(...Array.from({ length: n }, (_, k) => (picked[k]
      ? h('button', { type: 'button', class: 'card', disabled: locked, 'aria-label': $`${k + 1}: ${nameOf(picked[k])}. Прибрати`, onclick: () => { picked.splice(k, 1); draw(); } }, picture(picked[k], '', ''))
      : h('span', { class: 'card hole' }, String(k + 1)))));
    src.replaceChildren(...item.cards.map((p) => h('button', { type: 'button', class: 'card', 'aria-label': nameOf(p), disabled: picked.includes(p), onclick: () => { picked.push(p); draw(); } }, picture(p, '', ''))));
    ready.disabled = picked.length < n;
  };
  draw();
  const box = h('div', { class: 'orderbox' }, slots, src, ready);
  return box;
}

// ── Знайди пари ──
/** Скільки карток у ряду: на вузькому екрані й на широкому. */
export const memoCols = (n) => `--n:${n <= 6 ? 3 : n <= 16 ? 4 : 5};--wide:${n <= 6 ? n : n <= 16 ? n / 2 : Math.ceil(n / 3)}`;

export function memory(view, { send, results, after, tap }) {
  const found = new Set([...results.keys()].map((i) => view.items.find((x) => x.i === i).pic));
  let open = [], busy = false;
  const cards = view.cards.map((p, k) => h('button', { type: 'button', class: 'flip', onclick: async () => {
    if (busy || open.includes(k) || found.has(p)) return;
    tap(); open.push(k); draw();
    if (open.length < 2) return;
    busy = true;
    if (view.cards[open[0]] === p) {
      const r = await send(view.items.find((x) => x.pic === p).i, p);
      if (r) { found.add(p); after(r); }
    } else await new Promise((ok) => setTimeout(ok, 950));
    open = []; busy = false; draw();
  } }, h('span', { class: 'back-side' }), h('span', { class: 'face' }, picture(p, '', ''))));
  const draw = () => cards.forEach((b, k) => {
    const p = view.cards[k], up = open.includes(k) || found.has(p);
    b.classList.toggle('up', up); b.classList.toggle('got', found.has(p));
    b.setAttribute('aria-label', up ? nameOf(p) : $`Закрита картка ${k + 1}`);
  });
  draw();
  return h('div', { class: 'memo', style: memoCols(cards.length) }, cards);
}

// ── Розклади по кошиках ──
export function sortBoard(view, { send, results, after, shelves }) {
  let picked = null, busy = false, world = null;
  // Картку, яку саме тягне друга дитина, перемалювання не забирає з-під пальця.
  const made = new Map();
  const box = h('div', { class: 'sortbox' });
  const place = async (name) => {
    if (busy) return;
    if (picked === null) { toast($('Спершу обери картинку')); return; }
    busy = true; world?.pick(name);
    const r = await send(picked, name, view.baskets); if (!r) world?.back();
    busy = false; picked = null; draw();
    if (r) after(r);
  };
  const draw = () => {
    const rest = view.items.filter((x) => !results.has(x.i)), fits = phone() ? 8 : 16, most = rest.length > fits + 1 ? fits : rest.length; world?.draw(picked !== null, !rest.length);
    // Забагато картинок затулили б кошики: решта чекає своєї черги.
    box.replaceChildren(handy(h('div', { class: 'seq src' }, rest.slice(0, most).map((x) => {
      if (made.get(x.i)?.matches('.dragging')) return made.get(x.i);
      const b = h('button', { type: 'button', class: 'card', 'aria-label': nameOf(x.pic), 'aria-pressed': String(picked === x.i), onclick: () => { picked = picked === x.i ? null : x.i; draw(); box.querySelector('[aria-pressed=true]')?.focus(); } }, picture(x.pic, '', ''));
      draggable(b, { pick: () => { picked = x.i; }, drop: async (name) => { await until(() => busy); if (results.has(x.i)) return; picked = x.i; place(name); } });
      made.set(x.i, b); return b;
    }), rest.length > most && h('span', { class: 'more-tiles' }, `+${rest.length - most}`))), world?.on() ? '' : h('div', { class: `baskets ${picked === null ? '' : 'armed'}` }, view.baskets.map((name) => h('button', { type: 'button', class: 'basket', 'data-drop': name, onclick: () => place(name) },
      h('span', { class: 'inside' }, view.items.filter((x) => { const r = results.get(x.i); return r && (r.answer ?? r.given) === name; }).map((x) => h('span', { class: results.get(x.i).correct ? '' : 'n' }, picture(x.pic)))),
      h('b', null, rich(name)), h('i', { class: 'rim' })))));
  };
  world = shelves?.(view.baskets, place, draw) ?? null; draw();
  return box;
}

// ── З’єднай пари ──
export function linkBoard(view, { send, results, after }) {
  let picked = null, busy = false;
  const svg = s('svg', { class: 'wires', 'aria-hidden': 'true' });
  const join = async (b) => {
    if (busy) return;
    if (picked === null) { toast($('Спершу обери картинку ліворуч')); return; }
    busy = true;
    const r = await send(picked, b);
    busy = false; picked = null; draw();
    if (r) after(r);
  };
  const left = view.items.map((x) => {
    const b = h('button', { type: 'button', class: 'card', 'aria-label': nameOf(x.pic), onclick: () => { picked = picked === x.i ? null : x.i; draw(); } }, picture(x.pic, '', ''));
    // Лінія тягнеться за пальцем від лівої картинки.
    b.addEventListener('pointerdown', (e) => {
      if (b.disabled || b.dataset.held && !e.isPrimary) return;
      const id = e.pointerId; b.dataset.held = '1'; b.setPointerCapture(id);
      const from = [e.clientX, e.clientY];
      let moved = false;
      const go = (m) => {
        if (m.pointerId !== id) return;
        if (!moved && Math.hypot(m.clientX - from[0], m.clientY - from[1]) < 9) return;
        moved = true; picked = x.i; const f = box.getBoundingClientRect(), z = f.width / box.offsetWidth || 1; wires([(m.clientX - f.left) / z, (m.clientY - f.top) / z]);
      };
      const stop = (m) => {
        if (m.pointerId !== id) return;
        delete b.dataset.held; b.removeEventListener('pointermove', go); b.removeEventListener('pointerup', stop); b.removeEventListener('pointercancel', stop);
        if (!moved) return;
        // Після миші тут же приходить click, після пальця ні: наступний справжній дотик не має зникнути.
        const hush = (c) => c.stopImmediatePropagation(); b.addEventListener('click', hush, true); setTimeout(() => b.removeEventListener('click', hush, true), 80);
        const at = m.type === 'pointerup' && document.elementFromPoint(m.clientX, m.clientY)?.closest('[data-drop]');
        if (at && !at.disabled) { const to = at.dataset.drop; until(() => busy).then(() => { if (b.disabled) return; picked = x.i; join(to); }); } else { picked = null; draw(); }
      };
      b.addEventListener('pointermove', go); b.addEventListener('pointerup', stop); b.addEventListener('pointercancel', stop);
    });
    return b;
  });
  const right = view.pool.map((p) => h('button', { type: 'button', class: 'card', 'data-drop': p, 'aria-label': nameOf(p), onclick: () => join(p) }, picture(p, '', '')));
  // На широкому екрані картки лежать двома рядами (лінії йдуть згори вниз), на вузькому — двома стовпцями.
  const flat = () => getComputedStyle(box).flexDirection === 'column';
  const spot = (el, side) => (flat() ? [el.offsetLeft + el.offsetWidth / 2, el.offsetTop + (side ? el.offsetHeight : 0)] : [el.offsetLeft + (side ? el.offsetWidth : 0), el.offsetTop + el.offsetHeight / 2]);
  function wires(free) {
    const line = (a, b, cls) => { const x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2; return s('path', { d: `M${a[0]} ${a[1]}C${flat() ? `${a[0]} ${y} ${b[0]} ${y}` : `${x} ${a[1]} ${x} ${b[1]}`} ${b[0]} ${b[1]}`, class: cls }); };
    svg.replaceChildren(...view.items.flatMap((x, k) => {
      const r = results.get(x.i), to = r && (r.correct ? r.given : r.answer), at = to ? right[view.pool.indexOf(to)] : null;
      return at ? [line(spot(left[k], 1), spot(at, 0), r.correct ? 'y' : 'n')] : [];
    }), ...(free ? [line(spot(left[view.items.findIndex((x) => x.i === picked)], 1), free, 'now')] : []));
  }
  const draw = () => {
    const used = new Set([...results.values()].map((r) => (r.correct ? r.given : r.answer)).filter(Boolean));
    left.forEach((b, k) => { b.disabled = results.has(view.items[k].i); b.setAttribute('aria-pressed', String(picked === view.items[k].i)); });
    right.forEach((b, k) => { b.disabled = used.has(view.pool[k]); });
    box.classList.toggle('armed', picked !== null);
    wires();
  };
  const box = h('div', { class: 'linkbox' }, svg, h('div', null, left), h('div', null, right));
  new ResizeObserver(() => wires()).observe(box);
  draw();
  return box;
}

// ── Знайди відмінності ──
/** Одна з двох картинок: тло й предмети-наліпки на своїх місцях. */
const spotSheet = (d, side, attrs, each) => s('svg', { viewBox: `0 0 ${SCENE.w} ${SCENE.h}`, ...attrs }, s('image', { href: `/bg/${d.bg}.webp`, width: SCENE.w, height: SCENE.h, preserveAspectRatio: 'xMidYMid slice', class: 'df-bg' }),
  ...d[side].map((x, i) => { const at = x ?? d[side === 'a' ? 'b' : 'a'][i]; return s('g', { class: 'df-it', 'data-i': i, transform: `translate(${at.x} ${at.y})`, ...each?.(x, i) }, ...[x && s('ellipse', { cx: 0, cy: x.size * 0.47, rx: x.size * 0.36, ry: x.size * 0.08, class: 'df-shade' }), x && s('image', { href: picUrl(x.pic), x: -x.size / 2, y: -x.size / 2, width: x.size, height: x.size, transform: `rotate(${x.turn})`, class: 'df-pic' }), each && s('circle', { r: 43, class: 'df-hit' }), each && s('circle', { r: 41, class: 'df-ring', pathLength: 100 })].filter(Boolean)); }));
export const spotPaper = (d, side) => spotSheet(d, side, { class: 'p-spot' });
export function spot(item, answer, sound) {
  const d = item.diff, gaps = gapsOf(d), found = new Set();
  let over = false, slips = 0, idle = 0;
  const both = (i) => box.querySelectorAll(`.df-it[data-i="${i}"]`);
  // Довго не виходить — одна з відмінностей сама тихенько підморгне.
  const call = () => { const i = gaps.find((k) => !found.has(k)); if (i !== undefined && box.isConnected) for (const g of both(i)) g.classList.add('call'); };
  const wait = () => { clearTimeout(idle); for (const g of box.querySelectorAll('.call')) g.classList.remove('call'); idle = setTimeout(call, 16000); };
  const tap = (i) => {
    if (over || found.has(i)) return;
    if (!gaps.includes(i)) { sound('no'); for (const g of both(i)) { g.classList.remove('miss'); void g.getBoundingClientRect(); g.classList.add('miss'); } if (++slips >= 4) { slips = 0; call(); } return; }
    found.add(i); slips = 0; sound(9 + found.size * 3); wait();
    for (const g of both(i)) { g.classList.remove('miss'); g.classList.add('found'); g.setAttribute('aria-label', $('Відмінність знайдено')); }
    tally.children[found.size - 1].classList.add('on'); said.textContent = $`Знайдено ${found.size} з ${gaps.length}`;
    if (found.size < gaps.length) return;
    over = true; clearTimeout(idle); box.classList.add('ok'); setTimeout(() => { if (box.isConnected) sound('coin'); }, 350); setTimeout(() => answer(d.done, () => {}), 1500);
  };
  const titled = (x) => (x ? nameOf(x.pic) + (Math.abs(x.turn) > 90 ? `, ${$('догори дриґом')}` : x.size < 50 ? `, ${$('маленьке')}` : '') : $('порожнє місце'));
  const half = (side, label) => { const el = spotSheet(d, side, { class: 'df-one', role: 'group', 'aria-label': label }, (x) => ({ role: 'button', tabindex: 0, 'aria-label': titled(x) })); el.querySelectorAll('.df-it').forEach((g, i) => { g.addEventListener('click', () => tap(i)); g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tap(i); } }); }); return el; };
  const said = h('span', { class: 'sr', role: 'status' }), tally = h('div', { class: 'df-tally', 'aria-hidden': 'true' }, gaps.map(() => h('i', null, picture('⭐', '', ''))));
  const box = h('div', { class: 'df-box' }, h('div', { class: 'df-two' }, half('a', $('Перша картинка')), half('b', $('Друга картинка'))), tally, said);
  idle = setTimeout(call, 22000);
  return box;
}

// ── Що зникло? ──
/** Картинки лежать на сцені, завіса закривається, а коли відкриється — однієї бракує. state(true) — час вибирати. */
export function peek({ peek: pics, out }, state, sound) {
  const slots = pics.map((p, i) => h('span', { class: 'pk-it', style: `--k:${i}` }, picture(p))), bar = h('i', { class: 'pk-bar' }), look = 1800 + pics.length * 700;
  let turn = 0;
  const later = (fn, ms, my) => setTimeout(() => { if (my === turn && el.isConnected) fn(); }, ms);
  const run = () => {
    const my = ++turn; state(false); again.hidden = true; el.classList.remove('shut', 'asks'); slots[out].classList.remove('lost'); bar.style.animationDuration = `${look}ms`; el.classList.remove('count'); void el.offsetWidth; el.classList.add('count');
    later(() => { sound('tap'); el.classList.add('shut'); }, look, my);
    later(() => { slots[out].classList.add('lost'); slots[out].firstChild.setAttribute('aria-hidden', 'true'); }, look + 700, my);
    later(() => { sound('jump'); el.classList.remove('shut', 'count'); el.classList.add('asks'); again.hidden = false; state(true); }, look + 1050, my);
  };
  const again = h('button', { type: 'button', class: 'btn pk-again', hidden: true, onclick: run }, picture('👁', '', ''), $('Показати ще раз')), stage = h('div', { class: 'pk-stage' }, slots, h('i', { class: 'pk-c l' }), h('i', { class: 'pk-c r' }), bar), el = h('div', { class: `pk-box n${pics.length}` }, stage, again);
  el.reveal = () => { turn++; again.hidden = true; slots[out].classList.remove('lost'); slots[out].firstChild.removeAttribute('aria-hidden'); slots[out].classList.add('back'); };
  setTimeout(run, 0); state(false);
  return el;
}
