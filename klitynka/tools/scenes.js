// 3D-сцени для фонів. Рендеряться один раз (tools/render.mjs) у картинки public/bg, тож слабкі пристрої нічого не рахують.
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

let seed = 1;
const rnd = (a = 1, b) => { seed = (seed * 16807) % 2147483647; const v = seed / 2147483647; return b === undefined ? v * a : a + v * (b - a); };
const mats = new Map();
const mat = (c, o = {}) => { const k = c + JSON.stringify(o); if (!mats.has(k)) mats.set(k, new T.MeshStandardMaterial({ color: c, roughness: 0.75, ...o })); return mats.get(k); };
const at = (m, x = 0, y = 0, z = 0) => { m.position.set(x, y, z); return m; };
const mesh = (g, c, o) => { const m = new T.Mesh(g, typeof c === 'object' ? c : mat(c, o)); m.castShadow = m.receiveShadow = true; return m; };
const group = (...k) => { const g = new T.Group(); const f = k.flat(5).filter(Boolean); if (f.length) g.add(...f); return g; };
const ball = (r, c, o) => mesh(new T.SphereGeometry(r, 48, 32), c, o);
const box = (w, h, d, c, r = 0.06, o) => mesh(new RoundedBoxGeometry(w, h, d, 5, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), c, o);
const tube = (a, b, h, c, o) => at(mesh(new T.CylinderGeometry(a, b, h, 40), c, o), 0, h / 2, 0);
const pill = (r, l, c, o) => mesh(new T.CapsuleGeometry(r, l, 10, 28), c, o);
const lathe = (pts, c, o) => mesh(new T.LatheGeometry(new T.SplineCurve(pts.map(([x, y]) => new T.Vector2(x, y))).getPoints(40), 48), c, { side: T.DoubleSide, ...o });
/** М’яка нерівна куля: крони, кущі, каміння. */
const blob = (r, c, amp = 0.12, f = 2.2, o) => {
  const g = new T.IcosahedronGeometry(r, 24), p = g.attributes.position, v = new T.Vector3(), a = rnd(9), b = rnd(9);
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = v.clone().normalize(); const d = Math.sin(n.x * f * 2 + a) * Math.sin(n.y * f * 2 + b) + Math.sin(n.z * f * 2.3 + a * 2) * 0.6; v.addScaledVector(n, d * amp * r); p.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals(); return mesh(g, c, o);
};
const hill = (x, z, w, h, c, d = w * 0.7) => { const m = mesh(new T.SphereGeometry(1, 96, 64), c); m.scale.set(w, h, d); return at(m, x, 0, z); };
const land = (c, amp = 0.12) => {
  const g = new T.PlaneGeometry(90, 60, 240, 160); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, (Math.sin(p.getX(i) * 0.5 + 1) * Math.cos(p.getZ(i) * 0.6) + Math.sin(p.getX(i) * 0.23 + p.getZ(i) * 0.31)) * amp);
  g.computeVertexNormals(); return at(mesh(g, c), 0, 0, -12);
};
const put = (m, x, z, s = 1, ry = 0, y = 0) => { at(m, x, y, z); m.scale.multiplyScalar(s); m.rotation.y = ry; return m; };

const tree = (cols, trunk = '#9a6240') => group(tube(0.13, 0.2, 1.3, trunk), [[0, 1.95, 0, 0.82], [-0.5, 1.55, 0.15, 0.55], [0.52, 1.6, 0.1, 0.58], [0.1, 2.5, -0.05, 0.55], [0.05, 1.5, 0.45, 0.5]].map(([x, y, z, r], i) => at(blob(r, cols[i % cols.length], 0.07), x, y, z)));
const cone = (r, h, c) => lathe([[0, h], [r * 0.12, h * 0.93], [r * 0.5, h * 0.45], [r * 0.93, h * 0.1], [r, h * 0.03], [r * 0.86, -h * 0.03], [0, h * 0.03]], c);
const pine = (cols, snow) => group(tube(0.13, 0.17, 0.7, '#8a5638'), [[0.95, 1.25, 0.5], [0.76, 1.15, 1.15], [0.54, 1.05, 1.8]].map(([r, h, y], i) => [at(cone(r, h, cols[i]), 0, y, 0), snow && at(cone(r * 0.74, h * 0.72, '#ffffff'), 0, y + h * 0.32, 0)]));
const flower = (c, mid = '#ffd23f') => group(tube(0.025, 0.03, 0.5, '#4f9d3a'), at(group([0, 1, 2, 3, 4, 5].map((k) => { const p = ball(0.1, c); p.scale.set(1, 1, 0.45); return at(p, Math.cos(k * 1.047) * 0.12, Math.sin(k * 1.047) * 0.12, 0); }), at(ball(0.085, mid), 0, 0, 0.05)), 0, 0.55, 0));
const tulip = (c) => group(tube(0.025, 0.03, 0.5, '#4f9d3a'), at(lathe([[0, 0], [0.1, 0.03], [0.15, 0.14], [0.11, 0.3]], c), 0, 0.45, 0), at(ball(0.09, c), 0, 0.6, 0));
const mushroom = (c = '#e5383b') => { const cap = mesh(new T.SphereGeometry(0.42, 48, 24, 0, 7, 0, 1.6), c); cap.scale.y = 0.8; return group(lathe([[0.17, 0], [0.19, 0.12], [0.12, 0.4], [0.13, 0.55]], '#fff3e0'), at(cap, 0, 0.5, 0), at(mesh(new T.CylinderGeometry(0.41, 0.3, 0.06, 40), '#ffe8cf'), 0, 0.5, 0), [[0, 0.83, 0.05, 0.08], [0.22, 0.72, 0.18, 0.07], [-0.2, 0.73, 0.2, 0.075], [0.02, 0.66, 0.35, 0.06]].map(([x, y, z, r]) => { const b = ball(r, '#ffffff'); return at(b, x, y - 0.02, z); })); };
const rock = (c = '#aab4c4', s = 0.4) => { const m = blob(s, c, 0.16, 1.4); m.scale.y = 0.7; return m; };
const bush = (c) => group([[0, 0.3, 0, 0.45], [-0.42, 0.22, 0.05, 0.34], [0.42, 0.22, 0.05, 0.36]].map(([x, y, z, r]) => at(blob(r, c, 0.06), x, y, z)));
const cloud = (c = '#ffffff') => group([[0, 0, 0, 0.62], [-0.62, -0.12, 0.05, 0.44], [0.62, -0.1, 0.05, 0.48], [0.28, 0.22, -0.1, 0.46], [-0.3, 0.14, 0.12, 0.44], [-1.02, -0.24, 0, 0.27], [1.06, -0.22, 0, 0.29]].map(([x, y, z, r]) => at(ball(r, c, { roughness: 1, emissive: c, emissiveIntensity: 0.22 }), x, y, z)));
const grass = (cols, n, zone) => group(Array.from({ length: n }, () => { const [x, z] = zone(); return put(group([-0.35, 0, 0.35].map((a) => { const b = mesh(new T.ConeGeometry(0.035, rnd(0.16, 0.3), 8), cols[Math.floor(rnd(cols.length))]); b.position.set(a * 0.15, 0.1, 0); b.rotation.z = -a; return b; })), x, z, 1, rnd(3)); }));
const sides = (a = 3, b = 9, z0 = -2, z1 = 6) => () => { const s = rnd(1) < 0.5 ? -1 : 1; return [s * rnd(a, b), rnd(z0, z1)]; };
const fence = (n, c = '#ffffff') => group(Array.from({ length: n }, (_, i) => at(box(0.16, 0.85, 0.07, c, 0.07), i * 0.36, 0.42, 0)), [0.28, 0.6].map((y) => at(box(n * 0.36, 0.09, 0.05, c), (n - 1) * 0.18, y, -0.05)));
const path = (c, bend = 1.2, w = 1.1, zs = [8, -14]) => { const n = 80, v = [], ix = []; for (let i = 0; i <= n; i++) { const t = i / n, z = zs[0] + (zs[1] - zs[0]) * t, x = Math.sin(t * 5) * bend, k = w * (1 + 0.12 * Math.sin(t * 30)); v.push(x - k, 0.3 - t * 0.02, z, x + k, 0.3 - t * 0.02, z); if (i < n) { const q = i * 2; ix.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.setIndex(ix); g.computeVertexNormals(); const m = mesh(g, c, { side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1 }); m.castShadow = false; return m; };
const roof = (w, h, d, c) => { const sh = new T.Shape([new T.Vector2(-w / 2, 0), new T.Vector2(w / 2, 0), new T.Vector2(0, h)]); const g = new T.ExtrudeGeometry(sh, { depth: d, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 5 }); g.translate(0, 0, -d / 2); return mesh(g, c); };
const pane = (w, h, c = '#7cc8f5', o = { roughness: 0.2 }) => group(box(w + 0.12, h + 0.12, 0.08, '#ffffff', 0.04), at(box(w, h, 0.06, c, 0.03, o), 0, 0, 0.03), at(box(0.04, h, 0.05, '#ffffff', 0.01), 0, 0, 0.05), at(box(w, 0.04, 0.05, '#ffffff', 0.01), 0, 0, 0.05));
const ringed = (r, c, ring) => { const t = mesh(new T.RingGeometry(r * 1.35, r * 2, 96), ring, { side: T.DoubleSide }); t.rotation.x = -1.25; t.rotation.y = 0.25; return group(ball(r, c), t); };
const star = (r, c, o) => { const s = new T.Shape(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 + Math.PI / 2, k = i % 2 ? r * 0.5 : r; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * k, Math.sin(a) * k); } const g = new T.ExtrudeGeometry(s, { depth: r * 0.2, bevelEnabled: true, bevelSize: r * 0.16, bevelThickness: r * 0.16, bevelSegments: 8 }); g.center(); return mesh(g, c, { roughness: 0.4, ...o }); };
const pencil = (c, l = 3) => { const g = group(mesh(new T.CylinderGeometry(0.13, 0.13, l, 6), c, { roughness: 0.4, flatShading: true }), at(mesh(new T.CylinderGeometry(0.045, 0.13, 0.34, 6), '#f3cf9f'), 0, l / 2 + 0.17, 0), at(mesh(new T.ConeGeometry(0.045, 0.13, 12), c), 0, l / 2 + 0.4, 0), at(mesh(new T.CylinderGeometry(0.135, 0.135, 0.2, 24), '#c9d2de', { metalness: 0.6, roughness: 0.3 }), 0, -l / 2, 0), at(pill(0.12, 0.12, '#ff8fa3'), 0, -l / 2 - 0.16, 0)); return g; };
const lay = (m, x, z, a, y = 0.13) => { m.rotation.set(Math.PI / 2, 0, a, 'YXZ'); m.rotation.order = 'YXZ'; m.rotation.y = a; m.rotation.x = Math.PI / 2; m.rotation.z = 0; return at(m, x, y, z); };

const day = { sun: ['#fff1d6', 2.5, [-5, 8, 6]], sky: ['#cfe8ff', 1.25], cam: [[0, 3.1, 14], [0, 2.75, 0], 35] };
export const SCENES = {
  meadow: () => ({ ...day, back: ['#4fb4f2', '#d5f1ff'], fog: ['#c5eaff', 18, 62], kids: [land('#86cf4e'), hill(-13, -16, 14, 4.6, '#6fbf4a'), hill(11, -18, 16, 5.4, '#79c750'), hill(0, -26, 20, 4.4, '#8fd45f'), hill(-7.5, -5, 6, 1.5, '#7ecb4c', 4), hill(8, -4, 6, 1.3, '#74c348', 4), path('#f2dcae'),
    put(tree(['#4faf43', '#63bf4e', '#58b748']), -6.3, 0.2, 1.5), put(tree(['#5cba4a', '#4aa93f']), 6.4, -0.6, 1.35, 1), put(tree(['#4faf43', '#63bf4e']), -9.5, -6, 1.3), put(tree(['#63bf4e', '#58b748']), 9.7, -7, 1.4), put(tree(['#63bf4e', '#58b748']), 4.5, -13, 1.1), put(bush('#4faf43'), -4.4, 1.6, 0.9), put(bush('#5cba4a'), 5, 1.4, 1), put(rock(), 4, 3.2, 0.7, 0, 0.1),
    Array.from({ length: 44 }, (_, i) => { const [x, z] = sides(2.2, 7, 0.5, 6.5)(); return put((i % 3 ? flower : tulip)(['#ff6f91', '#ffffff', '#ffb52e', '#b388ff', '#ff5252'][i % 5]), x, z, rnd(0.7, 1.05), rnd(-0.4, 0.4)); }), grass(['#5fb63f', '#97da60'], 160, sides(1.6, 9, -2, 8)),
    put(cloud(), -7, -14, 1.7, 0, 8.2), put(cloud(), 6.5, -16, 2, 0, 9), put(cloud(), 0.5, -22, 1.5, 0, 9.6)] }),

  school: () => ({ ...day, back: ['#53b7f3', '#dcf4ff'], fog: ['#cdeeff', 20, 70], kids: [land('#8ed35a', 0.05), path('#f0d9b0', 0.25, 1.5), hill(-14, -22, 14, 4, '#79c750'), hill(14, -22, 14, 4.4, '#6fbf4a'),
    put(group(at(box(8.6, 3.1, 2.4, '#ffd98a', 0.08), 0, 1.55, 0), at(box(2.8, 4.3, 2.9, '#ffe7b3', 0.08), 0, 2.15, 0.1), at(roof(3.5, 1.25, 3.2, '#e85d4a'), 0, 4.3, 0.1), at(box(9, 0.3, 2.8, '#e85d4a', 0.1), 0, 3.2, 0),
      [-3.5, -2.25, 2.25, 3.5].map((x) => [0.95, 2.25].map((y) => at(pane(0.72, 0.78), x, y, 1.22))), [-0.75, 0.75].map((x) => at(pane(0.6, 0.7), x, 2.5, 1.57)), at(box(1.3, 1.55, 0.12, '#2f5fd0', 0.05), 0, 0.78, 1.56), at(box(0.04, 1.5, 0.05, '#ffffff'), 0, 0.78, 1.63), [-0.12, 0.12].map((x) => at(ball(0.05, '#ffd23f'), x, 0.75, 1.66)),
      at(mesh(new T.CylinderGeometry(0.45, 0.45, 0.12, 48).rotateX(Math.PI / 2), '#ffffff'), 0, 3.7, 1.56), at(box(0.05, 0.3, 0.05, '#16224f'), 0, 3.82, 1.65), at(box(0.22, 0.05, 0.05, '#16224f'), 0.09, 3.7, 1.65), at(box(2.2, 0.16, 0.8, '#cfd8e6'), 0, 0.08, 2), put(tube(0.03, 0.03, 1.5, '#dfe6f0'), 0, 0.1, 1, 0, 5.4), at(box(0.8, 0.24, 0.03, '#3b82f6', 0.02), 0.43, 6.72, 0.1), at(box(0.8, 0.24, 0.03, '#ffd23f', 0.02), 0.43, 6.48, 0.1)), 0, -7, 1.12),
    put(tree(['#4faf43', '#63bf4e', '#58b748']), -6.5, -0.4, 1.5), put(tree(['#5cba4a', '#4aa93f']), 6.6, -0.6, 1.5, 2), put(tree(['#63bf4e', '#58b748']), -9.6, -7, 1.5), put(tree(['#63bf4e', '#58b748']), 9.8, -7, 1.5), put(fence(13), -8.3, 0.9), put(fence(13), 4, 0.9), put(bush('#4faf43'), -3.4, -2.6, 0.8), put(bush('#4faf43'), 3.4, -2.6, 0.8),
    Array.from({ length: 26 }, (_, i) => { const [x, z] = sides(2.6, 6.8, 1.6, 6)(); return put(flower(['#ff6f91', '#ffffff', '#ffb52e', '#b388ff'][i % 4]), x, z, rnd(0.7, 1), rnd(-0.4, 0.4)); }), grass(['#5fb63f', '#a3e06c'], 120, sides(2, 9, 1, 8)), put(cloud(), -7.5, -16, 1.8, 0, 9), put(cloud(), 8, -17, 1.8, 0, 9.4)] }),

  forest: () => ({ sun: ['#fff0c2', 2.7, [-6, 9, 4]], sky: ['#cfeedd', 1.05], cam: day.cam, back: ['#9fe0d0', '#eefbe6'], fog: ['#cdf0dc', 11, 44], kids: [land('#6fb24a', 0.16), path('#d9bd8a', 1, 0.95), hill(-10, -10, 9, 2, '#5fa444'), hill(10, -11, 9, 2.2, '#5fa444'),
    Array.from({ length: 34 }, (_, i) => { const s = i % 2 ? 1 : -1, z = -2 - i * 0.62; return put(pine(i % 3 ? ['#2f8a57', '#37985f', '#43a86b'] : ['#3b9a4e', '#48a958', '#57b965']), s * (3.4 + rnd(0, 7) - z * 0.05), z, rnd(1.3, 2), rnd(3)); }), Array.from({ length: 9 }, (_, i) => put(pine(['#3a9a68', '#46a774', '#55b581']), -8 + i * 2 + rnd(-0.4, 0.4), -21, rnd(1.6, 2.2))),
    put(pine(['#2f8a57', '#37985f', '#43a86b']), -6.3, 1, 1.9), put(pine(['#3b9a4e', '#48a958', '#57b965']), 6.5, 0.8, 1.95), put(pine(['#3b9a4e', '#48a958', '#57b965']), 4.6, -1.8, 1.4), put(pine(['#2f8a57', '#37985f', '#43a86b']), -4.5, -1.6, 1.35),
    put(mushroom(), -4.3, 3.3, 1.15), put(mushroom('#f08a24'), -3.6, 3.9, 0.7), put(mushroom(), 4.4, 3.6, 0.95), put(mushroom(), 5, 2.9, 1.25), put(rock('#9fb0a8'), -5.2, 3.8, 1.2, 0, 0.1), put(rock('#9fb0a8'), 3.5, 1.6, 0.9, 1, 0.1), put(bush('#4a9e46'), -3.3, 1.2, 0.8), put(bush('#4a9e46'), 3.6, 0.3, 0.8), lay(group(mesh(new T.CylinderGeometry(0.34, 0.34, 2.2, 40), '#8d5a3b'), [-1, 1].map((k) => at(mesh(new T.CylinderGeometry(0.28, 0.28, 0.04, 40), '#eec99a'), 0, k * 1.1, 0))), 5.6, 4.6, 1.2, 0.34),
    grass(['#4f9a3c', '#86c65a'], 260, sides(1.4, 9, -3, 8)), Array.from({ length: 16 }, () => { const [x, z] = sides(2.2, 6, 1, 6)(); return put(flower('#ffffff'), x, z, 0.65); })] }),

  sea: () => ({ sun: ['#fff6e0', 2.5, [-2, 10, 5]], sky: ['#9fe0f5', 1.3], cam: [[0, 3.1, 14], [0, 3, 0], 35], back: ['#0a7fc4', '#5fd3ef'], fog: ['#39b2e0', 12, 42], shafts: true, kids: [land('#f3d79b', 0.2), hill(-10, -9, 8, 2.2, '#dfbd80'), hill(11, -10, 9, 2.4, '#dfbd80'),
    [[-6.2, 0, 1.5], [6.4, -0.4, 1.6], [-8.6, -5, 1.9], [9, -6, 1.8], [-4.9, 1.6, 0.8], [5, 1.7, 0.9]].map(([x, z, s]) => put(rock('#6b86b8', 0.75), x, z, s, x, 0.2 * s)),
    Array.from({ length: 26 }, (_, i) => { const [x, z] = sides(4, 8.6, -5, 3)(), n = 7, g = group(), c = ['#1fa37a', '#2fbd84', '#5ac85f'][i % 3], pts = Array.from({ length: n }, (_, k) => new T.Vector3(Math.sin(k * 0.9 + i) * 0.16, k * rnd(0.3, 0.46), 0)); g.add(mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 40, 0.085, 12), c), at(ball(0.085, c), pts[n - 1].x, pts[n - 1].y, 0)); return put(g, x, z, 1); }),
    [['#ff6f91', -5.3, 2.4, 1], ['#ff9a3d', 5.7, 2.5, 1.1], ['#c77dff', -7.2, 1.6, 1.4], ['#ff6f91', 7.4, 1, 1.4], ['#ffc93d', 3.9, 0.2, 0.8]].map(([c, x, z, s]) => put(group([0, 1, 2, 3, 4, 5].map((k) => { const b = pill(0.11, 0.6 + (k % 3) * 0.25, c); b.position.set(Math.cos(k * 1.05) * 0.24, 0.45, Math.sin(k * 1.05) * 0.24); b.rotation.set(Math.sin(k * 1.05) * 0.45, 0, -Math.cos(k * 1.05) * 0.45); return b; }), pill(0.13, 0.9, c).translateY(0.55)), x, z, s)),
    put(star(0.32, '#ff8a4c'), -3.7, 4, 1, 0, 0.12).rotateX(-1.35), put(star(0.26, '#ff6f91'), 3.9, 4.3, 1, 0, 0.12).rotateX(-1.3), [[-2.9, 3], [3, 2.7], [4.9, 3.7]].map(([x, z]) => put(lathe([[0, 0.16], [0.13, 0.14], [0.22, 0.03], [0.2, 0]], '#ffe3ec'), x, z, 1, 0, 0.1)), Array.from({ length: 22 }, () => put(ball(rnd(0.05, 0.13), '#cfe0ee'), rnd(-7, 7), rnd(1, 7), 1, 0, 0.06))] }),

  space: () => ({ sun: ['#ffe3c9', 2.9, [-6, 7, 6]], sky: ['#8d7bff', 0.95], cam: [[0, 3.1, 14], [0, 3.3, 0], 35], back: ['#0f0f3f', '#5b3aa6'], fog: ['#4a3196', 20, 80], stars: true, kids: [land('#8f7be0', 0.18), hill(-11, -12, 10, 2.4, '#7a67cf'), hill(10, -13, 11, 2.8, '#7462c9'),
    [[-4.8, 2.2, 1.1], [4.9, 1.2, 1.3], [-2.4, 5, 0.5], [2.6, 4.6, 0.6], [-7.6, -2, 1.6], [8, -3, 1.5], [0.4, 0.2, 0.7]].map(([x, z, s]) => { const t = mesh(new T.TorusGeometry(0.7, 0.2, 20, 60), '#a08df0'); t.rotation.x = Math.PI / 2; const d = mesh(new T.CircleGeometry(0.68, 48), '#6553bb'); d.rotation.x = -Math.PI / 2; d.position.y = 0.02; const g = put(group(t, d), x, z, s, 0, 0.12); g.scale.y *= 0.55; return g; }),
    at(ringed(1.75, '#ff9f5a', '#ffd9a0'), 7.4, 7.2, -8), at(ball(1.05, '#4fd1b5'), -8, 7.6, -9), at(ball(0.42, '#ff7eb0'), -3.6, 9.3, -12), [[-6.8, 0.6, 1], [6.8, 0.4, 1.2], [-5.6, 4, 0.6], [5.8, 3.8, 0.55]].map(([x, z, s]) => put(rock('#6a58c4', 0.6), x, z, s, x, 0.1)),
    [['#5ef2d6', -7.4, 2, 1], ['#ff8ad8', 7.6, 2.2, 1.1], ['#5ef2d6', 5.4, -1.5, 0.8]].map(([c, x, z, s]) => put(group([[0, 0, 1], [0.32, -0.35, 0.65], [-0.32, 0.35, 0.7]].map(([dx, r, k]) => { const m = mesh(new T.CylinderGeometry(0.02, 0.2, 1.3 * k, 6), c, { roughness: 0.2, flatShading: true, emissive: c, emissiveIntensity: 0.25 }); m.position.set(dx, 0.6 * k, 0); m.rotation.z = r; return m; })), x, z, s))] }),

  winter: () => ({ sun: ['#ffe9d2', 2.0, [-6, 6, 6]], sky: ['#b9d6ff', 1.35], cam: day.cam, back: ['#6fb2ec', '#e8f4ff'], fog: ['#dbecff', 16, 60], kids: [land('#f6faff', 0.16), hill(-12, -14, 13, 4.2, '#e9f2ff'), hill(11, -16, 14, 5, '#eef5ff'), hill(-7.5, -4, 5.5, 1.3, '#f6faff', 4), hill(8, -4, 5.5, 1.2, '#f6faff', 4),
    [[-6.4, 0.4, 1.9], [6.7, -0.2, 2], [-9, -5, 2], [9.4, -5.5, 2], [-4.9, -3, 1.4], [4.6, -7, 1.6], [-7, -11, 1.8], [7, -12, 1.8], [2.4, -15, 1.6], [-2.5, -16, 1.6]].map(([x, z, s]) => put(pine(['#2f8a72', '#379a7f', '#45a98d'], true), x, z, s, x)),
    put(group([[0.62, 0.55], [0.44, 1.35], [0.32, 1.98]].map(([r, y]) => at(ball(r, '#ffffff'), 0, y, 0)), [-0.11, 0.11].map((x) => at(ball(0.04, '#16224f'), x, 2.06, 0.29)), at(mesh(new T.ConeGeometry(0.06, 0.36, 16).rotateX(Math.PI / 2), '#ff8a2b'), 0, 1.96, 0.46), [1.2, 1.42].map((y) => at(ball(0.045, '#16224f'), 0, y, 0.43)), at(mesh(new T.TorusGeometry(0.3, 0.09, 16, 40).rotateX(Math.PI / 2), '#e5383b'), 0, 1.7, 0), at(box(0.16, 0.5, 0.08, '#e5383b', 0.04), 0.2, 1.45, 0.36), put(tube(0.24, 0.26, 0.32, '#2f5fd0'), 0, 0, 1, 0, 2.24), at(mesh(new T.CylinderGeometry(0.4, 0.4, 0.05, 40), '#2f5fd0'), 0, 2.25, 0), [-1, 1].map((k) => { const a = pill(0.03, 0.62, '#8a5638'); a.rotation.z = -k * 1.05; return at(a, k * 0.7, 1.55, 0); })), 4.7, 2.2, 0.95, -0.3),
    put(group(at(box(2.3, 1.5, 1.8, '#b9774c', 0.08), 0, 0.75, 0), at(roof(2.9, 1.15, 2.2, '#ffffff'), 0, 1.5, 0), at(pane(0.5, 0.5, '#ffd768', { emissive: '#ffb52e', emissiveIntensity: 0.8 }), 0.6, 0.85, 0.92), at(box(0.5, 0.95, 0.1, '#7d4a2c'), -0.45, 0.48, 0.92), at(box(0.35, 0.9, 0.35, '#d9614c'), 0.75, 2.3, -0.2), at(box(0.45, 0.14, 0.45, '#ffffff', 0.07), 0.75, 2.8, -0.2)), -4.3, -1.8, 1.05, 0.35),
    put(rock('#c9dcf2'), -4.8, 3.6, 1.1, 0, 0.1), put(cloud(), -7, -18, 1.7, 0, 9.2), put(cloud(), 7.5, -18, 1.9, 0, 9.6)] }),

  autumn: () => { const A = [['#f28b26', '#f7a93b', '#e8712a'], ['#d9482f', '#e8643a'], ['#f5bd3c', '#f2a52d']]; return { sun: ['#ffe2b0', 2.7, [-6, 6.5, 6]], sky: ['#ffe6c9', 1.1], cam: day.cam, back: ['#f7b860', '#fff1cf'], fog: ['#ffe5b8', 16, 58], kids: [land('#dfae4d', 0.12), path('#f6deb0'), hill(-12, -15, 13, 4.2, '#d99a3f'), hill(12, -16, 14, 4.8, '#e0a645'), hill(0, -25, 18, 4, '#e8b45a'),
    [[-6.3, 0.2, 1.55, 0], [6.5, -0.5, 1.5, 1], [-9.3, -5.5, 1.5, 2], [9.6, -6, 1.5, 0], [-4.6, -8, 1.2, 1], [5, -9, 1.2, 2], [-7.4, -13, 1.3, 0], [8, -14, 1.3, 1]].map(([x, z, s, k]) => put(tree(A[k], '#7d5236'), x, z, s, x)), put(fence(9, '#c98d5a'), -8, 1.2), put(fence(9, '#c98d5a'), 4.9, 1.2),
    [[-4.4, 3, 1], [-3.6, 3.7, 0.65], [4.4, 3.3, 1.1], [5.4, 3.9, 0.7]].map(([x, z, s]) => put(group(Array.from({ length: 8 }, (_, k) => { const b = ball(0.36, '#f07f1f', { roughness: 0.5 }); b.scale.set(0.62, 0.85, 1); b.rotation.y = k * Math.PI / 4 + Math.PI / 2; b.position.set(Math.cos(k * Math.PI / 4) * 0.2, 0.3, -Math.sin(k * Math.PI / 4) * 0.2); return b; }), put(tube(0.04, 0.07, 0.24, '#5a8a3a'), 0, 0, 1, 0, 0.55)), x, z, s)), put(mushroom('#b5562e'), 3.3, 4.2, 0.6), put(mushroom('#b5562e'), -5.6, 3.8, 0.8),
    Array.from({ length: 240 }, (_, i) => { const [x, z] = sides(1.3, 8, -2, 7.5)(), l = ball(0.1, ['#e8643a', '#f7a93b', '#d9482f', '#f5bd3c'][i % 4]); l.scale.set(1.2, 0.14, 0.75); return put(l, x, z, rnd(0.8, 1.4), rnd(6), 0.16); }), grass(['#c98f2f', '#e9c161'], 110, sides(1.6, 9, -2, 8)), put(cloud('#fffaf0'), -6.5, -16, 1.7, 0, 9), put(cloud('#fffaf0'), 7.5, -17, 1.8, 0, 9.4)] }; },

  rainbow: () => ({ sun: ['#fff0e6', 2.1, [-5, 8, 7]], sky: ['#f3dcff', 1.4], cam: day.cam, back: ['#8fc7ff', '#ffe3f1'], fog: ['#ffe3f1', 18, 60], kids: [
    at(group(['#ff5d73', '#ff9f43', '#ffd84a', '#4cc38a', '#4aa8ff', '#9b7bf0'].map((c, i) => mesh(new T.TorusGeometry(7.4 - i * 0.52, 0.27, 24, 120, Math.PI), c, { roughness: 0.55 }))), 0, 0.4, -9),
    [[-7.3, -8, 2.2], [7.3, -8, 2.2], [-5.6, -1, 1.7], [5.8, -1, 1.7], [-7.6, 2, 1.9], [7.8, 2.2, 1.9], [-3.4, 1.4, 1.1], [3.4, 1.5, 1.1], [0, -1.5, 1.6], [-1.8, 3.6, 1.2], [2, 3.7, 1.2], [-5, 4.6, 1.3], [5.2, 4.6, 1.3], [0.2, 5.6, 1]].map(([x, z, s], i) => put(cloud(['#ffffff', '#fff4fb', '#f1f6ff'][i % 3]), x, z, s, 0, 0.1 * s)), Array.from({ length: 16 }, (_, i) => put(cloud('#ffffff'), -15 + i * 2, -14 - (i % 3) * 2, 2, 0, 0)),
    [[-6.6, 5.5, -5, 0.5, '#ffd23f'], [6.3, 6.3, -6, 0.55, '#ffd23f'], [-4.6, 8, -8, 0.36, '#ff9ebb'], [4.2, 8.6, -8, 0.34, '#8fd3ff'], [-7.4, 3, -2, 0.32, '#8fd3ff'], [7, 3.3, -2, 0.34, '#ff9ebb']].map(([x, y, z, r, c]) => { const m = at(star(r, c), x, y, z); m.rotation.set(0.1, x * 0.05, x * 0.07); return m; })] }),

  // Робочий стіл школяра, вид згори: посередині лежить аркуш вправи.
  zoshyt: () => ({ sun: ['#fff3df', 2.3, [-6, 11, -4]], sky: ['#dbe9ff', 1.25], cam: [[0, 15, 4.2], [0, 0, 0.25], 35], back: ['#7fb0ea', '#7fb0ea'], kids: [at(mesh(new T.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), '#8bb8ef'), 0, 0, 0),
    lay(pencil('#ffc928'), -7.2, 0.8, 0.25), lay(pencil('#ff5d73', 2.4), -6.4, 1.2, 0.1), lay(pencil('#38b27a', 2.7), 7.1, -2.4, -0.35),
    put(group(at(box(2.3, 0.3, 3, '#2f5fd0', 0.05), 0, 0.15, 0), at(box(2.15, 0.22, 2.9, '#ffffff', 0.02), 0.06, 0.16, 0), at(box(2.3, 0.06, 3, '#2f5fd0', 0.03), 0, 0.32, 0), at(box(1.2, 0.02, 0.5, '#ffffff', 0.01), 0.05, 0.36, -0.6)), -7, -2.9, 1, 0.22), put(group(at(box(2, 0.28, 2.7, '#ff8f4c', 0.05), 0, 0.15, 0), at(box(0.9, 0.02, 0.9, '#ffe3c4', 0.01), 0, 0.3, 0)), -6.7, -2.8, 0.95, -0.14, 0.36),
    put(group(at(box(0.62, 0.09, 5, '#ffd84a', 0.03, { roughness: 0.35 }), 0, 0.06, 0), Array.from({ length: 24 }, (_, i) => at(box(i % 5 ? 0.16 : 0.28, 0.01, 0.025, '#16224f', 0.004), i % 5 ? -0.21 : -0.15, 0.108, -2.3 + i * 0.2))), 6.6, 1.6, 1, -0.16),
    put(group(at(box(0.75, 0.34, 1.2, '#ff7e9a', 0.1), 0, 0.17, 0), at(box(0.79, 0.37, 0.7, '#ffffff', 0.04), 0, 0.185, 0.16)), 5.4, 4.1, 0.9, 0.6), put(group(blob(0.62, '#e5383b', 0.03, 1.2, { roughness: 0.3 }).translateY(0.55), put(tube(0.035, 0.05, 0.32, '#6d4427'), 0, 0, 1, 0, 1.05), (() => { const l = ball(0.2, '#4faf43'); l.scale.set(1.5, 0.3, 0.7); l.position.set(0.28, 1.25, 0); return l; })()), 7.3, -3.9, 1),
    put(group(mesh(new T.TorusGeometry(0.6, 0.1, 16, 60).rotateX(Math.PI / 2), '#ffffff'), at(mesh(new T.CylinderGeometry(0.62, 0.5, 0.95, 48, 1, true), '#ffffff', { side: T.DoubleSide }), 0, -0.45, 0), at(mesh(new T.CircleGeometry(0.58, 48).rotateX(-Math.PI / 2), '#7a4a2c', { roughness: 0.25 }), 0, -0.12, 0), at(mesh(new T.TorusGeometry(0.3, 0.09, 16, 40), '#ffffff'), 0.8, -0.4, 0)), -7.3, 3.9, 0.95, 0.7, 0.95),
    [['#ff5d73', -5, 4.4], ['#38b27a', -5.7, 3.4], ['#ffc928', 5.6, -4.4], ['#7440c9', 4.8, -3.6], ['#ff8f4c', 4.3, 4.6]].map(([c, x, z]) => put(group(put(tube(0.2, 0.24, 0.1, c), 0, 0), put(tube(0.1, 0.13, 0.22, c), 0, 0, 1, 0, 0.08), put(tube(0.2, 0.18, 0.08, c), 0, 0, 1, 0, 0.28)), x, z, 1))] }),
  // Та сама парта для екрана сторчма: речі лежать угорі й унизу, середина вільна. Зберігається двома смугами.
  'zoshyt-v': () => ({ sun: ['#fff3df', 2.3, [-6, 11, -4]], sky: ['#dbe9ff', 1.25], cam: [[0, 15, 0.01], [0, 0, 0], 50], size: [1200, 2200], back: ['#7fb0ea', '#7fb0ea'], kids: [at(mesh(new T.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), '#8bb8ef'), 0, 0, 0),
    put(group(at(box(2.3, 0.3, 3, '#2f5fd0', 0.05), 0, 0.15, 0), at(box(2.15, 0.22, 2.9, '#ffffff', 0.02), 0.06, 0.16, 0), at(box(2.3, 0.06, 3, '#2f5fd0', 0.03), 0, 0.32, 0)), -2.9, -5.1, 0.95, 0.24), put(group(at(box(2, 0.28, 2.7, '#ff8f4c', 0.05), 0, 0.15, 0), at(box(0.9, 0.02, 0.9, '#ffe3c4', 0.01), 0, 0.3, 0)), -2.5, -5, 0.9, -0.16, 0.36),
    lay(pencil('#38b27a', 2.4), 0.1, -5.9, 1.25), lay(pencil('#ffc928', 2.6), 0.5, -5.1, 1.42),
    put(group(blob(0.62, '#e5383b', 0.03, 1.2, { roughness: 0.3 }).translateY(0.55), put(tube(0.035, 0.05, 0.32, '#6d4427'), 0, 0, 1, 0, 1.05), (() => { const l = ball(0.2, '#4faf43'); l.scale.set(1.5, 0.3, 0.7); l.position.set(0.28, 1.25, 0); return l; })()), 2.9, -5.6, 1.15),
    put(group(at(box(0.62, 0.09, 5, '#ffd84a', 0.03, { roughness: 0.35 }), 0, 0.06, 0), Array.from({ length: 24 }, (_, i) => at(box(i % 5 ? 0.16 : 0.28, 0.01, 0.025, '#16224f', 0.004), i % 5 ? -0.21 : -0.15, 0.108, -2.3 + i * 0.2))), 1.2, 6, 0.95, 1.42),
    put(group(at(box(0.75, 0.34, 1.2, '#ff7e9a', 0.1), 0, 0.17, 0), at(box(0.79, 0.37, 0.7, '#ffffff', 0.04), 0, 0.185, 0.16)), 2.7, 4.7, 0.95, 0.7), lay(pencil('#ff5d73', 2.2), 0.4, 4.7, 1.75),
    put(group(mesh(new T.TorusGeometry(0.6, 0.1, 16, 60).rotateX(Math.PI / 2), '#ffffff'), at(mesh(new T.CylinderGeometry(0.62, 0.5, 0.95, 48, 1, true), '#ffffff', { side: T.DoubleSide }), 0, -0.45, 0), at(mesh(new T.CircleGeometry(0.58, 48).rotateX(-Math.PI / 2), '#7a4a2c', { roughness: 0.25 }), 0, -0.12, 0), at(mesh(new T.TorusGeometry(0.3, 0.09, 16, 40), '#ffffff'), 0.8, -0.4, 0)), -2.9, 5.4, 1, 0.7, 0.95),
    [['#7440c9', 1.6, -4.2], ['#ff5d73', -0.8, -4], ['#38b27a', -1.5, 4.2], ['#ff8f4c', 3.3, 3.7]].map(([c, x, z]) => put(group(put(tube(0.2, 0.24, 0.1, c), 0, 0), put(tube(0.1, 0.13, 0.22, c), 0, 0, 1, 0, 0.08), put(tube(0.2, 0.18, 0.08, c), 0, 0, 1, 0, 0.28)), x, z, 1))] }),
};

// ── Окремі моделі з прозорим тлом ──
const shape = (kid) => ({ sun: ['#ffffff', 2.4, [-5, 8, 7]], sky: ['#eaf2ff', 1.3], cam: [[0, 0, 9], [0, 0, 0], 20], size: [256, 256], kids: [kid] });
const poly = (n, r, a, c) => { const s = new T.Shape(); for (let i = 0; i < n; i++) s[i ? 'lineTo' : 'moveTo'](Math.cos(a + i * 2 * Math.PI / n) * r, Math.sin(a + i * 2 * Math.PI / n) * r); const g = new T.ExtrudeGeometry(s, { depth: 0.3, bevelEnabled: true, bevelSize: 0.2, bevelThickness: 0.2, bevelSegments: 12 }); g.center(); return mesh(g, c, { roughness: 0.4 }); };
const C = { r: '#ec1c2e', o: '#ff8412', y: '#ffd500', g: '#1fae4b', b: '#1b6df2', v: '#8a3fd6' }, orb = (c) => () => shape(ball(1.38, c, { roughness: 0.35 })), cube = (c) => () => shape(box(2.6, 2.6, 0.9, c, 0.28, { roughness: 0.4 }));
export const MODELS = { '1f534': orb(C.r), '1f7e0': orb(C.o), '1f7e1': orb(C.y), '1f7e2': orb(C.g), '1f535': orb(C.b), '1f7e3': orb(C.v), '1f7e5': cube(C.r), '1f7e8': cube(C.y), '1f7e9': cube(C.g), '1f7e6': cube(C.b), '1f53a': () => shape(at(poly(3, 1.45, Math.PI / 2, C.r), 0, 0, 0)), '1f537': () => shape(poly(4, 1.2, 0, C.b)),
  cloud: () => ({ ...shape(cloud()), cam: [[0, 0.02, 9], [0, 0.02, 0], 13.5], size: [420, 250], sky: ['#e3efff', 1.7] }) };

/** Усереднює багато кадрів із різним напрямком світла: виходять м’які тіні й затінення в кутках. */
export async function render(def, W, H, samples) {
  const S = def, scene = new T.Scene(), clear = !S.back;
  const r = new T.WebGLRenderer({ antialias: false, alpha: true, preserveDrawingBuffer: true }); r.setSize(W, H, false);
  r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.setClearColor(0, 0); r.toneMapping = T.NoToneMapping;
  const [from, to, fov] = S.cam, cam = new T.PerspectiveCamera(fov, W / H, 0.5, 200); cam.position.set(...from); cam.lookAt(...to);
  if (S.fog) scene.fog = new T.Fog(...S.fog);
  if (S.back) scene.add(Object.assign(new T.Mesh(new T.SphereGeometry(120, 64, 32), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: { a: { value: new T.Color(S.back[0]) }, b: { value: new T.Color(S.back[1]) }, st: { value: S.stars ? 1 : 0 } }, vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 p;uniform vec3 a,b;uniform float st;float h(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5);}
    void main(){float t=clamp(p.y*2.6,0.,1.);vec3 c=mix(b,a,pow(t,.8));if(st>.5){vec2 u=p.xy*vec2(70.,70.);vec2 i=floor(u);float k=h(i);vec2 o=vec2(h(i+3.),h(i+7.))*.7+.15;float d=length(fract(u)-o);c+=step(.72,k)*smoothstep(.045+.07*k*k*h(i+9.),0.,d)*vec3(1.,.95,.85);c+=.10*vec3(.8,.3,.9)*smoothstep(.35,0.,abs(p.y-.22-p.x*.35));}gl_FragColor=vec4(c,1.);}` })), { renderOrder: -1 }));
  scene.add(...S.kids.flat(5));
  const sun = new T.DirectionalLight(S.sun[0], S.sun[1]), dome = new T.DirectionalLight(S.sky[0], S.sky[1] * 2.1);
  for (const l of [sun, dome]) { l.castShadow = true; l.shadow.mapSize.set(2048, 2048); const k = S.back ? 17 : 3; Object.assign(l.shadow.camera, { left: -k, right: k, top: k, bottom: -k, near: 1, far: 80 }); l.shadow.bias = -0.0006; l.shadow.normalBias = S.back ? 0.03 : 0.01; l.shadow.radius = 1.5; scene.add(l, l.target); l.target.position.set(0, 0, S.back ? -3 : 0); }
  scene.add(new T.HemisphereLight(S.sky[0], S.back?.[1] ?? '#ffffff', 0.55));
  const o = { type: T.HalfFloatType, depthBuffer: true }, one = new T.WebGLRenderTarget(W, H, o); let A = new T.WebGLRenderTarget(W, H, { ...o, type: T.FloatType }), B = A.clone();
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2)), flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), qs = new T.Scene(); qs.add(quad); quad.frustumCulled = false;
  const vs = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
  const mix = new T.ShaderMaterial({ uniforms: { x: { value: null }, y: { value: null }, k: { value: 1 } }, vertexShader: vs, fragmentShader: 'varying vec2 u;uniform sampler2D x,y;uniform float k;void main(){gl_FragColor=mix(texture2D(x,u),texture2D(y,u),k);}', blending: T.NoBlending });
  const base = new T.Vector3(...S.sun[2]).normalize(), v = new T.Vector3();
  for (let i = 0; i < samples; i++) {
    const q = (n, b) => { let f = 1, z = 0; while (n) { f /= b; z += f * (n % b); n = Math.floor(n / b); } return z; }, a = q(i + 1, 2), b = q(i + 1, 3), c = q(i + 1, 5), d = q(i + 1, 7);
    cam.setViewOffset(W, H, a - 0.5, b - 0.5, W, H);
    v.set(c - 0.5, d - 0.5, a - 0.5).multiplyScalar(0.16).add(base).normalize(); sun.position.copy(v).multiplyScalar(35).add(sun.target.position);
    const rr = Math.sqrt(c), th = d * 6.2832; dome.position.set(rr * Math.cos(th), Math.sqrt(1 - c) + 0.08, rr * Math.sin(th) + (S.back ? 0 : 0.5)).multiplyScalar(35).add(dome.target.position);
    r.setRenderTarget(one); r.clear(); r.render(scene, cam);
    mix.uniforms.x.value = A.texture; mix.uniforms.y.value = one.texture; mix.uniforms.k.value = 1 / (i + 1); quad.material = mix; r.setRenderTarget(B); r.render(qs, flat); [A, B] = [B, A];
  }
  quad.material = new T.ShaderMaterial({ blending: T.NoBlending, uniforms: { x: { value: A.texture }, sh: { value: S.shafts ? 1 : 0 } }, vertexShader: vs, fragmentShader: `varying vec2 u;uniform sampler2D x;uniform float sh;
    void main(){vec4 t=texture2D(x,u);vec3 c=t.a>0.?t.rgb/t.a:t.rgb;if(sh>.5){float a=(u.x-.45)*1.7/(1.6-u.y*.75);float s=pow(max(0.,sin(a*16.)*.5+.5),3.)*.6+pow(max(0.,sin(a*27.+1.)*.5+.5),4.)*.4;c+=s*smoothstep(.15,1.,u.y)*.22*vec3(.7,1.,1.);}
    c*=1.24;c=c*(1.+c*.22)/(1.+c*.42);float l=dot(c,vec3(.2126,.7152,.0722));c=max(vec3(0.),mix(vec3(l),c,1.14));c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));gl_FragColor=vec4(clamp(c,0.,1.)*t.a,t.a);}` });
  r.setRenderTarget(null); r.render(qs, flat);
  const url = r.domElement.toDataURL('image/png'); r.dispose(); r.forceContextLoss(); mats.clear(); return url;
}
window.draw = (name, k, samples) => { seed = 7; const d = (SCENES[name] ?? MODELS[name])(), [W, H] = d.size ?? [2560, 1440]; return render(d, Math.round(W * k), Math.round(H * k), samples); };
window.names = [Object.keys(SCENES), Object.keys(MODELS)];
