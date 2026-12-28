/* 3D-світ: усі будівлі, техніка й тварини складені з примітивів у коді, без зовнішніх моделей. */
(function () {
'use strict';
const T = THREE, { HOUSES, SEASONS } = Sim;
let seed = 7; const R = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const rr = (a, b) => a + R() * (b - a);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- Конструктор геометрії: багато деталей — один mesh ---------- */
const _m = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler(), _c = new T.Color();
class Kit {
  constructor() { this.p = []; this.n = []; this.c = []; this.w = []; this.wn = []; this.extra = []; this.dy = 0; }
  add(g, x, y, z, col, rx = 0, ry = 0, rz = 0, glow) {
    if (g.index) g = g.toNonIndexed();
    _m.compose(new T.Vector3(x, y + this.dy, z), _q.setFromEuler(_e.set(rx, ry, rz)), new T.Vector3(1, 1, 1));
    g.applyMatrix4(_m);
    const P = g.attributes.position.array, N = g.attributes.normal.array;
    if (glow) { for (const v of P) this.w.push(v); for (const v of N) this.wn.push(v); }
    else { _c.set(col); for (let i = 0; i < P.length; i++) { this.p.push(P[i]); this.n.push(N[i]); } for (let i = 0; i < P.length; i += 3) this.c.push(_c.r, _c.g, _c.b); }
    return this;
  }
  box(w, h, d, x, y, z, col, ry = 0) { return this.add(new T.BoxGeometry(w, h, d), x, y + h / 2, z, col, 0, ry); }
  cyl(r1, r2, h, x, y, z, col, s = 18) { return this.add(new T.CylinderGeometry(r1, r2, h, s), x, y + h / 2, z, col); }
  rod(x1, y1, z1, x2, y2, z2, r, col) {
    const a = new T.Vector3(x1, y1, z1), b = new T.Vector3(x2, y2, z2), d = b.clone().sub(a), L = d.length();
    const e = new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()));
    return this.add(new T.CylinderGeometry(r, r, L, 6), (x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2, col, e.x, e.y, e.z);
  }
  ball(r, x, y, z, col, s = 12) { return this.add(new T.SphereGeometry(r, s, s * .7 | 0), x, y, z, col); }
  win(w, h, d, x, y, z) { return this.add(new T.BoxGeometry(w, h, d), x, y + h / 2, z, 0, 0, 0, 0, true); }
  /* двосхилий дах уздовж осі x */
  roof(w, h, d, x, y, z, col, rib) {
    const a = Math.atan2(h, d / 2), L = Math.hypot(h, d / 2) + .35;
    for (const s of [1, -1]) {
      this.add(new T.BoxGeometry(w, .16, L), x, y + h / 2, z + s * d / 4, col, s * a);
      if (rib) for (let i = -w / 2 + .3; i < w / 2; i += .62) this.add(new T.BoxGeometry(.09, .1, L), x + i, y + h / 2 + .1, z + s * d / 4, rib, s * a);
    }
    this.box(w, .16, .5, x, y + h, z, rib || col);
    const sh = new T.Shape([new T.Vector2(-d / 2 + .2, 0), new T.Vector2(d / 2 - .2, 0), new T.Vector2(0, h)]);
    for (const s of [1, -1]) this.add(new T.ShapeGeometry(sh), x + s * (w / 2 - .35), y, z, '#d9d3c2', 0, s * Math.PI / 2);
    return this;
  }
  fence(x1, z1, x2, z2, col = '#e9e6da') {
    const L = Math.hypot(x2 - x1, z2 - z1), n = Math.round(L / 1.6), a = Math.atan2(-(z2 - z1), x2 - x1);
    for (let i = 0; i <= n; i++) this.box(.13, 1, .13, x1 + (x2 - x1) * i / n, 0, z1 + (z2 - z1) * i / n, col);
    for (const h of [.35, .75]) this.box(L, .09, .06, (x1 + x2) / 2, h, (z1 + z2) / 2, col, a);
    return this;
  }
  silo(x, z, r, h, y = 0) {
    this.cyl(r * 1.08, r * 1.12, .3, x, y, z, '#a9a99f');
    for (let i = 0, n = Math.round(h / .55); i < n; i++) this.cyl(r + (i % 2) * .05, r + (i % 2) * .05, h / n, x, y + .3 + i * h / n, z, i % 2 ? '#d2d9dd' : '#b4bec5', 22);
    this.cyl(.18, r * 1.1, r * .55, x, y + .3 + h, z, '#dfe5e8', 22).cyl(.22, .22, .35, x, y + .3 + h + r * .5, z, '#8e989f', 8);
    for (const s of [-.16, .16]) this.box(.06, h, .06, x + r * .74 + s * .7, y + .3, z + r * .74 - s * .7, '#76828a');
    return this;
  }
  /* невеликий бункер на ніжках */
  bin(x, z, r = .8, h = 2.4) {
    for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) this.box(.1, 1.3, .1, x + a * r * .65, 0, z + b * r * .65, '#7c878e');
    return this.cyl(r, .22, .9, x, .6, z, '#b7c0c6').cyl(r, r, h, x, 1.5, z, '#d3dade').cyl(r * 1.02, r * 1.02, .12, x, 1.5 + h / 2, z, '#9da8af').cyl(.12, r * 1.05, .5, x, 1.5 + h, z, '#e4e9eb');
  }
  sign(text, w, h, x, y, z, face, o = {}) {
    const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshLambertMaterial({ map: label(text, w / h, o), transparent: true }));
    m.position.set(x, y + this.dy, z); if (face === 'x') m.rotation.y = Math.PI / 2; this.extra.push(m); return this;
  }
  solar(x, y, z, w, d) {
    this.box(w, .1, d, x, y, z, '#1c4f9c'); this.box(w + .12, .06, d + .12, x, y - .03, z, '#cfd8e2');
    for (let i = 1; i < w; i++) this.box(.05, .04, d, x - w / 2 + i, y + .09, z, '#8db4e8');
    for (let i = 1; i < d; i++) this.box(w, .04, .05, x, y + .09, z - d / 2 + i, '#8db4e8');
    return this;
  }
  windows(axis, from, to, step, w, h, x, y, z) { for (let i = from; i <= to + 1e-6; i += step) axis === 'x' ? this.win(w, h, .1, x + i, y, z) : this.win(.1, h, w, x, y, z + i); return this; }
  mesh() {
    const g = new T.BufferGeometry(), G = new T.Group();
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3));
    const m = new T.Mesh(g, MAT.solid); m.castShadow = m.receiveShadow = true; G.add(m);
    if (this.w.length) {
      const k = new T.BufferGeometry(); k.setAttribute('position', new T.Float32BufferAttribute(this.w, 3)); k.setAttribute('normal', new T.Float32BufferAttribute(this.wn, 3));
      G.add(new T.Mesh(k, MAT.glow));
    }
    if (this.extra.length) G.add(...this.extra); return G;
  }
  geo() { return this.mesh().children[0].geometry; }
}
const MAT = {
  solid: new T.MeshLambertMaterial({ vertexColors: true }),
  glow: new T.MeshLambertMaterial({ color: '#4f7fa3', emissive: '#ffc766', emissiveIntensity: 0 })
};

function henPath(g, x, y, s, body, comb = '#e23b2e') {
  g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = body;
  g.beginPath(); g.moveTo(-46, -26); g.quadraticCurveTo(-30, -4, -8, -6); g.quadraticCurveTo(6, -14, 8, -36); g.quadraticCurveTo(12, -56, 28, -52); g.quadraticCurveTo(44, -46, 40, -26);
  g.quadraticCurveTo(48, 30, 4, 38); g.quadraticCurveTo(-40, 38, -46, -26); g.fill();
  g.strokeStyle = '#f0a429'; g.lineWidth = 5; g.beginPath(); g.moveTo(-4, 36); g.lineTo(-6, 56); g.lineTo(6, 58); g.moveTo(12, 34); g.lineTo(12, 56); g.lineTo(24, 58); g.stroke();
  g.fillStyle = '#f0a429'; g.beginPath(); g.moveTo(40, -44); g.lineTo(58, -36); g.lineTo(40, -30); g.fill();
  g.fillStyle = comb; for (const [a, b] of [[14, -56], [24, -60], [34, -56]]) { g.beginPath(); g.arc(a, b, 7, 0, 7); g.fill(); } g.beginPath(); g.ellipse(41, -22, 5, 9, 0, 0, 7); g.fill();
  g.fillStyle = '#1b2733'; g.beginPath(); g.arc(30, -42, 3.4, 0, 7); g.fill(); g.restore();
}
const texCache = {};
function label(text, ar, o) {
  const key = text + ar.toFixed(2) + JSON.stringify(o); if (texCache[key]) return texCache[key];
  const c = document.createElement('canvas'); c.height = 128; c.width = Math.round(128 * ar); const g = c.getContext('2d');
  if (o.bg) { g.fillStyle = o.bg; g.fillRect(0, 0, c.width, 128); }
  let x = c.width / 2, room = c.width * .92;
  if (o.hen) { henPath(g, text ? 64 : c.width / 2, 68, text ? .9 : .95, o.hen); if (text) { x += 56; room -= 116; } }
  if (o.leaf) { g.fillStyle = o.color; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(c.width / 2, 116); g.quadraticCurveTo(c.width / 2 + s * 74, 80, c.width / 2 + s * 40, 16); g.quadraticCurveTo(c.width / 2 - s * 4, 50, c.width / 2, 116); g.fill(); } }
  if (o.cross) { g.fillStyle = '#e03131'; g.fillRect(c.width / 2 - 18, 14, 36, 100); g.fillRect(c.width / 2 - 50, 46, 100, 36); }
  g.fillStyle = o.color || '#1d3557'; g.textAlign = 'center'; g.textBaseline = 'middle';
  let s = o.size || 92; const F = () => g.font = `900 ${s}px "Exo 2", "Arial Narrow", Arial, sans-serif`; F();
  while (text && g.measureText(text).width > room) { s -= 3; F(); }
  g.fillText(text, x, 70);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return texCache[key] = t;
}

/* ---------- Розміщення ---------- */
const POS = {
  field: { x: -60, z: 15, w: 25, d: 56, h: 2, lx: 4, lz: -8 }, elev: { x: -30, z: -30, w: 25, d: 24, h: 16 }, mill: { x: 0, z: -60, w: 25, d: 24, h: 14 },
  parent: { x: -30, z: 0, w: 25, d: 24, h: 6 }, pump: { x: 0, z: -30, w: 24, d: 24, h: 6 }, hatch: { x: -30, z: 30, w: 24, d: 24, h: 8 },
  h1: { x: 0, z: -6.6, w: 25, d: 10.5, h: 6, lx: -7 }, h2: { x: 0, z: 6.6, w: 25, d: 10.5, h: 6, lx: 7 },
  h3: { x: 30, z: -36.6, w: 25, d: 10.5, h: 6, lx: -7 }, h4: { x: 30, z: -23.4, w: 25, d: 10.5, h: 6, lx: 7 },
  kill: { x: 0, z: 30, w: 25, d: 24, h: 9 }, store: { x: 30, z: 0, w: 25, d: 24, h: 8 },
  vet: { x: 0, z: 60, w: 24, d: 22, h: 6 }, fuel: { x: 60, z: 0, w: 24, d: 24, h: 6 }, lab: { x: -30, z: 60, w: 24, d: 22, h: 7, lx: 5, lz: 6 }, gate: { x: 22, z: 55, w: 8, d: 7, h: 5 }
};
const pad = (k, w, d, c = '#8f9390') => k.box(w, .14, d, 0, 0, 0, '#c3c4bb').box(w - .7, .16, d - .7, 0, 0, 0, c);

const MAKE = {
  house(k, l) {
    k.box(25, .1, 10.6, 0, 0, 0, '#c2a26c');
    k.box(20, 2.9, 6.4, -.8, .1, 0, '#e8e1cd').box(20.1, .6, 6.5, -.8, .1, 0, '#9b958a').roof(21, 1.9, 7.4, -.8, 3, 0, '#a5b0ba', '#8895a1');
    for (let i = -9; i <= 7.5; i += 2.05) k.win(1, .8, .1, i, 1.6, 3.24).box(1.2, .1, .12, i, 1.48, 3.26, '#fff');
    k.box(.12, 2.1, 1.9, 9.25, .1, 0, '#3e5a7c').box(.14, .1, 2.1, 9.26, 2.2, 0, '#fff');
    for (const z of [-2, 2]) k.add(new T.CylinderGeometry(.62, .62, .2, 14), 9.3, 1.8, z, '#5a6670', 0, 0, Math.PI / 2).add(new T.CylinderGeometry(.44, .44, .24, 8), 9.32, 1.8, z, '#27313a', 0, 0, Math.PI / 2);
    for (let i = -7; i < 8; i += 4.5) k.cyl(.35, .35, .7, i, 4.75, 0, '#dfe4e7', 10).cyl(.1, .5, .3, i, 5.45, 0, '#8b97a1', 10);
    for (let i = 0; i < Math.min(l, 4); i++) k.bin(11.2, -3.9 + i * 2.1, .85, 1.7 + (l > 4 ? .8 : 0));
    k.fence(-12.3, 5.1, 9.6, 5.1).fence(-12.3, -5.1, -12.3, 5.1);
  },
  parent(k, l) {
    k.box(25, .1, 24, 0, 0, 0, '#a9bf62').box(22, .12, 11, 0, 0, 5, '#c4a56a');
    k.box(18, 3, 6.6, -1, .1, -5, '#efe4cb').box(18.1, .7, 6.7, -1, .1, -5, '#a5694b').roof(19.2, 2.4, 7.8, -1, 3.1, -5, '#c9502f', '#b04325');
    for (let i = -9; i <= 7.4; i += 2.3) k.win(1.1, 1, .1, i, 1.5, -1.66).box(1.3, .12, .14, i, 1.38, -1.62, '#fff').box(.8, .06, 1.5, i + 1.1, .5, -1, '#8a6a43');
    k.box(.1, 2.2, 1.8, 8.05, .1, -5, '#7b4a2f').bin(10.6, -6.5, 1.2, 3); if (l > 2) k.bin(10.6, -3.2, 1.2, 3);
    if (l > 1) k.box(5, 1.6, 3.4, -8, .1, 6, '#e8d9b8').roof(5.8, 1.2, 4.2, -8, 1.7, 6, '#c9502f', '#b04325');
    if (l > 3) k.box(5, 1.6, 3.4, 5, .1, 7, '#e8d9b8').roof(5.8, 1.2, 4.2, 5, 1.7, 7, '#c9502f', '#b04325');
    for (const x of [-3, 1]) k.box(2.6, .3, .5, x, .2, 4, '#7b6040').box(2.4, .1, .3, x, .45, 4, '#e8bb52');
    k.fence(-12, 11.6, 12, 11.6).fence(12, -11.6, 12, 11.6).fence(-12, -11.6, -12, 11.6).fence(-12, -11.6, 12, -11.6);
  },
  elev(k, l) {
    pad(k, 25, 24);
    k.box(4.4, 14, 4.4, -7.5, .1, -5, '#d8cdb3').box(5, 2.2, 5, -7.5, 14.1, -5, '#c9bda1').box(5.3, .3, 5.3, -7.5, 16.3, -5, '#8f8a7e');
    for (let y = 3; y < 14; y += 2.6) k.win(1.1, 1.3, .1, -8.3, y, -2.78).win(.1, 1.3, 1.1, -5.28, y, -5.6);
    k.win(3.6, .9, .1, -7.5, 14.8, -2.48).win(.1, .9, 3.6, -4.98, 14.8, -5);
    k.sign('', 2.6, 2.6, -5.24, 11.8, -4.2, 'x', { hen: '#fff' });
    k.box(8, 4, 6, -7, .1, 3, '#ded5be').box(8.4, .35, 6.4, -7, 4.1, 3, '#9a958a').windows('x', -2.5, 2.5, 2.5, 1.3, 1.1, -7, 2, 6.05).box(.1, 2.8, 2.4, -2.96, .1, 3.4, '#46637f');
    const spots = [[1.2, -7.6], [7.8, -7.6], [1.2, -1], [7.8, -1], [1.2, 5.6], [7.8, 5.6]], n = l + 1;
    spots.slice(0, n).forEach(([x, z]) => k.silo(x, z, 2.7, 7.4));
    const rows = Math.ceil(n / 2);
    for (const x of [1.2, 7.8]) k.box(.8, .5, 7 + rows * 5.4, x, 9.9, -12 + (7 + rows * 5.4) / 2 + .8, '#8d99a3');
    k.box(14.5, .6, .9, .6, 10.3, -7.6, '#7e8b96').rod(-6, 13.6, -5, 1, 10.6, -7.6, .3, '#aab4bb');
    for (const x of [-2.2, 10.9]) for (let y = 0; y < 10; y += 2.5) k.box(.14, 2.5, .14, x, y, -7.2, '#8d99a3').box(.14, 2.5, .14, x, y, -8, '#8d99a3').rod(x, y, -7.2, x, y + 2.5, -8, .05, '#8d99a3');
  },
  mill(k, l) {
    pad(k, 25, 24);
    k.box(8, 10.5, 8, -2, .1, 0, '#e7e1d1').box(8.4, .4, 8.4, -2, 10.6, 0, '#a7a297').box(2.6, 1.6, 2.6, -3, 11, -1, '#c4beb0').box(1.6, 1, 1.6, 0, 11, 1.4, '#9ea6ab');
    for (let y = 2; y < 10; y += 2.6) k.windows('x', -2.6, 2.6, 2.6, 1.1, 1.1, -2, y, 4.05);
    k.sign('', 3.4, 3.4, 2.06, 7.6, .2, 'x', { leaf: 1, color: '#3f9a3a' }).sign('КОРМ', 5, 1.6, 2.06, 4.8, .2, 'x', { color: '#3f9a3a' });
    k.box(7, 4.6, 7.5, -8.8, .1, 1, '#d6cfbd').box(7.4, .35, 7.9, -8.8, 4.7, 1, '#96938a').windows('x', -2, 2, 2, 1.1, 1.1, -8.8, 2.6, 4.8);
    k.box(5, 3, 5, -2, .1, 7.4, '#cfc7b4').box(5.3, .3, 5.3, -2, 3.1, 7.4, '#c9502f').box(3, 2.4, .1, -2, .1, 9.94, '#46637f');
    [[6.4, -3.8], [6.4, 2.2], [11, -3.8], [11, 2.2], [6.4, -9]].slice(0, l + 1).forEach(([x, z]) => k.silo(x, z, 2.1, 8.6, 0));
    k.rod(2, 10.4, -1.5, 6.4, 10.2, -3.8, .24, '#aab4bb').rod(2, 9, 1.5, 6.4, 10.2, 2.2, .24, '#aab4bb');
    for (const x of [-10, -6.6].slice(0, l > 2 ? 2 : 1)) for (let i = 0; i < 7; i++) k.cyl(.62 - i * .03, .65 - i * .03, 2, x, i * 2, -5, i % 2 ? '#f4f1ea' : '#d8402f', 14);
  },
  hatch(k, l) {
    pad(k, 24, 24, '#7f8583');
    k.box(14, 6.4, 11, -3, .1, -3, '#eceff0').box(14.5, .5, 11.5, -3, 6.5, -3, '#cfd6da').box(13.4, .2, 10.4, -3, 6.9, -3, '#8a949b');
    for (let r = 0; r < 2; r++) { for (let x = -9; x <= 3; x += 1.7) k.win(1.45, 2.5, .1, x, .8 + r * 2.9, 2.55); for (let z = -7.7; z <= 1.6; z += 1.7) if (r || z < -3) k.win(.1, 2.5, 1.45, 4.05, .8 + r * 2.9, z); }
    k.sign('ІНКУБАТОР', 8.6, 1.35, -3, 5.98, 2.72, 'z', { bg: '#1f6fb5', color: '#fff' });
    k.add(new T.SphereGeometry(1.7, 20, 16).scale(1, 1.32, 1), 1.4, 9.1, .2, '#fbf3e4').cyl(1.1, 1.3, .5, 1.4, 6.9, .2, '#e9a21f');
    k.box(3.4, .2, 3, 5.4, 3, -.3, '#1f6fb5').box(.15, 3, .15, 6.9, 0, 1, '#dfe4e7').box(.15, 3, .15, 6.9, 0, -1.6, '#dfe4e7').box(.1, 2.6, 2.2, 4.1, .1, -.3, '#2c5b85');
    k.solar(-6, 7.2, -4, 6, 5);
    if (l > 1) k.box(5, 4.4, 8, -9, .1, 6.8, '#e4e8ea').box(5.3, .35, 8.3, -9, 4.5, 6.8, '#aeb8be').windows('z', -2.6, 2.6, 2.6, 1.6, 1.4, -6.45, 1.8, 6.8);
    if (l > 3) k.box(5, 3.6, 5, 8.8, .1, -8.4, '#e4e8ea').box(5.3, .35, 5.3, 8.8, 3.7, -8.4, '#aeb8be');
    for (let x = -3; x < 11; x += 2.6) k.box(.12, .02, 4, x, .17, 8.4, '#fff');
  },
  kill(k, l) {
    pad(k, 25, 24, '#7f8583');
    k.box(13, 6.6, 9, -2, .1, -4, '#e6e1d6').box(13.4, .45, 9.4, -2, 6.7, -4, '#8b9197').box(3, 1.2, 2, -5, 7.1, -5, '#c3c9cd').box(2, .9, 2, 1, 7.1, -5.6, '#aab2b8').cyl(.5, .5, 1.6, -2, 7.1, -2.4, '#b9c1c6', 10);
    k.sign('', 5.2, 5.2, 4.58, 4, -3.6, 'x', { hen: '#d8402f' });
    k.box(7, 4.2, 7, -8, .1, 3.6, '#dcd6c8').box(7.4, .35, 7.4, -8, 4.3, 3.6, '#8b9197').windows('x', -2.2, 2.2, 2.2, 1.3, 1.2, -8, 2.2, 7.15);
    k.box(8.2, 3.6, 5, .2, .1, 2.8, '#d5cebf').box(8.8, .3, 6.4, .2, 3.7, 3.4, '#d8402f');
    for (const x of [-2.2, .6, 3.2]) k.box(1.9, 2.5, .12, x, .4, 5.32, '#51677c').box(2.2, .45, .5, x, .15, 5.5, '#30383f');
    k.box(5, 4.6, 7, 8.6, .1, -5, '#ded8ca').box(5.3, .35, 7.3, 8.6, 4.7, -5, '#8b9197').windows('z', -2, 2, 2, 1.2, 1.2, 11.15, 2.2, -5);
    if (l > 2) k.box(6, 2.2, 5, -2, 7.1, -5.4, '#d6d0c3').box(6.3, .3, 5.3, -2, 9.3, -5.4, '#8b9197').windows('x', -1.8, 1.8, 1.8, 1, .9, -2, 7.9, -2.85);
    if (l > 3) k.box(5, 3.2, 4, 8.6, .1, 1.6, '#d8402f').box(5.2, .3, 4.2, 8.6, 3.3, 1.6, '#8b9197');
  },
  store(k, l) {
    pad(k, 25, 24, '#7f8583');
    k.box(18, 6.2, 12, -2.5, .1, -5, '#ece6da').box(18.5, .5, 12.5, -2.5, 6.3, -5, '#b9b3a7').box(17.6, .1, 11.6, -2.5, 6.8, -5, '#a49f95').box(18.1, .9, 12.1, -2.5, .1, -5, '#3a5a86');
    k.sign(Sim.HOLDING.toUpperCase(), 9.6, 2, -4.6, 5.1, 1.12, 'z', { hen: '#e9a21f', color: '#24508c' });
    k.sign('', 3.6, 3.6, 6.56, 3.8, -5, 'x', { hen: '#24508c' });
    for (let i = 0; i < 5; i++) { const x = -9.6 + i * 3.4; k.box(2.4, 2.7, .12, x, .5, 1.1, '#5b7188').box(2.8, .25, .7, x, 3.3, 1.4, '#e9a21f').box(2.7, .5, .6, x, .1, 1.3, '#30383f'); }
    for (let i = 0; i < l; i++) k.box(1.7, .9, 1.7, -9 + i * 3.1, 6.9, -6.6, '#c7ced2').cyl(.55, .55, .15, -9 + i * 3.1, 7.8, -6.6, '#626d75', 12);
    if (l > 2) k.box(5, 4.2, 9, 9, .1, -6, '#dfe8ee').box(5.3, .35, 9.3, 9, 4.3, -6, '#9db4c6').windows('z', -3, 3, 3, 1.5, 1, 11.55, 2.4, -6);
    for (let i = 0; i < 6; i++) k.box(.12, .02, 6, -11.3 + i * 3.4, .17, 6.4, '#fff');
  },
  vet(k, l) {
    pad(k, 24, 22, '#8d9391');
    k.box(12, 4.8, 9, -2, .1, -3, '#f1f1ec').box(12.4, .4, 9.4, -2, 4.9, -3, '#aeb6ba').box(12.1, .7, 9.1, -2, .1, -3, '#4a9c8c');
    k.windows('x', -4.4, 4.4, 2.2, 1.5, 1.4, -2, 2.2, 1.55).windows('z', -6, -4, 2, 1.3, 1.4, 4.05, 2.2, 0);
    k.sign('', 3, 3, 4.08, 3.2, -1, 'x', { cross: 1, bg: '#fff' }).box(2, 1, 2, -5, 5.3, -4, '#c5ccd0').box(2.4, .2, 2.6, -2, 2.8, 2.6, '#4a9c8c');
    if (l > 1) k.box(6, 3.4, 6, -8, .1, 5, '#ebebe5').box(6.3, .35, 6.3, -8, 3.5, 5, '#4a9c8c').windows('x', -1.4, 1.4, 2.8, 1.5, 1.2, -8, 1.6, 8.05);
    if (l > 3) k.box(6, 2.4, 5, -3, 5.3, -4, '#f1f1ec').box(6.3, .3, 5.3, -3, 7.7, -4, '#aeb6ba').windows('x', -1.6, 1.6, 1.6, 1, 1, -3, 6.1, -1.45);
    k.box(3.2, 1.5, 1.7, 7, .5, 5, '#fff').box(1.1, 1, 1.6, 9, .5, 5, '#fff').box(4.4, .3, 1.72, 7.6, 1, 5, '#e03131').box(.6, .25, .8, 8, 2, 5, '#4c8dff');
  },
  lab(k, l) {
    pad(k, 24, 22, '#8d9391');
    k.box(11, 5.2, 9, -3, .1, -3, '#e9edf2').box(11.4, .4, 9.4, -3, 5.3, -3, '#7e8fa8').windows('x', -4, 4, 2, 1.5, 1.6, -3, 2.6, 1.55).windows('z', -6, 0, 2, 1.5, 1.6, 2.55, 2.6, 0);
    k.box(11.1, 1.2, 9.1, -3, .1, -3, '#6b55b8').add(new T.SphereGeometry(2.4, 18, 10, 0, 7, 0, 1.6), -5.4, 5.6, -4, '#a9d3e8').rod(0, 5.6, -5, 0, 9.6, -5, .08, '#8d99a3').add(new T.CylinderGeometry(1.2, .2, .5, 16), 0, 7.4, -4.6, '#fff', 1, 0, .5);
    if (l > 1) k.box(7, 3.4, 6, 6.6, .1, -5, '#e0e6ee').box(7.3, .3, 6.3, 6.6, 3.5, -5, '#6b55b8').windows('x', -2, 2, 2, 1.3, 1.3, 6.6, 1.5, -1.95);
    if (l > 2) for (const x of [-8, -4]) { k.box(3.4, .4, 5, x, .1, 6, '#dfe4e7'); k.win(3, 1.8, 4.6, x, .5, 6); }
  },
  pump(k, l) {
    k.box(24, .1, 24, 0, 0, 0, '#93b054').box(17, .14, 15, 0, 0, -1, '#b9bbb3');
    k.box(6, 3.6, 5, -4, .1, -3, '#e5dfd0').box(6.4, .3, 5.4, -4, 3.7, -3, '#7d8890').solar(-4, 4.1, -3, 5, 4).windows('x', -1.7, 1.7, 1.7, 1, 1, -4, 1.8, -.45).box(.1, 2.3, 1.3, -.95, .1, -3, '#3e6a95');
    for (let i = 0; i < Math.min(l, 3); i++) { const x = 4 + (i % 2) * 1.2 - (i === 2 ? 8 : 0), z = -4 + i * 4.6 - (i === 2 ? 4 : 0); for (let y = 0; y < 4; y++) k.cyl(2 + (y % 2) * .05, 2 + (y % 2) * .05, .9, x, .1 + y * .9, z, y % 2 ? '#c9d6de' : '#b3c4cf', 22); k.cyl(.3, 2.1, .7, x, 3.7, z, '#dbe5ea', 22); }
    k.rod(-1, .8, -1.5, 5, .8, -1.5, .2, '#2f7fc0').rod(5, .8, -1.5, 5, .8, 4, .2, '#2f7fc0').rod(-1, .8, -1.5, -1, .8, 3.4, .2, '#2f7fc0');
    if (l > 3) k.rod(-8, 0, 5, -8, 7, 5, .3, '#aab4bb').ball(2, -8, 8, 5, '#d7e2e8', 16);
    if (l > 4) k.box(3, 2.4, 3, -8.6, .1, -4, '#e5dfd0').box(3.3, .3, 3.3, -8.6, 2.5, -4, '#2f7fc0');
  },
  fuel(k, l) {
    pad(k, 24, 24, '#7f8583');
    for (const [x, z] of [[-6, -3], [4, -3], [-6, 3], [4, 3]]) k.box(.5, 4, .5, x, 0, z, '#eceff0');
    k.box(15, .9, 9.6, -1, 4, 0, '#f4f4ef').box(15.1, .35, 9.7, -1, 4.2, 0, '#e2543d'); for (let i = 0; i < Math.min(l + 1, 4); i++) k.solar(-6.6 + i * 3.7, 5.1, 0, 3.3, 8.4);
    for (const x of [-6, -1, 4]) for (const z of [-3, 3]) k.box(1, 1.7, .7, x, .3, z, '#e2543d').box(.8, .5, .74, x, 1.3, z, '#e9eef0').box(3, .25, 1.4, x, .1, z, '#d6d8d2');
    k.box(5, 3, 8, -9, .1, -6.5, '#eee9dc').box(5.3, .3, 8.3, -9, 3.1, -6.5, '#e2543d').windows('z', -2.4, 2.4, 2.4, 1.8, 1.7, -6.45, .8, -6.5);
    k.box(.4, 6, .4, 9.8, 0, 8.6, '#8d99a3').box(2.6, 2.6, .5, 9.8, 5, 8.6, '#e2543d').sign('ПАЛЬНЕ', 2.4, 1, 9.8, 6.3, 8.88, 'z', { color: '#fff' });
  },
  gate(k) {
    k.box(8, .14, 7, 0, 0, 0, '#c3c4bb').box(5, 3.2, 4.4, .6, .1, 0, '#e9e3d5').box(5.6, .35, 5, .6, 3.3, 0, '#8b9197').windows('x', -1.3, 1.3, 2.6, 1.6, 1.3, .6, 1.4, 2.25).windows('z', 0, 0, 1, 2, 1.3, 3.15, 1.4, 0);
    k.box(1.4, 2.4, 1.4, -3, 0, 1.6, '#d4d6d0').box(1.7, .25, 1.7, -3, 2.4, 1.6, '#8b9197');
    k.sign('КПП', 2, .7, .6, 3, 2.28, 'z', { bg: '#24508c', color: '#fff' });
  },
  lot(k, _, id) {
    const p = POS[id], w = p.w - 2, d = p.d - 1.5;
    k.box(w, .12, d, 0, 0, 0, '#a98255').box(w * .72, .3, d * .62, -.6, .1, 0, '#c9c4b6').box(w * .66, .34, d * .52, -.6, .1, 0, '#96734c');
    for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) k.box(.2, 1.3, .2, a * w / 2, 0, b * d / 2, '#e9a21f');
    for (const b of [1, -1]) k.box(w, .12, .05, 0, 1, b * d / 2, b > 0 ? '#e2543d' : '#f4f1ea').box(.05, .12, d, b * w / 2, 1, 0, '#e2543d');
    for (let i = 0; i < 6; i++) k.box(1, .35, 1.9, w / 2 - 2 + (i % 2) * 1.05, .1 + (i >> 1) * .36, d / 2 - 1.9, i % 2 ? '#c2603d' : '#b25434');
    k.add(new T.ConeGeometry(1.4, 1.2, 12), -w / 2 + 2, .7, d / 2 - 2, '#d8c08a');
    k.box(2.6, .9, 1, -w / 2 + 3, .5, -d / 2 + 1.7, '#e9b21f').box(1, 1, .9, -w / 2 + 2.6, 1.4, -d / 2 + 1.7, '#e9b21f').rod(-w / 2 + 4, 1.2, -d / 2 + 1.7, -w / 2 + 5.6, 2.6, -d / 2 + 1.7, .13, '#c98f10').rod(-w / 2 + 5.6, 2.6, -d / 2 + 1.7, -w / 2 + 6.4, .8, -d / 2 + 1.7, .11, '#c98f10');
  }
};

/* ---------- Сцена ---------- */
let S, renderer, scene, cam, sun, sky, tiles, hens, rain, snow, combine, ring, smoke = [], clouds = [], cars = [], flags = [], ducks = [];
const groups = {}, lvls = {}, view = { x: 6, z: 6, zoom: 1, tz: 1 };
let W = 1, H = 1, base = 60, dayMul = 1;
const DIR = new T.Vector3(1, 1.12, 1).normalize();

function init(canvas, state) {
  S = state;
  renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
  scene = new T.Scene(); scene.background = new T.Color('#5f8f3a');
  cam = new T.OrthographicCamera(-1, 1, 1, -1, 1, 900);
  sky = new T.HemisphereLight('#dcefff', '#7a8a4a', 1.5); scene.add(sky);
  sun = new T.DirectionalLight('#fff1d2', 2.6); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .12;
  Object.assign(sun.shadow.camera, { left: -105, right: 105, top: 95, bottom: -95, near: 10, far: 420 }); scene.add(sun, sun.target);
  ground(); roads(); forest(); pond(); decor(); fields(); poultry(); weather();
  for (const id in POS) if (id !== 'field') { groups[id] = new T.Group(); groups[id].position.set(POS[id].x, 0, POS[id].z); scene.add(groups[id]); }
  ring = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ color: '#ffe27a', transparent: true, opacity: .34, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.y = .22; ring.visible = false; scene.add(ring);
  traffic(); sync();
}
function relabel() { for (const k in texCache) delete texCache[k]; for (const k in lvls) delete lvls[k]; sync(true); }

/* перебудувати будівлі, рівень яких змінився */
function sync(quiet) {
  for (const id in groups) {
    const l = id === 'gate' ? 1 : S.b[id]; if (lvls[id] === l) continue;
    const g = groups[id]; g.traverse(o => o.geometry && o.geometry.dispose()); g.clear();
    const k = new Kit(); (l ? MAKE[HOUSES.includes(id) ? 'house' : id] : MAKE.lot)(k, l, id); g.add(k.mesh());
    if (lvls[id] !== undefined && !quiet && !calm) { g.scale.y = .02; for (let i = 0; i < 10; i++) puff(POS[id].x + rr(-9, 9), 1, POS[id].z + rr(-7, 7), '#d8c7a0', 2.6); }
    lvls[id] = l;
  }
}

function ground() {
  const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d');
  g.fillStyle = '#7da343'; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 260; i++) { const x = R() * 1024, y = R() * 1024, r = rr(25, 110), q = g.createRadialGradient(x, y, 0, x, y, r), a = R() < .5 ? '110,150,52' : R() < .6 ? '148,176,80' : '96,136,50'; q.addColorStop(0, `rgba(${a},.5)`); q.addColorStop(1, `rgba(${a},0)`); g.fillStyle = q; for (const dx of [-1024, 0, 1024]) for (const dy of [-1024, 0, 1024]) { g.setTransform(1, 0, 0, 1, dx, dy); g.fillRect(x - r, y - r, r * 2, r * 2); } g.setTransform(1, 0, 0, 1, 0, 0); }
  for (let i = 0; i < 16000; i++) { g.fillStyle = ['#6b9038', '#93b558', '#5f8733', '#a9c26a'][i % 4]; g.fillRect(R() * 1024, R() * 1024, 1.6, 3.2); }
  for (let i = 0; i < 260; i++) { g.fillStyle = ['#f6f1d8', '#f2cf55', '#e8a0b0'][i % 3]; g.beginPath(); g.arc(R() * 1024, R() * 1024, 1.7, 0, 7); g.fill(); }
  const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(9, 9); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
  const m = new T.Mesh(new T.PlaneGeometry(720, 720), new T.MeshLambertMaterial({ map: t })); m.rotation.x = -Math.PI / 2; m.receiveShadow = true; scene.add(m);
  snow = new T.Mesh(new T.PlaneGeometry(720, 720), new T.MeshLambertMaterial({ color: '#f3f7fb', transparent: true, opacity: 0, depthWrite: false })); snow.rotation.x = -Math.PI / 2; snow.position.y = .012; snow.receiveShadow = true; snow.renderOrder = 1; scene.add(snow);
}
/* [вісь, стала координата, від, до] */
const ROADS = [['z', -45, -45, 45], ['z', -15, -45, 45], ['z', 15, -45, 260], ['z', 45, -45, 45], ['x', -45, -45, 45], ['x', -15, -45, 260], ['x', 15, -45, 45], ['x', 45, -45, 45]];
function roads() {
  const k = new Kit();
  for (const [a, c, p, q] of ROADS) {
    const L = q - p + 5.4, m = (p + q) / 2, X = (w, h, d, u, y, v, col) => a === 'x' ? k.box(w, h, d, u, y, v, col) : k.box(d, h, w, v, y, u, col);
    X(L + 1, .05, 6.4, m, 0, c, '#b9b8ac'); X(L, .08 + (a === 'x' ? .006 : 0), 5.4, m, 0, c, '#565c60');
    for (let u = p + 1; u < q; u += 3.4) { const near = [-45, -15, 15, 45].some(n => Math.abs(u - n) < 4.2) && u < 48; if (!near) X(1.5, .1, .16, u, .003, c, '#eceada'); }
    for (const n of [-45, -15, 15, 45]) if (n >= p && n <= q) for (const s of [-1, 1]) { if (n + s * 4 < p || n + s * 4 > q) continue; for (let i = -2; i <= 2; i++) X(1.5, .1, .5, n + s * 4, .003, c + i * .95, '#eceada'); }
  }
  k.p.length && scene.add(k.mesh());
}
const inZone = (x, z, m = 1.5) => {
  for (const id in POS) { const p = POS[id]; if (Math.abs(x - p.x) < p.w / 2 + m && Math.abs(z - p.z) < p.d / 2 + m) return true; }
  if (Math.abs(x + 60) < 14.5 && z > -45 && z < 45) return true;
  if (Math.hypot((x - 31) / 1.25, z + 61) < 11.5) return true;
  if (x > 17 && x < 43 && z > 17 && z < 43) return true;
  return ROADS.some(([a, c, p, q]) => { const u = a === 'x' ? x : z, v = a === 'x' ? z : x; return Math.abs(v - c) < 4.4 && u > p - 5 && u < q + 5; });
};
let leafy;
function forest() {
  const o = new Kit().cyl(.18, .28, 1.4, 0, 0, 0, '#71502f', 6);
  const blob = (r, x, y, z, c) => o.add(new T.IcosahedronGeometry(r, 1), x, y, z, c);
  blob(1.35, 0, 2.4, 0, '#cfcfcf'); blob(1, .8, 2, .5, '#e6e6e6'); blob(.95, -.75, 2.1, .4, '#b9b9b9'); blob(.95, .1, 3.3, .1, '#ffffff'); blob(.8, .2, 2, -.9, '#a6a6a6');
  const p = new Kit().cyl(.16, .24, 1, 0, 0, 0, '#6a4a2c', 6);
  [[1.7, 2.2, 1.7, '#bdbdbd'], [1.35, 2, 3, '#d6d6d6'], [.95, 1.8, 4.2, '#efefef'], [.5, 1.2, 5.3, '#ffffff']].forEach(([r, h, y, c]) => p.add(new T.ConeGeometry(r, h, 9), 0, y, 0, c));
  const at = [[], []];
  for (let i = 0; i < 9000 && at[0].length + at[1].length < 1500; i++) {
    const x = rr(-150, 150), z = rr(-150, 150); if (inZone(x, z)) continue;
    const u = (x - z) / 1.414, v = (x + z) / 1.414, core = Math.abs(x) < 76 && Math.abs(z) < 76;
    if (Math.abs(u) > 125 || Math.abs(v) > 130) continue; if (core && R() < .5) continue;
    at[R() < .42 ? 1 : 0].push([x, z, rr(.75, 1.3)]);
  }
  /* рівні алеї вздовж ділянок */
  for (const x of [-42, -18, 18, 42]) for (let z = -41; z <= 41; z += 4.6) if (R() < .72 && !(x === 18 && z > 17) && Math.abs(Math.abs(z) - 15) > 5) at[R() < .3 ? 1 : 0].push([x + rr(-.3, .3), z, rr(.55, .85)]);
  [o, p].forEach((k, i) => {
    const m = new T.InstancedMesh(k.geo(), new T.MeshLambertMaterial({ vertexColors: true }), at[i].length), M = new T.Object3D(); m.castShadow = true;
    m.userData.tone = at[i].map(() => R());
    at[i].forEach(([x, z, s], j) => { M.position.set(x, 0, z); M.scale.set(s, s * rr(.9, 1.15), s); M.rotation.y = R() * 6; M.updateMatrix(); m.setMatrixAt(j, M.matrix); m.setColorAt(j, _c.set('#fff')); });
    scene.add(m); i ? (leafy[1] = m) : (leafy = [m]);
  });
}
let paintedSeason = -1;
function season(s) {
  if (s === paintedSeason) return; paintedSeason = s;
  const pal = [['#6fae3c', '#8cc152'], ['#4f9136', '#6faa3f'], ['#d98a2b', '#c4552d'], ['#c9d3d2', '#aebcb8']][s], pin = [['#3f7f45', '#2f6b3f'], ['#3a7a42', '#2c653a'], ['#3a7040', '#2f5f38'], ['#8fb0a4', '#6f978a']][s];
  leafy.forEach((m, i) => { const [a, b] = (i ? pin : pal).map(c => new T.Color(c)); m.userData.tone.forEach((t, j) => m.setColorAt(j, _c.copy(a).lerp(b, t))); m.instanceColor.needsUpdate = true; });
}
let water;
function pond() {
  const sh = new T.Shape(), P = (r, w) => { const s = new T.Shape(); for (let i = 0; i <= 40; i++) { const a = i / 40 * Math.PI * 2, q = r * (1 + .1 * Math.sin(a * 3 + 1) + .05 * Math.sin(a * 5)); s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q * 1.25, Math.sin(a) * q); } return s; };
  const add = (r, y, c) => { const m = new T.Mesh(new T.ShapeGeometry(P(r)), new T.MeshLambertMaterial({ color: c })); m.rotation.x = -Math.PI / 2; m.position.set(31, y, -61); m.receiveShadow = true; scene.add(m); return m; };
  add(10.6, .03, '#c8b27a'); add(9.9, .05, '#59a6b8'); water = add(8.6, .07, '#2f86ab'); add(5.6, .085, '#22708f');
  const k = new Kit(); for (let i = 0; i < 34; i++) { const a = R() * 6.28, r = rr(9.7, 10.6); k.ball(rr(.25, .6), 31 + Math.cos(a) * r * 1.25, .1, -61 + Math.sin(a) * r, ['#9da39c', '#b5b9b0', '#858c86'][i % 3], 6); }
  for (let i = 0; i < 26; i++) { const a = rr(2.6, 5), r = rr(8.8, 9.7), x = 31 + Math.cos(a) * r * 1.25, z = -61 + Math.sin(a) * r; k.cyl(.04, .05, rr(1, 1.7), x, 0, z, '#6d9440', 4).cyl(.1, .1, .4, x, 1.3, z, '#7a5230', 5); }
  k.box(1.6, .15, 5, 24, .3, -53, '#a47a4a'); for (const [x, z] of [[27, -57], [36, -64], [38, -58]]) k.cyl(.7, .7, .05, x, .09, z, '#5e9e3f', 9); scene.add(k.mesh());
  for (let i = 0; i < 4; i++) { const d = new Kit().add(new T.SphereGeometry(.55, 10, 8).scale(1.4, .8, .9), 0, .25, 0, i ? '#fff' : '#a87b4f').ball(.28, .75, .85, 0, i ? '#fff' : '#2f7d4c', 8).cyl(.12, .16, .5, .62, .4, 0, '#fff', 6).box(.32, .1, .18, 1.05, .8, 0, '#f0a429').mesh(); scene.add(d); ducks.push(d); }
}
function decor() {
  const k = new Kit();
  // парковка й сквер біля в'їзду
  k.box(23, .1, 11, 30, 0, 23.5, '#b9b8ac').box(22.4, .12, 10.4, 30, 0, 23.5, '#5d6367'); for (let i = 0; i < 9; i++) k.box(.12, .13, 4, 20.5 + i * 2.4, 0, 20.8, '#fff');
  ['#d8402f', '#3f73e6', '#f1f1ec', '#30383f', '#e9a21f', '#8fa3b0'].forEach((c, i) => carBody(k, 21.7 + [0, 1, 2, 4, 5, 7][i] * 2.4, 20.9, c, true));
  k.box(23, .06, 11, 30, 0, 36, '#8db552'); k.cyl(3.4, 3.4, .2, 30, 0, 36, '#d9d4c6', 28).cyl(2.7, 2.7, .3, 30, 0, 36, '#4aa3c4', 28).cyl(.9, 1.2, 1, 30, 0, 36, '#d9d4c6', 14).add(new T.SphereGeometry(.7, 14, 12).scale(1, 1.3, 1), 30, 1.9, 36, '#fbf3e4');
  for (const [w, d, x, z] of [[8, 1.6, 23, 36], [8, 1.6, 37, 36], [1.6, 3, 30, 31.4], [1.6, 3, 30, 40.6]]) k.box(w, .09, d, x, 0, z, '#d9d4c6');
  for (let i = 0; i < 40; i++) { const a = i / 40 * 6.28; k.ball(.28, 30 + Math.cos(a) * 4.1, .25, 36 + Math.sin(a) * 4.1, ['#e2543d', '#f2cf55', '#fff', '#d97fb0'][i % 4], 6); }
  // паркан і ворота
  const bars = (x1, x2, z) => { for (let x = x1; x <= x2; x += .8) k.box(.1, 1.6, .1, x, .3, z, '#4a5963'); k.box(x2 - x1, .1, .12, (x1 + x2) / 2, .5, z, '#4a5963').box(x2 - x1, .1, .12, (x1 + x2) / 2, 1.7, z, '#4a5963').box(x2 - x1, .35, .5, (x1 + x2) / 2, 0, z, '#b9b8ac'); for (let x = x1; x <= x2; x += 6.4) k.box(.5, 2.2, .5, x, 0, z, '#d4d6d0'); };
  bars(26.4, 71, 53); bars(-13, 10.6, 74.5); 
  k.box(1, 3.4, 1, 11.4, 0, 53, '#d4d6d0').box(1, 3.4, 1, 18.7, 0, 53, '#d4d6d0').box(1.3, .3, 1.3, 11.4, 3.4, 53, '#24508c').box(1.3, .3, 1.3, 18.7, 3.4, 53, '#24508c');
  // ліхтарі
  for (const c of [-45, -15, 15, 45]) for (const u of [-30, 0, 30]) for (const [x, z] of [[c + 3.5, u + 9], [u - 9, c + 3.5]]) { k.cyl(.07, .1, 4.4, x, 0, z, '#59656d', 6); k.box(.9, .1, .14, x - .35, 4.35, z, '#59656d'); k.win(.6, .1, .24, x - .6, 4.26, z); }
  // польова стежка й тюки
  for (let i = 0; i < 9; i++) k.add(new T.CylinderGeometry(.8, .8, 1.3, 14), -47.6 - (i % 2) * 1.7, .8, -43 + i * .1 + (i >> 1) * 1.9, '#dcb14e', 0, 0, Math.PI / 2);
  scene.add(k.mesh());
  // білборд вигаданого холдингу
  const b = new Kit().box(.4, 4, .4, -3, 0, 0, '#59656d').box(.4, 4, .4, 3, 0, 0, '#59656d').box(10, 5, .4, 0, 3.6, 0, '#e8ecee').sign(Sim.HOLDING, 9.4, 3, 0, 6.8, .24, 'z', { hen: '#e9a21f', color: '#24508c', bg: '#fff' }).sign('Курка з характером', 9.4, 1.3, 0, 4.5, .24, 'z', { color: '#fff', bg: '#24508c', size: 74 }).mesh();
  b.position.set(57, 0, 40); b.rotation.y = .5; scene.add(b);
  // прапори: синьо-жовтий і корпоративний
  for (const [x, z, a, c] of [[22, 29.6, '#2f6fd0', '#f7d038'], [38, 29.6, '#fff', '#24508c']]) {
    scene.add(new Kit().cyl(.09, .12, 9, x, 0, z, '#dfe4e7', 8).ball(.2, x, 9.1, z, '#e9a21f', 8).mesh());
    const g = new T.PlaneGeometry(4, 2.4, 10, 2), col = []; for (let i = 0; i < g.attributes.position.count; i++) col.push(1, 1, 1); g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    const cv = document.createElement('canvas'); cv.width = 4; cv.height = 4; const q = cv.getContext('2d'); q.fillStyle = a; q.fillRect(0, 0, 4, 2); q.fillStyle = c; q.fillRect(0, 2, 4, 2);
    const t = new T.CanvasTexture(cv); t.magFilter = T.NearestFilter; t.colorSpace = T.SRGBColorSpace;
    const f = new T.Mesh(g, new T.MeshLambertMaterial({ map: t, side: T.DoubleSide, emissive: '#fff', emissiveMap: t, emissiveIntensity: .45 })); f.position.set(x + 1.5, 7.7, z - 1.4); f.rotation.y = Math.PI / 4; f.castShadow = true; scene.add(f); flags.push(f);
  }
  // хмари
  const cc = document.createElement('canvas'); cc.width = 256; cc.height = 128; const cg = cc.getContext('2d');
  for (const [x, y, r] of [[70, 76, 44], [120, 58, 54], [172, 68, 48], [205, 82, 34], [44, 86, 30], [130, 84, 42]]) { const q = cg.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, 'rgba(255,255,255,.75)'); q.addColorStop(1, 'rgba(255,255,255,0)'); cg.fillStyle = q; cg.fillRect(0, 0, 256, 128); }
  const ct = new T.CanvasTexture(cc); ct.colorSpace = T.SRGBColorSpace;
  for (let i = 0; i < 7; i++) { const m = new T.Sprite(new T.SpriteMaterial({ map: ct, transparent: true, depthWrite: false })); m.scale.set(rr(26, 40), rr(13, 19), 1); m.position.set(rr(-90, 90), 46, rr(-90, 90)); clouds.push(m); scene.add(m); }
}

/* ---------- Поле: 24×56 плиток колосся, комбайн іде смугами ---------- */
const FX = 6, FZ = 21, TS = 4;
function fields() {
  const soil = new Kit(); soil.box(25, .1, 86, -60, 0, 0, '#8d6a42'); for (let i = 0; i < 24; i++) soil.box(.35, .14, 85, -71.5 + i, 0, 0, '#7a5a37'); scene.add(soil.mesh());
  const k = new Kit(); k.box(TS, .74, TS, 0, 0, 0, '#dcdcdc');
  for (let i = 0; i < 85; i++) k.add(new T.ConeGeometry(.17, rr(.55, .85), 4), rr(-2, 2), .92, rr(-2, 2), ['#fff', '#f0f0f0', '#dedede'][i % 3], rr(-.22, .22), 0, rr(-.22, .22));
  tiles = new T.InstancedMesh(k.geo(), new T.MeshLambertMaterial({ vertexColors: true }), FX * FZ); tiles.castShadow = tiles.receiveShadow = true; tiles.frustumCulled = false; scene.add(tiles);
  const c = new Kit().box(2.2, 1.5, 3.4, 0, .9, -.3, '#3f9a3a').box(1.9, 1.3, 1.3, 0, 2.2, .7, '#2d3f4a').box(2, .16, 1.5, 0, 3.4, .7, '#3f9a3a').box(1.6, .7, 1.8, 0, 2.4, -1, '#f2c230').box(4.2, .5, .9, 0, .35, 2.5, '#e9a21f').rod(.8, 2.8, -1, 3.2, 3.2, -1, .15, '#3f9a3a');
  for (const x of [-1.25, 1.25]) c.add(new T.CylinderGeometry(.85, .85, .5, 14), x, .85, .9, '#23292e', 0, 0, Math.PI / 2).add(new T.CylinderGeometry(.5, .5, .4, 12), x, .5, -1.6, '#23292e', 0, 0, Math.PI / 2).add(new T.CylinderGeometry(.4, .4, .54, 10), x, .85, .9, '#f2c230', 0, 0, Math.PI / 2);
  combine = c.mesh(); scene.add(combine);
}
const tO = new T.Object3D(), GREEN = new T.Color('#6fb83a'), GOLD = new T.Color('#ffc94a'); let fieldKey = '';
function drawField() {
  const f = S.field, cutN = f.cut * FX * FZ, key = f.g.toFixed(3) + '|' + cutN.toFixed(1); if (key !== fieldKey) {
    fieldKey = key;
    for (let i = 0; i < FX; i++) for (let j = 0; j < FZ; j++) {
      const n = i * FZ + (i % 2 ? FZ - 1 - j : j), g = f.cut && n < cutN ? 0 : f.g, corn = j < 6;
      tO.position.set(-70 + i * TS, .1, -40 + j * TS); tO.scale.set(1, g < .03 ? .02 : .12 + g * (corn ? 1.7 : 1.15), 1); tO.updateMatrix(); tiles.setMatrixAt(n, tO.matrix);
      _c.copy(GREEN).lerp(GOLD, Math.max(0, (g - .45) / .55) * (corn ? .25 : 1)); if (g < .03) _c.set('#c9a45a'); tiles.setColorAt(n, _c);
    }
    tiles.instanceMatrix.needsUpdate = true; tiles.instanceColor.needsUpdate = true;
  }
  if (f.cut) { const i = Math.min(FX - 1, Math.floor(cutN / FZ)), q = cutN - i * FZ, up = i % 2; combine.position.set(-70 + i * TS, .1, up ? 42 - q * TS : -42 + q * TS); combine.rotation.y = up ? Math.PI : 0; if (!calm && Math.random() < .3) puff(combine.position.x, 1.4, combine.position.z, '#e6cf8f', 1.2); }
  else { combine.position.set(-50, .1, 45.5); combine.rotation.y = 1.2; }
}

/* ---------- Кури ---------- */
const HENS = 150, henAt = [];
function poultry() {
  const k = new Kit().add(new T.SphereGeometry(.34, 9, 7).scale(1.25, 1, .95), 0, .5, 0, '#fff').ball(.19, .42, .86, 0, '#fff', 8).add(new T.ConeGeometry(.24, .5, 6), -.46, .74, 0, '#ededed', 0, 0, .8).box(.16, .15, .06, .42, 1.02, 0, '#e23b2e').box(.16, .06, .08, .64, .83, 0, '#f0a429').box(.05, .3, .05, .04, 0, .1, '#f0a429').box(.05, .3, .05, .04, 0, -.1, '#f0a429');
  hens = new T.InstancedMesh(k.geo(), new T.MeshLambertMaterial({ vertexColors: true }), HENS); hens.castShadow = true; hens.frustumCulled = false; scene.add(hens);
  for (let i = 0; i < HENS; i++) {
    const own = i < 70 ? 'parent' : HOUSES[i % 4], p = POS[own], [x, z] = own === 'parent' ? [rr(-10, 10), rr(.6, 10)] : [rr(-11, 9), rr(3.9, 4.8)];
    henAt.push({ own, x: p.x + x, z: p.z + z, r: own === 'parent' ? 1 : .35, a: R() * 9, k: rr(.3, .8), i: R() }); hens.setColorAt(i, _c.set(R() < .72 ? '#fff' : R() < .5 ? '#d99a5b' : '#b8763f'));
  }
}
function drawHens(t) {
  henAt.forEach((h, i) => {
    const on = h.own === 'parent' ? h.i < .35 + S.b.parent * .13 : S.houses[h.own].n > 0; const a = h.a + (calm ? 0 : t * h.k * .4), stop = Math.sin(a * 1.7) > .2;
    tO.position.set(h.x + Math.sin(a) * h.r * 1.6, on ? .12 + (stop ? 0 : Math.abs(Math.sin(t * 9 + i)) * .07) : -9, h.z + Math.cos(a * .8) * h.r); tO.rotation.set(0, Math.atan2(Math.sin(a * .8) * .8 * h.r, Math.cos(a) * 1.6 * h.r), stop && Math.sin(t * 5 + i) > .3 ? -.5 : 0);
    const sc = h.own === 'parent' ? 1.15 : .45 + .6 * S.houses[h.own].p; tO.scale.set(sc, sc, sc); tO.updateMatrix(); hens.setMatrixAt(i, tO.matrix);
  }); tO.rotation.set(0, 0, 0); hens.instanceMatrix.needsUpdate = true;
}

/* ---------- Транспорт ---------- */
function carBody(k, x, z, c, turn) { const q = (w, h, d, dx, y, dz, col) => turn ? k.box(d, h, w, x + dz, y, z + dx, col) : k.box(w, h, d, x + dx, y, z + dz, col); q(3, .7, 1.5, 0, .35, 0, c); q(1.6, .6, 1.3, -.1, 1.05, 0, '#2b3b47'); q(1.5, .08, 1.3, -.1, 1.63, 0, c); for (const a of [-1, 1]) for (const b of [-1, 1]) q(.6, .6, .2, a, .1, b * .7, '#1f2529'); return k; }
function truck(cab, name, bg, fg) {
  const k = new Kit().box(1.7, 1.9, 1.9, 2.9, .55, 0, cab).box(.1, .8, 1.6, 3.76, 1.45, 0, '#25343f').box(.9, .7, 1.94, 3, 1.5, 0, '#25343f').box(5.4, 2.4, 2.05, -.7, .8, 0, bg).box(5.4, .2, 2.07, -.7, .8, 0, cab).box(7, .3, 1.5, 0, .45, 0, '#30383f').win(.06, .22, .3, 3.78, .8, .6).win(.06, .22, .3, 3.78, .8, -.6);
  for (const x of [2.8, -1.5, -2.6]) for (const z of [-.85, .85]) k.add(new T.CylinderGeometry(.45, .45, .3, 12), x, .45, z, '#1f2529', Math.PI / 2);
  k.sign(name, 4.9, 1.15, -.7, 2.1, 1.04, 'z', { color: fg }); const g = k.mesh(), b = g.children[g.children.length - 1].clone(); b.position.z = -1.04; b.rotation.y = Math.PI; g.add(b); return g;
}
function lane(pts, off = 1.35) {
  const seg = pts.slice(1).map((p, i) => { const a = pts[i], L = Math.hypot(p[0] - a[0], p[1] - a[1]) || 1; return [-(p[1] - a[1]) / L, (p[0] - a[0]) / L]; });
  return pts.map((p, i) => { const a = seg[i - 1] || seg[i], b = seg[i] || a, same = a[0] * b[0] + a[1] * b[1] > .5; return new T.Vector2(p[0] + (same ? b[0] : a[0] + b[0]) * off, p[1] + (same ? b[1] : a[1] + b[1]) * off); });
}
function drive(mesh, pts, speed, o = {}) { const p = lane(pts); mesh.position.set(p[0].x, .1, p[0].y); const d = p[1].clone().sub(p[0]); mesh.rotation.y = Math.atan2(-d.y, d.x); scene.add(mesh); cars.push({ m: mesh, p, i: 0, v: speed, wait: o.wait || 0, ...o }); }
function traffic() {
  const own = () => truck('#24508c', Sim.HOLDING.toUpperCase(), '#f6f7f7', '#24508c'), loop = { loop: true };
  drive(own(), [[-15, 15], [-15, -15], [-15, -45], [15, -45], [15, -15], [15, 15], [-15, 15]], 6, loop);
  drive(truck('#e9a21f', 'КОРМ', '#f4efe0', '#8a5a10'), [[15, -45], [45, -45], [45, -15], [15, -15], [-15, -15], [-15, -45], [15, -45]], 5.4, loop);
  drive(own(), [[45, 15], [45, 45], [15, 45], [-15, 45], [-15, 15], [15, 15], [45, 15]], 5.6, loop);
  const car = (c, p, v) => drive(carBody(new Kit(), 0, 0, c).mesh(), p, v, loop);
  car('#d8402f', [[-45, -15], [-45, 15], [-45, 45], [-15, 45], [-15, 15], [-15, -15], [-45, -15]], 8); car('#f1f1ec', [[15, 45], [45, 45], [45, 15], [45, -15], [15, -15], [15, 15], [15, 45]], 7.6); car('#3f73e6', [[-15, -45], [-45, -45], [-45, -15], [-15, -15], [-15, -45]], 7);
}
const send = {
  deal(c) { const b = Sim.BUYERS[c.who]; drive(truck(b.color, b.name.toUpperCase(), '#fbfbf9', b.color), [[33, 15], [15, 15], [15, 45], [15, 170]], 9); },
  grain() { drive(truck('#5b8c33', 'ЗЕРНО', '#f1dfae', '#6d5312'), [[170, -15], [45, -15], [15, -15], [-15, -15], [-15, -30]], 13); },
  ship(id) { const p = POS[id]; drive(truck('#d8402f', Sim.HOLDING.toUpperCase(), '#f6f7f7', '#d8402f'), p.x ? [[45, p.z], [45, -15], [45, 15], [4, 15]] : [[15, p.z], [15, 15], [4, 15]], 7); },
  fill(id) { const p = POS[id]; drive(truck('#1f6fb5', 'КУРЧАТА', '#fff4c9', '#b07a08'), p.x ? [[-24, 15], [-15, 15], [15, 15], [15, -15], [45, -15], [45, p.z]] : [[-24, 15], [-15, 15], [15, 15], [15, p.z]], 9); }
};
send.sell = () => drive(truck('#5a6670', 'ГУРТ', '#eceff0', '#30383f'), [[33, 15], [15, 15], [15, 45], [15, 170]], 9);
function moveCars(dt) {
  for (let n = cars.length; n--;) {
    const c = cars[n], b = c.p[c.i + 1]; if (!b) { if (c.loop) { c.i = 0; continue; } scene.remove(c.m); cars.splice(n, 1); continue; }
    const p = c.m.position, dx = b.x - p.x, dz = b.y - p.z, L = Math.hypot(dx, dz);
    let go = Math.min(L, c.v * dt * 1.0);
    /* не в'їжджати в авто попереду */
    const fx = Math.cos(c.m.rotation.y), fz = -Math.sin(c.m.rotation.y);
    if (cars.some(o => { if (o === c) return false; const ax = o.m.position.x - p.x, az = o.m.position.z - p.z, f = ax * fx + az * fz; return f > 0 && f < 8 && Math.abs(ax * fz - az * fx) < 1.4 && Math.cos(o.m.rotation.y - c.m.rotation.y) > .5; })) go = 0;
    if (L > .01) { p.x += dx / L * go; p.z += dz / L * go; const want = Math.atan2(-dz, dx); let d = want - c.m.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); c.m.rotation.y += d * Math.min(1, dt * 7); }
    if (L - go < .05) c.i++;
  }
}

/* ---------- Дим, пил, погода ---------- */
const pGeo = new T.IcosahedronGeometry(1, 1);
function puff(x, y, z, col, r = 1.4) { if (smoke.length > 60) return; const m = new T.Mesh(pGeo, new T.MeshLambertMaterial({ color: col, transparent: true, opacity: .6, depthWrite: false })); m.position.set(x, y, z); m.scale.setScalar(.3); scene.add(m); smoke.push({ m, t: 0, r }); }
function weather() {
  const g = new T.BufferGeometry(), a = []; for (let i = 0; i < 1400; i++) { const x = rr(-95, 95), y = rr(0, 60), z = rr(-95, 95); a.push(x, y, z, x + .15, y + 1.7, z); }
  g.setAttribute('position', new T.Float32BufferAttribute(a, 3)); rain = new T.LineSegments(g, new T.LineBasicMaterial({ color: '#d6e8f5', transparent: true, opacity: .5 })); rain.visible = false; rain.frustumCulled = false; scene.add(rain);
}

/* ---------- Кадр ---------- */
const NIGHT = new T.Color('#5872b8'), NOON = new T.Color('#fff1d2'), DUSK = new T.Color('#ffb070'); let slow = 0, frames = 0, tOld = 0;
function frame(t, dt, run) {
  const h = S.t % 24, sunH = Math.sin((h - 5) / 15 * Math.PI) * (h > 5 && h < 20 ? 1 : 0), day = Math.min(1, Math.max(0, sunH * 2.6)), w = S.weather.k, dull = w === 'sun' ? 1 : w === 'cloud' ? .78 : .62;
  dayMul += (day - dayMul) * Math.min(1, dt * 2);
  const a = (h - 12.5) / 15; sun.position.set(-40 - 70 * a, 95, 40 + 50 * a + 20).normalize().multiplyScalar(200);
  sun.color.copy(NIGHT).lerp(dayMul < .75 ? DUSK : NOON, Math.min(1, dayMul * 1.4)); sun.intensity = (.9 + 2 * dayMul) * dull;
  sky.intensity = .95 + .75 * dayMul; sky.color.set('#8fa6e6').lerp(_c.set('#e4f1ff'), dayMul); MAT.glow.emissiveIntensity = (1 - dayMul) * 1.3;
  const s = Sim.season(S); season(s); snow.material.opacity += ((s === 3 ? .8 : 0) - snow.material.opacity) * Math.min(1, dt);
  drawField(); drawHens(t);
  if (run) { moveCars(dt * Math.min(run, 2)); }
  if (!calm) {
    flags.forEach(f => { const p = f.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) + 2; p.setZ(i, Math.sin(x * 1.6 - t * 5) * .1 * x); } p.needsUpdate = true; });
    ducks.forEach((d, i) => { const q = t * .12 + i * 1.7; d.position.set(31 + Math.cos(q) * (4 + i), .05 + Math.sin(t * 2 + i) * .04, -61 + Math.sin(q * 1.3) * 4); d.rotation.y = Math.atan2(-Math.cos(q * 1.3) * 1.3, -Math.sin(q)); });
    clouds.forEach(c => { c.position.x += dt * 1.1; c.position.z -= dt * .5; if (c.position.x > 110) { c.position.x = -110; c.position.z = Math.random() * 180 - 60; } c.material.opacity = (w === 'sun' ? .4 : .75) * (.4 + .6 * dayMul); });
    if (run && Math.random() < dt * 2.4 && S.grain > 1) puff(-10, 14.4, -65, '#eef0f0', 1.7);
    for (let i = smoke.length; i--;) { const p = smoke[i]; p.t += dt * .45; p.m.position.y += dt * 1.8; p.m.position.x += dt * .9; p.m.scale.setScalar(.3 + p.t * p.r); p.m.material.opacity = .55 * (1 - p.t); if (p.t >= 1) { scene.remove(p.m); p.m.material.dispose(); smoke.splice(i, 1); } }
    rain.visible = w === 'rain' || w === 'snow'; if (rain.visible) { const sn = w === 'snow'; rain.scale.y = sn ? .14 : 1; rain.material.opacity = sn ? .95 : .45; rain.position.y = sn ? 9 : 0; const P = rain.geometry.attributes.position, A = P.array, v = sn ? 38 : 75; for (let i = 0; i < A.length; i += 6) { let y = A[i + 1] - dt * v; if (y < 0) y += 60; A[i + 1] = y; A[i + 4] = y + 1.7; } P.needsUpdate = true; }
  }
  for (const id in groups) if (groups[id].scale.y < 1) groups[id].scale.y = Math.min(1, groups[id].scale.y + dt * 1.5);
  view.zoom += (view.tz - view.zoom) * Math.min(1, dt * 10); aim(); renderer.render(scene, cam);
  // слабкий пристрій: спершу зменшуємо роздільність, потім тіні
  if (dt > .042) slow++; if (++frames === 120) { if (slow > 80) { const r = renderer.getPixelRatio(); if (r > 1) renderer.setPixelRatio(Math.max(1, r - .5)); else if (sun.castShadow) sun.castShadow = false; } frames = slow = 0; }
}
function aim() {
  const hh = base / view.zoom, hw = hh * W / H; Object.assign(cam, { left: -hw, right: hw, top: hh, bottom: -hh });
  cam.position.set(view.x, 0, view.z).addScaledVector(DIR, 260); cam.lookAt(view.x, 0, view.z); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
}
function resize(w, h) {
  W = w; H = h; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); renderer.setSize(w, h, false);
  base = w / h > 1.25 ? Math.min(53, 82 * h / w) : 40; aim();
}
const _v = new T.Vector3();
function project(x, y, z) { _v.set(x, y, z).project(cam); return [(_v.x + 1) / 2 * W, (1 - _v.y) / 2 * H]; }
function labelAt(id) { const p = POS[id]; return project(p.x + (p.lx || 0), HOUSES.includes(id) ? 4.5 : id === 'gate' ? 0 : 1.5, p.z + (p.lz !== undefined ? p.lz : p.d / 2 - 3)); }
function pan(dx, dy) { const u = 2 * base / view.zoom / H, k = DIR.y; const r = -dx * u / 1.41421, f = -dy * u / k / 1.41421; view.x = Sim.clamp(view.x + r + f, -72, 72); view.z = Sim.clamp(view.z - r + f, -72, 72); }
function zoom(f, x, y) {
  const o = view.tz; view.tz = Sim.clamp(o * f, .8, 4); if (x === undefined) return;
  const k = 1 - o / view.tz; pan(-(x - W / 2) * k, -(y - H / 2) * k);
}
const ray = new T.Raycaster(), box = new T.Box3(), hitV = new T.Vector3();
function pickAt(x, y) {
  ray.setFromCamera(new T.Vector2(x / W * 2 - 1, 1 - y / H * 2), cam); let best, bd = 1e9;
  for (const id in POS) { const p = POS[id], h = id !== 'gate' && id !== 'field' && !S.b[id] ? 1 : p.h * .75; box.min.set(p.x - p.w / 2, 0, p.z - p.d / 2); box.max.set(p.x + p.w / 2, h, p.z + p.d / 2); if (id === 'field') { box.min.z = -43; } if (ray.ray.intersectBox(box, hitV)) { const d = hitV.distanceTo(ray.ray.origin); if (d < bd) { bd = d; best = id; } } }
  return best;
}
function mark(id) { ring.visible = !!id; if (id) { const p = POS[id]; ring.position.x = p.x; ring.position.z = id === 'field' ? 0 : p.z; ring.scale.set(p.w + 1, id === 'field' ? 87 : p.d + 1, 1); } }
function focus(id, z = 1.7) { const p = POS[id]; view.x = p.x; view.z = p.z; view.tz = Math.max(view.tz, z); }
function home() { const o = W > 900 ? 3.4 : 0; view.x = 3 - o; view.z = 3 + o; view.tz = 1; }

window.World = { init, frame, resize, labelAt, project, pan, zoom, pickAt, mark, focus, home, sync, relabel, send, POS, view, setState: s => { S = s; fieldKey = ''; sync(true); } };
})();
