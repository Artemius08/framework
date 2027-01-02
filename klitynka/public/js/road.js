// Траса: машинка мчить дорогою, а попереду ворота з відповідями. Учень обирає смугу стрілками, дотиком чи перетягуванням.
// Ворота чекають, доки учень уперше поверне, тож поспішати не треба. Кнопки з відповідями над дорогою працюють самі.
import { h, leader } from './ui.js';
import { sfx } from './audio.js';
import { heroOf, EARTH } from './game.js';

const CAR = 4, FAR = 62, EYE = 2.7, BAND = 2.6, SKYLINE = 0.36;
const store = new Map(), load = (n) => { if (!store.has(n)) { const i = new Image(); i.src = n.startsWith('/') ? n : `/game/${n}.webp`; store.set(n, i); } return store.get(n); }, ready = (i) => i?.complete && i.naturalWidth > 0;
const TURNS = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 }, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rnd = (a, b) => a + Math.random() * (b - a);
/** Смуга, якою машинка їхала в попередньому запитанні: частка ширини дороги. */
let kept = 0.5;

export function road({ look, buttons, cls }) {
  const n = buttons.length, calm = matchMedia('(prefers-reduced-motion:reduce)').matches, bg = Object.hasOwn(EARTH, look.bg) ? look.bg : 'meadow', plants = bg === 'zoshyt' ? 'school' : bg, [, grass] = EARTH[bg];
  const view = h('canvas', { class: 'r-view' }), g = view.getContext('2d'), board = h('div', { class: 'r-board', 'aria-hidden': 'true' }, view), el = h('div', { class: cls }, h('div', { class: 'c-row' }, buttons), board);
  const tones = buttons.map((b) => b.style.getPropertyValue('--tone')), car = load(`rear-${heroOf(look).kind ?? 'fox'}`), coin = load('coin'), sky = bg === 'zoshyt' ? null : load(`/bg/${bg}-s.webp`), green = [0, 1, 2, 3].map((k) => load(`grow-${plants}-${k}`));
  const faces = buttons.map((b, k) => { const pics = b.querySelectorAll('.lab .pic'), t = b.querySelector('.lab>span')?.textContent.trim() ?? '', src = pics.length === 1 && (pics[0].currentSrc || pics[0].getAttribute('src') || pics[0].querySelector('img')?.getAttribute('src')); return src ? { img: load(new URL(src, location.href).pathname) } : { text: t && t.length < 5 ? t : String(k + 1) }; });
  let HOLD = 10.5, W = 0, H = 0, f = 1, L = 2, k = 1, lane = Math.min(n - 1, Math.floor(kept * n)), x = 0, dist = 0, gate = FAR * 0.7, armed = false, busy = false, rush = 0, speed = 15, tilt = 0, state = '', since = 0, done = null, sent = false, before = 0, ran = false, idle = 0;
  const at = (i) => (i + 0.5 - n / 2) * L, sprites = Array.from({ length: 22 }, (_, i) => ({ z: 3 + i * (FAR / 22), side: i % 2 ? 1 : -1, off: rnd(0.5, 3.4), size: rnd(1.5, 2.7), pic: i % 4 })), coins = [], bits = [];
  const row = (z) => { const l = Math.floor(Math.random() * n); for (let i = 0; i < 4; i++) coins.push({ z: z + i * 1.7, lane: l }); };
  row(20); row(38);
  const fit = () => { const r = window.devicePixelRatio || 1; W = view.clientWidth; H = view.clientHeight; if (!W) return; k = Math.min(2, r); view.width = Math.round(W * k); view.height = Math.round(H * k); f = H * 0.8; L = Math.min(2.2, (0.9 * W * CAR) / (f * n)); HOLD = clamp((f * L) / 52, 7, 10.5); x = at(lane); if (calm) draw(0); };
  const px = (wx, z, cam) => W / 2 + (f * (wx - cam)) / z, py = (y, z) => H * SKYLINE + (f * (EYE - y)) / z;
  const quad = (c, a, b, z0, z1, cam) => { g.fillStyle = c; g.beginPath(); g.moveTo(px(a, z0, cam), py(0, z0)); g.lineTo(px(b, z0, cam), py(0, z0)); g.lineTo(px(b, z1, cam), py(0, z1) + 0.8); g.lineTo(px(a, z1, cam), py(0, z1) + 0.8); g.fill(); };
  const stand = (pic, wx, z, size, cam, y = 0) => { if (!ready(pic)) return; const s = f / z, h1 = size * s, w1 = (h1 * pic.naturalWidth) / pic.naturalHeight; g.drawImage(pic, px(wx, z, cam) - w1 / 2, py(y, z) - h1, w1, h1); };
  const round = (a, b, w, h1, r) => { g.beginPath(); g.roundRect(a, b, w, h1, Math.min(r, w / 2, h1 / 2)); };

  function gates(cam) {
    const z = gate; if (z < 1.2 || z > FAR) return;
    g.globalAlpha = clamp((FAR - z) / 14, 0, 1);
    for (let i = 0; i < n; i++) {
      const b = buttons[i], off = b.classList.contains('gone-opt'), good = b.classList.contains('y'), bad = b.classList.contains('n'), tone = good ? '#1c8a4a' : bad ? '#cf2338' : off ? '#8b95ad' : tones[i];
      const a = px(at(i) - L * 0.46, z, cam), c = px(at(i) + L * 0.46, z, cam), w = c - a, post = Math.max(2, w * 0.07), top = py(L * 1.32, z), foot = py(0, z), sign = w * 0.52, mine = i === lane && !off;
      for (const q of [a, c - post]) { const m = g.createLinearGradient(q, 0, q + post, 0); m.addColorStop(0, '#ffffff'); m.addColorStop(0.45, '#e4eaf7'); m.addColorStop(1, '#8e9ab8'); g.fillStyle = m; round(q, top, post, foot - top, post / 2); g.fill(); g.fillStyle = tone; g.fillRect(q, foot - (foot - top) * 0.3, post, (foot - top) * 0.1); }
      g.save(); if (mine) { g.shadowColor = tone; g.shadowBlur = 16 * k; }
      g.fillStyle = '#0b153a55'; round(a - w * 0.02, top + w * 0.05, w * 1.04, sign, w * 0.13); g.fill(); g.fillStyle = tone; round(a - w * 0.02, top - w * 0.02, w * 1.04, sign, w * 0.13); g.fill(); g.restore();
      g.strokeStyle = mine ? '#ffe36e' : '#ffffff'; g.lineWidth = Math.max(1.5, w * 0.035); g.stroke(); g.fillStyle = '#ffffff30'; round(a + w * 0.04, top + w * 0.02, w * 0.92, sign * 0.36, w * 0.1); g.fill();
      const mx = (a + c) / 2, my = top + sign / 2 - w * 0.02, face = faces[i];
      if (face.img) { if (ready(face.img)) { const q = sign * 0.86; round(mx - q * 0.56, my - q * 0.5, q * 1.12, q, q * 0.2); g.fillStyle = '#fff'; g.fill(); g.drawImage(face.img, mx - q * 0.42, my - q * 0.42, q * 0.84, q * 0.84); } }
      else { const t = good ? '✓' : bad ? '✕' : face.text; g.fillStyle = '#fff'; g.font = `800 ${Math.round(sign * (t.length > 2 ? 0.5 : 0.72))}px Geologica, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, mx, my + sign * 0.04, w * 0.9); }
      if (off || (bad && !good)) { const y0 = py(L * 0.42, z), y1 = py(L * 0.2, z); for (let q = 0; q < 6; q++) { g.fillStyle = q % 2 ? '#fff' : '#e5383b'; g.fillRect(a + post + ((w - post * 2) / 6) * q, y0, (w - post * 2) / 6 + 0.5, y1 - y0); } }
    }
    g.globalAlpha = 1;
  }
  function draw(t) {
    if (!W) return;
    const cam = x * (n * L * f / CAR > W * 0.86 ? 0.62 : 0.42), hor = H * SKYLINE, edge = (n * L) / 2, shake = state === 'crash' && since < 0.5 ? Math.sin(since * 70) * 5 * (1 - since * 2) : 0;
    g.setTransform(k, 0, 0, k, shake * k, 0); g.clearRect(-10, 0, W + 20, H);
    if (ready(sky)) { const iw = sky.naturalWidth, ih = sky.naturalHeight, s = Math.max((W * 1.16) / iw, (hor + 6) / (ih * 0.6)), w1 = iw * s; g.drawImage(sky, (W - w1) / 2 - cam * 7, hor + 6 - ih * 0.6 * s, w1, ih * s); } else { const m = g.createLinearGradient(0, 0, 0, hor); m.addColorStop(0, '#6cb8ff'); m.addColorStop(1, '#dff1ff'); g.fillStyle = m; g.fillRect(-10, 0, W + 20, hor + 6); }
    g.fillStyle = grass; g.fillRect(-10, hor, W + 20, H - hor);
    // Смуги трави й дороги: від далеких до близьких.
    const first = Math.floor((FAR + dist) / BAND);
    for (let i = first; (i + 1) * BAND - dist > 1.5; i--) {
      const z0 = Math.min(FAR, (i + 1) * BAND - dist), z1 = Math.max(1.5, i * BAND - dist); if (z1 >= z0) continue;
      const odd = i & 1; if (odd) { g.fillStyle = '#0b153a12'; g.fillRect(-10, py(0, z0), W + 20, py(0, z1) - py(0, z0)); }
      quad(odd ? '#ffffff' : '#f0475a', -edge - L * 0.13, edge + L * 0.13, z0, z1, cam); quad(odd ? '#515c80' : '#56628a', -edge, edge, z0, z1, cam);
      if (odd) for (let l = 1; l < n; l++) quad('#ffffffd9', l * L - edge - L * 0.022, l * L - edge + L * 0.022, z0, z1, cam);
    }
    // Своя смуга світиться кольором воріт.
    if (gate > CAR && gate < FAR) { const m = g.createLinearGradient(0, py(0, gate), 0, H); m.addColorStop(0, `${tones[lane]}c0`); m.addColorStop(1, `${tones[lane]}00`); quad(m, at(lane) - L * 0.46, at(lane) + L * 0.46, gate, 2, cam); }
    const haze = g.createLinearGradient(0, hor - 4, 0, hor + H * 0.12); haze.addColorStop(0, '#ffffffc4'); haze.addColorStop(1, '#ffffff00'); g.fillStyle = haze; g.fillRect(-10, hor - 4, W + 20, H * 0.13);
    const list = [...sprites.map((o) => ({ z: o.z, go: () => { g.globalAlpha = clamp((FAR - o.z) / 10, 0, 1) * clamp((o.z - 1.6) / 1.2, 0, 1); stand(green[o.pic], o.side * (edge + 0.9 + o.off), o.z, o.size, cam); g.globalAlpha = 1; } })), ...coins.filter((c) => c.z > 1.6).map((c) => ({ z: c.z, go: () => { const s = Math.abs(Math.cos(t * 4 + c.z * 0.4)) * 0.75 + 0.25, q = (f / c.z) * L * 0.24, a = px(at(c.lane), c.z, cam), y = py(L * 0.3, c.z); if (ready(coin)) g.drawImage(coin, a - (q * s) / 2, y - q / 2, q * s, q); } })), { z: gate, go: () => gates(cam) }, { z: CAR, go: () => rider(t, cam) }].sort((a, b) => b.z - a.z);
    for (const o of list) o.go();
    for (const b of bits) { g.globalAlpha = clamp(b.life * 2, 0, 1); g.fillStyle = b.c; g.beginPath(); if (b.puff) { g.arc(b.x, b.y, b.r * (1.6 - b.life), 0, 7); g.fill(); } else { g.save(); g.translate(b.x, b.y); g.rotate(b.a); g.fillRect(-b.r, -b.r * 0.6, b.r * 2, b.r * 1.2); g.restore(); } } g.globalAlpha = 1;
    if (speed > 22) { g.strokeStyle = '#ffffff8c'; g.lineWidth = 2; for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2 + i, r0 = W * (0.3 + ((t * 1.7 + i * 0.37) % 1) * 0.3); g.beginPath(); g.moveTo(W / 2 + Math.cos(a) * r0, hor + Math.sin(a) * r0 * 0.6); g.lineTo(W / 2 + Math.cos(a) * r0 * 1.22, hor + Math.sin(a) * r0 * 0.73); g.stroke(); } }
    // Доки учень не повернув, стрілки підказують, що машинкою можна кермувати.
    if (!armed && !busy && gate <= HOLD + 0.5) for (const d of [-1, 1]) { if ((d < 0 && !lane) || (d > 0 && lane === n - 1)) continue; const c = px(x, CAR, cam) + d * ((f / CAR) * L * 0.72 + Math.sin(t * 5) * 5), y = py(0.5, CAR), q = clamp(H * 0.045, 11, 18); g.lineWidth = q * 0.62; g.lineCap = g.lineJoin = 'round'; for (const [col, o] of [['#0b153a66', 3], ['#ffd23f', 0]]) { g.strokeStyle = col; g.beginPath(); g.moveTo(c - d * q * 0.5, y - q + o); g.lineTo(c + d * q * 0.5, y + o); g.lineTo(c - d * q * 0.5, y + q + o); g.stroke(); } }
  }
  function rider(t, cam) {
    const s = f / CAR, w = L * s * 0.98, a = px(x, CAR, cam), y = py(0, CAR) + Math.sin(t * 22) * (speed > 8 ? 1.1 : 0), spin = state === 'crash' ? Math.sin(clamp(since * 1.6, 0, 1) * Math.PI * 2) * 0.32 : 0;
    g.fillStyle = '#0b153a4d'; g.beginPath(); g.ellipse(a, y - w * 0.02, w * 0.46, w * 0.1, 0, 0, 7); g.fill();
    if (!ready(car)) return; g.save(); g.translate(a, y); g.rotate(tilt + spin); const h1 = (w * car.naturalHeight) / car.naturalWidth; g.drawImage(car, -w / 2, -h1 * 0.955 - (state === 'win' ? Math.abs(Math.sin(since * 7)) * w * 0.12 * Math.max(0, 1 - since) : 0), w, h1); g.restore();
  }
  const pop = (count, make) => { for (let i = 0; i < count; i++) bits.push({ life: rnd(0.7, 1.1), a: rnd(0, 6), va: rnd(-9, 9), ...make(i) }); };
  const spot = () => { const cam = x * (n * L * f / CAR > W * 0.86 ? 0.62 : 0.42); return [px(x, CAR, cam), py(0.4, CAR)]; };
  function finish() {
    const hit = buttons.findIndex((b) => b.classList.contains('hit')), b = buttons[hit]; if (!b || state) return;
    if (b.classList.contains('n')) { state = 'crash'; since = 0; sfx('bump'); const [a, y] = spot(); if (!calm) pop(16, () => ({ x: a + rnd(-30, 30), y: y + rnd(-10, 20), vx: rnd(-60, 60), vy: rnd(-90, -20), g: 0, r: rnd(7, 16), puff: true, c: '#e9eef9' })); }
    else if (b.classList.contains('y')) { state = 'win'; since = 0; const [a, y] = spot(); if (!calm) pop(46, (i) => ({ x: a, y: y - 30, vx: rnd(-260, 260), vy: rnd(-380, -120), g: 620, r: rnd(3, 6), c: ['#ffd23f', '#ff5d73', '#4dabf7', '#51cf66', '#b79cf2'][i % 5] })); }
    if (calm) draw(0);
  }
  const watch = new MutationObserver(finish); buttons.forEach((b) => watch.observe(b, { attributes: true, attributeFilter: ['class'] }));
  function step(dt) {
    since += dt; const want = state === 'crash' ? 3 : state === 'win' ? 30 : rush ? 28 : 15; speed += (want - speed) * Math.min(1, dt * 5); dist += speed * dt;
    const goal = at(lane), was = x; x += (goal - x) * Math.min(1, dt * 8.5); tilt += (clamp((goal - was) * 0.13, -0.17, 0.17) - tilt) * Math.min(1, dt * 12);
    for (const o of sprites) { o.z -= speed * dt; if (o.z < 1.6) { o.z += FAR - 2; o.off = rnd(0.5, 3.4); o.size = rnd(1.5, 2.7); } }
    for (const c of coins) { c.z -= speed * dt; if (c.z < CAR + 0.5 && c.z > CAR - 0.6 && Math.abs(at(c.lane) - x) < L * 0.45) { c.z = -9; const [a, y] = spot(); pop(6, () => ({ x: a, y: y - 14, vx: rnd(-90, 90), vy: rnd(-170, -60), g: 300, r: 2.6, c: '#ffd23f', life: 0.5 })); } }
    while (coins.length && coins[0].z < 1.6) coins.shift(); if (coins.length < 5) row(FAR - 8 + Math.random() * 6);
    for (const b of bits) { b.life -= dt; b.x += b.vx * dt; b.y += b.vy * dt; b.vy += (b.g ?? 0) * dt; b.a += b.va * dt; } for (let i = bits.length - 1; i >= 0; i--) if (bits[i].life <= 0) bits.splice(i, 1);
    // Ворота: під’їжджають, чекають першого повороту, а потім пропускають машинку.
    if (rush) gate -= rush * dt; else if (state) gate -= speed * 0.6 * dt; else if (sent) gate = CAR + 0.2; else gate = gate > HOLD ? Math.max(HOLD, gate - 26 * dt) : armed ? gate - ((HOLD - CAR) / 1.35) * dt : HOLD;
    if (gate <= CAR + 0.2 && done) { rush = 0; sent = true; done(); done = null; }
    else if (gate <= CAR + 0.2 && !busy && !sent && armed) { const b = buttons[lane]; if (b.disabled) { armed = false; gate = HOLD + 8; sfx('bump'); } else { gate = CAR + 0.2; b.click(); } }
  }
  const loop = (now) => {
    if (!el.isConnected) { if (ran || ++idle > 600) return end(); requestAnimationFrame(loop); return; }
    ran = true; const dt = Math.min(0.05, (now - (before || now)) / 1000); before = now; requestAnimationFrame(loop);
    if (!W || view.clientWidth !== W) fit(); if (document.querySelector('dialog[open]')) return; step(dt); draw(now / 1000);
  };
  const steer = (to) => { if (busy || buttons.every((b) => b.disabled) || document.querySelector('dialog[open]')) return; const l = clamp(to, 0, n - 1); if (l !== lane) sfx('tap'); lane = l; kept = (lane + 0.5) / n; armed = true; if (calm) { x = at(lane); draw(0); } };
  const key = (e) => { const d = TURNS[e.code]; if (!d || !el.isConnected || e.ctrlKey || e.metaKey || e.altKey || e.target.matches?.('input,textarea,select')) return; e.preventDefault(); steer(lane + d); };
  const own = leader(), point = (e) => { if (e.type === 'pointermove' && !e.buttons) return; e.preventDefault(); if (!(e.type === 'pointerdown' ? own.take(e) : own.is(e))) return; const b = view.getBoundingClientRect(), a = ((e.clientX - b.left) / b.width) * W, y = ((e.clientY - b.top) / b.height) * H, cam = x * (n * L * f / CAR > W * 0.86 ? 0.62 : 0.42), z = y > py(0, HOLD) ? (f * EYE) / (y - H * SKYLINE) : clamp(gate, CAR, HOLD); steer(Math.floor((cam + ((a - W / 2) * z) / f + (n * L) / 2) / L)); };
  const end = () => { document.removeEventListener('keydown', key); watch.disconnect(); size.disconnect(); }, size = new ResizeObserver(fit); size.observe(view);
  document.addEventListener('keydown', key); board.addEventListener('pointerdown', point); board.addEventListener('pointermove', point); board.addEventListener('pointerup', own.free); board.addEventListener('pointercancel', own.free);
  if (calm) for (const i of [car, sky, ...green, ...faces.map((q) => q.img)]) i?.addEventListener('load', () => draw(0)); else requestAnimationFrame(loop);
  return {
    el,
    go: async (i) => {
      buttons[i].classList.add('hit'); busy = true; lane = i; kept = (i + 0.5) / n;
      if (calm) { gate = HOLD; x = at(lane); draw(0); return; }
      rush = Math.max(9, (gate - CAR) / 0.62); await new Promise((ok) => { done = ok; setTimeout(() => { if (done === ok) { done = null; rush = 0; sent = true; ok(); } }, 1300); });
    },
    back: (i) => { buttons[i].classList.remove('hit'); busy = sent = armed = false; rush = 0; state = ''; gate = HOLD + 14; },
  };
}
