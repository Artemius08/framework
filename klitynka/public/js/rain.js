// Ігри, де відповіді рухаються: правильну ловлять кошиком, збивають рогаткою, збирають у польоті, розрізають чи з’їдають змійкою, а неправильні пропускають.
// Кожна відповідь лишається кнопкою: цифри, Tab і екранний диктор працюють так само. Гра не карає за бездіяльність: доки учень не рушив, нічого не ловиться.
import { $ } from './i18n.js';
import { h, leader } from './ui.js';
import { sfx } from './audio.js';
import { pilot } from './game.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rnd = (a, b) => a + Math.random() * (b - a), ease = (t) => t * t * (3 - 2 * t);
const WAYS = { ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1] };
const img = (n, cls = '') => h('img', { src: `/game/${n}.webp`, alt: '', class: cls, draggable: 'false' });
const STEER = ['catch', 'collect', 'snake'];
const TIPS = { catch: $('Рухай кошик: лови правильне, а решту пропускай'), shoot: $('Влучай у правильне, а решту пропускай'), collect: $('Лети вгору і вниз: збирай правильне, а решту пропускай'), slice: $('Розріж правильне одним рухом, а решту пропускай'), snake: $('Веди змійку до правильного, а решту оминай') };
/** За скільки секунд картка перетинає поле. */
const TIME = { catch: 10, shoot: 15, collect: 11, slice: 6.4 };

/** take(k) викликається, коли учень дістав картку k. many — карток кілька, гра триває, доки він не натисне «Перевірити». */
export function rain(mode, { look, buttons, kid = false, cls, shift = 0, wordy = false, take = (k) => buttons[k].click() }) {
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, steer = STEER.includes(mode), n = buttons.length, slow = (kid ? 1.15 : 1) * (wordy ? 1.35 : 1);
  const hero = mode === 'catch' ? h('div', { class: 'f-hero' }, pilot(look), img('wicker', 'f-nest')) : mode === 'collect' ? h('div', { class: 'f-hero' }, pilot(look), img(look.bg === 'space' ? 'saucer' : 'plane', 'f-ship')) : mode === 'snake' ? h('div', { class: 'f-hero' }, pilot(look)) : mode === 'shoot' ? h('div', { class: 'f-hero' }, img('sling')) : null;
  const tail = mode === 'snake' ? Array.from({ length: 6 + Math.min(12, shift) }, (_, k) => h('i', { class: 'f-seg', style: `--k:${k}` })) : [], ball = h('i', { class: 'f-ball' }), tip = h('p', { class: 'f-tip' }, TIPS[mode]);
  const cut = mode === 'slice' && document.createElementNS('http://www.w3.org/2000/svg', 'svg'), line = cut && document.createElementNS(cut.namespaceURI, 'polygon'); if (cut) { cut.setAttribute('class', 'f-cut'); cut.append(line); }
  const field = h('div', { class: 'f-field' }, tail.reverse(), buttons, hero, ball, cut, tip), el = h('div', { class: `${cls} a-field ${calm ? 'still' : ''}` }, field); [hero, ball, tip].forEach((x) => x?.setAttribute('aria-hidden', 'true')); tail.reverse();
  // Без руху: ті самі картки стоять рядами, їх просто натискають.
  if (calm) { tip.remove(); return { el, go: async (k) => { buttons[k].classList.add('hit'); }, back: (k) => buttons[k].classList.remove('hit'), hold() {}, free() {}, end() {} }; }

  let W = 0, H = 0, ran = false, idle = 0, before = 0, armed = mode === 'shoot' || mode === 'slice', busy = false, told = false, ready = false, over = false, time = 0;
  const me = { x: 0, y: 0, w: 120, h: 90, tx: null, ty: null, vx: 0, vy: 0, lean: 0 }, keys = new Set(), path = [], blade = [];
  const all = buttons.map((b, k) => ({ b, k, x: 0, y: 0, w: 120, h: 80, p: 0, out: false, turn: 0, size: 1, lane: k, dir: 1 })), live = () => all.filter((o) => !o.out && !o.b.classList.contains('gone-opt'));
  const lanes = () => { const wide = Math.max(...all.map((o) => o.w)), tall = Math.max(...all.map((o) => o.h)); return mode === 'catch' ? clamp(Math.floor(W / (wide + 14)), 1, 6) : clamp(Math.floor((H - 16) / (tall + 10)), 1, 5); };
  const at = (o) => {
    if (mode === 'catch') { const c = lanes(); o.lane = Math.min(o.lane, c - 1); o.x = ((o.lane + 0.5) * W) / c; o.y = -o.h / 2 + o.p * (H + o.h); }
    if (mode === 'collect') { const c = lanes(); o.lane = Math.min(o.lane, c - 1); o.x = W + o.w / 2 - o.p * (W + o.w); o.y = ((o.lane + 0.5) * H) / c + Math.sin(time * 1.6 + o.k * 2) * 5; }
    if (mode === 'shoot') { const r = rows(), rh = (H - low()) / r; o.x = o.dir > 0 ? -o.w / 2 + o.p * (W + o.w) : W + o.w / 2 - o.p * (W + o.w); o.y = (o.lane + 0.5) * rh + 6 + Math.sin(time * 2.4 + o.k * 1.7) * 4; }
    if (mode === 'slice') { const q = o.p; o.x = o.x0 + (o.x1 - o.x0) * q; o.y = H + o.h / 2 - 4 * q * (1 - q) * (H * o.up + o.h / 2); o.turn = (q - 0.5) * o.spin; }
  };
  const low = () => clamp(H * 0.22, 70, 120), rows = () => (n < 3 ? n : n < 5 ? 2 : 3);
  /** Смуга, де найбільше вільного місця від краю, з якого з’являється картка. */
  const pickLane = (o) => { const c = lanes(), room = Array.from({ length: c }, (_, l) => Math.min(2, ...live().filter((q) => q !== o && q.lane === l).map((q) => q.p))), top = Math.max(...room), need = (mode === 'catch' ? (o.h + 12) / (H + o.h) : (o.w + 16) / (W + o.w)), free = room.map((v, l) => [v, l]).filter(([v]) => v > need); o.lane = free.length ? free[Math.floor(Math.random() * free.length)][1] : room.indexOf(top); };
  const toss = (o) => { const others = live().filter((q) => q !== o).map((q) => q.x), tries = Array.from({ length: 6 }, () => rnd(o.w / 2 + 6, Math.max(o.w / 2 + 7, W - o.w / 2 - 6))), far = (x) => Math.min(999, ...others.map((q) => Math.abs(q - x))); o.x0 = tries.reduce((a, x) => (far(x) > far(a) ? x : a)); o.x1 = clamp(o.x0 + (o.x0 < W / 2 ? 1 : -1) * rnd(0, W * 0.24), o.w / 2 + 6, Math.max(o.w / 2 + 7, W - o.w / 2 - 6)); o.up = rnd(0.66, 0.86); o.spin = rnd(-0.3, 0.3); };
  const scatter = () => {
    const wide = Math.max(...all.map((o) => o.w)) + 18, tall = Math.max(...all.map((o) => o.h)) + 18, list = live(); let c = Math.max(1, Math.floor(W / wide)), r = Math.max(1, Math.floor(H / tall)); while (c * r < list.length) r++;
    const cells = Array.from({ length: c * r }, (_, k) => [k % c, Math.floor(k / c)]).filter(([x, y]) => c * r <= list.length || !(y === r - 1 && x === Math.floor(c / 2))).map((v) => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map(([, v]) => v);
    list.forEach((o, i) => { const [x, y] = cells[i], gx = Math.max(0, W / c - wide) / 2, gy = Math.max(0, H / r - tall) / 2; o.x = ((x + 0.5) * W) / c + rnd(-gx, gx); o.y = ((y + 0.5) * H) / r + rnd(-gy, gy); });
  };
  const measure = () => {
    W = field.clientWidth; H = field.clientHeight; if (!W || !H) return;
    // Малюнок над карткою займає стільки, скільки лишає смуга.
    const labs = Math.max(...buttons.map((b) => b.querySelector('.lab')?.offsetHeight ?? 60)); if (mode === 'shoot') el.style.setProperty('--p', `${Math.round(clamp((H - low()) / rows() - labs - 4, 46, 132))}px`); if (mode === 'catch') el.style.setProperty('--p', `${Math.round(clamp(H * 0.24, 66, 128))}px`);
    all.forEach((o) => { o.w = o.b.offsetWidth || 120; o.h = o.b.offsetHeight || 80; }); if (hero) { me.w = hero.offsetWidth; me.h = hero.offsetHeight; }
  };
  const lay = () => {
    // Доки учень не рушив, після зміни розміру поле розкладається заново.
    const first = !told || (steer && !armed) || !ready, w0 = W; measure(); if (!W || !H) return;
    if (first) {
      told = true; const mixed = all.map((o) => [Math.random(), o]).sort((a, b) => a[0] - b[0]).map(([, o]) => o);
      if (mode === 'catch' || mode === 'collect') { const c = lanes(), order = Array.from({ length: c }, (_, l) => [Math.random(), l]).sort((a, b) => a[0] - b[0]).map(([, l]) => l); mixed.forEach((o, i) => { o.lane = order[i % c]; o.p = 0.02 + ((n - 1 - i) / n) * (mode === 'catch' ? 0.72 : 0.6); }); }
      if (mode === 'shoot') mixed.forEach((o, i) => { const r = rows(), many = Math.ceil((n - (i % r)) / r); o.lane = i % r; o.dir = o.lane % 2 ? -1 : 1; o.b.classList.toggle('left', o.dir < 0); o.p = (0.25 + Math.floor(i / r) + (o.lane % 2) * 0.3) / many; });
      if (mode === 'slice') mixed.forEach((o, i) => { o.p = 0.45 - (i / n) * 0.9; toss(o); });
      if (mode === 'snake') scatter();
      me.x = mode === 'collect' ? clamp(W * 0.1, me.w / 2 + 4, 120) : W / 2; me.y = mode === 'catch' ? H - me.h / 2 : mode === 'collect' ? H / 2 : mode === 'shoot' ? H - me.h / 2 + 4 : H - 30; path.length = 0;
    } else { if (mode === 'snake') all.forEach((o) => { o.x = clamp(o.x, o.w / 2, W - o.w / 2); o.y = clamp(o.y, o.h / 2, H - o.h / 2); }); if (mode === 'catch' || mode === 'shoot') me.y = H - me.h / 2 + (mode === 'shoot' ? 4 : 0); me.x = mode === 'collect' ? me.x : clamp((me.x * W) / (w0 || W), 0, W); }
  };
  const show = () => {
    for (const o of all) { if (o.out) continue; if (mode !== 'snake' && !o.held) at(o); o.b.style.transform = `translate(${(o.x - o.w / 2).toFixed(1)}px,${(o.y - o.h / 2).toFixed(1)}px) rotate(${(o.turn ?? 0).toFixed(3)}rad) scale(${o.size})`; }
    if (hero) hero.style.transform = `translate(${(me.x - me.w / 2).toFixed(1)}px,${(me.y - me.h / 2).toFixed(1)}px) rotate(${me.lean.toFixed(3)}rad)`;
    if (mode === 'snake') tail.forEach((s, k) => { const q = path[Math.min(path.length - 1, (k + 1) * 6)] ?? [me.x, me.y]; s.style.transform = `translate(${q[0].toFixed(1)}px,${q[1].toFixed(1)}px)`; });
    if (cut) { const now = performance.now(); while (blade.length && now - blade[0][2] > 170) blade.shift(); const l = blade.length; line.setAttribute('points', l < 2 ? '' : [...blade.map(([x, y], i) => `${x},${y - (i / l) * 7}`), ...blade.map(([x, y], i) => `${x},${y + (i / l) * 7}`).reverse()].join(' ')); }
  };
  const got = (o) => { if (busy || over || o.b.disabled) return; take(o.k); };
  const touch = (o) => {
    if (mode === 'catch') { const edge = o.y + o.h / 2, top = me.y - me.h * 0.08; return edge > top && edge < top + 46 && Math.abs(o.x - me.x) < me.w * 0.42 + Math.min(o.w, me.w) * 0.16; }
    if (mode === 'collect') return Math.abs(o.x - me.x) < o.w * 0.46 + me.w * 0.24 && Math.abs(o.y - me.y) < o.h * 0.34 + me.h * 0.2;
    return Math.abs(o.x - me.x) < o.w / 2 + 14 && Math.abs(o.y - me.y) < o.h / 2 + 14;
  };
  const move = (dt) => {
    let vx = 0, vy = 0; for (const c of keys) { vx += WAYS[c][0]; vy += WAYS[c][1]; }
    const was = [me.x, me.y];
    if (mode === 'snake') {
      const v = kid ? 170 : 205; if (vx || vy) { const d = Math.hypot(vx, vy); me.vx = vx / d; me.vy = vy / d; me.tx = null; }
      if (me.tx !== null) { const dx = me.tx - me.x, dy = me.ty - me.y, d = Math.hypot(dx, dy); if (d < 6) { me.vx = me.vy = 0; me.tx = null; } else { me.vx = dx / d; me.vy = dy / d; } }
      me.x = clamp(me.x + me.vx * v * dt, 24, W - 24); me.y = clamp(me.y + me.vy * v * dt, 24, H - 24);
      if (Math.hypot(me.x - (path[0]?.[0] ?? -99), me.y - (path[0]?.[1] ?? -99)) > 3.2) { path.unshift([me.x, me.y]); path.length = Math.min(path.length, 140); }
    } else {
      const v = Math.max(460, W * 0.75); if (vx || vy) me.tx = me.ty = null;
      if (mode === 'catch') { if (vx) me.x += vx * v * dt; else if (me.tx !== null) me.x += clamp(me.tx - me.x, -v * 2 * dt, v * 2 * dt); me.x = clamp(me.x, me.w * 0.4, W - me.w * 0.4); me.lean += (clamp((me.x - was[0]) * 0.02, -0.16, 0.16) - me.lean) * Math.min(1, dt * 10); }
      if (mode === 'collect') { const u = Math.max(300, H * 0.85); if (vy) me.y += vy * u * dt; else if (me.ty !== null) me.y += clamp(me.ty - me.y, -u * 1.6 * dt, u * 1.6 * dt); me.y = clamp(me.y, me.h * 0.4, H - me.h * 0.4); me.lean += (clamp((me.y - was[1]) * 0.05, -0.3, 0.3) - me.lean) * Math.min(1, dt * 9); }
    }
  };
  const step = (dt) => {
    time += dt; if (time > 1.2) ready = true; if (busy || over) return;
    if (steer) move(dt);
    // Учень вибирає картку з клавіатури: поле чекає на нього.
    const still = field.contains(document.activeElement) && document.activeElement.matches(':focus-visible');
    if (mode !== 'snake' && !still) for (const o of live()) {
      const was = o.p; o.p += dt / (TIME[mode] * slow);
      if (o.p >= 1) { o.p -= 1; if (mode === 'catch' || mode === 'collect') { o.p = 0; pickLane(o); } if (mode === 'slice') toss(o); }
      if (mode === 'slice' && was < 0 && o.p >= 0) toss(o);
    }
    // Пролетіти повз зайву картку можна: дістається та, біля якої затрималися.
    if (steer) for (const o of live()) { if (mode !== 'snake') at(o); const on = touch(o); if (!on) { o.near = false; o.on = 0; } else if (!armed) o.near = true; else if (!o.near && (o.on = (o.on ?? 0) + dt) > (mode === 'snake' ? 0 : 0.17)) { o.on = 0; got(o); break; } }
  };
  const reveal = () => {
    // Відповідь відома: правильна картка виходить на середину, обрана лишається поруч.
    const right = all.find((o) => o.b.classList.contains('y')), mine = all.find((o) => o.b.classList.contains('hit')); over = true; el.classList.add('done'); tip.remove();
    const glide = (o, x, y) => { if (!o) return; o.held = true; const a = [o.x, o.y, o.turn, o.size], t0 = performance.now(); const go = (now) => { const t = ease(clamp((now - t0) / 420, 0, 1)); o.x = a[0] + (x - a[0]) * t; o.y = a[1] + (y - a[1]) * t; o.turn = a[2] * (1 - t); o.size = a[3] + (1 - a[3]) * t; if (t < 1 && el.isConnected) requestAnimationFrame(go); }; requestAnimationFrame(go); };
    const two = right && mine && right !== mine, gap = two ? Math.min(W / 2, (right.w + mine.w) / 2 + 24) / 2 : 0, side = two && (right.w + mine.w) + 24 > W; const mid = H * 0.42;
    if (right) glide(right, W / 2 + (side ? 0 : gap), side ? mid - right.h / 2 - 6 : mid); if (two) glide(mine, W / 2 - (side ? 0 : gap), side ? mid + mine.h / 2 + 6 : mid);
  };
  const loop = (now) => {
    if (!el.isConnected) { if (ran || ++idle > 600) return end(); requestAnimationFrame(loop); return; }
    if (!ran) { ran = true; el.closest('.stage')?.classList.add('playing-field'); } const dt = Math.min(0.05, (now - (before || now)) / 1000); before = now; requestAnimationFrame(loop);
    if (!told || field.clientWidth !== W || field.clientHeight !== H) lay(); if (!W || document.querySelector('dialog[open]')) return;
    if (!over && buttons.some((b) => b.matches('.y,.n,.s'))) reveal(); step(dt); show();
  };
  const spot = (e) => { const b = field.getBoundingClientRect(), z = b.width / field.offsetWidth || 1; return [(e.clientX - b.left) / z, (e.clientY - b.top) / z]; };
  const start = () => { if (!armed) sfx('tap'); armed = true; tip.classList.add('off'); };
  const key = (e) => {
    if (!steer || !WAYS[e.code] || !el.isConnected || e.ctrlKey || e.metaKey || e.altKey || e.target.matches?.('input,textarea,select') || document.querySelector('dialog[open]')) return;
    if (mode === 'catch' && !WAYS[e.code][0]) return; if (mode === 'collect' && !WAYS[e.code][1]) return;
    e.preventDefault(); if (e.type === 'keyup') keys.delete(e.code); else { keys.add(e.code); start(); if (field.contains(document.activeElement)) document.activeElement.blur(); }
  };
  const lost = () => keys.clear();
  const under = (x, y, pad = 0) => live().filter((o) => Math.abs(o.x - x) < o.w / 2 + pad && Math.abs(o.y - y) < o.h / 2 + pad).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0];
  // Долоня чи другий палець не тягне героя до себе й не розрізає того, що між пальцями.
  const own = leader();
  let down = false;
  const point = (e) => {
    if (busy || over || (e.pointerType === 'mouse' && e.button > 0)) return; const [x, y] = spot(e);
    if (e.type === 'pointerdown') { e.preventDefault(); if (mode !== 'shoot' && !own.take(e)) return; down = true; blade.length = 0; try { field.setPointerCapture(e.pointerId); } catch { /* палець уже прибрали */ } start(); } else if (down && mode !== 'shoot' && !own.is(e)) return;
    if (steer) { if (e.type === 'pointerdown' || down || (mode !== 'snake' && e.pointerType === 'mouse' && armed)) { me.tx = x; me.ty = y; } return; }
    if (mode === 'shoot') { me.lean = clamp(Math.atan2(x - me.x, me.y - y), -0.9, 0.9) * 0.6; if (e.type === 'pointerdown') { const o = under(x, y, 10); if (o) got(o); else { fly(x, y, 240); sfx('jump'); } } return; }
    if (mode === 'slice' && down) { const l = blade.at(-1); blade.push([x, y, performance.now()]); const m = l ? Math.max(1, Math.ceil(Math.hypot(x - l[0], y - l[1]) / 16)) : 1; for (let i = 1; i <= m; i++) { const o = l ? under(l[0] + ((x - l[0]) * i) / m, l[1] + ((y - l[1]) * i) / m) : under(x, y); if (o) { got(o); return; } } }
  };
  const up = (e) => { if (own.free(e) || mode === 'shoot') { down = false; blade.length = 0; } };
  /** Кулька летить із рогатки в точку поля. */
  const fly = (x, y, ms) => ball.animate([{ transform: `translate(${me.x}px,${me.y - me.h * 0.3}px) scale(1.25)`, opacity: 1 }, { transform: `translate(${x}px,${y}px) scale(.8)`, opacity: 1 }], { duration: ms, easing: 'cubic-bezier(.3,.6,.6,1)' }).finished.catch(() => {});
  const pop = (x, y, tone) => { for (let i = 0; i < 12; i++) { const s = h('i', { class: 'f-bit', style: `--tone:${i % 3 ? tone : '#ffd23f'}` }), a = (i / 12) * 6.28; field.append(s); s.animate([{ transform: `translate(${x}px,${y}px) scale(1)`, opacity: 1 }, { transform: `translate(${x + Math.cos(a) * rnd(50, 110)}px,${y + Math.sin(a) * rnd(40, 90) + 30}px) scale(.2)`, opacity: 0 }], { duration: rnd(420, 700), easing: 'cubic-bezier(.1,.7,.4,1)' }).finished.then(() => s.remove(), () => s.remove()); } };
  const end = () => { document.removeEventListener('keydown', key); document.removeEventListener('keyup', key); window.removeEventListener('blur', lost); };
  document.addEventListener('keydown', key); document.addEventListener('keyup', key); window.addEventListener('blur', lost);
  field.addEventListener('pointerdown', point); field.addEventListener('pointermove', point); field.addEventListener('pointerup', up); field.addEventListener('pointercancel', up);
  // Дотик уже оброблено вище; кнопка спрацьовує лише від клавіатури, програми чи самої гри.
  field.addEventListener('click', (e) => { if (e.isTrusted && e.detail > 0) { e.preventDefault(); e.stopPropagation(); } }, true);
  requestAnimationFrame(loop);

  /** Дія, що дістає картку: м’яч летить, кошик під’їжджає, змійка доповзає. */
  const reach = async (o) => {
    const tone = o.b.style.getPropertyValue('--tone'); busy = true; o.b.classList.add('hit'); keys.clear(); me.tx = null; me.vx = me.vy = 0;
    if (mode === 'shoot') { me.lean = clamp(Math.atan2(o.x - me.x, me.y - o.y), -0.9, 0.9) * 0.6; await fly(o.x, o.y - o.h * 0.15, 260); }
    else if (steer && !touch(o)) { const from = [me.x, me.y], to = mode === 'catch' ? [o.x, me.y] : mode === 'collect' ? [me.x, o.y] : [o.x, o.y], y0 = o.y, x0 = o.x, t0 = performance.now(); o.held = true; await new Promise((ok) => { const go = (now) => { const t = ease(clamp((now - t0) / 460, 0, 1)); me.x = from[0] + (to[0] - from[0]) * t; me.y = from[1] + (to[1] - from[1]) * t; if (mode === 'catch') o.y = y0 + (me.y - me.h * 0.1 - o.h / 2 - y0) * t; if (mode === 'collect') o.x = x0 + (me.x + me.w * 0.3 - x0) * t; if (mode === 'snake') { path.unshift([me.x, me.y]); path.length = Math.min(path.length, 140); } if (t < 1 && el.isConnected) requestAnimationFrame(go); else ok(); }; requestAnimationFrame(go); setTimeout(ok, 900); }); }
    if (mode === 'slice') { o.b.classList.add('sliced'); await new Promise((ok) => { setTimeout(ok, 200); }); }
    pop(o.x, o.y, tone);
  };
  return {
    el,
    go: (k) => reach(all[k]),
    back: (k) => { const o = all[k]; o.b.classList.remove('hit', 'sliced'); o.held = false; busy = false; o.near = true; },
    /** Картку зібрано: вона зникає з поля, а гра триває. */
    hold: async (k) => { const o = all[k]; await reach(o); o.out = true; o.held = false; o.b.classList.remove('hit', 'sliced'); o.b.style.transform = ''; busy = false; },
    free: (k) => { const o = all[k]; o.out = false; o.p = 0; field.prepend(o.b); measure(); if (mode === 'catch' || mode === 'collect') pickLane(o); if (mode === 'slice') toss(o); if (mode === 'snake') { o.x = clamp(rnd(0, W), o.w / 2, W - o.w / 2); o.y = o.h / 2 + 6; } o.near = true; },
    end: () => { over = true; },
  };
}

/** Кілька правильних: зібрані картки лежать у рядку під полем, зайву можна повернути. Перевірка тоді, коли учень вирішить. */
export function gather(mode, { look, item, faces, answer, dress, kid, wordy, sound }) {
  const kept = []; let locked = false, busy = false;
  const buttons = item.ticks.map((_, k) => h('button', { type: 'button', class: 'aop', onclick: () => pick(k) }, h('span', { class: 'lab' }, faces[k])));
  dress(buttons);
  const game = rain(mode, { look, buttons, kid, wordy, shift: item.i, cls: `arc a-${mode} n${Math.min(6, buttons.length)} ${wordy ? 'wordy' : ''}`, take: (k) => pick(k) });
  const tray = h('div', { class: 'f-kept', role: 'group', 'aria-label': $('Зібрано') }), said = h('p', { class: 'soft small f-say', 'aria-live': 'polite' });
  const ready = h('button', { type: 'button', class: 'btn main big', onclick: () => answer(item.ticks.filter((_, k) => kept.includes(k)).join('; '), lock) }, $('Перевірити'));
  const draw = () => { ready.disabled = locked || !kept.length; said.textContent = kept.length ? $('Зайве можна повернути: натисни на нього') : $('Збери все правильне, а потім натисни «Перевірити»'); };
  async function pick(k) {
    if (locked || busy) return;
    if (kept.includes(k)) { kept.splice(kept.indexOf(k), 1); game.el.classList.contains('still') ? buttons[k].setAttribute('aria-pressed', 'false') : game.free(k); draw(); return; }
    busy = true; sound(); await game.hold(k); busy = false; if (locked) return; kept.push(k); if (game.el.classList.contains('still')) buttons[k].setAttribute('aria-pressed', 'true'); else tray.append(buttons[k]); draw();
  }
  const lock = (r) => {
    locked = true; game.end(); ready.remove(); said.remove(); buttons.forEach((b) => { b.disabled = true; b.style.transform = ''; }); tray.append(...buttons); game.el.remove(); tray.classList.add('all');
    if (r?.correct === undefined || r.saved) return;
    const right = r.correct ? kept.map((k) => item.ticks[k]) : r.answer?.split('; ');
    if (right) buttons.forEach((b, k) => { const yes = right.includes(item.ticks[k]), on = kept.includes(k); if (yes || on) b.classList.add(yes ? 'y' : 'n'); if (yes && !on) { b.classList.add('late'); b.append(h('small', null, $('теж правильна'))); } });
  };
  draw();
  const box = h('div', { class: 'tickbox f-box' }, game.el, h('div', { class: 'f-row' }, h('div', { class: 'f-got' }, tray, said), ready)); box.lock = lock;
  return box;
}
