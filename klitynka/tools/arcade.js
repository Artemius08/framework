// Моделі для аркадних режимів: кульки, рибки, літак, тарілка, нірки. Їх лише фотографує tools/sprites.mjs, у браузер іде готова картинка.
import { T, TAU, put, weld, sph, cyl, cone, ring, box, flat, lathe, star, shade, mesh, group, at, puff, MAT, dice, ease, clamp } from '/js/world/kit.js';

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

const SOIL = { meadow: ['#7a4c2a', '#62c945', '#3f9e33'], winter: ['#a9c9e8', '#ffffff', '#e3f0ff'], space: ['#4a309c', '#9d7bff', '#b79dff'], sea: ['#d1a55c', '#ffe3a6', '#ffeec6'], autumn: ['#8f5224', '#f3aa3e', '#e5862a'], rainbow: ['#e59acb', '#ffffff', '#ffe3f3'] };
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
