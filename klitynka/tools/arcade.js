// Моделі для аркадних режимів: кульки, рибки, літак, тарілка, нірки. Їх лише фотографує tools/sprites.mjs, у браузер іде готова картинка.
import { T, TAU, put, weld, sph, cyl, cone, ring, box, flat, lathe, star, cap, shade, mesh, group, at, puff, MAT, dice, ease, clamp } from '/js/world/kit.js';

export const TONES = ['#2f7ff0', '#f07a12', '#22a85c', '#e0479a', '#8257ea', '#12a0b2'];
const LIGHT = ['#cfe4ff', '#ffe0a8', '#d6f7c8', '#ffd3ec', '#e6dbff', '#c9f6f4'];
const gloss = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.14, metalness: 0.02, envMapIntensity: 1.7 });

/** Згладжує ламану: кути плавців і крил стають м’якими. */
const round = (pts, times = 3, closed = true) => { for (let n = 0; n < times; n++) { const out = closed ? [] : [pts[0]]; for (let i = 0; i < pts.length - (closed ? 0 : 1); i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; out.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]); } if (!closed) out.push(pts.at(-1)); pts = out; } return pts; };
const soft = (v, a, b) => ease(clamp((v - a) / (b - a)));

/** Надута кулька з вузликом. */
export function balloon(i) {
  const pts = []; for (let k = 0; k <= 40; k++) { const a = (k / 40) * Math.PI, y = Math.cos(a), r = Math.sin(a) * (y < 0 ? 1 - 0.2 * y * y : 1); pts.push([Math.max(0.0001, r), y < 0 ? y * 1.28 : y * 1.04]); }
  const c = TONES[i];
  return mesh(shade(weld(put(lathe(pts.reverse(), 48), c), put(cone(18), c, [0, -1.33, 0], [0.17, 0.2, 0.17]), put(ring(0.4, TAU, 20), c, [0, -1.42, 0], [0.12, 0.12, 0.12], [1.57, 0, 0])), 0.55), gloss);
}

/** Рибка дивиться праворуч. Вид плавців і смужок залежить від номера. */
export function fish(i) {
  const c = TONES[i], l = LIGHT[i], k = i % 3, tall = [0.78, 0.92, 0.66][k];
  const body = sph(120, 80).clone(), p = body.attributes.position, col = new Float32Array(p.count * 3), a = new T.Color(c), b = new T.Color(l), w = new T.Color('#ffffff'), q = new T.Color();
  for (let n = 0; n < p.count; n++) {
    const x = p.getX(n), y = p.getY(n), z = p.getZ(n), slim = x < 0 ? 1 - 0.42 * x * x : 1;
    q.copy(a).lerp(b, ease(clamp((-y - 0.12) / 0.5)));
    // Смужки, цятки або одна широка стрічка.
    if (k === 0 && x < 0.5) q.lerp(w, 0.9 * soft(Math.abs(Math.sin(x * 5.4 + 0.6 + y * 0.5)), 0.8, 0.88));
    if (k === 1) q.lerp(w, 0.9 * soft(0.24 - Math.abs(x - 0.02 + y * y * 0.25), 0, 0.05));
    if (k === 2 && y > -0.12 && x < 0.34) q.lerp(w, 0.85 * soft(Math.sin(x * 9 + (Math.floor(y * 4) % 2) * 1.57) * Math.cos(y * 12.5), 0.55, 0.7));
    col.set([q.r, q.g, q.b], n * 3); p.setXYZ(n, x * 1.12, y * tall * slim, z * 0.52 * slim);
  }
  body.computeVertexNormals(); body.setAttribute('color', new T.BufferAttribute(col, 3)); body.deleteAttribute('uv');
  const fin = (pts, at_, r = [0, 0, 0], s = 1) => put(flat(round(pts), 0.05, 0.05), c, at_, s, r);
  const tail = fin([[0.1, 0.1], [-0.42, 0.62], [-0.86, 0.56], [-0.5, 0], [-0.86, -0.56], [-0.42, -0.62], [0.1, -0.1]], [-0.86, 0, 0], [0, 0, 0], 1.1);
  const top = fin([[-0.5, -0.1], [-0.42, 0.42], [0.02, 0.5], [0.46, -0.1]], [-0.05, tall * 0.8, 0]), low = fin([[-0.22, 0.1], [-0.42, -0.36], [0, -0.34], [0.24, 0.1]], [-0.1, -tall * 0.8, 0]);
  const side = fin([[0.08, 0.14], [-0.5, 0.26], [-0.62, -0.1], [-0.34, -0.28], [0.08, -0.14]], [0.05, -0.16, 0.5], [0, 0.55, -0.35]);
  const eye = weld(put(sph(24, 18), '#ffffff', [0.62, 0.2, 0.33], [0.25, 0.27, 0.18]), put(sph(20, 14), '#18204a', [0.69, 0.2, 0.44], [0.145, 0.17, 0.1]), put(sph(10, 8), '#ffffff', [0.735, 0.27, 0.52], 0.05));
  const eye2 = put(sph(24, 18), '#ffffff', [0.66, 0.2, -0.3], [0.24, 0.26, 0.18]);
  const mouth = put(ring(0.24, Math.PI, 18), '#a8324a', [0.96, -0.2, 0.2], [0.11, 0.1, 0.1], [0, 0.75, Math.PI]), cheek = put(sph(12, 10), '#ff9bb0', [0.58, -0.12, 0.42], [0.12, 0.08, 0.05]);
  const m = group(mesh(shade(weld(body, tail, top, low, side), 0.5), gloss), mesh(weld(eye, eye2, mouth, cheek), MAT.shiny)); m.rotation.y = -0.42; return m;
}

/** Літак із відкритою кабіною: героя домальовує браузер, тож місце для нього порожнє. */
export function plane() {
  const red = '#ee4256', cream = '#fff4dc', blue = '#2f6fe0';
  const hull = lathe(round([[0.0001, -1.74], [0.12, -1.72], [0.28, -1.3], [0.46, -0.6], [0.54, 0.1], [0.52, 0.7], [0.42, 1.2], [0.22, 1.44], [0.0001, 1.5]], 2, false), 48);
  const wing = (z, y, c) => put(box(0.78, 0.1, 1.55, 0.05), c, [0.18, y, z]);
  const o = group(mesh(shade(weld(put(hull, red, [0, 0.62, 0], 1, [0, 0, -1.57]), put(cyl(1, 1, 36), cream, [0.92, 0.62, 0], [0.505, 0.2, 0.505], [0, 0, 1.57]),
    wing(0.95, 0.44, cream), wing(-0.95, 0.44, cream), put(box(0.8, 0.06, 0.16, 0.03), blue, [0.18, 0.5, 1.5]), put(box(0.8, 0.06, 0.16, 0.03), blue, [0.18, 0.5, -1.5]),
    put(flat(round([[0.1, -0.05], [-0.42, 0.82], [-0.92, 0.82], [-0.66, -0.05]], 2), 0.08), blue, [-1.05, 0.7, 0]), put(box(0.42, 0.07, 1.3, 0.03), cream, [-1.42, 0.68, 0]),
    put(ring(0.12, TAU, 36), '#7a2436', [-0.12, 1.05, 0], [0.42, 0.42, 0.42], [1.57, 0, 0]), put(sph(20, 14), '#ffd23f', [1.52, 0.62, 0], [0.2, 0.17, 0.17]),
    put(cyl(1, 1, 10), '#4a5577', [0.55, 0.02, 0.32], [0.05, 0.4, 0.05]), put(cyl(1, 1, 10), '#4a5577', [0.55, 0.02, -0.32], [0.05, 0.4, 0.05])), 0.6), gloss),
  at(mesh(weld(put(cyl(1, 1, 22), '#262b3f', [0, 0, 0], [0.2, 0.14, 0.2], [1.57, 0, 0]), put(cyl(1, 1, 14), '#ffd23f', [0, 0, 0.02], [0.09, 0.15, 0.09], [1.57, 0, 0]))), 0.55, -0.18, 0.36),
  at(mesh(put(cyl(1, 1, 22), '#262b3f', [0, 0, 0], [0.2, 0.14, 0.2], [1.57, 0, 0])), 0.55, -0.18, -0.36));
  const st = mesh(put(star(0.26, 0.06), '#ffd23f', [-0.62, 0.62, 0.5], 1, [0, 0, 0.2])); o.add(st); o.rotation.y = -0.42; o.rotation.z = 0.05; return o;
}
/** Летюча тарілка для космосу. */
export function saucer() {
  const o = group(mesh(shade(weld(put(lathe(round([[0.0001, -0.44], [0.5, -0.42], [1.1, -0.28], [1.52, -0.12], [1.5, -0.04], [1.1, 0.14], [0.55, 0.32], [0.0001, 0.34]], 2, false), 64), '#8f7bff', [0, 0.55, 0]), put(ring(0.1, TAU, 56), '#ffd23f', [0, 0.48, 0], [1.44, 1.44, 1.2], [1.57, 0, 0]), put(ring(0.16, TAU, 40), '#e9e4ff', [0, 0.9, 0], [0.55, 0.55, 0.55], [1.57, 0, 0])), 0.6), gloss),
    mesh(weld(Array.from({ length: 10 }, (_, k) => put(sph(14, 10), ['#7dffcf', '#ff8ac6', '#fff07a'][k % 3], [Math.cos(k * TAU / 10 + 0.3) * 1.24, 0.61, Math.sin(k * TAU / 10 + 0.3) * 1.24], 0.105))), MAT.lamp));
  o.rotation.x = 0.1; o.rotation.z = 0.05; return o;
}

const SOIL = { meadow: ['#7a4c2a', '#62c945', '#3f9e33'], winter: ['#a9c9e8', '#ffffff', '#e3f0ff'], space: ['#4a309c', '#9d7bff', '#b79dff'], sea: ['#d1a55c', '#ffe3a6', '#ffeec6'], autumn: ['#8f5224', '#f3aa3e', '#e5862a'], rainbow: ['#e59acb', '#ffffff', '#ffe3f3'], desert: ['#b9743f', '#f3cf86', '#e3b35c'], candy: ['#7a4226', '#ffc3dc', '#fff3f8'], city: ['#3b2f5e', '#3f8f6c', '#57ab80'] };
export const SOILS = Object.keys(SOIL);
/** Нірка з двох шарів: дно з заднім краєм і передній край, що ховає лапки. */
export function burrow(name, front) {
  const [dirt, top, tuft] = SOIL[name], r = dice(11), W = 1.3, D = 0.52;
  // Валик довкола отвору: ззовні трава або сніг, усередину видно землю.
  const g = new T.TorusGeometry(1, 0.27, 28, 120, Math.PI); g.rotateX(front ? Math.PI / 2 : -Math.PI / 2);
  const p = g.attributes.position, col = new Float32Array(p.count * 3), a = new T.Color(top), b = new T.Color(dirt), c2 = new T.Color(tuft), q = new T.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), rad = Math.hypot(x, z), ang = Math.atan2(z, x), wob = 1 + 0.1 * Math.sin(ang * 7 + 1) + 0.07 * Math.sin(ang * 13), out = rad - 1;
    q.copy(b).lerp(a, soft(out + y * 0.9, -0.1, 0.06)).lerp(c2, 0.55 * soft(Math.sin(ang * 9) * Math.sin(ang * 5 + 1), 0.2, 0.7) * soft(out + y, 0, 0.2));
    const k = 1 + out * 1.25; p.setXYZ(i, (x / rad) * W * k, Math.max(-0.12, y * wob * (out > 0 ? 0.95 : 1.05)), (z / rad) * D * k);
    col.set([q.r, q.g, q.b], i * 3);
  }
  g.computeVertexNormals(); g.setAttribute('color', new T.BufferAttribute(col, 3)); g.deleteAttribute('uv');
  const extra = [], blades = [];
  if (name === 'meadow') for (let i = 0; i < 46; i++) { const t0 = r(0.04, 0.96) * Math.PI, z = Math.sin(t0) * (front ? 1 : -1), h0 = r(0.14, 0.3), rr = r(0.98, 1.3); blades.push(put(cone(5), i % 3 ? tuft : '#8be05f', [Math.cos(t0) * W * rr, 0.16 + h0 / 2 - (rr - 1) * 0.4, z * D * rr], [0.035, h0, 0.03], [r(-0.2, 0.2), 0, r(-0.35, 0.35)])); }
  if (front && name === 'meadow') for (const [x, c] of [[-1.02, '#ff6b81'], [0.9, '#ffd23f'], [1.18, '#ffffff']]) { for (let k = 0; k < 5; k++) extra.push(put(sph(12, 10), c, [x + Math.cos(k * TAU / 5) * 0.1, 0.34 + Math.sin(k * TAU / 5) * 0.1, 0.5], 0.07)); extra.push(put(sph(12, 10), c === '#ffd23f' ? '#ff9a3c' : '#ffd23f', [x, 0.34, 0.56], 0.06)); }
  if (front && name === 'space') for (const x of [-1.05, 0.98]) extra.push(put(cone(6), '#7dffe0', [x, 0.36, 0.42], [0.11, 0.5, 0.11], [0, 0, x * -0.25]), put(cone(6), '#b9fff0', [x + 0.19, 0.28, 0.45], [0.08, 0.34, 0.08], [0, 0, x * -0.5]));
  if (front && name === 'autumn') for (const [x, z, c] of [[-1.05, 0.42, '#e5482f'], [-0.78, 0.56, '#ffe06a'], [0.95, 0.5, '#e5482f'], [0.3, 0.66, '#c9371f'], [-0.2, 0.68, '#ffd23f']]) extra.push(put(sph(14, 8), c, [x, 0.24, z], [0.17, 0.035, 0.1], [0.75, x * 2, 0.4]));
  if (front && name === 'sea') extra.push(put(star(0.24, 0.1), '#ff7f6d', [0.98, 0.26, 0.56], 1, [-0.6, 0, 0.3]), put(sph(16, 12), '#ffffff', [-1.02, 0.22, 0.5], [0.17, 0.12, 0.14]), put(sph(14, 10), '#ffc9dc', [-0.76, 0.16, 0.6], [0.11, 0.08, 0.1]));
  if (front && name === 'rainbow') for (const [x, c] of [[-0.95, '#ffd23f'], [1.02, '#8fd3ff'], [0.72, '#ff9ebb']]) extra.push(put(star(0.17, 0.09), c, [x, 0.3, 0.5], 1, [-0.3, 0, x]));
  const k = [mesh(shade(g, 0.9)), blades.length && mesh(shade(weld(blades), 0.6)), extra.length && mesh(weld(extra), MAT.shiny)];
  if (!front) k.push(mesh(put(cyl(1, 1, 60), name === 'space' ? '#1a1040' : '#2a1a14', [0, -0.02, 0.02], [W * 0.99, 0.04, D * 1.02]), new T.MeshBasicMaterial({ vertexColors: true }), false));
  return group(k);
}

/** Хмаринка для польоту: біла або грозова. */
export function cloudy(dark) {
  const top = dark ? '#7f8bb0' : '#ffffff';
  const o = mesh(shade(puff([[-1.25, -0.05, 0, 0.42], [-0.75, 0.16, 0.05, 0.56], [-0.1, 0.32, 0, 0.7], [0.62, 0.2, 0.05, 0.6], [1.22, -0.03, 0, 0.44], [-0.45, -0.16, 0.2, 0.5], [0.3, -0.18, 0.22, 0.54], [0.9, -0.18, 0.12, 0.4], [-0.98, -0.2, 0.12, 0.38]].map(([x, y, z, r], i) => put(sph(26, 20), top, [x, y, z], [r, r * 0.92, r * 0.8])), 0.72), dark ? 0.55 : 0.36, '#8fb2ea', dark ? '#c3cbe6' : '#ffffff'));
  if (!dark) return o;
  const z = mesh(put(flat([[0.1, 0.5], [-0.26, -0.1], [-0.02, -0.1], [-0.14, -0.6], [0.3, 0.08], [0.06, 0.08], [0.32, 0.5]], 0.1, 0.03), '#ffd23f'), MAT.lamp); return group(o, at(z, 0.15, -0.55, 0.62));
}
/** Скринька: 0 — зачинена, 1 — зі скарбом, 2 — порожня. */
export function chest(state) {
  const wood = '#b5673a', dark = '#8a4a28', gold = '#ffc93c', W = 1.9, D = 1.15, H = 0.82, parts = [];
  if (state === 0) parts.push(put(box(W, H, D, 0.07), wood, [0, H / 2, 0]));
  else parts.push(put(box(W, H, 0.12, 0.05), wood, [0, H / 2, D / 2 - 0.06]), put(box(W, H, 0.12, 0.05), wood, [0, H / 2, -D / 2 + 0.06]), put(box(0.12, H, D, 0.05), wood, [-W / 2 + 0.06, H / 2, 0]), put(box(0.12, H, D, 0.05), wood, [W / 2 - 0.06, H / 2, 0]), put(box(W - 0.1, 0.1, D - 0.1, 0.02), '#4a2716', [0, 0.1, 0]));
  for (const y of [0.3, 0.56]) parts.push(put(box(W + 0.01, 0.025, D + 0.01, 0.01), dark, [0, y, 0]));
  for (const x of [-0.72, 0.72]) parts.push(put(box(0.2, H + 0.03, 0.05, 0.02), gold, [x, H / 2, D / 2 + 0.01]), put(sph(10, 8), '#fff0a8', [x, H * 0.25, D / 2 + 0.05], 0.045), put(sph(10, 8), '#fff0a8', [x, H * 0.75, D / 2 + 0.05], 0.045));
  parts.push(put(box(W + 0.05, 0.1, 0.06, 0.02), gold, [0, H - 0.05, D / 2 + 0.01]));
  // Півкругла кришка з обручами.
  const arc = (R, w, c, x = 0) => { const pts = [[R, 0]]; for (let k = 1; k <= 28; k++) pts.push([Math.cos(k / 28 * Math.PI) * R, Math.sin(k / 28 * Math.PI) * R]); return put(flat(pts, w, 0.02), c, [x, 0, 0], 1, [0, 1.5708, 0]); };
  const lid = () => weld(arc(D / 2, W - 0.04, wood), arc(D / 2 + 0.03, 0.2, gold, -0.72), arc(D / 2 + 0.03, 0.2, gold, 0.72), put(box(W + 0.02, 0.09, D + 0.02, 0.03), dark, [0, 0.02, 0]), state ? put(box(W - 0.24, 0.05, D - 0.2, 0.02), '#4a2716', [0, -0.03, 0]) : null);
  const l = lid(); if (state) l.translate(0, 0, D / 2).rotateX(-1.15).translate(0, H + 0.02, -D / 2); else l.translate(0, H + 0.02, 0);
  const extra = state === 0 ? [put(box(0.34, 0.4, 0.1, 0.05), gold, [0, H - 0.06, D / 2 + 0.06]), put(cyl(1, 1, 18), '#5a3216', [0, H - 0.02, D / 2 + 0.12], [0.06, 0.04, 0.06], [1.57, 0, 0]), put(box(0.05, 0.14, 0.03, 0.01), '#5a3216', [0, H - 0.1, D / 2 + 0.12])] : [];
  const r = dice(5), loot = [];
  if (state === 1) { for (let i = 0; i < 46; i++) loot.push(put(cyl(1, 1, 20), i % 3 ? '#ffd23f' : '#ffb81f', [r(-0.76, 0.76), 0.66 + r(0, 0.26) * (1 - Math.abs(r(-0.6, 0.6))), r(-0.36, 0.42)], [0.17, 0.05, 0.17], [r(-0.7, 0.7), 0, r(-0.7, 0.7)])); loot.push(put(cyl(1, 1, 6), '#ff4f7b', [-0.36, 1.0, 0.2], [0.17, 0.2, 0.17], [0.3, 0, 0.3]), put(cone(6), '#ff4f7b', [-0.41, 1.17, 0.24], [0.17, 0.12, 0.17], [0.3, 0, 0.3]), put(cone(6), '#37d3ff', [0.4, 1.06, 0.18], [0.16, 0.3, 0.16], [0.2, 0, -0.4]), put(star(0.24, 0.1), '#fff3a8', [0.02, 1.14, 0.26], 1, [-0.2, 0, 0.2]), put(sph(16, 12), '#ffffff', [0.68, 0.92, 0.34], 0.1), put(sph(16, 12), '#ffffff', [-0.7, 0.9, 0.34], 0.1)); }
  const o = group(mesh(shade(weld(parts, l, extra), 0.65), MAT.shiny), loot.length && mesh(weld(loot), MAT.shiny)); o.rotation.y = -0.38; o.rotation.x = 0.12; return o;
}

// ── Футбол, яйця, астероїди, зілля ──
const paint = (geo, f) => { const p = geo.attributes.position, col = new Float32Array(p.count * 3), v = new T.Vector3(), q = new T.Color(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); f(v, q); col.set([q.r, q.g, q.b], i * 3); } geo.setAttribute('color', new T.BufferAttribute(col, 3)); geo.deleteAttribute('uv'); return geo; };
/** М’яч: чорні п’ятикутники й шви між шестикутниками. */
export function ball() {
  const g = (1 + Math.sqrt(5)) / 2, V = [], F = [];
  for (const a of [-1, 1]) for (const b of [-g, g]) V.push([0, a, b], [a, b, 0], [b, 0, a]);
  const pent = V.map((x) => new T.Vector3(...x).normalize());
  for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) for (let k = j + 1; k < 12; k++) if (pent[i].dot(pent[j]) > 0.4 && pent[j].dot(pent[k]) > 0.4 && pent[i].dot(pent[k]) > 0.4) F.push(new T.Vector3().add(pent[i]).add(pent[j]).add(pent[k]).normalize());
  const w = new T.Color('#ffffff'), k = new T.Color('#1d2443'), s = new T.Color('#9aa6c4'), n = new T.Vector3();
  const o = paint(sph(220, 160).clone(), (v, q) => {
    n.copy(v).normalize(); const faces = F.map((f) => f.dot(n)).sort((a, b) => b - a), best = Math.max(...pent.map((x) => x.dot(n)));
    // П’ятикутник — там, де вершина ікосаедра ближча за площину зрізу.
    const p = soft(best * 1.0 - faces[0] * 0.18, 0.755, 0.765), seam = 1 - soft(faces[0] - faces[1], 0.006, 0.014);
    q.copy(w).lerp(s, seam * (1 - p)).lerp(k, p);
  });
  const m = group(mesh(shade(o, 0.35), gloss)); m.rotation.set(0.35, 0.5, 0.2); return m;
}
/** Мішень у воротах. */
export function target(i) {
  const c = TONES[i], disc = (r, z, q) => put(cyl(1, 1, 64), q, [0, 0, z], [r, 0.1, r], [1.5708, 0, 0]);
  const o = group(mesh(shade(weld(disc(1.12, -0.05, '#ffffff'), disc(1.0, 0.0, c), disc(0.72, 0.04, '#ffffff'), disc(0.46, 0.08, c), put(ring(0.07, TAU, 64), '#dfe7f6', [0, 0, 0.0], [1.12, 1.12, 1.1])), 0.4), gloss), mesh(put(star(0.3, 0.1), '#ffd23f', [0, 0, 0.17]), MAT.shiny));
  o.rotation.y = -0.22; o.rotation.x = -0.06; return o;
}

const EGG = (y) => (y > 0 ? 1.28 : 0.98), SHELL = [['#fff3d9', '#2f7ff0'], ['#fff3d9', '#f07a12'], ['#fff6e6', '#22a85c'], ['#ffeef6', '#e0479a'], ['#f6f0ff', '#8257ea'], ['#e9fbfa', '#12a0b2']];
const eggTint = (i) => { const [base, dots] = SHELL[i], a = new T.Color(base), b = new T.Color(dots), c = new T.Color(LIGHT[i]), r = dice(i + 3), spots = Array.from({ length: 17 }, () => { const t = r(0, TAU), y = r(-0.85, 0.9), s = Math.sqrt(1 - y * y); return [new T.Vector3(Math.cos(t) * s, y, Math.sin(t) * s), r(0.17, 0.33)]; }), n = new T.Vector3();
  return (x, y, z, q) => { n.set(x, y, z).normalize(); const t = Math.atan2(z, x); q.copy(a);
    if (i % 3 === 0) for (const [s, w] of spots) q.lerp(b, soft(w - n.angleTo(s), -0.012, 0.012));
    if (i % 3 === 1) { const zig = Math.abs(((t / TAU * 11) % 1 + 1) % 1 - 0.5) * 0.3; for (const m of [-0.5, 0.02, 0.52]) q.lerp(m ? b : c, soft(0.095 - Math.abs(n.y - m - zig + 0.08), -0.01, 0.01)); }
    if (i % 3 === 2) { q.lerp(c, soft(Math.sin(n.y * 9 + 0.6), -0.05, 0.05)); for (const [s, w] of spots.slice(0, 9)) q.lerp(b, soft(w * 0.72 - n.angleTo(s), -0.012, 0.012)); } }; };
/** Гніздечко з гілочок. */
const nest = () => { const r = dice(4), out = []; for (let i = 0; i < 130; i++) { const a = r(0, TAU), q = r(0.86, 1.16), y = r(-0.1, 0.24) - Math.abs(q - 1) * 0.5; out.push(put(cyl(1, 1, 6), ['#b98247', '#d6a468', '#94632f', '#e2bb7e'][i % 4], [Math.cos(a) * q, y, Math.sin(a) * q * 0.86], [0.03, r(0.5, 0.95), 0.03], [1.5708 + r(-0.3, 0.3), 0, a + r(-0.35, 0.35)].map((v, k) => (k === 2 ? 0 : v)))); out.push(put(cyl(1, 1, 6), ['#b98247', '#d6a468', '#94632f'][i % 3], [Math.cos(a) * q, y, Math.sin(a) * q * 0.86], [0.032, r(0.45, 0.8), 0.032], [1.5708, -a + r(-0.3, 0.3), 0])); } return mesh(shade(weld(out, put(sph(30, 14), '#8a5a2c', [0, -0.05, 0], [1.0, 0.24, 0.86])), 0.8)); };
export function egg(i) {
  const tint = eggTint(i), g = sph(160, 120).clone(), p = g.attributes.position;
  paint(g, (v, q) => tint(v.x, v.y, v.z, q)); for (let k = 0; k < p.count; k++) { const y = p.getY(k), w = y > 0 ? 1 - 0.1 * y * y : 1; p.setXYZ(k, p.getX(k) * 0.86 * w, y * EGG(y), p.getZ(k) * 0.86 * w); } g.computeVertexNormals();
  const e = mesh(shade(g, 0.4), gloss); e.position.y = 0.95; e.rotation.z = [0.06, -0.07, 0.05, -0.05, 0.08, -0.06][i]; return group(e, nest());
}
/** Розбита шкаралупа: нижня половинка із зубчастим краєм або верхня шапочка. */
const crackedShell = (i, top) => { const tint = eggTint(i), N = 260, M = 90, pos = [], col = [], idx = [], q = new T.Color(); const rim = (t) => (top ? 0.42 : 0.08) + (Math.abs(((t / TAU * 9) % 1 + 1) % 1 - 0.5) - 0.25) * 0.42 + Math.sin(t * 3) * 0.04;
  for (let a = 0; a <= N; a++) for (let m = 0; m <= M; m++) { const t = (a / N) * TAU, l = rim(t), y = top ? 1 - (1 - l) * (m / M) : -1 + (l + 1) * (m / M), yy = Math.max(-1, Math.min(1, y)), s = Math.sqrt(1 - yy * yy), w = yy > 0 ? 1 - 0.1 * yy * yy : 1, x = Math.cos(t) * s, z = Math.sin(t) * s; pos.push(x * 0.86 * w, yy * EGG(yy), z * 0.86 * w); tint(x, yy, z, q); col.push(q.r, q.g, q.b); if (a < N && m < M) { const k = a * (M + 1) + m; idx.push(k, k + 1, k + M + 1, k + 1, k + M + 2, k + M + 1); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  return mesh(g, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, side: T.DoubleSide })); };
/** Малюк вилупився: сидить у шкаралупі, ще одна половинка на голові. */
export function hatch(i, baby) {
  const low = crackedShell(i, false), hat = crackedShell(i, true); low.position.y = 0.95; baby.scale.multiplyScalar(0.96); baby.rotation.y = 0; baby.position.set(0, -0.3, 0.05);
  hat.scale.setScalar(0.66); hat.position.set(0.09, 1.62, 0.0); hat.rotation.z = -0.24; return group(low, baby, hat, nest());
}
export function shell() { const low = crackedShell(0, false), top = crackedShell(0, true); low.position.y = 0.95; top.position.set(0.3, 0.3, 0.92); top.rotation.set(0.3, 0.4, -1.9); top.scale.setScalar(0.8); return group(low, nest(), top, mesh(put(sph(30, 20), '#3b2a22', [0, 0.72, 0], [0.7, 0.36, 0.7]))); }

/** Астероїд із кратерами; усередині світиться колір відповіді. */
export function asteroid(i) {
  const c = TONES[i], r = dice(i * 7 + 2), pits = Array.from({ length: 13 }, () => { const t = r(0, TAU), y = r(-0.9, 0.9), s = Math.sqrt(1 - y * y); return [new T.Vector3(Math.cos(t) * s, y, Math.sin(t) * s), r(0.2, 0.42)]; });
  const g = sph(150, 110).clone(), p = g.attributes.position, n = new T.Vector3(), a = new T.Color('#8d7f9e'), b = new T.Color('#b7a7c4'), d = new T.Color('#5f5273'), glow = new T.Color(c), q = new T.Color(), col = new Float32Array(p.count * 3);
  for (let k = 0; k < p.count; k++) {
    n.fromBufferAttribute(p, k); let h = 1 + 0.07 * Math.sin(n.x * 3 + i) * Math.sin(n.y * 4 + i * 2) + 0.05 * Math.sin(n.z * 6 + n.x * 5 + i) + 0.02 * Math.sin(n.x * 14 + n.y * 11), deep = 0, lip = 0;
    for (const [v, w] of pits) { const x = n.angleTo(v) / w; if (x < 1) deep = Math.max(deep, 1 - x * x); else if (x < 1.35) lip = Math.max(lip, Math.sin((x - 1) / 0.35 * Math.PI)); }
    h += -0.13 * Math.pow(deep, 0.7) + 0.035 * lip; q.copy(a).lerp(b, soft(n.y + n.x * 0.3, -0.6, 0.8)).lerp(b, lip * 0.6).lerp(d, Math.min(1, deep * 1.4)).lerp(glow, soft(deep, 0.42, 0.75) * 0.9);
    p.setXYZ(k, n.x * h * [1.1, 1.0, 1.16, 1.02, 1.12, 1.04][i], n.y * h * [0.94, 1.02, 0.9, 1, 0.95, 0.98][i], n.z * h); col.set([q.r, q.g, q.b], k * 3);
  }
  g.computeVertexNormals(); g.setAttribute('color', new T.BufferAttribute(col, 3)); g.deleteAttribute('uv'); const o = mesh(shade(g, 0.7), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 })); return group(o);
}
/** Кристал, що лишається від розбитого астероїда. */
export function gem() { const c = (k, p, s, r) => put(weld(put(cyl(0.72, 1, 6), k, [0, 0, 0], [1, 1.1, 1]), put(cone(6), k, [0, 0.82, 0], [0.72, 0.54, 0.72]), put(cone(6), k, [0, -0.7, 0], [1, 0.3, 1], [Math.PI, 0, 0])), k, p, s, r); const o = group(mesh(shade(weld(c('#5ef2d6', [0, 0.15, 0], 0.62, [0, 0.3, 0.06]), c('#ffd23f', [-0.62, -0.18, 0.1], 0.4, [0, 0.2, 0.5]), c('#ff8ac6', [0.62, -0.16, 0.12], 0.42, [0, 0.5, -0.48])), 0.3), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.12, flatShading: true, envMapIntensity: 1.6 })), mesh(put(star(0.24, 0.08), '#fff3a8', [0.02, 0.2, 0.72]), MAT.shiny)); return o; }
/** Ракета носом угору; в ілюмінатор браузер домальовує героя. */
export function ship() {
  const hull = lathe(round([[0.0001, -1.15], [0.42, -1.15], [0.72, -0.5], [0.8, 0.15], [0.68, 0.85], [0.4, 1.4], [0.0001, 1.85]], 3, false), 60), p = hull.attributes.position, w = new T.Color('#f6f8ff'), red = new T.Color('#ee4256'), blue = new T.Color('#2f6fe0');
  paint(hull, (v, q) => q.copy(w).lerp(red, soft(v.y, 0.95, 0.97)).lerp(blue, soft(0.05 - Math.abs(v.y + 0.62), -0.006, 0.006)).lerp(red, soft(-0.86 - v.y, -0.006, 0.006)));
  const fin = (a) => { const g = flat(round([[0.5, -0.35], [1.22, -1.0], [1.3, -1.52], [0.86, -1.34], [0.4, -1.1]], 2), 0.12, 0.05); return put(g, '#ee4256', [0, 0, 0], 1, [0, a, 0]); };
  const o = group(mesh(shade(hull, 0.45), gloss), mesh(shade(weld(fin(0), fin(Math.PI), fin(-Math.PI / 2), put(cyl(0.8, 1, 30), '#4a5577', [0, -1.26, 0], [0.4, 0.26, 0.4]), put(ring(0.15, TAU, 48), '#ffd23f', [0, 0.18, 0.8], [0.46, 0.46, 0.5]), put(cyl(1, 1, 40), '#bfe6ff', [0, 0.18, 0.76], [0.44, 0.12, 0.44], [1.5708, 0, 0])), 0.5), gloss)); void p; return o;
}

const FLASK = [
  [[0.0001, -0.98], [0.52, -0.96], [0.92, -0.62], [1.0, -0.12], [0.8, 0.36], [0.36, 0.62], [0.3, 0.8], [0.3, 1.18]],
  [[0.0001, -0.98], [0.86, -0.98], [1.02, -0.8], [0.72, 0.0], [0.36, 0.62], [0.3, 0.82], [0.3, 1.18]],
  [[0.0001, -0.98], [0.6, -0.98], [0.68, -0.84], [0.68, 0.3], [0.52, 0.6], [0.3, 0.76], [0.3, 1.2]],
  [[0.0001, -0.98], [0.44, -0.96], [0.78, -0.72], [0.6, -0.28], [0.72, 0.1], [0.58, 0.46], [0.3, 0.66], [0.3, 1.18]],
  [[0.0001, -0.96], [0.34, -0.92], [0.62, -0.62], [0.98, 0.0], [0.82, 0.4], [0.36, 0.62], [0.3, 0.8], [0.3, 1.16]],
  [[0.0001, -0.98], [0.78, -0.96], [0.86, -0.76], [0.84, -0.3], [0.62, 0.1], [0.42, 0.5], [0.3, 0.72], [0.3, 1.2]],
];
/** Пляшечка із зіллям: форма й колір свої для кожного варіанта. */
export function potion(i) {
  const c = new T.Color(TONES[i]), l = new T.Color(LIGHT[i]), glass = new T.Color('#eaf6ff'), top = [0.2, -0.05, 0.2, 0.15, 0.2, 0][i];
  const line = round(FLASK[i], 3, false), fine = line.flatMap((a, k) => (k ? Array.from({ length: 8 }, (_, n) => [0, 1].map((q) => line[k - 1][q] + (a[q] - line[k - 1][q]) * (n + 1) / 8)) : [a])), g = lathe(fine, 120); paint(g, (v, q) => { const wave = top + 0.05 * Math.sin(Math.atan2(v.z, v.x) * 2 + 0.6); q.copy(c).lerp(l, 0.45 * soft(v.y, -0.9, 0.6)).lerp(l, 0.7 * soft(0.05 - Math.abs(v.y - wave + 0.05), -0.008, 0.008)).lerp(glass, soft(v.y - wave, -0.008, 0.008) * 0.86); });
  const r = dice(i + 1), bubbles = Array.from({ length: 7 }, () => { const a = r(0.5, 2.6), y = r(-0.7, top - 0.25); return put(sph(14, 10), LIGHT[i], [Math.cos(a) * 0.55, y, Math.sin(a) * 0.62 + 0.12], r(0.05, 0.11)); });
  const o = group(mesh(shade(g, 0.4), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.08, envMapIntensity: 1.9 })), mesh(weld(bubbles), MAT.shiny), mesh(shade(weld(put(ring(0.2, TAU, 36), '#dcecf8', [0, 1.14, 0], [0.31, 0.31, 0.34], [1.5708, 0, 0]), put(cyl(0.86, 1, 24), '#b9804c', [0, 1.36, 0], [0.27, 0.42, 0.27]), put(cyl(1, 1, 24), '#d29c66', [0, 1.57, 0], [0.24, 0.04, 0.24]), put(ring(0.12, TAU, 30), '#ffd23f', [0, 0.72, 0], [0.33, 0.33, 0.4], [1.5708, 0, 0])), 0.5)), mesh(put(star(0.17, 0.05), '#ffd23f', [0.2, 0.56, 0.32], 1, [0, 0, 0.2]), MAT.shiny));
  o.rotation.z = [0.05, -0.05, 0.04, -0.04, 0.05, -0.05][i]; return o;
}
/** Казан: 0 — вариться, 1 — вдалося, 2 — задимів. */
export function cauldron(state) {
  const pot = lathe(round([[0.0001, -0.9], [0.6, -0.86], [1.12, -0.46], [1.26, 0.05], [1.12, 0.5], [0.98, 0.66], [1.12, 0.82], [1.06, 0.86], [0.9, 0.7]], 2, false), 72), c = ['#58d368', '#ff8ac6', '#7a8b52'][state], l = ['#c9ffb8', '#ffe0f2', '#a9b77c'][state], r = dice(9 + state);
  const o = group(mesh(shade(put(pot, '#3c4263'), 0.8), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.15 })), mesh(put(cyl(1, 1, 60), c, [0, 0.62, 0], [0.98, 0.1, 0.98]), MAT.shiny), mesh(shade(weld([-1, 1].map((k) => put(ring(0.16, TAU, 30), '#ffc93c', [k * 1.24, 0.2, 0], [0.24, 0.28, 0.26], [0, 1.2, 0])), [[-0.6, 0.45], [0.6, 0.45], [0, -0.7]].map(([x, z]) => put(cap2(), '#2a2f4d', [x, -0.94, z], [0.16, 0.24, 0.16])), put(ring(0.08, TAU, 60), '#59618c', [0, 0.84, 0], [1.08, 1.08, 1.2], [1.5708, 0, 0])), 0.6)),
    mesh(weld(Array.from({ length: 16 }, (_, k) => { const a = r(0, TAU), q = r(0.1, 0.78); return put(sph(20, 14), k % 3 ? c : l, [Math.cos(a) * q, 0.68 + r(0, 0.12), Math.sin(a) * q], r(0.08, 0.24)); }), Array.from({ length: 5 }, (_, k) => put(sph(16, 12), k % 2 ? l : c, [r(-0.6, 0.6), 1.05 + k * 0.17, r(-0.2, 0.4)], r(0.06, 0.13)))), MAT.shiny));
  if (state === 1) o.add(mesh(weld([[-0.62, 1.55, 0.3, '#ffd23f'], [0.1, 1.95, 0.24, '#ffffff'], [0.66, 1.5, 0.32, '#ffd23f'], [-0.2, 1.36, 0.2, '#8fd3ff']].map(([x, y, s, q], k) => put(star(s, s * 0.35), q, [x, y, 0.1], 1, [0, 0, k * 0.5]))), MAT.shiny));
  if (state === 2) o.add(mesh(shade(puff([[-0.45, 1.25, 0.42], [0.35, 1.35, 0.5], [-0.1, 1.72, 0.5], [0.5, 1.92, 0.36], [-0.42, 2.02, 0.36], [0.08, 2.28, 0.3]].map(([x, y, q], k) => put(sph(26, 20), k % 2 ? '#8f9a72' : '#a3ad86', [x, y, 0], q)), 0.6), 0.5)));
  o.rotation.x = 0.1; return o;
}
function cap2() { return sph(18, 14); }

/** Птах у польоті, дивиться праворуч. */
const bird = (body, wing, tip, beak, belly) => () => {
  const w = (k) => [[0, 0.62, 0.3, body], [0.34, 0.6, 0.26, wing], [0.7, 0.5, 0.2, wing], [1.02, 0.36, 0.13, tip]].map(([y, l, t, c], i) => put(sph(18, 12), c, [-0.06 - i * 0.1, 0.16 + y * 0.82, k * (0.16 + y * 0.42)], [l * 0.62, 0.34, 0.05], [k * -0.42, 0, 0.32]));
  const o = mesh(shade(weld(put(sph(24, 18), body, [0, 0, 0], [0.62, 0.34, 0.34], [0, 0, 0.12]), put(sph(20, 14), belly, [0.08, -0.08, 0], [0.5, 0.28, 0.3], [0, 0, 0.12]), put(sph(22, 16), body, [0.56, 0.22, 0], [0.29, 0.28, 0.27]), [-1, 1].map((k) => [put(sph(14, 10), '#ffffff', [0.66, 0.28, k * 0.17], 0.12), put(sph(12, 8), '#16224f', [0.72, 0.29, k * 0.225], 0.07), put(sph(8, 6), '#ffffff', [0.745, 0.33, k * 0.265], 0.025)]),
    put(cone(12), beak, [0.88, 0.17, 0], [0.12, 0.3, 0.1], [0, 0, -1.9]), [-0.24, 0, 0.24].map((r, i) => put(sph(14, 9), i % 2 ? tip : wing, [-0.86, -0.06 - Math.abs(r) * 0.1 + r * 0.3, r * 0.5], [0.46, 0.09, 0.1], [0, r * 0.8, 0.2 + r])), w(1), w(-1)), 0.6));
  o.rotation.set(0.12, -0.3, 0.06); return o;
};
export const FLY = { parrot: bird('#ff4b3e', '#ffc928', '#2f7ff0', '#33415f', '#ff7a5c'), dove: bird('#ffffff', '#f3f6ff', '#d5def5', '#ffb52e', '#ffffff'), jay: bird('#3f8cff', '#74b4ff', '#1f5fd0', '#ffb52e', '#fff3d6') };

// ── Двері: одвірок із тим, що за ними, і окрема стулка, яку розчиняє CSS ──
const archway = (w, h, d, c, bevel = 0.03) => { const p = [[-w, 0], [w, 0], [w, h]]; for (let i = 1; i <= 24; i++) { const a = (i / 24) * Math.PI; p.push([Math.cos(a) * w, h + Math.sin(a) * w]); } return put(flat(p, d, bevel), c); };
export function porch(state) {
  const wood = '#fff4dc', post = (x) => put(box(0.26, 1.5, 0.46, 0.08), wood, [x, 0.77, 0]), frame = weld(post(-0.92), post(0.92), put(ring(0.142, Math.PI, 40), wood, [0, 1.5, 0], [0.92, 0.92, 1.45]), put(box(2.3, 0.16, 0.8, 0.06), '#d9b98c', [0, 0.02, 0.1]), [-0.92, 0.92].map((x) => put(box(0.36, 0.2, 0.54, 0.06), '#ffd23f', [x, 0.14, 0])), put(star(0.24, 0.12), '#ffd23f', [0, 2.44, 0.22]));
  const o = group(mesh(shade(frame, 0.7), MAT.shiny));
  if (state === 0) {
    o.add(at(mesh(archway(0.84, 1.48, 0.06, '#ffc23a'), MAT.glow), 0, 0.02, -0.24)); const rays = Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * TAU, b = a + 0.2; return put(flat([[0, 0], [Math.cos(a) * 0.98, Math.sin(a) * 0.98], [Math.cos(b) * 0.98, Math.sin(b) * 0.98]], 0.01, 0), '#fff6c4', [0, 0, 0]); });
    o.add(at(mesh(weld(rays), MAT.glow), 0, 1.12, -0.19));
  } else {
    const r = dice(8), bricks = []; for (let y = 0; y < 9; y++) for (let x = -3; x < 4; x++) { const px = x * 0.46 + (y % 2 ? 0.23 : 0), py = 0.16 + y * 0.255; if (Math.abs(px) > 0.92 || (py > 1.5 && Math.hypot(px, py - 1.5) > 0.86)) continue; bricks.push(put(box(0.43, 0.225, 0.14, 0.03), ['#c9604a', '#b9523f', '#d67258', '#c25a46'][Math.floor(r(0, 4))], [Math.max(-0.7, Math.min(0.7, px)), py, -0.2 + r(-0.02, 0.02)])); }
    o.add(at(mesh(archway(0.84, 1.48, 0.06, '#8f8590'), MAT.solid), 0, 0.02, -0.26), mesh(shade(weld(bricks), 0.5), MAT.solid));
  }
  return o;
}
export function door(i) {
  const c = TONES[i], dk = new T.Color(c).lerp(new T.Color('#101a40'), 0.28).getStyle(), lt = new T.Color(c).lerp(new T.Color('#ffffff'), 0.34).getStyle();
  const deco = [put(star(0.3, 0.14), '#ffe27a'), put(ring(0.2, TAU, 40), '#ffe27a', [0, 0, 0], [0.25, 0.25, 0.3]), put(flat([[0, -0.3], [0.28, 0.04], [0.24, 0.24], [0.1, 0.26], [0, 0.14], [-0.1, 0.26], [-0.24, 0.24], [-0.28, 0.04]], 0.05, 0.02), '#ffe27a'), put(flat([[0, 0.32], [0.28, 0], [0, -0.32], [-0.28, 0]], 0.05, 0.02), '#ffe27a'), weld(Array.from({ length: 6 }, (_, k) => put(sph(14, 10), '#ffe27a', [Math.cos(k * 1.047) * 0.17, Math.sin(k * 1.047) * 0.17, 0], [0.1, 0.1, 0.05])), put(sph(14, 10), '#fff', [0, 0, 0.03], [0.1, 0.1, 0.06])), put(flat([[-0.07, 0.32], [0.18, 0.32], [0.05, 0.06], [0.2, 0.06], [-0.12, -0.34], [-0.02, -0.04], [-0.18, -0.04]], 0.05, 0.02), '#ffe27a')][i];
  const o = group(mesh(shade(weld(archway(0.8, 1.48, 0.16, c, 0.04), [-0.4, 0.4].map((x) => [put(box(0.54, 0.62, 0.05, 0.05), dk, [x * 0.92, 0.5, 0.1]), put(box(0.42, 0.5, 0.06, 0.05), lt, [x * 0.92, 0.5, 0.115])]), put(box(1.24, 0.06, 0.05, 0.02), dk, [0, 0.98, 0.1]), put(sph(20, 16), '#ffd23f', [0.6, 1.05, 0.2], 0.09), put(cyl(1, 1, 20), '#c98f1e', [0.6, 1.05, 0.1], [0.11, 0.05, 0.11], [1.57, 0, 0])), 0.6), MAT.shiny), at(mesh(deco, MAT.shiny), 0, 1.62, 0.12));
  return at(o, 0, 0.1, 0.06);
}
/** Кадр для одвірка й стулки однаковий, тож картинки точно накладаються. */
export const DOOR_SHOT = { w: 0.86, size: 2.95, y: 1.25, px: 210 };

// ── Хапайко: капсули з малюками, лапа й пульт ──
export function capsule(i, baby) {
  baby.scale.setScalar(0.66); at(baby, 0, -0.72, 0); baby.rotation.y = 0.2;
  const glass = new T.MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: 0.15, roughness: 0.05, clearcoat: 1, depthWrite: false }), dome = new T.Mesh(new T.SphereGeometry(1, 60, 30, 0, TAU, 0, Math.PI * 0.52), glass); dome.renderOrder = 3;
  const low = new T.SphereGeometry(1, 60, 24, 0, TAU, Math.PI * 0.56, Math.PI * 0.44);
  return group(mesh(shade(weld(put(low, TONES[i]), put(ring(0.075, TAU, 64), '#ffffff', [0, -0.16, 0], [0.985, 0.985, 1.1], [1.5708, 0, 0]), put(box(0.3, 0.24, 0.12, 0.05), '#ffd23f', [0, -0.16, 1], 1)), 0.5), MAT.shiny), baby, dome, mesh(weld(put(sph(16, 12), '#ffffff', [-0.52, 0.52, 0.62], [0.13, 0.2, 0.06], [0, 0, -0.6]), put(sph(12, 10), '#ffffff', [-0.66, 0.24, 0.68], [0.06, 0.08, 0.04], [0, 0, -0.4])), MAT.glow, false));
}
export function claw(shut) {
  const steel = '#c9d3e8', k = shut ? 0.3 : 0.78, arm = (a) => { const p = shut ? [[0.2, 0], [0.62, -0.28], [0.78, -0.72], [0.42, -1.12]] : [[0.2, 0], [0.86, -0.1], [1.12, -0.52], [0.98, -0.98]]; return p.slice(1).map(([x, y], n) => { const [u, v] = p[n], L = Math.hypot(x - u, y - v); return [put(cap(0.095 - n * 0.014, L), steel, [Math.cos(a) * (x + u) / 2, (y + v) / 2, Math.sin(a) * (x + u) / 2], 1, [0, -a, Math.atan2(y - v, x - u) - 1.5708]), put(sph(16, 12), n === 2 ? '#ff5d73' : '#9fb0d0', [Math.cos(a) * x, y, Math.sin(a) * x], n === 2 ? 0.13 : 0.12)]; }); };
  return group(mesh(shade(weld(put(cyl(1, 1, 30), '#ff5d73', [0, 0.42, 0], [0.34, 0.5, 0.34]), put(cyl(1, 1, 30), '#ffd23f', [0, 0.14, 0], [0.42, 0.16, 0.42]), put(sph(24, 16), '#9fb0d0', [0, 0, 0], [0.3, 0.2, 0.3]), put(cyl(1, 1, 20), '#9fb0d0', [0, 0.78, 0], [0.12, 0.3, 0.12]), [0.35, 2.45, 4.54].map(arm)), 0.6), MAT.shiny));
}
export const panel = () => group(mesh(shade(weld(put(box(2.9, 0.36, 1.1, 0.14), '#ff7a3d', [0, 0, 0]), put(box(2.6, 0.08, 0.86, 0.03), '#ffb163', [0, 0.19, 0]), put(cyl(0.7, 1, 26), '#33415f', [-0.75, 0.28, 0], [0.26, 0.16, 0.26]), put(cyl(1, 1, 16), '#c9d3e8', [-0.68, 0.6, 0], [0.06, 0.7, 0.06], [0, 0, -0.18]), put(sph(26, 20), '#e5383b', [-0.61, 1, 0], 0.22), put(cyl(1, 1, 30), '#ffffff', [0.3, 0.26, 0.06], [0.27, 0.08, 0.27]), put(cyl(0.94, 1, 30), '#38c172', [0.3, 0.33, 0.06], [0.21, 0.12, 0.21]), put(cyl(1, 1, 30), '#ffffff', [0.95, 0.26, 0.06], [0.27, 0.08, 0.27]), put(cyl(0.94, 1, 30), '#2f7ff0', [0.95, 0.33, 0.06], [0.21, 0.12, 0.21])), 0.6), MAT.shiny));

// ── Голодний пухнастик і його смаколики ──
export function yum(state) {
  const r = dice(4), fur = ['#7b5cf0', '#8f73f7', '#6a4bdd'], tufts = []; for (let i = 0; i < 150; i++) { const y = 1 - (i / 149) * 2, q = i * 2.39996, s = Math.sqrt(1 - y * y), n = [Math.cos(q) * s, y, Math.sin(q) * s]; if (n[2] > 0.42 && Math.abs(n[0]) < 0.66 && n[1] < 0.62 && n[1] > -0.86) continue; const c = put(cone(7), fur[i % 3], [0, 0.12, 0], [0.13, 0.32, 0.13]); c.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(n[0], n[1] - 0.35, n[2]).normalize())); tufts.push(c.translate(n[0] * 1.2, n[1] * 1.06, n[2] * 1.02)); }
  const body = weld(put(sph(48, 36), fur[0], [0, 0, 0], [1.26, 1.12, 1.08]), tufts, put(sph(30, 22), '#cdbfff', [0, -0.62, 0.7], [0.74, 0.44, 0.42]), [-1, 1].map((k) => [put(cone(20), '#ffd23f', [k * 0.62, 1.2, 0.05], [0.17, 0.52, 0.17], [0, 0, -k * 0.4]), put(sph(20, 14), fur[2], [k * 0.52, -1.12, 0.42], [0.36, 0.18, 0.46]), put(sph(18, 14), fur[1], [k * 1.3, state === 1 ? 0.3 : -0.22, 0.35], [0.2, 0.34, 0.2], [0, 0, k * (state === 1 ? 2.5 : 0.5)])]));
  const o = group(mesh(shade(body, 0.7), MAT.solid)), eye = (k) => (state === 1 ? put(ring(0.24, Math.PI, 30), '#20163f', [k * 0.4, 0.4, 1.04], [0.19, 0.2, 0.2]) : weld(put(sph(30, 24), '#ffffff', [k * 0.4, 0.46, 0.92], [0.31, state ? 0.24 : 0.34, 0.2]), put(sph(24, 18), '#20163f', [k * 0.36, state ? 0.42 : 0.52, 1.075], [0.15, 0.16, 0.07]), put(sph(14, 10), '#ffffff', [k * 0.36 - 0.05, state ? 0.48 : 0.6, 1.14], 0.052)));
  const face = [eye(-1), eye(1)];
  if (state === 0) face.push(put(sph(36, 26), '#4a1238', [0, -0.3, 0.86], [0.62, 0.46, 0.3]), put(sph(26, 18), '#ff6f8e', [0, -0.55, 1.0], [0.38, 0.17, 0.2]), [-0.3, -0.1, 0.1, 0.3].map((x) => put(box(0.15, 0.17, 0.08, 0.04), '#ffffff', [x, 0.02 - Math.abs(x) * 0.16, 1.1])), put(ring(0.1, TAU, 50), fur[2], [0, -0.3, 1.02], [0.62, 0.46, 0.5]));
  if (state === 1) face.push(put(ring(0.16, Math.PI, 36), '#4a1238', [0, -0.16, 1.07], [0.3, 0.26, 0.3], [0, 0, Math.PI]), [-1, 1].map((k) => put(sph(26, 20), '#ff9ec4', [k * 0.72, -0.16, 0.8], [0.32, 0.27, 0.22])), [[-0.95, 1.35], [0.98, 1.5], [0.1, 1.72]].map(([x, y], i) => put(flat([[0, -0.3], [0.28, 0.04], [0.24, 0.24], [0.1, 0.26], [0, 0.14], [-0.1, 0.26], [-0.24, 0.24], [-0.28, 0.04]], 0.1, 0.04), '#ff5d8f', [x, y, 0.5], 0.8 - i * 0.14, [0, 0, x * -0.3])));
  if (state === 2) face.push(put(sph(30, 20), '#4a1238', [0, -0.3, 0.98], [0.4, 0.17, 0.16]), put(cap(0.17, 0.3), '#ff6f8e', [0.06, -0.52, 1.1], [1, 1, 0.5]), [-1, 1].map((k) => [put(box(0.42, 0.09, 0.1, 0.04), '#3a2683', [k * 0.4, 0.84, 1.0], 1, [0, 0, k * 0.34]), put(sph(22, 16), '#a7d86a', [k * 0.72, -0.12, 0.82], [0.24, 0.19, 0.16])]));
  o.add(mesh(weld(face), MAT.shiny)); o.rotation.x = 0.04; return o;
}
export function food(i, NEW) {
  const leaf = '#4bb543', M = (g) => { const o = mesh(shade(g, 0.55), MAT.shiny); return o; };
  if (i === 0) { const o = M(weld(put(lathe(round([[0.0001, -0.78], [0.3, -0.86], [0.72, -0.6], [0.94, -0.02], [0.78, 0.52], [0.36, 0.7], [0.0001, 0.5]], 5), 60), '#ee3b3b'), put(cap(0.05, 0.34), '#7a4a2a', [0.04, 0.8, 0], 1, [0, 0, -0.2]), put(sph(20, 12), leaf, [0.34, 0.88, 0], [0.32, 0.07, 0.17], [0, 0, 0.4]))); o.rotation.z = -0.1; return o; }
  if (i === 1) { const o = M(weld(put(lathe(round([[0.0001, -1.15], [0.1, -1.05], [0.3, -0.4], [0.44, 0.3], [0.38, 0.58], [0.0001, 0.62]], 5), 44), '#ff8a1f'), [-0.5, -0.1, 0.25].map((y, k) => put(ring(0.05, 1.5, 20), '#e06f0a', [0, y, 0], [0.3 + k * 0.07, 0.3 + k * 0.07, 0.3], [1.57, 0, 0.6 + k])), [-0.5, 0, 0.5].map((a) => put(sph(16, 12), leaf, [Math.sin(a) * 0.34, 0.9, 0], [0.11, 0.42, 0.09], [0, 0, -a])))); o.rotation.z = -0.55; return o; }
  if (i === 2) { const o = M(weld(put(flat([[-1, -0.42], [0.95, -0.42], [0.95, 0.12], [-1, 0.42]], 0.9, 0.06), '#ffc93c'), [[-0.55, -0.05, 0.17], [0.05, -0.2, 0.12], [0.55, -0.1, 0.16], [-0.12, 0.12, 0.09]].map(([x, y, s]) => put(sph(20, 14), '#e09b12', [x, y, 0.47], [s, s, 0.07])))); o.rotation.set(0.25, -0.35, 0.05); return o; }
  if (i === 3) { const g = NEW.donut(); g.center(); g.computeBoundingSphere(); const k = 1 / g.boundingSphere.radius; const o = M(g.clone().scale(k, k, k)); o.rotation.set(0.62, 0.1, 0.1); return o; }
  if (i === 4) { const o = M(weld(put(lathe(round([[0.0001, -0.95], [0.24, -0.8], [0.68, -0.14], [0.76, 0.3], [0.5, 0.58], [0.0001, 0.6]], 5), 54), '#f0344e'), Array.from({ length: 34 }, (_, k) => { const y = -0.68 + (k % 6) * 0.2, w = y > 0.2 ? 0.76 : 0.22 + (y + 0.8) * 0.56, a = k * 1.05 + (k % 6) * 0.5; return put(sph(8, 6), '#ffe27a', [Math.cos(a) * w, y, Math.sin(a) * w], [0.035, 0.055, 0.035]); }), Array.from({ length: 6 }, (_, k) => put(sph(14, 8), leaf, [Math.cos(k * 1.05) * 0.32, 0.64, Math.sin(k * 1.05) * 0.32], [0.3, 0.05, 0.13], [0, -k * 1.05, -0.2])), put(cap(0.045, 0.24), leaf, [0, 0.82, 0]))); o.rotation.z = 0.12; return o; }
  const o = M(weld(put(cyl(1, 1, 50), '#d9984e', [0, 0, 0], [0.94, 0.26, 0.94]), put(sph(40, 20), '#e2a65c', [0, 0.12, 0], [0.93, 0.2, 0.93]), [[-0.4, 0.3], [0.3, 0.45], [0.5, -0.15], [-0.1, -0.35], [-0.6, -0.2], [0.02, 0.06], [-0.2, 0.68], [0.25, -0.66]].map(([x, z], k) => put(sph(16, 12), k % 3 === 2 ? '#7a3f1e' : '#5a2c12', [x, 0.29 - Math.hypot(x, z) * 0.08, z], [0.13, 0.08, 0.13])))); o.rotation.set(1.0, 0, 0.1); return o;
}

// ── Привидики для гонитви лабіринтом ──
export function ghost(i) {
  const c = ['#ff8fb8', '#7ce0f5', '#ffb45c'][i], g = lathe(round([[0.0001, 1], [0.5, 0.88], [0.8, 0.42], [0.86, -0.1], [0.92, -0.72]], 6, false), 64), p = g.attributes.position; for (let k = 0; k < p.count; k++) { const x = p.getX(k), y = p.getY(k), z = p.getZ(k), a = Math.atan2(z, x), w = clamp((-y - 0.1) / 0.6); p.setXYZ(k, x * (1 + Math.cos(a * 7) * 0.06 * w), y + Math.cos(a * 7) * 0.13 * w, z * (1 + Math.cos(a * 7) * 0.06 * w)); } g.computeVertexNormals();
  const o = group(mesh(shade(weld(put(g, c), [-1, 1].map((k) => put(sph(16, 12), c, [k * 0.92, -0.05, 0.25], [0.17, 0.26, 0.17], [0, 0, k * 0.9]))), 0.6), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, side: T.DoubleSide })), mesh(weld([-1, 1].map((k) => [put(sph(24, 18), '#ffffff', [k * 0.3, 0.3, 0.68], [0.22, 0.28, 0.14]), put(sph(20, 14), '#1b2350', [k * 0.27 + 0.05, 0.28, 0.79], [0.11, 0.14, 0.06]), put(sph(16, 12), '#ff6f9a', [k * 0.52, 0.02, 0.66], [0.11, 0.07, 0.05])]), put(sph(20, 14), '#8c2a55', [0.02, -0.06, 0.8], [0.12, i === 1 ? 0.13 : 0.08, 0.05])), MAT.shiny));
  o.rotation.y = 0.35; return o;
}

// ── Фарби й пензель ──
const PAINT = ['#ef4444', '#fb923c', '#ffc93c', '#43b86a', '#3b8af2', '#9368e8', '#f77fb2', '#b07a4a'];
export function pot(i) {
  const c = PAINT[i], tin = '#dfe6f4', r = dice(i + 31);
  const drips = Array.from({ length: 9 }, (_, k) => { const a = k * TAU / 9 + r(-0.12, 0.12), L = r(0.12, 0.62), x = Math.cos(a) * 0.99, z = Math.sin(a) * 0.99; return [put(cap(0.13, L), c, [x, 0.86 - L / 2, z], [1, 1, 0.8], [0, -a + 1.5708, 0]), put(sph(16, 12), c, [x * 1.01, 0.84 - L, z * 1.01], [0.155, 0.18, 0.14], [0, -a + 1.5708, 0])]; });
  const body = mesh(shade(weld(put(lathe(round([[0.0001, -0.96], [0.86, -0.96], [0.9, -0.9], [0.98, 0.84], [1.04, 0.9], [0.98, 0.95], [0.92, 0.88], [0.9, 0.7], [0.0001, 0.7]], 2, false), 72), tin), put(ring(0.045, TAU, 60), '#b9c5dc', [0, -0.86, 0], [0.92, 0.92, 1], [1.5708, 0, 0]), [-1, 1].map((k) => put(sph(16, 12), '#a9b6d1', [k * 1.02, 0.5, 0], 0.1))), 0.7), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.25 }));
  const wet = mesh(weld(put(cyl(1, 1, 60), c, [0, 0.86, 0], [0.95, 0.08, 0.95]), put(ring(0.09, TAU, 60), c, [0, 0.9, 0], [0.97, 0.97, 1], [1.5708, 0, 0]), drips), MAT.shiny);
  const grip = mesh(put(ring(0.04, Math.PI, 40), '#8794b3', [0, 0.52, 0], [1.04, 1.12, 1], [-0.42, 0, 0]));
  const o = group(body, wet, grip); o.rotation.set(0.34, 0.3, 0); return o;
}
export function brush() {
  const hair = lathe(round([[0.0001, 0.98], [0.1, 0.84], [0.25, 0.5], [0.27, 0.2], [0.2, 0]], 2, false), 40);
  const o = group(mesh(shade(weld(put(lathe(round([[0.0001, -1.7], [0.08, -1.66], [0.15, -1.1], [0.1, -0.5], [0.17, -0.2], [0.17, 0]], 2, false), 40), '#ffb01f'), put(cyl(0.21, 0.18, 40), '#cfd8ea', [0, 0.06, 0], [1, 0.36, 1]), put(ring(0.03, TAU, 40), '#96a3c0', [0, 0.16, 0], [0.2, 0.2, 1], [1.5708, 0, 0])), 0.6), MAT.shiny), mesh(shade(put(hair, '#7a4a2b', [0, 0.2, 0]), 0.6)));
  o.rotation.set(0, 0.4, Math.PI - 0.6); return o;
}

/** Листок латаття з вирізом і квіткою: на нього стрибає герой. */
export function lily(i) {
  const c = ['#4fae3d', '#5cba46', '#3f9f49', '#63b83a', '#48a851', '#56b244'][i], cut = 0.17, out = [[0, 0]], inner = [[0, 0]];
  for (let k = 0; k <= 60; k++) { const a = cut + (k / 60) * (TAU - cut * 2) - 0.9, w = 1 + 0.018 * Math.sin(k * 1.3); out.push([Math.cos(a) * 1.3 * w, Math.sin(a) * 1.3 * w]); inner.push([Math.cos(a) * 1.13 * w, Math.sin(a) * 1.13 * w]); }
  const veins = Array.from({ length: 9 }, (_, k) => { const a = cut + 0.3 + (k / 8) * (TAU - cut * 2 - 0.6) - 0.9; return put(box(0.9, 0.02, 0.035, 0.01), '#a6e07f', [Math.cos(a) * 0.5, 0.085, -Math.sin(a) * 0.5], 1, [0, a, 0]); });
  const leaf = [put(flat(out, 0.03, 0.04), '#2f8038', [0, -0.02, 0], 1, [-1.5708, 0, 0]), put(flat(inner, 0.02, 0.02), c, [0, 0.05, 0], 1, [-1.5708, 0, 0])];
  const bloom = [], T1 = TONES[i], L1 = LIGHT[i], at0 = [0.86, 0.16, 0.42];
  for (const [n, r, up, col, tilt] of [[8, 0.25, 0, T1, 0.45], [6, 0.17, 0.08, L1, 0.9]]) for (let k = 0; k < n; k++) { const a = (k / n) * TAU; bloom.push(put(sph(14, 10), col, [at0[0] + Math.cos(a) * r, at0[1] + 0.1 + up, at0[2] - Math.sin(a) * r], [0.2, 0.065, 0.11], [0, a, tilt])); }
  bloom.push(put(sph(14, 10), '#ffd23f', [at0[0], at0[1] + 0.2, at0[2]], 0.11));
  const o = group(mesh(shade(weld(leaf, veins), 0.35), gloss), mesh(shade(weld(bloom), 0.4), MAT.shiny)); o.rotation.x = 0.28; return o;
}

/** Щит із кошиком. Сітка справжня: навскісні мотузки між двома обручами. */
export function hoop(i) {
  const c = TONES[i], R = 0.52, r = 0.33, y = -0.32, z = 0.66, net = [], n = 12;
  for (let k = 0; k < n; k++) for (const d of [1, -1]) {
    let prev = null; for (let s = 0; s <= 6; s++) { const t = s / 6, a = (k / n) * TAU + d * t * 0.75, q = lerp3(R, r, t), p = new T.Vector3(Math.cos(a) * q, y - t * 0.72, z + Math.sin(a) * q); if (prev) net.push(rope(prev, p, 0.014)); prev = p; }
  }
  const board = [put(box(2.3, 1.55, 0.1, 0.06), '#ffffff', [0, 0.42, 0]), put(box(2.42, 1.67, 0.06, 0.06), c, [0, 0.42, -0.04]), ...[[0, 0.62, 0.92, 0.07], [0, -0.04, 0.92, 0.07], [-0.43, 0.29, 0.07, 0.7], [0.43, 0.29, 0.07, 0.7]].map(([x, yy, w, h]) => put(box(w, h, 0.03, 0.01), c, [x, yy, 0.06])), put(box(0.3, 0.22, 0.2, 0.04), '#ff7a2f', [0, y, 0.12])];
  const o = group(mesh(shade(weld(board), 0.45), gloss), mesh(put(ring(0.075, TAU, 60), '#ff6a1f', [0, y, z], [R, R, R], [1.5708, 0, 0]), MAT.shiny), mesh(weld(net), MAT.solid)); o.rotation.x = 0.12; o.rotation.y = -0.14; return o;
}
const lerp3 = (a, b, t) => a + (b - a) * t;
function rope(a, b, r) { const m = new T.Vector3().addVectors(a, b).multiplyScalar(0.5), d = new T.Vector3().subVectors(b, a), g = new T.CylinderGeometry(r, r, d.length(), 6); g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize())); return put(g, '#ffffff', [m.x, m.y, m.z]); }

/** Баскетбольний м’яч: чорні шви прорізані просто в кольорі. */
export function basket() {
  const c = new T.Color('#f07a22'), k = new T.Color('#2a1a14'), n = new T.Vector3();
  const g = sph(200, 150).clone(), p = g.attributes.position, col = new Float32Array(p.count * 3), q = new T.Color();
  for (let i = 0; i < p.count; i++) { n.fromBufferAttribute(p, i).normalize(); const seam = Math.min(Math.abs(n.x), Math.abs(n.y), Math.abs(Math.hypot(n.x - 1.18, n.y) - 0.86), Math.abs(Math.hypot(n.x + 1.18, n.y) - 0.86)), t = 1 - ease(clamp((seam - 0.018) / 0.022)); q.copy(c).lerp(k, t); col.set([q.r, q.g, q.b], i * 3); const s = 1 - 0.018 * t + 0.004 * Math.sin(n.x * 90) * Math.sin(n.y * 90) * Math.sin(n.z * 90); p.setXYZ(i, n.x * s, n.y * s, n.z * s); }
  g.setAttribute('color', new T.BufferAttribute(col, 3)); g.deleteAttribute('uv'); g.computeVertexNormals(); const o = mesh(g, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 })); o.rotation.set(0.4, 0.55, 0.3); return o;
}

/** Кегля з кольоровими смужками й куля для боулінгу. */
export function pin(i) {
  const pts = round([[0.0001, -1.3], [0.3, -1.3], [0.34, -1.2], [0.5, -0.55], [0.46, -0.05], [0.24, 0.42], [0.2, 0.66], [0.31, 0.95], [0.24, 1.2], [0.0001, 1.28]], 3, false), c = new T.Color(TONES[i]), w = new T.Color('#fffdf6'), q = new T.Color();
  const g = lathe(pts, 64), p = g.attributes.position, col = new Float32Array(p.count * 3);
  for (let k = 0; k < p.count; k++) { const y = p.getY(k); q.copy(w).lerp(c, Math.max(soft(0.055 - Math.abs(y - 0.6), -0.01, 0.01), soft(0.055 - Math.abs(y - 0.38), -0.01, 0.01), soft(0.13 - Math.abs(y + 0.62), -0.01, 0.01))); col.set([q.r, q.g, q.b], k * 3); }
  g.setAttribute('color', new T.BufferAttribute(col, 3)); g.deleteAttribute('uv'); return mesh(shade(g, 0.35), gloss);
}
export function bowl() {
  const o = mesh(paintBall(), gloss); const holes = [[-0.2, 0.42], [0.12, 0.5], [-0.02, 0.1]].map(([x, y]) => put(cyl(1, 1, 28), '#150f38', [x, y, Math.sqrt(1 - x * x - y * y) - 0.015], [0.12, 0.05, 0.12], [1.5708 - y * 0.9, 0, x * -0.9])); o.add(mesh(weld(holes), MAT.solid)); return o;
}
function paintBall() { const g = sph(120, 90).clone(), p = g.attributes.position, col = new Float32Array(p.count * 3), a = new T.Color('#4a2bd0'), b = new T.Color('#ff5fb0'), q = new T.Color(); for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), t = 0.5 + 0.5 * Math.sin(x * 5 + Math.sin(y * 4 + z * 3) * 1.7); q.copy(a).lerp(b, ease(clamp((t - 0.45) / 0.45)) * 0.8); col.set([q.r, q.g, q.b], i * 3); } g.setAttribute('color', new T.BufferAttribute(col, 3)); g.deleteAttribute('uv'); return g; }

/** Циркова гармата: дуло дивиться вгору, браузер повертає його на ціль. Лафет окремо, щоб не крутився разом із дулом. */
export function barrel() {
  const fine = (l) => l.flatMap(([x, y], k) => { const m = l[k + 1]; if (!m) return [[x, y]]; const n = Math.max(1, Math.ceil(Math.hypot(m[0] - x, m[1] - y) / 0.02)); return Array.from({ length: n }, (_, j) => [x + (m[0] - x) * j / n, y + (m[1] - y) * j / n]); });
  const body = lathe(fine(round([[0.0001, -1.12], [0.34, -1.08], [0.6, -0.78], [0.62, -0.3], [0.55, 0.5], [0.58, 1.16], [0.72, 1.24], [0.72, 1.46], [0.56, 1.48], [0.5, 1.2], [0.0001, 1.1]], 2, false)), 96);
  const p = body.attributes.position, col = new Float32Array(p.count * 3), a = new T.Color('#e5383b'), b = new T.Color('#fff4dc'), y1 = new T.Color('#ffc93c'), q = new T.Color(), k0 = new T.Color('#2a1530');
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = Math.hypot(x, z); q.copy(a).lerp(b, soft(Math.sin(y * 8.4 + 0.5), 0.02, 0.12)); if (y > 1.1 && r > 0.53) q.copy(y1); if (y > 1.02 && r <= 0.53) q.copy(k0); col.set([q.r, q.g, q.b], i * 3); }
  body.setAttribute('color', new T.BufferAttribute(col, 3)); body.deleteAttribute('uv');
  const o = group(mesh(shade(body, 0.4), gloss), mesh(weld(put(ring(0.12, TAU, 40), '#ffc93c', [0, -0.5, 0], [0.62, 0.62, 0.62], [1.5708, 0, 0]), put(star(0.24, 0.08), '#ffc93c', [0, 0.35, 0.56])), MAT.shiny)); o.rotation.x = 0.22; return o;
}
export function mount() {
  const parts = [put(ring(0.15, TAU, 64), '#2f6fe0', [0, 0, 0], [0.86, 0.86, 1]), put(ring(0.05, TAU, 64), '#ffc93c', [0, 0, 0.12], [0.86, 0.86, 1]), put(cyl(1, 1, 36), '#ffc93c', [0, 0, 0.06], [0.24, 0.3, 0.24], [1.5708, 0, 0]), put(sph(20, 14), '#e5383b', [0, 0, 0.2], [0.13, 0.13, 0.09])];
  for (let k = 0; k < 8; k++) parts.push(put(cap(0.055, 0.62), '#fff4dc', [Math.cos(k / 8 * TAU) * 0.48, Math.sin(k / 8 * TAU) * 0.48, 0.03], 1, [0, 0, k / 8 * TAU - 1.5708]));
  const o = mesh(shade(weld(parts), 0.4), gloss); o.rotation.y = -0.2; return o;
}
/** Цирковий обруч у смужку, крізь який пролітає герой. */
export function circus(i) {
  const c = TONES[i], parts = []; for (let k = 0; k < 16; k++) parts.push(put(ring(0.13, TAU / 16, 5), k % 2 ? '#ffffff' : c, [0, 0, 0], 1, [0, 0, (k / 16) * TAU]));
  const lamps = Array.from({ length: 16 }, (_, k) => put(sph(12, 9), '#fff2a0', [Math.cos((k + 0.5) / 16 * TAU) * 1.0, Math.sin((k + 0.5) / 16 * TAU) * 1.0, 0.14], 0.05));
  const bow = [put(star(0.27, 0.1), '#ffc93c', [0, 1.1, 0.08])]; const o = group(mesh(shade(weld(parts), 0.4), gloss), mesh(weld(lamps), MAT.lamp), mesh(weld(bow), MAT.shiny)); o.rotation.y = -0.32; return o;
}

// ── Дощ відповідей, тир ──
/** Парашут: клини двох кольорів, хвилястий край і мотузки, що сходяться над карткою. */
export function chute(i) {
  const c = new T.Color(TONES[i]), l = new T.Color(LIGHT[i]), q = new T.Color(), N = 10, g = new T.SphereGeometry(1.3, 120, 48, 0, TAU, 0, 1.45), p = g.attributes.position, col = new Float32Array(p.count * 3);
  for (let k = 0; k < p.count; k++) { const x = p.getX(k), y = p.getY(k), z = p.getZ(k), a = Math.atan2(z, x), low = clamp(1 - y / 1.3), rib = Math.abs(Math.sin(a * N / 2)); q.copy(Math.floor(((a + Math.PI) / TAU) * N) % 2 ? c : l); col.set([q.r, q.g, q.b], k * 3); const s = 1 + 0.07 * (rib - 0.6) * low; p.setXYZ(k, x * s, y * 0.86 + 0.1 * rib * low * low, z * s); }
  g.setAttribute('color', new T.BufferAttribute(col, 3)); g.deleteAttribute('uv'); g.computeVertexNormals();
  const dome = mesh(g, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, side: T.DoubleSide })), lines = [];
  for (let k = 0; k < N; k++) { const a = (k / N) * TAU, e = new T.Vector3(Math.cos(a) * 1.24, 0.14, Math.sin(a) * 1.24); lines.push(rope(e, new T.Vector3(Math.cos(a) * 0.42, -1.25, Math.sin(a) * 0.1), 0.016)); }
  const o = group(dome, mesh(weld(lines), MAT.solid), mesh(put(sph(18, 12), TONES[i], [0, 1.14, 0], [0.13, 0.09, 0.13]), MAT.shiny)); o.rotation.x = -0.1; o.rotation.y = 0.16; return o;
}
/** Плетений кошик: лозини навхрест, товстий обідок і стрічка. */
export function wicker() {
  const parts = [], R = (y) => 0.98 + y * 0.24, rows = 9, n = 44;
  for (let r = 0; r < rows; r++) { const y = -0.62 + r * 0.145, q = R(y); for (let k = 0; k < n; k++) { const a = (k / n) * TAU, out = (k + r) % 2 ? 0.04 : -0.02; parts.push(put(cap(0.074, 0.1), (k + r) % 2 ? '#e2a75a' : '#c98a3f', [Math.cos(a) * (q + out), y, Math.sin(a) * (q + out)], 1, [0, -a, 1.5708], )); } }
  for (let k = 0; k < n; k++) { const a = (k / n) * TAU; parts.push(put(cap(0.1, 0.12), k % 2 ? '#d99a4a' : '#f0bf72', [Math.cos(a) * 1.18, 0.7, Math.sin(a) * 1.18], 1, [0.55, -a, 1.0])); }
  const inside = put(cyl(1, 0.84, 48), '#7a4d22', [0, 0, 0], [0.98, 1.36, 0.98]), band = [put(ring(0.09, TAU, 80), '#e5383b', [0, 0.02, 0], [1.05, 1.05, 1.6], [1.5708, 0, 0]), ...[-1, 1].map((k) => put(sph(20, 14), '#e5383b', [k * 0.17, 0.04, 1.14], [0.19, 0.13, 0.09], [0, 0, k * 0.4])), put(sph(16, 12), '#ff6b6e', [0, 0.02, 1.2], 0.085)];
  const o = group(mesh(shade(weld(parts, inside), 0.55), MAT.solid), mesh(weld(band), MAT.shiny)); o.scale.y = 0.92; o.rotation.x = 0.2; return o;
}
/** Качечка з тиру: дивиться праворуч. */
export function duck(i) {
  const c = TONES[i], l = LIGHT[i], body = sph(80, 60).clone(), p = body.attributes.position; for (let k = 0; k < p.count; k++) { const x = p.getX(k), y = p.getY(k), z = p.getZ(k), t = clamp((-x - 0.35) / 0.65); p.setXYZ(k, x * 1.12, y * 0.68 * (1 - t * 0.35) + t * t * 0.5, z * 0.72 * (1 - t * 0.5)); } body.computeVertexNormals();
  const eye = [-1, 1].map((k) => [put(sph(20, 14), '#ffffff', [0.8, 0.98, k * 0.36], [0.13, 0.17, 0.09]), put(sph(16, 12), '#1b2350', [0.85, 0.97, k * 0.41], [0.075, 0.105, 0.06]), put(sph(10, 8), '#ffffff', [0.88, 1.02, k * 0.455], 0.03)]);
  const wing = [-1, 1].map((k) => [put(sph(30, 20), l, [-0.16, 0.06, k * 0.66], [0.52, 0.32, 0.14], [0, k * 0.12, 0.22]), put(sph(24, 16), c, [-0.24, 0.1, k * 0.76], [0.32, 0.19, 0.09], [0, k * 0.12, 0.22])]);
  const o = group(mesh(shade(weld(put(body, c), put(sph(60, 44), c, [0.58, 0.88, 0], 0.53), put(sph(24, 16), l, [0.46, -0.2, 0], [0.62, 0.42, 0.6]), wing, put(cap(0.07, 0.16), c, [0.44, 1.42, 0], 1, [0, 0, 0.5]), put(cap(0.055, 0.12), c, [0.6, 1.44, 0], 1, [0, 0, 0.05])), 0.5), gloss), mesh(weld(put(sph(30, 18), '#ff9a1f', [1.16, 0.84, 0], [0.3, 0.09, 0.23]), put(sph(30, 18), '#f57c00', [1.1, 0.76, 0], [0.24, 0.07, 0.18]), eye, [-1, 1].map((k) => put(sph(14, 10), '#ff8fb0', [0.72, 0.76, k * 0.45], [0.11, 0.075, 0.05]))), MAT.shiny)); o.rotation.y = -0.5; return o;
}
/** Рогатка, що дивиться вгору. */
export function sling() {
  const wood = '#b8743a', arm = (k) => { const pts = round([[0, -0.3], [k * 0.12, -0.02], [k * 0.5, 0.2], [k * 0.64, 0.6], [k * 0.64, 0.98]], 4, false), g = pts.slice(1).map((v, n) => { const w = pts[n], d = Math.hypot(v[0] - w[0], v[1] - w[1]); return put(cap(0.15, d), wood, [(v[0] + w[0]) / 2, (v[1] + w[1]) / 2, 0], 1, [0, 0, Math.atan2(v[1] - w[1], v[0] - w[0]) - 1.5708]); }); return [g, put(sph(20, 14), '#d08f50', [k * 0.64, 1, 0], 0.17), put(ring(0.055, TAU, 24), '#e5383b', [k * 0.64, 0.8, 0], [0.17, 0.17, 1], [1.5708, 0, 0])]; };
  const band = [-1, 1].map((k) => rope(new T.Vector3(k * 0.64, 0.8, 0.14), new T.Vector3(k * 0.16, 0.24, 0.5), 0.035)).map((g) => { const a = g.attributes.color; for (let i = 0; i < a.count; i++) a.setXYZ(i, 0.75, 0.04, 0.06); return g; });
  return group(mesh(shade(weld(arm(-1), arm(1), put(cap(0.17, 0.95), wood, [0, -0.62, 0]), put(cap(0.2, 0.42), '#2f6fe0', [0, -0.78, 0]), [0, 1, 2].map((k) => put(ring(0.025, TAU, 30), '#7fb0ff', [0, -0.6 - k * 0.18, 0], [0.205, 0.205, 1], [1.5708, 0, 0]))), 0.45), MAT.shiny), mesh(weld(band, put(sph(20, 12), '#7a3b1c', [0, 0.22, 0.52], [0.2, 0.13, 0.06])), MAT.solid));
}
/** Змійка для мініатюри. */
export function snake() {
  const parts = [], N = 34, way = (t) => [-1.15 + t * 2.1, 0.42 * Math.sin(t * 9.2) - 0.25 + t * 0.35]; for (let k = 0; k < N; k++) { const t = k / (N - 1), [x, y] = way(t), r = 0.13 + 0.2 * Math.min(1, t * 2.4); parts.push(put(sph(26, 18), k % 6 < 3 ? '#37b653' : '#a7e36a', [x, y, 0], r)); }
  const [x, y] = way(1), eyes = [-1, 1].map((k) => [put(sph(20, 14), '#ffffff', [x + k * 0.19 + 0.04, y + 0.36, 0.34], [0.17, 0.2, 0.14]), put(sph(16, 12), '#1b2350', [x + k * 0.17 + 0.07, y + 0.36, 0.45], [0.085, 0.115, 0.06]), put(sph(14, 10), '#ff8fb0', [x + k * 0.3, y + 0.05, 0.38], [0.09, 0.06, 0.04])]);
  return group(mesh(shade(weld(parts, put(sph(50, 36), '#37b653', [x, y + 0.12, 0.05], [0.5, 0.46, 0.44])), 0.45), gloss), mesh(weld(eyes, put(box(0.05, 0.26, 0.03, 0.01), '#e5383b', [x + 0.08, y - 0.34, 0.36], 1, [0.3, 0, 0.1])), MAT.shiny));
}
/** Картка, розрізана навпіл: мініатюра гри «Розріж». */
export function halves() {
  const half = (k) => { const pts = k < 0 ? [[-1, -0.72], [0.12, -0.72], [-0.3, 0.72], [-1, 0.72]] : [[0.12, -0.72], [1, -0.72], [1, 0.72], [-0.3, 0.72]], g = group(mesh(shade(weld(put(flat(pts, 0.16, 0.05), '#2f7ff0', [0, 0, -0.06], [1.08, 1.1, 1]), put(flat(pts, 0.16, 0.04), '#ffffff', [0, 0, 0.06], [0.9, 0.88, 1])), 0.4), gloss)); g.position.x = k * 0.2; g.position.y = k * 0.13; g.rotation.z = k * -0.12; return g; };
  const o = group(half(-1), half(1), mesh(put(cap(0.035, 2.4), '#fff3a8', [-0.09, 0, 0.3], 1, [0, 0, 0.29]), MAT.lamp)); o.rotation.y = -0.25; return o;
}
