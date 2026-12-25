// Герої: один скелет, різні вушка, хвости й кольори. Речі з «Мого героя» кріпляться до тих самих місць.
import { craft } from './shows.js';
import { friends } from './friends.js';
import { T, TAU, put, move, weld, shade, patch, sph, cyl, cone, cap, ring, box, flat, star, lathe, mesh, group, at, MAT, lerp } from './kit.js';

const INK = '#1b2140';
const ear = (c, inner, p, s, r = [0, 0, 0]) => [put(sph(), c, p, s, r), inner && put(sph(), inner, [p[0], p[1] - 0.01, p[2] + s[2] * 0.62], [s[0] * 0.6, s[1] * 0.68, s[2] * 0.6], r)];
const both = (f) => [f(-1), f(1)];
const BEAK = (c, y, z, w, len = 0.13) => [put(cone(4), c, [0, y, z + len * 0.4], [w, len * 1.5, w * 0.72], [1.72, 0.785, 0]), put(sph(10, 8), c, [0, y - 0.005, z - 0.03], [w * 0.9, w * 0.62, 0.05])];
const CHEEKS = (c = '#ff9ebb') => both((k) => put(sph(14, 10), c, [k * 0.36, -0.13, 0.315], [0.09, 0.058, 0.04], [0, k * 0.7, 0]));
/** Голочки їжачка: рівномірно по кулі, лише там, де дозволяє ok. */
const spikes = (n, [a, b, c], ok, len, y0 = 0, z0 = 0) => { const out = [], v = new T.Vector3(); for (let i = 0; i < n * 2; i++) { const y = 1 - (i + 0.5) / n, s = Math.sqrt(1 - y * y), f = i * 2.39996, x = Math.cos(f) * s, z = Math.sin(f) * s; if (!ok(x, y, z)) continue; v.set(x, y + 0.12, z - 0.35).normalize(); out.push(put(cone(5), i % 3 ? '#7d5436' : '#b98b5d', [x * a + v.x * len * 0.3, y * b + y0 + v.y * len * 0.3, z * c + z0 + v.z * len * 0.3], [0.075, len, 0.075], [Math.asin(v.z), 0, Math.atan2(-v.x, v.y)])); } return out; };
/** Вишивка на сорочці й намисто. */
const EMBROIDERY = () => [put(box(0.13, 0.36, 0.05, 0.02), '#ffffff', [0, 0.12, 0.33], 1, [-0.12, 0, 0]), [0.24, 0.12, 0].map((y, i) => [put(box(0.075, 0.075, 0.03, 0.01), '#e0353f', [0, y, 0.35 + i * 0.012], 1, [-0.12, 0, 0.785]), put(box(0.03, 0.03, 0.03, 0.005), '#1b2140', [0, y, 0.365 + i * 0.012], 1, [-0.12, 0, 0.785])])];
/** Вінок: маки, соняшники, волошки й ромашки. */
const WREATH = () => { const c = ['#e5383b', '#ffd23f', '#3f7cf0', '#ffffff', '#ff7eb0']; return [put(ring(0.13), '#3f9e4a', [0, 0.4, 0.02], [0.46, 0.44, 0.46], [1.4, 0, 0]), Array.from({ length: 11 }, (_, i) => { const a = (i / 11) * TAU + 0.28, x = Math.sin(a) * 0.46, z = Math.cos(a) * 0.45 + 0.02, y = 0.41 + Math.cos(a) * 0.075; return [Array.from({ length: 5 }, (_, j) => { const b = j * TAU / 5; return put(sph(8, 6), c[i % 5], [x + Math.cos(b) * 0.065 * Math.cos(a), y + 0.02 + Math.sin(b) * 0.065, z - Math.cos(b) * 0.065 * Math.sin(a)], 0.052); }), put(sph(8, 6), c[i % 5] === '#ffd23f' ? '#8a4a1f' : '#ffd23f', [x * 1.09, y + 0.02, 0.02 + (z - 0.02) * 1.09], 0.042)]; })]; };
/** c — шерсть, b — животик і мордочка, d — темніша деталь; add(c) — вушка та інше на голові, tail(c) — хвіст. */
const KINDS = {
  fox: { c: '#ff8a3c', b: '#fff4e6', d: '#7a3b1c', add: () => [both((k) => [put(cone(4), '#ff8a3c', [k * 0.33, 0.55, 0], [0.2, 0.42, 0.13], [0, 0, -k * 0.25]), put(cone(4), '#5b2b17', [k * 0.35, 0.62, 0.02], [0.12, 0.24, 0.11], [0, 0, -k * 0.25])]), both((k) => put(sph(20, 14), '#fff4e6', [k * 0.225, -0.165, 0.262], [0.225, 0.185, 0.205]))], tail: () => [put(sph(), '#ff8a3c', [0, 0.2, -0.45], [0.18, 0.2, 0.34], [-0.6, 0, 0]), put(sph(), '#fff4e6', [0, 0.42, -0.72], [0.13, 0.14, 0.2], [-0.6, 0, 0])] },
  bear: { c: '#a9714b', b: '#e9c9a4', d: '#6d4427', add: () => both((k) => ear('#a9714b', '#e9c9a4', [k * 0.38, 0.42, 0], [0.17, 0.17, 0.1])), tail: () => put(sph(), '#a9714b', [0, 0.02, -0.3], 0.1) },
  cat: { c: '#8f9bb8', b: '#ffffff', d: '#5e6a8a', add: () => [both((k) => [put(cone(4), '#8f9bb8', [k * 0.32, 0.52, 0], [0.19, 0.34, 0.12], [0, 0, -k * 0.22]), put(cone(4), '#ffb3c6', [k * 0.32, 0.5, 0.05], [0.11, 0.21, 0.09], [0, 0, -k * 0.22])]), [-0.14, 0, 0.14].map((x) => put(sph(), '#5e6a8a', [x, 0.47, 0.2], [0.035, 0.09, 0.1], [-0.6, 0, 0]))], tail: () => [put(cap(0.07, 0.5), '#8f9bb8', [0, 0.25, -0.42], 1, [-0.5, 0, 0]), put(sph(), '#5e6a8a', [0, 0.54, -0.58], 0.09)] },
  bunny: { brow: '#b39a94', c: '#f6f1ee', b: '#ffffff', d: '#d9c9c4', add: () => both((k) => ear('#f6f1ee', '#ffb3c6', [k * 0.17, 0.72, -0.02], [0.11, 0.38, 0.08], [0, 0, -k * 0.16])), tail: () => put(sph(), '#ffffff', [0, 0, -0.32], 0.14) },
  panda: { c: '#ffffff', b: '#ffffff', d: '#262b3f', limb: '#262b3f', add: () => [both((k) => put(sph(), '#262b3f', [k * 0.38, 0.4, 0], [0.16, 0.16, 0.1])), both((k) => put(sph(), '#262b3f', [k * 0.2, 0.03, 0.4], [0.14, 0.17, 0.09], [0, 0, k * 0.5]))], tail: () => put(sph(), '#262b3f', [0, 0, -0.3], 0.1) },
  dino: { c: '#5cc46a', b: '#e6f7b8', d: '#ff9f43', add: () => [0.5, 0.36, 0.12].map((y, i) => put(cone(4), '#ff9f43', [0, y, [-0.02, -0.3, -0.48][i]], [0.09, 0.24, 0.13], [-[0.1, 0.9, 1.5][i], 0, 0])), tail: () => [put(cone(10), '#5cc46a', [0, 0, -0.5], [0.2, 0.7, 0.2], [-1.75, 0, 0]), put(cone(4), '#ff9f43', [0, 0.2, -0.46], [0.07, 0.2, 0.1], [-0.2, 0, 0])] },
  robot: { c: '#7fb4ea', b: '#dcecfb', d: '#41618f', robot: true, add: () => [put(cyl(), '#41618f', [0, 0.6, 0], [0.03, 0.25, 0.03]), put(sph(), '#ff5d73', [0, 0.76, 0], 0.085), both((k) => put(cyl(), '#41618f', [k * 0.52, 0, 0], [0.14, 0.1, 0.14], [0, 0, Math.PI / 2]))] },
  unicorn: { c: '#fdf7ff', b: '#ffffff', d: '#c79bff', add: () => [put(cone(10), '#ffcf3d', [0, 0.68, 0.18], [0.08, 0.38, 0.08], [0.25, 0, 0]), both((k) => ear('#fdf7ff', '#ffb3c6', [k * 0.3, 0.5, 0], [0.09, 0.17, 0.07], [0, 0, -k * 0.3])), [['#ff8fc4', 0.46, 0.05], ['#b79cf2', 0.4, -0.2], ['#7fd0ff', 0.2, -0.38], ['#ff8fc4', -0.04, -0.44]].map(([c, y, z]) => put(sph(), c, [0, y, z], [0.13, 0.18, 0.18]))], tail: () => ['#ff8fc4', '#b79cf2', '#7fd0ff'].map((c, i) => put(sph(), c, [(i - 1) * 0.07, 0.02 - i * 0.05, -0.42], [0.08, 0.1, 0.26], [0.5, 0, 0])) },
  bee: { c: '#ffc933', b: '#fff0b8', d: '#3a2a1a', wings: true, stripes: '#3a2a1a', add: () => both((k) => [put(cyl(), '#3a2a1a', [k * 0.17, 0.6, 0.06], [0.022, 0.26, 0.022], [0.2, 0, -k * 0.35]), put(sph(), '#3a2a1a', [k * 0.22, 0.74, 0.09], 0.065)]), tail: () => put(cone(8), '#3a2a1a', [0, -0.05, -0.36], [0.06, 0.18, 0.06], [-1.57, 0, 0]) },
  turtle: { c: '#8fd06b', b: '#f3edb5', d: '#4f8f45', shell: true, add: () => [], tail: () => put(cone(8), '#8fd06b', [0, -0.12, -0.42], [0.07, 0.2, 0.07], [-1.8, 0, 0]) },
  // face — мордочка замість звичайної, mouth — де рот [y, z], body і legs — одяг, hat — на скільки підняти головний убір.
  penguin: { brow: '#1b2140', c: '#34436b', b: '#ffffff', d: '#ff9f2e', mouth: [-0.265, 0.455], face: () => [both((k) => put(sph(22, 16), '#ffffff', [k * 0.17, -0.02, 0.2], [0.27, 0.32, 0.27])), put(sph(20, 14), '#ffffff', [0, -0.2, 0.2], [0.34, 0.22, 0.24]), BEAK('#ff9f2e', -0.125, 0.5, 0.1), CHEEKS()], add: () => put(cone(5), '#34436b', [0, 0.53, 0.02], [0.07, 0.2, 0.07], [0.5, 0, 0]), tail: () => put(cone(6), '#34436b', [0, -0.22, -0.32], [0.12, 0.2, 0.06], [-2.1, 0, 0]) },
  owl: { brow: '#5f3a20', c: '#a8754a', b: '#f8e6c6', d: '#ee9a2f', mouth: [-0.27, 0.44], face: () => [both((k) => [put(sph(24, 16), '#8a5a35', [k * 0.205, 0.03, 0.245], [0.265, 0.275, 0.2]), put(sph(24, 16), '#f8e6c6', [k * 0.195, 0.03, 0.285], [0.235, 0.25, 0.19])]), BEAK('#f2a33a', -0.115, 0.5, 0.075, 0.15), CHEEKS()], add: () => both((k) => [put(cone(5), '#8a5a35', [k * 0.34, 0.5, 0.04], [0.13, 0.36, 0.1], [0.1, 0, -k * 0.5]), put(cone(5), '#f0c894', [k * 0.335, 0.48, 0.09], [0.07, 0.22, 0.06], [0.1, 0, -k * 0.5])]), tail: () => [put(cone(5), '#8a5a35', [0, -0.25, -0.34], [0.16, 0.34, 0.06], [-2.3, 0, 0]), [[-0.1, 0.05], [0.1, 0.05], [0, -0.05], [-0.13, -0.15], [0.13, -0.15], [0, -0.22]].map(([x, y]) => put(sph(8, 6), '#c08a55', [x, y, 0.32 - Math.abs(y + 0.05) * 0.18], [0.045, 0.03, 0.02]))] },
  koala: { c: '#a4aec6', b: '#eef1f8', d: '#68718e', nose: [0.105, 0.14, 0.07], add: () => both((k) => [put(sph(20, 14), '#a4aec6', [k * 0.5, 0.26, -0.02], [0.27, 0.27, 0.13]), put(sph(18, 12), '#ffffff', [k * 0.51, 0.25, 0.06], [0.18, 0.18, 0.09]), put(sph(12, 8), '#ffc2d2', [k * 0.5, 0.24, 0.115], [0.1, 0.11, 0.05])]), tail: () => put(sph(), '#a4aec6', [0, -0.05, -0.28], 0.08) },
  lion: { c: '#f9bd55', b: '#fff1d6', d: '#a8521b', add: () => [Array.from({ length: 13 }, (_, i) => { const a = i * TAU / 13 + 0.24; return put(sph(14, 10), i % 2 ? '#c4631f' : '#d97a2b', [Math.sin(a) * 0.5, Math.cos(a) * 0.47 - 0.01, -0.06], [0.2, 0.2, 0.2]); }), Array.from({ length: 9 }, (_, i) => { const a = i * TAU / 9; return put(sph(12, 8), '#b05518', [Math.sin(a) * 0.36, Math.cos(a) * 0.34, -0.3], 0.22); }), both((k) => ear('#f9bd55', '#ffd9a8', [k * 0.36, 0.42, 0.08], [0.13, 0.13, 0.08]))], tail: () => [put(cap(0.045, 0.5), '#f9bd55', [0, 0.16, -0.42], 1, [-0.6, 0, 0]), put(sph(), '#b05518', [0, 0.44, -0.62], [0.11, 0.14, 0.11])] },
  elephant: { c: '#93b7e6', b: '#dcebfd', d: '#5f82b6', mouth: [-0.2, 0.452, 2.5], face: () => [[[0, -0.09, 0.48, 0.12], [0, -0.18, 0.545, 0.11], [0.01, -0.275, 0.585, 0.102], [0.035, -0.365, 0.61, 0.095], [0.085, -0.435, 0.635, 0.088], [0.155, -0.465, 0.66, 0.082], [0.225, -0.445, 0.685, 0.076]].map(([x, y, z, q]) => put(sph(16, 12), '#93b7e6', [x, y, z], q)), put(sph(12, 8), '#ffb3c6', [0.27, -0.42, 0.7], [0.045, 0.05, 0.05]), CHEEKS()], add: () => [both((k) => [put(sph(22, 16), '#7fa5d8', [k * 0.6, 0.02, -0.06], [0.33, 0.4, 0.07], [0, -k * 0.35, k * 0.12]), put(sph(18, 12), '#ffc0d0', [k * 0.6, 0, 0.0], [0.23, 0.29, 0.05], [0, -k * 0.35, k * 0.12])]), [-0.08, 0.05].map((x) => put(cap(0.025, 0.1), '#5f82b6', [x, 0.53, 0.02], 1, [0, 0, -x * 3]))], tail: () => [put(cap(0.03, 0.26), '#93b7e6', [0, 0, -0.38], 1, [-0.9, 0, 0]), put(sph(8, 6), '#5f82b6', [0, 0.1, -0.52], 0.06)] },
  hedgehog: { c: '#f4d8b4', b: '#fff4e2', d: '#7d5436', add: () => [spikes(64, [0.5, 0.47, 0.45], (x, y, z) => z < 0.28 - y * 0.2 && y > -0.62, 0.3), put(sph(22, 16), '#7d5436', [0, 0.05, -0.08], [0.52, 0.49, 0.44]), both((k) => ear('#f4d8b4', '#ffc0b0', [k * 0.38, 0.3, 0.2], [0.11, 0.11, 0.07]))], tail: () => [put(sph(18, 14), '#7d5436', [0, 0.02, -0.07], [0.36, 0.39, 0.3]), spikes(40, [0.34, 0.38, 0.32], (x, y, z) => z < -0.05, 0.22, 0.02, -0.05)] },
  frog: { c: '#6fcf53', b: '#ecf9bd', d: '#3b9440', hat: 0.09, nose: false, mouth: [-0.16, 0.475, 1.7], face: () => [put(sph(22, 16), '#ecf9bd', [0, -0.2, 0.19], [0.4, 0.2, 0.28]), both((k) => [put(sph(8, 6), '#3b9440', [k * 0.055, -0.03, 0.485], [0.018, 0.014, 0.012])]), CHEEKS()], add: () => both((k) => put(sph(20, 16), '#6fcf53', [k * 0.215, 0.33, 0.2], [0.2, 0.215, 0.2])), eyes: [0.315, 0.375], tail: () => [[-0.16, 0.2], [0.14, 0.05], [-0.05, -0.12]].map(([x, y]) => put(sph(10, 8), '#3b9440', [x, y, -0.27], [0.08, 0.07, 0.05])) },
  monkey: { c: '#a4673d', b: '#fbdcb8', d: '#6b4023', face: () => [both((k) => put(sph(20, 14), '#fbdcb8', [k * 0.17, 0.06, 0.24], [0.235, 0.24, 0.24])), put(sph(22, 16), '#fbdcb8', [0, -0.18, 0.27], [0.33, 0.215, 0.24]), put(sph(12, 8), '#8a5431', [0, -0.075, 0.51], [0.06, 0.036, 0.034]), CHEEKS()], add: () => [both((k) => [put(sph(18, 12), '#a4673d', [k * 0.56, 0.03, -0.02], [0.18, 0.2, 0.09]), put(sph(14, 10), '#fbc9a0', [k * 0.57, 0.02, 0.05], [0.115, 0.135, 0.06])]), [-0.09, 0.02, 0.11].map((x, i) => put(cone(5), '#a4673d', [x, 0.53, 0.05], [0.06, [0.16, 0.22, 0.15][i], 0.06], [0.2, 0, -x * 3]))], tail: () => [put(ring(0.17, 4.6), '#a4673d', [0, 0.34, -0.5], 0.22, [0, 1.57, 0]), put(cap(0.045, 0.24), '#a4673d', [0, 0.06, -0.4], 1, [-1, 0, 0])] },
  dragon: { c: '#ef5f62', b: '#ffe9b4', d: '#b1323f', add: () => [both((k) => [put(cone(10), '#ffd166', [k * 0.25, 0.56, -0.02], [0.08, 0.34, 0.08], [-0.35, 0, -k * 0.35]), put(flat([[0, 0], [k * 0.3, 0.2], [k * 0.24, 0.02], [k * 0.3, -0.14]], 0.03, 0.015), '#ffb347', [k * 0.44, 0.05, -0.08], 1, [0, k * 0.5, 0])]), [0.52, 0.42, 0.2].map((y, i) => put(cone(4), '#ffd166', [0, y, [-0.02, -0.28, -0.46][i]], [0.07, 0.2, 0.1], [-[0.1, 0.8, 1.4][i], 0, 0])), both((k) => put(sph(8, 6), '#b1323f', [k * 0.06, -0.06, 0.53], [0.024, 0.018, 0.02]))], nose: false, tail: () => [put(cone(10), '#ef5f62', [0, 0.02, -0.5], [0.17, 0.72, 0.17], [-1.9, 0, 0]), put(cone(4), '#ffd166', [0, 0.17, -0.87], [0.17, 0.24, 0.06], [-1.4, 0, 0]), both((k) => put(flat([[0, 0], [k * 0.36, 0.42], [k * 0.72, 0.34], [k * 0.6, 0.12], [k * 0.42, 0.1], [k * 0.34, -0.08], [k * 0.16, -0.04]], 0.04, 0.02), '#ffb347', [k * 0.14, 0.14, -0.28], 1, [0, k * 0.35, 0]))] },
  alien: { c: '#a98bff', b: '#e6dcff', d: '#5f3fc0', nose: false, third: true, add: () => [both((k) => [put(cap(0.026, 0.24), '#5f3fc0', [k * 0.24, 0.56, 0], 1, [0, 0, -k * 0.35]), put(sph(14, 10), '#7dffcf', [k * 0.31, 0.75, 0], 0.095)]), [[-0.4, 0.22, 0.14], [0.42, 0.26, 0.02], [0.3, 0.36, -0.2], [-0.3, 0.3, -0.28]].map(([x, y, z], i) => put(sph(10, 8), '#8463ea', [x, y, z], [0.09, 0.08, 0.08 + i * 0.01]))], tail: () => [-0.13, 0.13].map((x) => put(sph(10, 8), '#8463ea', [x, 0.1 - x, -0.27], [0.08, 0.08, 0.05])) },
  kozak: { brow: '#5a331d', c: '#ffd7b5', b: '#ffe9d4', d: '#a92430', body: '#ffffff', legs: '#2d63d8', nose: [0.06, 0.05, 0.055, '#f7b48e'], face: () => [put(sph(20, 14), '#ffd7b5', [0, -0.14, 0.3], [0.25, 0.18, 0.2]), CHEEKS(), both((k) => [put(cap(0.042, 0.13), '#5a331d', [k * 0.1, -0.135, 0.505], 1, [0, k * 0.35, k * 1.25]), put(cap(0.032, 0.1), '#5a331d', [k * 0.21, -0.215, 0.44], 1, [0, 0, k * 0.35])])], mouth: [-0.245, 0.472], add: () => [both((k) => put(sph(14, 10), '#ffcaa3', [k * 0.53, -0.01, 0], [0.08, 0.12, 0.07])), put(sph(16, 12), '#5a331d', [0.02, 0.48, 0.0], [0.17, 0.09, 0.17]), [[0.13, 0.53, 0.1, 0.1], [0.24, 0.5, 0.17, 0.088], [0.33, 0.42, 0.22, 0.076], [0.39, 0.32, 0.24, 0.062], [0.42, 0.22, 0.24, 0.046]].map(([x, y, z, q]) => put(sph(12, 8), '#5a331d', [x, y, z], q))], tail: () => [EMBROIDERY(), put(ring(0.2), '#e0353f', [0, -0.17, 0], [0.33, 0.31, 0.34], [1.57, 0, 0]), put(box(0.12, 0.28, 0.05, 0.02), '#e0353f', [0.2, -0.3, 0.27], 1, [-0.1, 0, 0.12])] },
  kozachka: { brow: '#7a3f1c', c: '#ffd9bb', b: '#ffeadb', d: '#b3262f', body: '#ffffff', nose: [0.045, 0.038, 0.045, '#f7b48e'], hat: 0.1, face: () => [put(sph(20, 14), '#ffd9bb', [0, -0.15, 0.3], [0.23, 0.16, 0.18]), CHEEKS('#ff8fa6')], add: () => [put(new T.SphereGeometry(1, 26, 16, 0, 7, 0, 1.5), '#8b4a22', [0, 0.05, -0.05], [0.565, 0.51, 0.53], [-0.36, 0, 0]), both((k) => put(sph(18, 12), '#8b4a22', [k * 0.26, 0.36, 0.28], [0.27, 0.12, 0.13], [0.35, k * 0.4, -k * 0.45])), both((k) => [[0.5, -0.2, 0.1, 0.12], [0.52, -0.34, 0.16, 0.11], [0.5, -0.47, 0.22, 0.1], [0.46, -0.59, 0.27, 0.09]].map(([x, y, z, q]) => put(sph(12, 10), '#8b4a22', [k * x, y, z], q)).concat(put(sph(10, 8), '#e0353f', [k * 0.45, -0.66, 0.3], [0.075, 0.05, 0.075]), put(sph(10, 8), '#8b4a22', [k * 0.44, -0.74, 0.3], [0.06, 0.09, 0.06]))), WREATH()], tail: () => [EMBROIDERY(), put(new T.CylinderGeometry(0.3, 0.47, 0.34, 26, 1, true), '#d92f3c', [0, -0.24, 0]), put(ring(0.05), '#ffd23f', [0, -0.4, 0], [0.47, 0.47, 0.5], [1.57, 0, 0]), put(ring(0.13), '#2d63d8', [0, -0.1, 0], [0.315, 0.3, 0.3], [1.57, 0, 0])] },
  ...friends({ ear, BEAK, CHEEKS }),
};
export const KIND_NAMES = Object.keys(KINDS);

/** Чи малювати пухнастий ворс: слабкі пристрої обходяться звичайним матеріалом. */
export const quality = { plush: true };
const PLUSH = () => (quality.plush ? new T.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.8, sheen: 0.85, sheenRoughness: 0.45, sheenColor: new T.Color('#8d8796') }) : new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.76 }));
/** Ворсиста іграшка. bend — код вершин, sway — пружина, що хитає вушка, хвіст і плащ. */
export const plush = (bend = '', sway = null) => patch(PLUSH(), `plush${bend}${quality.plush}`, bend, sway ? { sway: { value: sway } } : {}, sway ? 'uniform vec2 sway;' : '');
const EARS = 'float q=max(transformed.y-.34,0.);transformed.x+=sway.x*q*q*2.2;transformed.z+=sway.y*q*q*2.2;';
const TAIL = 'float q=max(-transformed.z-.26,0.);transformed.x+=sway.x*q*2.;transformed.y+=sway.y*q*1.4;';
const IRIS = { fox: '#2fae7a', bear: '#9a6630', cat: '#39b9de', bunny: '#e8658f', panda: '#6a8cf0', dino: '#f08a2c', unicorn: '#9b6bf0', bee: '#c98a1c', turtle: '#3fa35a', penguin: '#3f8cf0', owl: '#ff9f1c', koala: '#5b7fd6', lion: '#c9791c', elephant: '#4a7fe0', hedgehog: '#7a4f2c', frog: '#f0a52c', monkey: '#7a4a22', dragon: '#2fb37a', alien: '#22b8a6', kozak: '#3f8cf0', kozachka: '#3f8cf0' };
const eyes = (robot, iris) => both((k) => (robot ? [put(box(0.24, 0.3, 0.05, 0.05), '#17345f', [k * 0.18, 0, 0]), put(sph(), '#7df9ff', [k * 0.18, 0, 0.03], [0.07, 0.095, 0.03])]
  : [put(sph(20, 16), '#ffffff', [k * 0.192, 0, 0], [0.118, 0.145, 0.055], [0, k * 0.28, 0]), put(sph(20, 16), iris, [k * 0.186, -0.004, 0.022], [0.094, 0.12, 0.045], [0, k * 0.24, 0]), put(sph(20, 16), INK, [k * 0.183, 0.008, 0.04], [0.071, 0.096, 0.036], [0, k * 0.22, 0]), put(sph(10, 8), '#ffffff', [k * 0.183 + 0.03, 0.052, 0.068], [0.031, 0.037, 0.014]), put(sph(8, 6), '#ffffff', [k * 0.183 - 0.026, -0.04, 0.066], [0.016, 0.018, 0.01])]));

/** Речі: де кріпиться й з чого зроблена. Місця: head, face, neck, back. */
export const WEAR = {
  cap: ['head', () => [put(new T.SphereGeometry(1, 20, 10, 0, 7, 0, 1.45), '#e5383b', [0, 0.17, 0], [0.55, 0.47, 0.55]), put(cyl(), '#c42a2d', [0, 0.24, 0.5], [0.33, 0.05, 0.3]), put(sph(), '#ffffff', [0, 0.64, 0], 0.055)]],
  crown: ['head', () => [put(cyl(1, 0.92, 20), '#ffc93d', [0, 0.52, 0], [0.33, 0.16, 0.33]), Array.from({ length: 6 }, (_, i) => { const a = i * 1.047; return [put(cone(4), '#ffc93d', [Math.cos(a) * 0.28, 0.68, Math.sin(a) * 0.28], [0.1, 0.2, 0.1]), put(sph(8, 6), ['#ff5d73', '#4aa8ff'][i % 2], [Math.cos(a) * 0.28, 0.79, Math.sin(a) * 0.28], 0.045)]; })]],
  wizard: ['head', () => [put(cyl(1, 1, 22), '#5b3fc4', [0, 0.4, 0], [0.62, 0.05, 0.62]), put(cone(16), '#6d4fe0', [0, 0.8, -0.03], [0.37, 0.8, 0.37], [-0.1, 0, 0]), put(star(1, 0.3), '#ffd84a', [0.05, 0.68, 0.3], 0.1, [-0.35, 0, 0]), put(cyl(1, 1, 20), '#ffd84a', [0, 0.46, 0], [0.365, 0.08, 0.365])]],
  party: ['head', () => [put(cone(16), '#ff7eb0', [0, 0.72, 0], [0.26, 0.56, 0.26]), [0.56, 0.72].map((y, i) => put(ring(0.1), '#fff3a8', [0, y, 0], [0.235 - i * 0.075, 0.235 - i * 0.075, 0.3], [1.57, 0, 0])), put(sph(), '#7fd0ff', [0, 1.02, 0], 0.085)]],
  helmet: ['head', () => [put(new T.SphereGeometry(1, 22, 14, 0, 7, 0, 1.62), '#f2f5fb', [0, 0.06, -0.06], [0.67, 0.65, 0.62], [-0.42, 0, 0]), put(ring(0.09, Math.PI), '#ff8a3c', [0, 0.06, -0.06], [0.63, 0.66, 0.9], [-0.42, Math.PI / 2, 0])]],
  chef: ['head', () => [put(cyl(1, 1, 20), '#ffffff', [0, 0.52, 0], [0.33, 0.2, 0.33]), [[0, 0.76, 0, 0.26], [-0.22, 0.7, 0.06, 0.19], [0.22, 0.7, 0.06, 0.19], [0, 0.7, -0.2, 0.2], [0, 0.7, 0.2, 0.18]].map(([x, y, z, r]) => put(sph(), '#ffffff', [x, y, z], r))]],
  bow: ['head', () => [both((k) => put(sph(), '#ff5d8f', [k * 0.17, 0.53, 0.18], [0.16, 0.12, 0.07], [0, 0, k * 0.35])), put(sph(), '#ffd84a', [0, 0.52, 0.22], 0.065)]],
  glasses: ['face', () => [both((k) => put(ring(0.15), '#e5383b', [k * 0.2, 0.03, 0.51], [0.15, 0.15, 0.15])), put(cap(0.02, 0.1), '#e5383b', [0, 0.05, 0.53], 1, [0, 0, 1.57])]],
  shades: ['face', () => [both((k) => put(box(0.3, 0.2, 0.06, 0.04), '#1b2140', [k * 0.19, 0.04, 0.51], 1, [0, k * 0.2, 0])), put(box(0.2, 0.05, 0.05, 0.02), '#1b2140', [0, 0.1, 0.53])]],
  phones: ['face', () => [put(ring(0.09, Math.PI), '#2447d8', [0, 0.06, 0], [0.57, 0.6, 0.6]), both((k) => put(cyl(1, 1, 16), '#ffd84a', [k * 0.55, 0, 0], [0.18, 0.13, 0.18], [0, 0, 1.57]))]],
  scarf: ['neck', () => [put(ring(0.36), '#e5383b', [0, 0.36, 0], [0.27, 0.27, 0.36], [1.57, 0, 0]), put(box(0.15, 0.36, 0.07, 0.03), '#e5383b', [0.16, 0.2, 0.31], 1, [-0.12, 0, 0.12]), put(box(0.16, 0.07, 0.075, 0.03), '#ffffff', [0.145, 0.09, 0.325], 1, [-0.12, 0, 0.12])]],
  cape: ['back', () => [put(flat([[-0.2, 0.36], [0.2, 0.36], [0.42, -0.36], [0.2, -0.3], [0, -0.38], [-0.2, -0.3], [-0.42, -0.36]], 0.03, 0.02), '#7440c9', [0, 0.02, -0.33], 1, [0.32, 0, 0]), put(ring(0.16), '#ffd84a', [0, 0.36, 0], [0.24, 0.24, 0.3], [1.57, 0, 0])]],
  wreath: ['head', () => WREATH()],
  pirate: ['head', () => [put(flat([[-0.62, 0], [-0.44, 0.1], [-0.3, 0.36], [0, 0.48], [0.3, 0.36], [0.44, 0.1], [0.62, 0], [0.3, -0.07], [0, -0.1], [-0.3, -0.07]], 0.3, 0.05), '#262b3f', [0, 0.42, 0.06], 1, [-0.12, 0, 0]), put(sph(16, 12), '#ffffff', [0, 0.62, 0.23], [0.105, 0.1, 0.05]), put(box(0.11, 0.07, 0.05, 0.02), '#ffffff', [0, 0.53, 0.25]), both((k) => [put(sph(8, 6), '#262b3f', [k * 0.04, 0.62, 0.275], [0.027, 0.03, 0.015]), put(cap(0.02, 0.2), '#ffffff', [0, 0.52, 0.225], 1, [0, 0, k * 1.1])])]],
  halo: ['head', () => [put(ring(0.13), '#ffd84a', [0, 0.95, 0], [0.3, 0.3, 0.3], [1.35, 0, 0])]],
  tie: ['neck', () => [both((k) => put(cone(4), '#e5383b', [k * 0.1, 0.31, 0.33], [0.11, 0.17, 0.05], [0, 0, k * 1.57])), put(sph(10, 8), '#ffd84a', [0, 0.31, 0.36], [0.045, 0.05, 0.04])]],
  medal: ['neck', () => [put(ring(0.07), '#2f7de1', [0, 0.3, 0.02], [0.25, 0.27, 0.28], [1.2, 0, 0]), put(cyl(1, 1, 24), '#ffc93d', [0, 0.06, 0.36], [0.125, 0.045, 0.125], [1.45, 0, 0]), put(star(1, 0.3), '#fff3a8', [0, 0.06, 0.385], 0.075, [-0.12, 0, 0])]],
  wings: ['back', () => both((k) => [[0.2, 0.3, 0.36, 0.13, 0.5], [0.27, 0.16, 0.32, 0.12, 0.15], [0.25, 0.03, 0.25, 0.1, -0.25]].map(([x, y, a, b, q]) => put(sph(16, 10), '#ffffff', [k * (x + 0.16), y, -0.32], [a, b, 0.05], [0, k * 0.3, k * q])))],
  pack: ['back', () => [put(box(0.44, 0.5, 0.24, 0.09), '#2f7de1', [0, 0.12, -0.36]), put(box(0.32, 0.2, 0.1, 0.05), '#ffd84a', [0, 0.04, -0.49]), both((k) => put(ring(0.1, Math.PI), '#1f5bb0', [k * 0.16, 0.14, -0.05], [0.22, 0.27, 0.35], [0, k * 1.57, 0]))]],
};

/** hero = {kind, wear:[…]}, bare — лише речі без самого героя. Повертає об’єкт із методами pose(name) та tick(dt). */
export function makeHero({ kind = 'fox', wear = [], bare = false } = {}) {
  const K = KINDS[kind] ?? KINDS.fox, limb = K.limb ?? K.c, on = (slot) => wear.filter((w) => WEAR[w]?.[0] === slot).map((w) => WEAR[w][1]());
  const headG = K.robot ? put(box(0.92, 0.8, 0.8, 0.2), K.c) : put(sph(26, 20), K.c, [0, 0, 0], [0.53, 0.49, 0.48]);
  const muzzle = K.robot ? [put(box(0.7, 0.42, 0.06, 0.03), K.b, [0, 0.03, 0.4])]
    : K.face ? [K.face(), K.nose && put(sph(14, 10), K.nose[3], [0, -0.06, 0.505], K.nose.slice(0, 3))]
    : [put(sph(20, 14), K.b, [0, -0.15, 0.34], [0.24, 0.17, 0.19]), K.nose !== false && put(sph(14, 10), kind === 'bunny' || kind === 'unicorn' ? '#ff9ebb' : kind === 'dino' || kind === 'turtle' ? K.d : INK, [0, K.nose ? -0.03 : -0.075, K.nose ? 0.5 : 0.525], K.nose || [0.068, 0.048, 0.042]), both((k) => put(sph(14, 10), '#ff9ebb', [k * 0.36, -0.13, 0.315], [0.09, 0.058, 0.04], [0, k * 0.7, 0]))];
  const ears = new T.Vector2(), tail = new T.Vector2(), fur = (bend, v) => (K.robot ? MAT.shiny : plush(bend, v));
  const head = group(mesh(shade(weld(bare ? put(sph(4, 3), K.c, [0, 0, 0], 0.01) : [headG, muzzle, K.add()], on('head').length && move(weld(on('head')), [0, K.hat ?? 0, 0]), K.eyes && on('face').length && !wear.includes('phones') ? move(weld(on('face')), [0, K.eyes[0] - 0.035, K.eyes[1] - 0.44]) : on('face')), 0.7), fur(EARS, ears)));
  const torso = K.robot ? [put(box(0.62, 0.6, 0.5, 0.12), K.c), put(sph(), '#ffd84a', [0, 0.05, 0.25], [0.1, 0.1, 0.04])] : [put(sph(24, 18), K.body ?? K.c, [0, 0, 0], [0.35, 0.4, 0.31]), put(sph(28, 22), K.body ?? K.b, [0, -0.05, 0.115], [0.25, 0.285, 0.222])];
  const body = group(mesh(shade(weld(torso.slice(0, bare ? 0 : 9), put(sph(4, 3), K.c, [0, 0, 0], 0.01), !bare && K.stripes && [0.12, -0.12].map((y) => put(ring(0.2), K.stripes, [0, y, 0], [0.33, 0.29, 0.28], [1.57, 0, 0])), !bare && K.shell && [put(sph(22, 16), '#c98d4e', [0, 0.02, -0.17], [0.42, 0.44, 0.32]), put(sph(18, 14), '#a86d35', [0, 0.02, -0.27], [0.27, 0.29, 0.26])], !bare && K.tail?.(), on('neck'), on('back')), 0.8), fur(TAIL, tail)));
  // Обличчя живе окремо: очі кліпають, брови рухаються, рот відкривається від радості.
  const face = {};
  if (!bare) {
    face.eyes = at(group(mesh(weld(eyes(K.robot, K.iris ?? IRIS[kind] ?? '#4aa8ff'), K.third && move(weld(eyes(false, '#ff8f3d')[1]), [-0.192, 0.235, -0.045])), MAT.shiny, false)), 0, K.eyes?.[0] ?? 0.035, K.robot ? 0.435 : K.eyes?.[1] ?? 0.442);
    face.open = at(group(mesh(weld(put(sph(18, 12), '#7a2340', [0, 0, 0], [0.095, 0.085, 0.04]), put(sph(14, 10), '#ff7e9a', [0, -0.042, 0.016], [0.062, 0.04, 0.032]), K.robot ? null : put(box(0.09, 0.03, 0.02, 0.008), '#ffffff', [0, 0.058, 0.03])), MAT.solid, false)), 0, K.robot ? -0.24 : (K.mouth?.[0] ?? -0.165) - 0.035, K.robot ? 0.42 : (K.mouth?.[1] ?? 0.5) - 0.018);
    face.smile = at(group(mesh(K.robot ? put(cap(0.025, 0.18), '#17345f', [0, 0, 0], 1, [0, 0, 1.57]) : put(ring(0.15, Math.PI), INK, [0, 0, 0], [0.078, 0.058, 0.1], [0.25, 0, Math.PI]), MAT.solid, false)), 0, K.robot ? -0.24 : K.mouth?.[0] ?? -0.165, K.robot ? 0.42 : K.mouth?.[1] ?? 0.5);
    if (K.mouth?.[2]) face.smile.children[0].scale.set(K.mouth[2], 1.1, 1);
    if (!K.robot) face.brows = both((k) => at(mesh(put(cap(0.02, 0.085), K.brow ?? K.d, [0, 0, 0], 1, [0, 0, 1.57]), MAT.solid, false), k * 0.19, (K.eyes?.[0] ?? 0.035) + 0.2, K.eyes ? 0.3 : 0.445));
    head.add(face.eyes, face.open, face.smile, ...(face.brows ?? []));
  }
  const arm = () => mesh(shade(weld(put(cap(0.095, 0.2), K.body ?? limb, [0, -0.15, 0]), put(sph(14, 10), K.robot ? K.d : limb, [0, -0.31, 0.005], [0.122, 0.118, 0.12]), !K.robot && put(sph(8, 6), K.b, [0, -0.35, 0.08], [0.06, 0.05, 0.05])), 0.5), fur());
  const leg = () => mesh(shade(weld(put(cap(0.12, 0.12), K.legs ?? limb, [0, -0.1, 0]), put(sph(16, 10), K.d, [0, -0.24, 0.06], [0.145, 0.095, 0.205])), 0.5), fur());
  const L = { armL: at(arm(), -0.34, 0.2, 0), armR: at(arm(), 0.34, 0.2, 0), legL: at(leg(), -0.16, -0.27, 0), legR: at(leg(), 0.16, -0.27, 0) };
  at(head, 0, 0.72, 0.02);
  body.add(head, ...(bare ? [] : Object.values(L)));
  let wings = null;
  if (K.wings && !bare) { wings = both((k) => { const w = new T.Mesh(sph(), new T.MeshStandardMaterial({ color: '#ffffff', transparent: true, opacity: 0.72, roughness: 0.3 })); w.scale.set(0.34, 0.2, 0.03); return at(group(at(w, k * 0.3, 0.1, 0)), 0, 0.2, -0.26); }); body.add(...wings); }
  at(body, 0, 0.6, 0);
  const root = group(body);
  // Поза — кути суглобів. Перехід між позами плавний, тому рухи не смикаються.
  const J = { aL: 0.15, aR: -0.15, sL: 0, sR: 0, lL: 0, lR: 0, y: 0, lean: 0, hx: 0, hy: 0, sq: 1, roll: 0 }, want = { ...J };
  let name = 'idle', t = Math.random() * 9, blink = 0, oy = 0, vx = 0, vy = 0, mouth = 0, brow = 0;
  const FACE = { drum: [0.6, 0.03], strum: [0.75, 0.03], squeeze: [0.7, 0.03], shake: [0.9, 0.05], horn: [0.1, 0.05], cheer: [1, 0.05], jump: [0.9, 0.05], wave: [0.75, 0.04], run: [0.35, 0], fall: [0.7, 0.07, 1], dizzy: [0.18, 0.03, 1], throw: [0.8, -0.02], work: [0, -0.03], duck: [0, -0.02] };
  const POSES = {
    idle: () => ({ aL: 0.2 + Math.sin(t * 2) * 0.06, aR: -0.2 - Math.sin(t * 2) * 0.06, y: Math.sin(t * 2.2) * 0.012, hy: Math.sin(t * 0.7) * 0.3, hx: Math.sin(t * 1.1) * 0.06, sq: 1 + Math.sin(t * 2.2) * 0.018 }),
    run: () => { const p = Math.sin(t * 15); return { sL: p * 1.1, sR: -p * 1.1, lL: -p * 1.05, lR: p * 1.05, aL: 0.25, aR: -0.25, y: Math.abs(Math.cos(t * 15)) * 0.13, lean: 0.24, hx: -0.12, sq: 1 }; },
    jump: () => ({ aL: 2.5, aR: -2.5, lL: 0.7, lR: -0.5, lean: 0.08, hx: -0.25, sq: 1.06 }),
    fall: () => ({ aL: 1.3 + Math.sin(t * 24) * 0.5, aR: -1.3 + Math.sin(t * 24) * 0.5, lL: 0.9, lR: -0.6, lean: 1.15, y: -0.3, hx: -0.5, sq: 0.95 }),
    dizzy: () => ({ aL: 0.5, aR: -0.5, lL: -1.4, lR: -1.4, y: -0.27, lean: -0.1, roll: Math.sin(t * 5) * 0.12, hx: 0.15, hy: Math.sin(t * 5) * 0.4, sq: 0.97 }),
    cheer: () => { const p = Math.abs(Math.sin(t * 6)); return { aL: 2.6 + Math.sin(t * 14) * 0.25, aR: -2.6 - Math.sin(t * 14) * 0.25, y: p * 0.42, lL: p * 0.4, lR: -p * 0.4, hx: -0.18, sq: 0.94 + p * 0.1 }; },
    wave: () => ({ aL: 0.2, aR: -2.6 + Math.sin(t * 10) * 0.35, hy: 0.1, sq: 1 + Math.sin(t * 3) * 0.015 }),
    work: () => ({ aR: -0.3, sR: -1.5 + Math.sin(t * 16) * 1.1, sL: -0.7, aL: 0.2, lean: 0.12, sq: 1 }),
    throw: () => ({ sR: -2.6, aR: -0.3, sL: 0.6, lean: -0.15, sq: 1.03 }),
    // Музиканти: барабанить, перебирає струни, сурмить, розтягує гармонь, трясе маракасами.
    drum: () => ({ sL: -1.15 + Math.sin(t * 13) * 0.42, sR: -1.15 - Math.sin(t * 13) * 0.42, aL: 0.12, aR: -0.12, y: Math.abs(Math.sin(t * 6.5)) * 0.04, hx: 0.08 + Math.sin(t * 13) * 0.05, hy: Math.sin(t * 3) * 0.2, sq: 1 }),
    strum: () => ({ sL: -1.05, aL: 0.75, sR: -1.0 + Math.sin(t * 12) * 0.3, aR: 0.5, y: Math.abs(Math.sin(t * 5)) * 0.05, hx: 0.05, hy: Math.sin(t * 2.5) * 0.3, roll: Math.sin(t * 5) * 0.05, sq: 1 }),
    horn: () => ({ sL: -1.95, sR: -1.95, aL: -0.55, aR: 0.55, lean: -0.1 + Math.sin(t * 5) * 0.06, hx: -0.05, y: Math.abs(Math.sin(t * 5)) * 0.04, sq: 1 + Math.sin(t * 10) * 0.02 }),
    squeeze: () => ({ sL: -1.1, sR: -1.1, aL: 0.12 + Math.sin(t * 6) * 0.16, aR: -0.12 - Math.sin(t * 6) * 0.16, roll: Math.sin(t * 3) * 0.08, hy: Math.sin(t * 3) * 0.2, y: Math.abs(Math.sin(t * 6)) * 0.03, sq: 1 }),
    shake: () => ({ sL: -1.9 + Math.sin(t * 15) * 0.35, sR: -1.9 - Math.sin(t * 15) * 0.35, aL: 0.4, aR: -0.4, y: Math.abs(Math.sin(t * 7.5)) * 0.1, hy: Math.sin(t * 4) * 0.25, roll: Math.sin(t * 7.5) * 0.06, sq: 1 }),
    duck: () => ({ aL: 0.9, aR: -0.9, sL: -1.8, sR: -1.8, y: -0.2, lean: 0.35, hx: 0.35, sq: 0.8 }),
    sit: () => ({ sL: -1.15, sR: -1.15, aL: 0.1, aR: -0.1, lL: -1.4, lR: -1.4, hy: Math.sin(t * 0.8) * 0.18, y: 0, sq: 1 + Math.sin(t * 3) * 0.01 }),
  };
  root.kind = kind;
  root.arms = [L.armL, L.armR];
  root.pose = (n) => { name = n; };
  root.tick = (dt) => {
    t += dt;
    Object.assign(want, { aL: 0.15, aR: -0.15, sL: 0, sR: 0, lL: 0, lR: 0, y: 0, lean: 0, hx: 0, hy: 0, sq: 1, roll: 0 }, POSES[name]());
    const k = 1 - Math.exp(-dt * (name === 'run' ? 26 : 13));
    for (const q in J) J[q] = lerp(J[q], want[q], k);
    L.armL.rotation.set(J.sL, 0, -J.aL); L.armR.rotation.set(J.sR, 0, -J.aR); L.legL.rotation.x = J.lL; L.legR.rotation.x = J.lR;
    body.position.y = 0.6 + J.y + (K.wings ? 0.12 + Math.sin(t * 3) * 0.05 : 0); body.rotation.set(J.lean, 0, J.roll); body.scale.set(1 / Math.sqrt(J.sq), J.sq, 1 / Math.sqrt(J.sq));
    head.rotation.set(J.hx, J.hy, 0);
    if (wings) wings.forEach((w, i) => { w.rotation.y = (i ? -1 : 1) * (0.5 + Math.sin(t * 46) * 0.5); });
    // Вушка, хвіст і плащ відстають від тіла й догойдуються, як на пружині.
    const lift = (body.position.y - oy) / Math.max(dt, 0.001); oy = body.position.y;
    const gx = Math.sin(t * (name === 'cheer' ? 13 : name === 'run' ? 15 : 2.3)) * (name === 'idle' || name === 'sit' ? 0.12 : 0.34) + J.roll, gy = lerp(0, -lift * 0.35, 0.8);
    vx += ((gx - ears.x) * 90 - vx * 9) * Math.min(dt, 0.03); vy += ((Math.max(-0.9, Math.min(0.9, gy)) - ears.y) * 90 - vy * 9) * Math.min(dt, 0.03);
    ears.x += vx * Math.min(dt, 0.03); ears.y += vy * Math.min(dt, 0.03); tail.set(ears.x * 2.1, -ears.y * 0.7);
    if (face.eyes) {
      const [m = 0, b = 0, sad = 0] = FACE[name] ?? []; mouth = lerp(mouth, m, 1 - Math.exp(-dt * 16)); brow = lerp(brow, b, 1 - Math.exp(-dt * 14));
      blink = (blink + dt) % 3.4; const shut = blink < 0.13 ? 0.08 : name === 'dizzy' ? 0.55 : name === 'cheer' ? 0.82 : 1; face.eyes.scale.y = lerp(face.eyes.scale.y, shut, 1 - Math.exp(-dt * 40));
      face.open.visible = mouth > 0.08; face.smile.visible = !face.open.visible; face.open.scale.set(0.7 + mouth * 0.45, Math.max(0.05, mouth), 1);
      face.brows?.forEach((x, i) => { x.position.y = (K.eyes?.[0] ?? 0.035) + 0.2 + brow; x.rotation.z = (i ? -1 : 1) * (sad ? 0.42 : -0.1 + brow); });
    }
  };
  root.tick(0.5);
  return root;
}

// ── Транспорт ──
const wheel = (r, c = '#262b3f', hub = '#dfe6f3') => weld(put(cyl(1, 1, 18), c, [0, 0, 0], [r, 0.18, r], [1.57, 0, 0]), put(cyl(1, 1, 12), hub, [0, 0, 0], [r * 0.52, 0.2, r * 0.52], [1.57, 0, 0]), put(box(r * 0.8, r * 0.16, 0.21, 0.02), c), put(box(r * 0.16, r * 0.8, 0.21, 0.02), c));
/** Дивляться в бік +x. seat — де сидить герой, spin — колеса, fly — висота польоту. */
const RIDES = {
  kart: (c) => ({ body: weld(put(box(1.9, 0.3, 0.95, 0.12), c, [0, 0.36, 0]), put(box(0.7, 0.26, 0.7, 0.11), c, [0.78, 0.5, 0]), put(box(0.16, 0.6, 0.8, 0.07), '#ffffff', [-0.62, 0.72, 0]), put(box(0.5, 0.05, 0.98, 0.02), '#ffffff', [0.75, 0.52, 0]), put(box(0.2, 0.2, 1.2, 0.06), '#262b3f', [-0.95, 0.75, 0]), put(ring(0.16), '#262b3f', [0.4, 0.85, 0], 0.17, [0, 1.57, 0.4]), both((k) => put(sph(12, 8), '#fff3a8', [1.1, 0.52, k * 0.24], [0.06, 0.1, 0.1]))), wheels: [[-0.62, 0.3, 0.56], [0.66, 0.26, 0.54], [-0.62, 0.3, -0.56], [0.66, 0.26, -0.54]], seat: [-0.22, 0.28, 0], pet: [0.84, 0.58, 0.02] }),
  rocket: (c) => ({ body: weld(put(lathe([[0, 1.25], [0.2, 1.05], [0.42, 0.55], [0.5, 0], [0.46, -0.55], [0.3, -0.85], [0, -0.85]]), '#f4f6fc', [0, 0.75, 0], [1.05, 1.05, 1.05], [0, 0, -1.57]), put(lathe([[0, 1.27], [0.21, 1.06], [0.4, 0.72]]), c, [0, 0.75, 0], 1.07, [0, 0, -1.57]), put(cyl(1, 1, 20), c, [-0.62, 0.75, 0], [0.49, 0.14, 0.49], [0, 0, 1.57]), [0, 2.1, 4.2].map((a) => put(flat([[0, 0], [-0.55, 0], [-0.75, 0.5], [-0.4, 0.45]], 0.08), c, [-0.4, 0.75 + Math.cos(a) * 0.4, Math.sin(a) * 0.4], 1, [a, 0, 0])), put(cyl(0.7, 1, 14), '#55607d', [-1, 0.75, 0], [0.3, 0.2, 0.3], [0, 0, -1.57])), seat: [0.05, 0.62, 0], pet: [0.7, 0.86, 0], fly: 0.5, flame: [-1.2, 0.75] }),
  train: (c) => ({ body: weld(put(box(2.1, 0.22, 0.95, 0.06), '#33415f', [0, 0.42, 0]), put(cyl(1, 1, 22), c, [0.42, 0.92, 0], [0.42, 1.15, 0.42], [0, 0, 1.57]), put(cyl(1, 1, 22), '#ffd84a', [0.98, 0.92, 0], [0.44, 0.1, 0.44], [0, 0, 1.57]), put(box(0.8, 0.62, 0.95, 0.06), c, [-0.6, 0.84, 0]), put(cyl(1.3, 0.85, 16), '#33415f', [0.66, 1.5, 0], [0.13, 0.46, 0.13]), put(sph(14, 8), '#ffd84a', [0.22, 1.36, 0], 0.14), put(cone(4), '#e5383b', [1.18, 0.34, 0], [0.4, 0.42, 0.5], [0, 0.78, -1.9])), wheels: [[-0.7, 0.27, 0.5], [0, 0.27, 0.5], [0.66, 0.27, 0.5], [-0.7, 0.27, -0.5], [0, 0.27, -0.5], [0.66, 0.27, -0.5]], seat: [-0.6, 0.62, 0], pet: [0.42, 1.28, 0], smoke: [0.66, 1.75] }),
  craft: (c) => ({ body: weld(craft(c)), seat: [0, 1.26, 0.02], pet: [1.06, 0.5, 0.3], flame: [0, -0.1], up: true }),
  boat: (c) => ({ body: weld(put(flat([[-1, 0.52], [-0.78, 0], [0.7, 0], [1.25, 0.6]], 0.78, 0.09), '#b9713f', [0, 0.1, 0]), put(box(1.9, 0.1, 1, 0.04), '#ffe0ad', [-0.03, 0.62, 0]), put(cyl(1, 1, 10), '#8a5638', [0.28, 1.5, 0], [0.05, 1.9, 0.05]), put(flat([[0, 0], [0, 1.45], [0.85, 0.1]], 0.04), '#ffffff', [0.36, 0.88, 0]), put(flat([[0, 0], [0, 1.1], [-0.62, 0.05]], 0.04), c, [0.2, 1.05, 0]), put(flat([[0, 0], [0, 0.2], [-0.36, 0.1]], 0.02, 0.01), '#e5383b', [0.27, 2.28, 0])), seat: [-0.52, 0.5, 0], pet: [0.62, 0.62, 0.05], fly: 0.22, foam: true }),
};
export function makeRide(kind, color, hero) {
  const R = RIDES[kind](color), body = group(mesh(shade(R.body, 0.7), MAT.shiny)), wheels = (R.wheels ?? []).map(([x, y, z]) => at(mesh(wheel(y)), x, y, z));
  hero.pose('sit'); at(hero, R.seat[0], R.seat[1] - 0.24, R.seat[2]); hero.scale.setScalar(R.up ? 0.92 : 0.86); hero.rotation.y = R.up ? 0.3 : 1.15;
  body.add(hero);
  let flame = null;
  if (R.flame) { flame = new T.Mesh(weld(put(cone(12), '#ff8a1f', [0, 0, 0], [0.24, 0.9, 0.24], [0, 0, 1.57]), put(cone(12), '#fff07a', [0.1, 0, 0], [0.14, 0.55, 0.14], [0, 0, 1.57])), MAT.glow); body.add(at(flame, R.flame[0] - (R.up ? 0 : 0.35), R.flame[1], 0)); if (R.up) flame.rotation.z = 1.57; }
  const root = group(body, wheels); let t = 0;
  root.hero = hero; root.body = body; root.petAt = R.pet; root.ride = kind; root.speed = 0; root.smoke = R.smoke;
  root.tick = (dt) => {
    t += dt; hero.tick(dt);
    for (const w of wheels) w.rotation.z -= root.speed * dt * 3;
    body.position.y = (R.fly ? R.fly + Math.sin(t * 2.4) * 0.08 : 0) + (root.speed > 0.5 ? Math.abs(Math.sin(t * 17)) * 0.03 : Math.sin(t * 2.6) * 0.006);
    body.rotation.z = lerp(body.rotation.z, R.foam ? Math.sin(t * 2) * 0.05 : root.speed * 0.012, 0.1);
    if (flame) flame.scale.set(0.6 + root.speed * 0.09 + Math.sin(t * 40) * 0.12, 1, 1);
  };
  root.pose = (n) => hero.pose({ idle: 'sit', run: 'sit', jump: 'cheer', fall: 'dizzy' }[n] ?? n);
  return root;
}
