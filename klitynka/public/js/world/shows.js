// Два сюжети гри: «Концерт друзів» і «Політ до зірок». Кожна функція працює всередині World.
import { T, TAU, put, weld, move, shade, sph, cyl, cone, cap, ring, box, flat, star, lathe, smooth, mesh, group, at, MAT, lerp, clamp, ease, bounce, dice, clockU } from './kit.js';
import { MODELS as M } from './themes.js';
import { makeHero } from './hero.js';
import { pals, banner, jelly, balloons } from './plots.js';
import { TASTE, secretOf } from '../looks.js';

const e3 = new T.Object3D(), row = (n, f) => Array.from({ length: n }, (_, i) => f(i)), both = (f) => [f(-1), f(1)], RAINBOW = ['#ff5d73', '#ff9f43', '#ffd84a', '#4cc38a', '#4aa8ff', '#9b7bf0'];

// ── Інструменти: стоять або висять перед музикантом. hold — що роблять руки. ──
const strings = (n, x, y0, y1, z, c = '#fff8e6') => row(n, (i) => put(box(0.008, y1 - y0, 0.008, 0.002), c, [x + (i - (n - 1) / 2) * 0.022, (y0 + y1) / 2, z]));
export const BAND = {
  drum: ['drum', () => [put(cyl(1, 1, 26), '#e5383b', [0, 0.52, 0.78], [0.42, 0.4, 0.36]), [0.34, 0.7].map((y) => put(ring(0.07), '#ffd84a', [0, y, 0.78], [0.42, 0.36, 0.42], [1.57, 0, 0])), put(cyl(1, 1, 26), '#fff6e4', [0, 0.73, 0.78], [0.39, 0.03, 0.33]), row(9, (i) => put(cap(0.012, 0.32), '#ffffff', [-0.32 + i * 0.08, 0.52, 0.78 + Math.sqrt(Math.max(0, 1 - ((-0.32 + i * 0.08) / 0.42) ** 2)) * 0.36], 1, [0, 0, i % 2 ? 0.25 : -0.25])), both((k) => put(cap(0.024, 0.3), '#8391b3', [k * 0.28, 0.17, 0.78], 1, [0, 0, k * 0.2])), put(cap(0.018, 0.86), '#8391b3', [0.62, 0.45, 0.62]), put(cone(26), '#ffd84a', [0.62, 0.93, 0.62], [0.27, 0.07, 0.25], [0.18, 0, -0.12])]],
  guitar: ['strum', () => [move(weld(put(sph(20, 14), '#e2843a', [0, 0, 0], [0.27, 0.24, 0.075]), put(sph(18, 12), '#e2843a', [0, 0.25, 0], [0.2, 0.19, 0.072]), put(cyl(1, 1, 20), '#5b2f17', [0, 0.13, 0.07], [0.085, 0.015, 0.085], [1.57, 0, 0]), put(box(0.075, 0.72, 0.05, 0.015), '#7b4524', [0, 0.72, 0.02]), put(box(0.13, 0.2, 0.05, 0.02), '#5b2f17', [0, 1.13, 0.01]), put(box(0.15, 0.03, 0.03, 0.008), '#5b2f17', [0, -0.08, 0.08]), strings(4, 0, -0.08, 1.08, 0.085)), [0.12, 0.66, 0.47], 0.86, [0, 0, 0.95])]],
  trumpet: ['horn', () => [put(cap(0.034, 0.5), '#ffc93d', [0, 1.15, 0.86], 1, [1.57, 0, 0]), put(lathe(smooth([[0.04, 0], [0.055, 0.12], [0.11, 0.24], [0.21, 0.32]], 5), 26), '#ffd45a', [0, 1.15, 1.1], 1, [1.57, 0, 0]), put(ring(0.12, TAU), '#ffc93d', [0, 1.06, 0.9], [0.13, 0.09, 0.2], [0, 1.57, 0]), row(3, (i) => [put(cap(0.026, 0.13), '#e8a81f', [0, 1.22, 0.76 + i * 0.08]), put(cyl(1, 1, 10), '#ffffff', [0, 1.33, 0.76 + i * 0.08], [0.028, 0.02, 0.028])])]],
  accordion: ['squeeze', () => [both((k) => [put(box(0.16, 0.44, 0.24, 0.04), '#e5383b', [k * 0.33, 0.66, 0.5]), row(4, (i) => put(sph(8, 6), '#ffffff', [k * 0.33, 0.8 - i * 0.09, 0.63], 0.022))]), row(7, (i) => put(box(0.055, 0.42, 0.21, 0.02), i % 2 ? '#262b3f' : '#ffffff', [-0.21 + i * 0.07, 0.66, 0.5]))]],
  xylophone: ['drum', () => [RAINBOW.map((c, i) => put(box(0.125, 0.05, 0.5 - i * 0.045, 0.02), c, [-0.36 + i * 0.145, 0.6, 0.74])), both((k) => [put(box(0.95, 0.05, 0.05, 0.015), '#c98d5a', [0, 0.56, 0.74 + k * 0.13], 1, [0, k * 0.09, 0]), put(cap(0.026, 0.48), '#a86a34', [k * 0.38, 0.28, 0.64]), put(cap(0.026, 0.48), '#a86a34', [k * 0.34, 0.28, 0.86])])]],
  maracas: ['shake', () => []],
  bandura: ['strum', () => [move(weld(put(sph(22, 16), '#d98f45', [0, 0, 0], [0.36, 0.4, 0.09]), put(sph(20, 14), '#f0b870', [0, 0, 0.04], [0.31, 0.35, 0.07]), put(cyl(1, 1, 18), '#5b2f17', [0.02, -0.02, 0.105], [0.075, 0.015, 0.075], [1.57, 0, 0]), put(box(0.085, 0.62, 0.05, 0.02), '#8a5030', [-0.08, 0.62, 0.01], 1, [0, 0, 0.1]), put(sph(12, 9), '#8a5030', [-0.12, 0.96, 0.01], [0.08, 0.09, 0.05]), row(7, (i) => put(box(0.008, 0.5 - i * 0.03, 0.008, 0.002), '#fff8e6', [-0.06 + i * 0.045, 0.05 + i * 0.014, 0.118], 1, [0, 0, 0.1 - i * 0.07])), put(cyl(1, 1, 8), '#e5383b', [0.2, -0.2, 0.1], [0.05, 0.012, 0.05], [1.57, 0, 0])), [0.08, 0.64, 0.45], 0.9, [0, 0, 0.55])]],
  keys: ['drum', () => [put(box(1.05, 0.12, 0.34, 0.04), '#2f63e0', [0, 0.62, 0.72]), row(10, (i) => put(box(0.085, 0.05, 0.22, 0.01), '#ffffff', [-0.41 + i * 0.091, 0.7, 0.77])), [0, 1, 3, 4, 5, 7, 8].map((i) => put(box(0.05, 0.05, 0.13, 0.01), '#1b2140', [-0.365 + i * 0.091, 0.73, 0.72])), both((k) => put(cap(0.03, 0.82), '#8391b3', [0, 0.3, 0.72], 1, [0, 0, k * 0.72]))]],
};
export const TUNES = Object.keys(BAND);
export const maraca = (c) => shade(weld(put(cap(0.022, 0.16), '#d99a55', [0, -0.4, 0.02]), put(sph(16, 12), c, [0, -0.56, 0.02], [0.105, 0.125, 0.105]), put(ring(0.12), '#ffffff', [0, -0.56, 0.02], [0.1, 0.1, 0.1], [1.57, 0, 0])), 0.4);
/** Музикант із своїм інструментом. */
export function player(kind, k) {
  const [hold, make] = BAND[TUNES[k % TUNES.length]], p = makeHero({ kind }), parts = make(); p.hold = hold; p.tune = null;
  if (parts.length) { p.tune = mesh(shade(weld(parts), 0.5), MAT.shiny); p.add(p.tune); } else p.arms.forEach((a, i) => a.add(mesh(maraca(i ? '#ff9f43' : '#4cc38a'), MAT.shiny)));
  return p;
}
export const mic = () => shade(weld(put(cyl(1, 1, 18), '#33415f', [0, 0.03, 0], [0.2, 0.05, 0.2]), put(cap(0.02, 1), '#8391b3', [0, 0.55, 0]), put(cap(0.045, 0.1), '#33415f', [0, 1.1, 0.03], 1, [0.5, 0, 0]), put(sph(16, 12), '#c9d2ea', [0, 1.2, 0.08], 0.085)), 0.4);
export const NOTE = () => weld(put(sph(12, 9), '#ffffff', [0, 0, 0], [0.13, 0.1, 0.07], [0, 0, 0.4]), put(box(0.035, 0.42, 0.035, 0.01), '#ffffff', [0.115, 0.2, 0]), put(flat([[0, 0], [0.2, -0.13], [0.16, -0.24], [0, -0.13]], 0.03, 0.01), '#ffffff', [0.11, 0.41, 0]));

// ── Ракета, планети й місяць ──
export const craft = (c = '#e5383b') => [put(lathe(smooth([[0.34, 0], [0.62, 0.22], [0.8, 0.62], [0.78, 1.02], [0.66, 1.34], [0.62, 1.42]], 5), 30), '#f4f6fc', [0, 0.34, 0]), put(ring(0.1), c, [0, 1.76, 0], [0.63, 0.63, 0.7], [1.57, 0, 0]), put(ring(0.07), c, [0, 0.72, 0], [0.7, 0.7, 0.9], [1.57, 0, 0]), put(cyl(1, 1, 26), '#33415f', [0, 1.7, 0], [0.6, 0.02, 0.6]), put(cyl(0.72, 1, 20), '#55607d', [0, 0.24, 0], [0.36, 0.26, 0.36]), put(cyl(1, 1, 26), '#ffd84a', [0, 1.14, 0.74], [0.29, 0.1, 0.29], [1.5, 0, 0]), put(cyl(1, 1, 26), '#7fd4ff', [0, 1.14, 0.78], [0.21, 0.1, 0.21], [1.5, 0, 0]), put(sph(10, 8), '#ffffff', [-0.08, 1.22, 0.84], [0.05, 0.04, 0.02]), [0.5, 2.64, 4.71].map((a) => put(flat([[0.5, 0.62], [0.98, 0.16], [1.02, -0.26], [0.42, 0.12]], 0.12, 0.04), c, [0, 0.34, 0], 1, [0, a, 0]))];
const crater = (x, y, z, r, c) => put(sph(14, 10), c, [x, y, z], [r, r, r * 0.4], [-Math.asin(clamp(y, -1, 1)), Math.atan2(x, z), 0]);
export const PLANETS = [
  () => [put(sph(30, 22), '#ff9a5a', [0, 0, 0]), [0.42, 0.05, -0.38].map((y, i) => put(ring(0.12), ['#ffc48a', '#e8743c', '#ffc48a'][i], [0, y, 0], [Math.sqrt(1 - y * y) * 0.93, Math.sqrt(1 - y * y) * 0.93, 0.9], [1.57, 0, 0])), put(ring(0.05), '#ffe6b0', [0, 0, 0], [1.6, 1.6, 0.5], [1.25, 0.2, 0]), put(ring(0.05), '#f2b56a', [0, 0, 0], [1.8, 1.8, 0.5], [1.25, 0.2, 0])],
  () => [put(sph(30, 22), '#4aa8ff', [0, 0, 0]), [[0.35, 0.4, 0.78, 0.4], [-0.5, 0.05, 0.8, 0.34], [0.3, -0.45, 0.8, 0.3], [-0.2, 0.75, 0.55, 0.26]].map(([x, y, z, r]) => crater(x * 0.93, y * 0.93, z * 0.93, r, '#6fd487')), put(sph(16, 10), '#ffffff', [0, 0.95, 0], [0.42, 0.12, 0.42])],
  () => [put(sph(30, 22), '#ff8fc0', [0, 0, 0]), [[0.4, 0.3, 0.82, 0.24], [-0.4, -0.2, 0.86, 0.3], [0.1, -0.6, 0.76, 0.2], [-0.35, 0.55, 0.72, 0.17], [0.72, -0.25, 0.62, 0.17]].map(([x, y, z, r]) => crater(x * 0.95, y * 0.95, z * 0.95, r, '#e56aa3'))],
  () => [put(sph(30, 22), '#6fd3b0', [0, 0, 0]), row(5, (i) => { const y = -0.7 + i * 0.35; return put(ring(0.09), i % 2 ? '#a9eed4' : '#45b894', [0, y, 0], [Math.sqrt(1 - y * y) * 0.95, Math.sqrt(1 - y * y) * 0.95, 0.9], [1.57, 0.1, 0]); }), put(sph(14, 10), '#fff3b0', [1.35, 0.6, 0.3], 0.2)],
  () => [put(sph(30, 22), '#a884f5', [0, 0, 0]), [[0.3, 0.45, 0.8, 0.22], [-0.45, 0.15, 0.85, 0.26], [0.45, -0.35, 0.78, 0.24], [-0.2, -0.6, 0.74, 0.18]].map(([x, y, z, r]) => [crater(x * 0.95, y * 0.95, z * 0.95, r, '#7d56d8'), crater(x * 0.99, y * 0.99, z * 0.99, r * 0.55, '#c9b2ff')]), put(ring(0.04), '#ff9ed0', [0, 0, 0], [1.55, 1.55, 0.6], [1.35, -0.3, 0])],
  () => [put(sph(30, 22), '#ffd84a', [0, 0, 0]), [[0.2, 0.2, 0.93, 0.3], [-0.5, 0.35, 0.76, 0.2], [0.5, -0.4, 0.74, 0.22]].map(([x, y, z, r]) => crater(x * 0.95, y * 0.95, z * 0.95, r, '#f2a92c')), row(9, (i) => { const a = i / 9 * TAU; return put(cone(8), '#ffb52e', [Math.cos(a) * 1.18, Math.sin(a) * 1.18, 0], [0.13, 0.3, 0.13], [0, 0, a - 1.57]); })],
];
export const moon = () => shade(weld(put(sph(40, 28), '#f3e6bd', [0, 0, 0], [1, 1, 0.72]), [[-0.42, 0.72, 0.35, 0.13], [0.5, 0.62, 0.38, 0.17], [0.08, 0.5, 0.58, 0.12], [-0.6, 0.35, 0.48, 0.18], [0.72, 0.2, 0.42, 0.13], [0.3, 0.22, 0.64, 0.17], [-0.18, 0.15, 0.68, 0.11]].map(([x, y, z, r]) => [put(sph(18, 12), '#dcc994', [x, y, z], [r, r * 0.86, r * 0.5]), put(sph(16, 10), '#c9b47c', [x, y, z + 0.02], [r * 0.7, r * 0.6, r * 0.46])])), 0.5);
const sat = () => shade(weld(put(box(0.5, 0.5, 0.5, 0.06), '#e8edf8', [0, 0, 0]), both((k) => [put(box(0.85, 0.5, 0.05, 0.02), '#2f63e0', [k * 0.78, 0, 0]), row(3, (i) => put(box(0.02, 0.5, 0.06, 0.005), '#9cc4ff', [k * (0.55 + i * 0.22), 0, 0]))]), put(cone(20), '#ffffff', [0, 0.42, 0], [0.28, 0.22, 0.28], [Math.PI, 0, 0]), put(cap(0.02, 0.2), '#ff5d73', [0, 0.5, 0])), 0.5);

// ── Розкопки: земля, скарби, скриня й лопата ──
const SOIL = { winter: '#7f93b8', space: '#5b45b0', candy: '#a05a35', desert: '#c98a4a', sea: '#c79a5e', city: '#6d5a86', castle: '#8d7f8f', rainbow: '#d18ab8', zoshyt: '#b58a58', dino: '#b0714c', mountains: '#94704e', toys: '#cf9660' };
const row2crack = () => weld([[0, 0, 0.5, 0.3], [0.12, -0.3, 0.42, -0.5], [-0.1, -0.52, 0.36, 0.45], [0.3, 0.12, 0.3, 1.15], [-0.28, 0.06, 0.32, -1.05]].map(([x, y, l, a]) => put(box(0.055, l, 0.03, 0.01), '#2b1d2e', [x, y, 0], 1, [0, 0, a])));
export const WORM = () => [row(6, (i) => put(sph(14, 10), i % 2 ? '#ff9db8' : '#f77f9f', [Math.sin(i * 0.7) * 0.06, i * 0.14, 0], 0.125)), both((s) => [put(sph(10, 8), '#ffffff', [s * 0.055 + 0.03, 0.76, 0.1], 0.045), put(sph(8, 6), '#1b2140', [s * 0.055 + 0.03, 0.76, 0.137], 0.025)])];
export const SPADE = () => [put(cap(0.03, 0.72), '#c98d5a', [0, -0.2, 0.16], 1, [-0.5, 0, 0]), put(box(0.2, 0.05, 0.05, 0.02), '#e5383b', [0, 0.14, -0.03], 1, [-0.5, 0, 0]), put(flat([[-0.14, 0.16], [0.14, 0.16], [0.15, -0.06], [0, -0.22], [-0.15, -0.06]], 0.035, 0.015), '#b9c4dc', [0, -0.66, 0.42], 1, [-0.5, 0, 0])];
const CHEST = () => [put(box(1.25, 0.62, 0.8, 0.06), '#a5632e', [0, 0.31, 0]), both((k) => put(box(0.14, 0.66, 0.84, 0.03), '#ffc93d', [k * 0.42, 0.31, 0])), put(box(1.28, 0.09, 0.84, 0.03), '#ffc93d', [0, 0.58, 0]), put(box(1.05, 0.05, 0.6, 0.01), '#ffd84a', [0, 0.625, 0]), row(9, (i) => put(sph(10, 8), ['#ffd84a', '#ff5d73', '#7fd4ff', '#ffb52e', '#4cc38a'][i % 5], [-0.4 + (i % 5) * 0.2, 0.66, i > 4 ? 0.14 : -0.1], 0.115)), put(box(0.2, 0.24, 0.06, 0.03), '#fff3a8', [0, 0.46, 0.42])];
const LID = () => [put(box(1.22, 0.04, 0.78, 0.01), '#7a4420', [0, 0.01, 0.4]), put(box(1.0, 0.02, 0.58, 0.005), '#e8476a', [0, -0.015, 0.4]), put(new T.CylinderGeometry(1, 1, 1, 24, 1, false, 0, Math.PI), '#b9713a', [0, 0, 0.4], [0.41, 1.25, 0.41], [0, 0, 1.57]), both((k) => put(new T.CylinderGeometry(1, 1, 1, 24, 1, false, 0, Math.PI), '#ffc93d', [k * 0.42, 0, 0.4], [0.435, 0.14, 0.435], [0, 0, 1.57]))];
/** Скарби в брилах: монети, самоцвіт, корона, глек, амоніт і ключ. */
export const LOOT = [
  () => [put(cyl(1, 1, 28), '#ffc93d', [0, 0, 0], [0.4, 0.12, 0.4], [1.57, 0, 0]), put(ring(0.12), '#ffe58a', [0, 0, 0.05], [0.33, 0.33, 0.33]), put(star(0.2, 0.08), '#fff3a8', [0, 0, 0.06])],
  () => [put(new T.CylinderGeometry(0.62, 1, 0.42, 8), '#5ad1ff', [0, 0.17, 0], [0.38, 0.5, 0.3]), put(cone(8), '#2f9cf0', [0, -0.17, 0], [0.38, 0.46, 0.3], [Math.PI, 0, 0]), put(cone(4), '#c9f2ff', [-0.1, 0.12, 0.24], [0.08, 0.16, 0.04], [0, 0, 0.3])],
  () => [put(cyl(1, 0.92, 24), '#ffc93d', [0, -0.12, 0], [0.38, 0.24, 0.26]), row(5, (i) => [put(cone(4), '#ffc93d', [-0.32 + i * 0.16, 0.12, 0.1], [0.1, 0.32, 0.08]), put(sph(10, 8), ['#ff5d73', '#4aa8ff', '#4cc38a', '#4aa8ff', '#ff5d73'][i], [-0.32 + i * 0.16, 0.3, 0.1], 0.05)]), put(sph(12, 8), '#ff5d73', [0, -0.11, 0.26], [0.08, 0.08, 0.04])],
  () => [put(lathe(smooth([[0.12, -0.42], [0.2, -0.38], [0.36, -0.08], [0.33, 0.14], [0.15, 0.27], [0.13, 0.36], [0.2, 0.42]], 5), 28), '#e2843a', [0, 0, 0]), [0.04, -0.12].map((y, i) => put(ring(0.05), '#ffe0ad', [0, y, 0], [0.36 - i * 0.015, 0.36 - i * 0.015, 0.4], [1.57, 0, 0])), both((k) => put(ring(0.14, Math.PI), '#c96a28', [k * 0.23, 0.22, 0], [0.11, 0.13, 0.13], [0, 0, -k * 1.57]))],
  () => row(20, (i) => { const a = i * 0.52, r = 0.05 + i * 0.0165; return put(sph(12, 10), i % 2 ? '#ffe0b8' : '#e2ac6c', [Math.cos(a) * r, Math.sin(a) * r, 0], [0.05 + i * 0.0055, 0.05 + i * 0.0055, 0.07 + i * 0.003]); }),
  () => [put(ring(0.22), '#ffc93d', [0, 0.24, 0], [0.19, 0.19, 0.26]), put(box(0.1, 0.56, 0.09, 0.03), '#ffc93d', [0, -0.16, 0]), [-0.22, -0.38].map((y, i) => put(box(0.2 - i * 0.03, 0.09, 0.08, 0.02), '#ffc93d', [0.12, y, 0])), put(sph(10, 8), '#ff5d73', [0, 0.05, 0.05], 0.06)],
];

// ── Велетенський торт: вісім шарів знизу вгору. Кожен малюється й окремо, для смужки гри. ──
const CREAM = { berry: ['#fff3dc', '#ff7fa8', '#ffc2d6', '#e5324f', '#ffffff'], choco: ['#8a4b2a', '#fff1d8', '#b06a3c', '#e5324f', '#ffd84a'], mint: ['#d9f5d2', '#5cc78a', '#fff3dc', '#ff5d8f', '#ffffff'], sky: ['#dfeaff', '#7a8cf5', '#c9b8ff', '#ffd84a', '#ffffff'] };
const TIERS = [[0.98, 0.46, 0.06], [0.7, 0.4, 0.52], [0.43, 0.34, 0.92]], round = (n, r, f, from = 0) => row(n, (i) => { const a = (i / n) * TAU + from; return f(Math.cos(a) * r, Math.sin(a) * r, i, a); });
const layer = ([r, hh, y], c, stripe) => [put(lathe(smooth([[r - 0.03, 0], [r, 0.03], [r, hh - 0.09], [r - 0.03, hh - 0.025], [r - 0.1, hh]], 4), 44), c, [0, y, 0]), put(cyl(1, 1, 44), c, [0, y + hh - 0.02, 0], [r - 0.09, 0.04, r - 0.09]), put(ring(0.035, TAU, 44), stripe, [0, y + hh * 0.36, 0], [r, r, 1], [1.57, 0, 0])];
const glaze = ([r, hh, y], c, n) => [put(cyl(1, 1, 44), c, [0, y + hh, 0], [r - 0.05, 0.05, r - 0.05]), put(ring(0.075, TAU, 44), c, [0, y + hh - 0.035, 0], [r - 0.03, r - 0.03, 1], [1.57, 0, 0]), round(n, r + 0.012, (x, z, i) => { const l = [0.2, 0.1, 0.27, 0.14, 0.22, 0.08][i % 6] * (hh / 0.46); return put(cap(0.062, l), c, [x, y + hh - 0.05 - l / 2, z]); })];
const dollop = (x, y, z, c, s = 1) => [[0.1, 0.05], [0.075, 0.12], [0.045, 0.18]].map(([r, d]) => put(sph(14, 10), c, [x, y + d * s, z], [r * s, r * 0.72 * s, r * s]));
const berry = (x, y, z, c, a = 0) => c === '#ffd84a' ? put(star(0.105, 0.06), c, [x, y + 0.1, z], 1, [0, Math.PI / 2 - a, 0]) : [put(sph(16, 12), c, [x, y + 0.085, z], [0.095, 0.11, 0.095]), put(cone(5), '#4cb35a', [x, y + 0.2, z], [0.075, 0.045, 0.075]), row(4, (i) => put(sph(6, 5), '#ffe9a8', [x + Math.cos(a + (i - 1.5) * 0.5) * 0.09, y + 0.07 + (i % 2) * 0.05, z + Math.sin(a + (i - 1.5) * 0.5) * 0.09], 0.012))];
const RIMS = [[0.84, 12, 0.52], [0.56, 9, 0.92]], ledge = (k, [, c2, , c4, c5]) => { const [r, n, y] = RIMS[k]; return round(n, r, (x, z, i, a) => (i % 2 ? dollop(x, y, z, k ? c2 : c5, 0.95) : berry(x, y, z, c4, a)), 0.35); };
const pearls = ([r, , y], c, n) => round(n, r + 0.02, (x, z) => put(sph(10, 8), c, [x, y + 0.045, z], 0.045));
export const CANDLES = 5, WICK = (i) => { const a = (i / CANDLES) * TAU + 0.31; return [Math.cos(a) * 0.29, 1.62, Math.sin(a) * 0.29]; };
/** Частини торта за смаком: корж, глазур, ягоди — і так тричі, а нагорі зірка зі свічками. */
export const CAKE = (taste) => { const c = CREAM[taste] ?? CREAM.berry, [c1, c2, c3, , c5] = c; return [
  () => [layer(TIERS[0], c1, c3), pearls(TIERS[0], c5, 30)], () => glaze(TIERS[0], c2, 24), () => ledge(0, c),
  () => [layer(TIERS[1], c3, c1), pearls(TIERS[1], c5, 24)], () => glaze(TIERS[1], taste === 'choco' ? '#6d3518' : c1 === '#d9f5d2' ? '#5cc78a' : c5, 18), () => ledge(1, c),
  () => [layer(TIERS[2], c1, c3), pearls(TIERS[2], c5, 16), glaze(TIERS[2], c2, 12)],
  () => [put(star(0.24, 0.12), '#ffc93d', [0, 1.58, 0]), row(CANDLES, (i) => { const [x, y, z] = WICK(i); return [put(cyl(1, 1, 12), RAINBOW[i], [x, y - 0.21, z], [0.035, 0.3, 0.035]), put(ring(0.3), '#ffffff', [x, y - 0.17, z], [0.034, 0.034, 0.04], [1.3, 0, 0]), put(cyl(1, 1, 6), '#4a3b34', [x, y - 0.04, z], [0.008, 0.05, 0.008])]; })],
]; };
export const FIRE = () => row(CANDLES, (i) => { const [x, y, z] = WICK(i); return put(sph(12, 10), '#ffb52e', [x, y + 0.05, z], [0.045, 0.085, 0.045]); });
/** Стіл зі скатертиною й тарілка. */
export const TABLE = (hh = 0.62) => [put(cyl(1, 1, 40), '#ffffff', [0, hh + 0.03, 0], [1.16, 0.06, 1.16]), put(ring(0.045, TAU, 40), '#ffd84a', [0, hh + 0.05, 0], [1.15, 1.15, 1], [1.57, 0, 0]), put(cyl(1, 1, 40), '#ffffff', [0, hh - 0.02, 0], [1.42, 0.07, 1.42]), round(26, 1.36, (x, z, i) => put(cap(0.13, hh * 0.52), i % 2 ? '#ff7d95' : '#ffffff', [x, hh - 0.09 - hh * 0.2, z])), round(26, 1.42, (x, z, i) => put(sph(10, 8), '#ffd84a', [x, hh * 0.36, z], 0.04)), put(cyl(1, 1.25, 20), '#c98d5a', [0, hh * 0.3, 0], [0.5, hh * 0.6, 0.5])];
export const WHISK = () => [put(cap(0.035, 0.28), '#e5383b', [0, 0, 0]), put(cyl(1, 1, 10), '#cfd7e8', [0, -0.19, 0], [0.04, 0.06, 0.04]), row(3, (i) => put(ring(0.1), '#cfd7e8', [0, -0.4, 0], [0.115, 0.21, 0.13], [0, (i * Math.PI) / 3, 0]))];
const FLAGS = (w) => { const at2 = (u) => 2.72 - Math.sin(u * Math.PI) * 0.42; return [both((k) => [put(cyl(1, 1, 12), '#ffffff', [k * w, 1.38, 0], [0.05, 2.76, 0.05]), put(sph(14, 10), '#ffd84a', [k * w, 2.8, 0], 0.1)]), row(16, (i) => { const u = (i + 0.5) / 16; return put(sph(6, 5), '#ffffff', [(u * 2 - 1) * w, at2(u), 0], [w / 15, 0.018, 0.018], [0, 0, (at2(u + 0.03) - at2(u - 0.03)) / (0.12 * w)]); }), row(9, (i) => { const u = (i + 0.5) / 9; return put(flat([[-0.13, 0], [0.13, 0], [0, -0.3]], 0.03, 0.01), RAINBOW[i % 6], [(u * 2 - 1) * w, at2(u) - 0.02, 0.02]); })]; };

export const SHOWS = {
  /** Концерт: на сцені стає дедалі більше музикантів, а гірлянда рахує правильні відповіді. */
  band() {
    const h = this.hero, n = this.total, S = Math.min(n, this.low ? 5 : 7), crew = pals(h?.kind, S, 11), share = (k) => Math.floor((k * S) / n), F = Math.ceil(S / 2), HI = 0.42;
    this.close = 0.94;
    // Сцена будується на ширину екрана.
    const stage = new T.Group(), cloth = new T.PlaneGeometry(1, 1, 90, 1), q = cloth.attributes.position; for (let i = 0; i < q.count; i++) q.setZ(i, Math.sin((q.getX(i) + 0.5) * TAU * 15) * 0.09); cloth.computeVertexNormals();
    const veil = new T.Mesh(cloth, new T.MeshStandardMaterial({ color: this.th.stars ? '#6b3fd0' : '#c92f4e', roughness: 0.75, side: T.DoubleSide })); veil.receiveShadow = true;
    const floor = mesh(weld(put(box(1, HI, 2.6, 0.02), '#a5683a', [0, HI / 2, -2]), put(box(1.02, 0.09, 2.7, 0.02), '#d99a55', [0, HI, -2])), MAT.solid), trim = mesh(put(box(1.03, 0.1, 0.06, 0.02), '#ffd84a', [0, HI - 0.1, -0.67]), MAT.shiny);
    const posts = both((k) => mesh(shade(weld(put(cyl(1, 1, 16), '#ffd84a', [0, 2, 0], [0.13, 4, 0.13]), put(sph(16, 12), '#ffffff', [0, 4.1, 0], 0.2), put(cyl(1, 1, 16), '#b9812f', [0, 0.12, 0], [0.22, 0.24, 0.22])), 0.5), MAT.shiny)), beam = mesh(put(box(1, 0.2, 0.2, 0.05), '#ffd84a', [0, 0, 0]), MAT.shiny), swag = row(5, () => mesh(shade(put(new T.SphereGeometry(1, 22, 10, 0, TAU, Math.PI / 2, Math.PI / 2), '#e8476a', [0, 0, 0], [0.5, 0.42, 0.13]), 0.4), MAT.solid));
    stage.add(veil, floor, trim, ...posts, beam, ...swag); this.scene.add(stage);
    const bulb = put(sph(14, 10), '#ffffff', [0, 0, 0], 0.115), lamps = this.lamps = row(n, (i) => { const m = new T.Mesh(bulb, new T.MeshStandardMaterial({ color: '#7a7f99', roughness: 0.3 })); stage.add(m); return m; }), lit = (k) => { const c = RAINBOW[k % 6]; lamps[k].material.color.set(c); lamps[k].material.emissive.set(c); lamps[k].material.emissiveIntensity = 1.15; };
    const rays = this.low ? [] : [-1, 0, 1].map((k) => { const m = new T.Mesh(new T.ConeGeometry(1, 1, 28, 1, true).translate(0, -0.5, 0), new T.MeshBasicMaterial({ color: ['#ff9ed0', '#fff3b0', '#9fd8ff'][k + 1], transparent: true, opacity: 0.13, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, fog: false })); m.scale.set(1.1, 4.4, 0.9); m.k = k; stage.add(m); return m; });
    const men = this.crew = crew.map((kind, i) => { const p = player(kind, i); p.visible = false; p.on = false; this.scene.add(p); return p; });
    const stand = mesh(mic(), MAT.shiny); if (h) this.scene.add(stand);
    // Ноти злітають від тих, хто грає.
    const notes = row(14, (i) => { const m = new T.Mesh(NOTE(), new T.MeshBasicMaterial({ color: RAINBOW[i % 6], transparent: true })); m.visible = false; m.a = 9; this.scene.add(m); return m; }); let beat = 0, nn = 0;
    const toot = (p) => { const m = notes[nn++ % notes.length]; m.a = 0; m.visible = true; m.x0 = p.position.x + 0.3; m.y0 = p.position.y + 1.75 * p.scale.y; m.z0 = p.position.z + 0.5; m.w = Math.random() * 6; };
    this.layout = () => {
      const W = Math.min(6.4, this.W * 0.98), left = h ? Math.min(1.9, W * 0.42) : 0, w = 2 * W - left, cx = left / 2, gap = (w - 0.5) / F, k = Math.min(0.92, gap / 1.32); stage.position.x = cx;
      floor.scale.x = trim.scale.x = w; veil.scale.set(w - 0.1, 3.9, 1); veil.position.set(0, HI + 1.9, -3.2); posts.forEach((p, i) => p.position.set((i ? 1 : -1) * (w / 2), 0, -0.75)); beam.scale.x = w; beam.position.set(0, 3.92, -0.75); swag.forEach((m, i) => { m.scale.x = w / 5; m.position.set(((i + 0.5) / 5 - 0.5) * w, 3.86, -0.8); });
      lamps.forEach((m, i) => { const u = (i + 0.5) / n; m.position.set((u - 0.5) * (w - 0.4), 3.7 - Math.sin(u * Math.PI) * 0.36 - (i % 2) * 0.05, -0.56); }); rays.forEach((m) => m.position.set(m.k * w * 0.3, 4.3, -1.6));
      men.forEach((p, i) => { const back = i % 2, j = i >> 1, N = back ? S - F : F; p.home = [cx + (j - (N - 1) / 2 + (N === F && back ? 0.5 : N === F && S % 2 === 0 ? -0.12 : 0)) * gap * (N === F && back ? 0.92 : 1), HI + 0.05 + (back ? 0.62 : 0), back ? -2.6 : -1.35]; p.scale.setScalar(k); if (p.on) p.position.set(...p.home); });
      h?.position.set(-W + Math.min(0.76, left * 0.44), 0, 0.35); stand.position.set((h?.position.x ?? 0) + 0.5, 0, 0.72); if (h && !this.riding) h.rotation.y = this.turn = 0.62;
    };
    // Задній ряд стоїть на сходинці.
    const step2 = mesh(put(box(1, 0.62, 1.05, 0.03), '#c07f45', [0, HI + 0.34, -2.75]), MAT.solid), old = this.layout; stage.add(step2); this.layout = () => { old(); step2.scale.x = floor.scale.x - 0.3; };
    this.step = (dt) => {
      beat += dt; const go = beat > (this.over ? 0.16 : 0.42), live = men.filter((p) => p.on && !p.off); if (go) { beat = 0; if (live.length) toot(live[Math.floor(Math.random() * live.length)]); }
      for (const p of men) { if (!p.visible) continue; p.tick(dt); if (p.hold === 'squeeze' && p.tune) p.tune.scale.x = 1 + Math.sin(this.t * 6) * 0.16; if (p.on && !p.fly) { p.position.y = p.home[1] + Math.abs(Math.sin(this.t * 5 + p.home[0])) * 0.05; p.rotation.y = Math.sin(this.t * 2.5 + p.home[0]) * 0.16; } }
      for (const m of notes) if (m.visible) { m.a += dt; const a = m.a / 1.7; if (a > 1) { m.visible = false; continue; } m.position.set(m.x0 + Math.sin(m.a * 3 + m.w) * 0.25, m.y0 + a * 1.7, m.z0); m.rotation.z = Math.sin(m.a * 4 + m.w) * 0.3; m.scale.setScalar(0.95 * Math.min(1, a * 6)); m.material.opacity = Math.min(1, (1 - a) * 2.4); }
      rays.forEach((m) => { m.rotation.z = Math.sin(this.t * (this.over ? 1.9 : 0.8) + m.k * 2) * 0.32; m.material.opacity = 0.05 + 0.1 * (live.length / S); });
      lamps.forEach((m, i) => { if (m.lit) m.material.emissiveIntensity = 0.9 + Math.sin(this.t * 4 + i * 1.1) * 0.35; });
    };
    const light = (k) => { lamps[k].lit = true; lit(k); }, seat = (p) => { p.visible = p.on = true; p.pose(p.hold); p.position.set(...p.home); };
    const enter = async (p, sec = 0.75) => { const [x, y, z] = p.home; p.visible = p.fly = true; p.pose('jump'); p.rotation.y = 0.3; await this.run(sec, (t) => { p.position.set(lerp(x + (x > 0 ? 1.6 : -1.6), x, t), y + Math.sin(t * Math.PI) * 1.5, z); }); p.fly = false; p.on = true; p.pose(p.hold); this.burst(x, y + 1.5, z + 0.5, { n: 12, up: 2.8, wide: 2, size: 0.15 }); toot(p); toot(p); };
    this.skip = (ok, k) => { if (!ok) return; light(k); const i = share(k); if (i !== share(k - 1) || !k) { men[i].on = true; men[i].pose(men[i].hold); men[i].visible = true; } };
    this.play = async (ok, k) => {
      const i = share(k), p = men[i]; this.pose('wave');
      if (ok) { light(k); this.cues('coin'); this.ring(stage.position.x + lamps[k].position.x, 3.5, -0.4, RAINBOW[k % 6], 0.9); if (!p.on) { this.cues('jump'); await enter(p); this.cues('hit'); } else { p.pose('cheer'); men.filter((m) => m.on).forEach(toot); await this.run(0.6, () => {}); p.pose(p.hold); } this.pose('cheer'); await this.run(0.5, () => {}); }
      else {
        // Хтось узяв не ту ноту: оркестр на мить збивається.
        this.cues('bump'); const on = men.filter((m) => m.on); on.forEach((m) => { m.off = true; m.pose('dizzy'); }); this.pose('duck'); lamps[k].material.color.set('#4a4f66'); await this.run(0.85, (t) => { lamps[k].rotation.z = Math.sin(t * 20) * 0.4 * (1 - t); if (h) h.rotation.z = Math.sin(t * 18) * 0.03 * (1 - t); }); on.forEach((m) => { m.off = false; m.pose(m.hold); });
      }
      this.pose('idle');
    };
    this.end = async () => { const late = men.filter((p) => !p.on); this.cues('boost'); await Promise.all(late.map(async (p, i) => { await this.run(0.05 + i * 0.22, () => {}); await enter(p, 0.6); })); lamps.forEach((_, k) => light(k)); this.cues('win'); men.forEach(seat); };
  },

  /** Політ: кожна правильна відповідь піднімає ракету на поверх вище, від хмар до місяця. */
  flight() {
    const h = this.hero, n = this.total, H = 4, Y = (n + 1) * H, R = dice(9), low = this.low, at1 = (k) => k * H, side = [];
    const add = (o, x, y, z, tick) => { this.scene.add(at(o, x, y, z)); side.push({ o, x, y, z, tick, a: R(0, 6) }); return o; }, bare = (g) => mesh(g, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, fog: false }), false);
    const puffs = [0, 1].map((s) => shade(this.bg === 'sea' ? jelly() : M.cloud(this.th.stars ? ['#8f86e8', '#b6a4ff'][s] : ['#ffffff', this.bg === 'sea' ? '#bdf0ff' : '#fff3fa'][s]), 0.8, '#8fa8ff', '#ffffff'));
    // Поверх власного малюнка вчителя хмар і планет не розвішуємо.
    const own = this.th.own; if (!own) for (let i = 0; i < n * 2 + 3; i++) { const y = 2.4 + (i / (n * 2 + 3)) * Y * 0.66; add(bare(puffs[i % 2]), (i % 2 ? 1 : -1) * R(1.7, 6.6), y, R(-5, -2), (o, t) => { o.position.x += Math.sin(t * 0.4 + y) * 0.002; }).scale.setScalar(R(0.7, 1.35)); }
    const balls = PLANETS.map((f) => shade(weld(f()), 0.6)); let u = 0;
    if (!own) for (let y = Y * 0.56; y < Y - 2.6; y += H * 0.55, u++) add(bare(balls[u % 6]), (u % 2 ? 1 : -1) * R(2.3, 5.4), y + R(-0.4, 0.4), R(-6, -3), (o, t) => { o.rotation.y = Math.sin(t * 0.25 + u) * 0.6; }).scale.setScalar(R(0.55, 1.05));
    if (n > 2 && !own) { const s = add(bare(sat()), 3.1, Y * 0.6, -1.6, (o, t) => { o.rotation.set(0.3, t * 0.5, 0.25); }); s.scale.setScalar(0.7); }
    // Зірки з’являються, коли небо темнішає.
    const N = 260, pos = new Float32Array(N * 3); for (let i = 0; i < N; i++) { pos[i * 3] = R(-34, 34); pos[i * 3 + 1] = R(Y * 0.22, Y + 22); pos[i * 3 + 2] = R(-34, -12); } const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.BufferAttribute(pos, 3)); const dots = new T.Points(sg, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { time: clockU, px: { value: 1 }, k: { value: 0 } }, vertexShader: 'uniform float time,px;varying float a;void main(){float s=fract(position.x*7.3);a=.55+.45*sin(time*(1.+s*2.)+s*40.);vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=px*(.1+.2*s*s)/-m.z*1.6;}', fragmentShader: 'varying float a;uniform float k;void main(){float r=length(gl_PointCoord*2.-1.);gl_FragColor=vec4(1.,.97,.88,smoothstep(1.,.2,r)*a*k);}' })); this.scene.add(dots);
    this.gold = row(n, (k) => { const m = mesh(shade(put(star(0.36, 0.16), '#ffd84a'), 0.3), MAT.shiny, false); this.scene.add(at(m, 0, at1(k + 1) + 1.9, 0.3)); return m; });
    const rock = bare(moon()), flagM = mesh(banner(), MAT.solid), pal = makeHero({ kind: h?.hero?.kind === 'alien' ? 'robot' : 'alien' }); pal.pose('wave'); this.scene.add(rock, flagM, pal);
    const sky = this.dome?.material.uniforms, day = sky && ['a', 'b', 'c'].map((c) => sky[c].value.clone()), night = ['#0b1040', '#2a1f7a', '#6a4bc0'].map((c) => new T.Color(c)), fog = this.scene.fog, haze = fog?.color.clone();
    this.groundY = 0; this.farK = 0.22; this.P = 0; let y = 0, tilt = 0, sway = 0, deep = 0.3; const place = (v) => { y = v; this.floor = v; }; place(0);
    this.layout = () => { const k = Math.min(1, this.W / 5.6); side.forEach((s) => { s.o.position.x = s.x * k; }); this.hx = -Math.min(0.9, this.W * 0.16); this.gold.forEach((m) => { m.position.x = this.hx; }); const r = Math.max(3.7, Math.min(6, this.W * 0.72)); rock.scale.set(r, r * 0.4, r * 0.72); rock.position.set(this.hx + 0.5, Y - r * 0.4, -2.4); flagM.position.set(this.hx - 1.5, Y - 0.1, -2.3); pal.position.set(this.hx + 1.75, Y - 0.1, -1.95); pal.scale.setScalar(0.9); pal.rotation.y = -0.45; };
    let fume = 0; this.step = (dt) => {
      const q = clamp(this.rise / (Y * 0.72)), e = this.th.stars ? 0 : ease(q); if (day) ['a', 'b', 'c'].forEach((c, i) => sky[c].value.copy(day[i]).lerp(night[i], e)); if (haze) fog.color.copy(haze).lerp(night[1], e * 0.8); dots.material.uniforms.k.value = this.th.stars ? 0.9 : clamp((q - 0.3) * 2); dots.material.uniforms.px.value = this.px;
      sway = Math.sin(this.t * 1.6) * 0.07; h?.position.set(this.hx + sway, y + (y > 0.1 && y !== Y ? 0.12 + Math.sin(this.t * 2.3) * 0.09 : 0), deep); if (h) { h.rotation.z = tilt - sway * 0.35; }
      if (h && h.speed > 3 && (fume += dt) > 0.05) { fume = 0; this.burst(h.position.x, h.position.y + 0.1, 0.25, { dust: true, n: 2, colors: ['#ffffff', '#ffd9b0'], up: -1.6, wide: 0.7, size: 0.2, life: 0.7 }); }
      this.flock.visible = q < 0.5; side.forEach((s) => s.tick?.(s.o, this.t)); this.gold.forEach((m, k) => { if (m.visible) { m.rotation.y = this.t * 1.9 + k; } }); pal.tick(dt);
    };
    const take = (k) => { if (!this.gold[k]?.visible) return; this.gold[k].visible = false; this.cues('coin'); this.burst(this.hx, at1(k + 1) + 1.9, 0.4, { n: 14, colors: ['#ffd84a', '#fff3a8', '#ffffff'], up: 2.6, wide: 2.4, size: 0.17, life: 0.7 }); };
    this.skip = (ok) => { if (!ok) return; this.gold[this.P].visible = false; this.P++; place(at1(this.P)); };
    this.play = async (ok) => {
      const a = y;
      if (ok) { const k = this.P++, b = at1(this.P); this.cues('boost'); this.pose('jump'); if (h) h.speed = 9; await this.run(0.95, (p) => { place(lerp(a, b, ease(p))); tilt = Math.sin(p * TAU) * 0.07; if (p > 0.72) take(k); }); tilt = 0; if (h) h.speed = 1.2; this.pose('cheer'); await this.run(0.45, () => {}); }
      else { this.cues('bump'); this.pose('fall'); if (h) h.speed = 0; let s = 0; await this.run(1.1, (p, dt) => { place(Math.max(0, a - Math.sin(p * Math.PI) * 0.55)); tilt = Math.sin(p * 26) * 0.11 * (1 - p); if ((s += dt) > 0.09) { s = 0; this.burst(this.hx, y + 0.3, 0.4, { dust: true, n: 2, colors: ['#5b6178', '#8a90a8'], up: 0.7, wide: 1, size: 0.2, life: 0.8 }); } }); tilt = 0; place(a); if (h) h.speed = 1.2; }
      this.pose('idle');
    };
    this.end = async () => { const a = y; this.cues('boost'); this.pose('jump'); if (h) h.speed = 9; let k = this.P; await this.run(Math.min(3, 1.3 + (n - this.P) * 0.25), (p) => { place(lerp(a, Y + 0.9, ease(p))); while (k < n && y > at1(k + 1) + 0.8) take(k++); }); if (h) h.speed = 2; await this.run(0.75, (p) => { deep = lerp(0.3, -2.1, ease(p)); y = lerp(Y + 0.9, Y, p * p); this.floor = Y; }); y = Y; if (h) h.speed = 0; this.burst(this.hx, Y + 0.1, -1.4, { dust: true, n: 16, colors: ['#ffffff', '#f3e6bd'], up: 1, wide: 3, size: 0.24, life: 0.8 }); pal.pose('cheer'); this.cues('win'); };
  },

  /** Розкопки: зріз землі з шарами. Кожна правильна відповідь розбиває брилу зі скарбом, і герой спускається нижче. */
  dig() {
    const h = this.hero, n = this.total, H = 2.35, R = dice(13), low = this.low, base = new T.Color(SOIL[this.bg] ?? '#a8693f'), deep = new T.Color('#41305f'), tone = (k, d = 0) => `#${base.clone().lerp(deep, clamp((k / (n + 2)) * 0.8)).offsetHSL(0, 0, d).getHexString()}`, [, grass] = this.th.ground, Y = -(n + 1) * H;
    this.groundY = undefined; this.farK = 0.25;
    // Задня стінка темніша, з боків — шари землі з камінням, кістками й корінням.
    const wall = [], WX = 30, back = (k) => put(box(WX * 2, H + 0.02, 0.3, 0.01), tone(k, k < n ? -0.13 : 0.03), [0, -(k + 0.5) * H - (k ? 0 : 0.14), -0.86]);
    for (let k = 0; k <= n + 2; k++) wall.push(back(k)); this.scene.add(mesh(weld(wall), MAT.solid));
    const stone = (x, y, z, r, c) => put(sph(9, 7), c, [x, y, z], [r * 1.25, r * 0.85, r * 0.5], [0, 0, R(-0.6, 0.6)]);
    const bone = (x, y, a) => move(weld(put(cap(0.05, 0.42), '#fff3dc', [0, 0, 0], 1, [0, 0, 1.57]), both((s) => both((q) => put(sph(10, 8), '#fff3dc', [s * 0.27, q * 0.055, 0], 0.075)))), [x, y, 0.66], 1, [0, 0, a]);
    const shell = (x, y, r) => row(9, (i) => put(sph(10, 8), i % 2 ? '#e8c79a' : '#d0a878', [x + Math.cos(i * 0.8) * r * (0.15 + i * 0.1), y + Math.sin(i * 0.8) * r * (0.15 + i * 0.1), 0.64], [r * (0.16 + i * 0.035), r * (0.16 + i * 0.035), 0.05]));
    const gems = []; for (let k = 0; k <= n + 1; k++) for (const s of [-1, 1]) {
      const cave = k === n, from = cave ? 4.3 : k > n ? 0 : 1.26, w = WX - from, y = -(k + 0.5) * H, X = Math.min(7.5, WX), bits = [put(box(w, H + 0.01, 1.3, 0.05), tone(k), [s * (from + w / 2), y, 0]), put(box(w, 0.09, 1.31, 0.02), tone(k, 0.05), [s * (from + w / 2), y + H * 0.28, 0])];
      for (let i = 0; i < (low ? 5 : 9); i++) bits.push(stone(s * R(from + 0.35, X), y + R(-0.95, 0.95), 0.62, R(0.07, 0.2), tone(k, R(0, 1) > 0.5 ? 0.1 : -0.07)));
      if ((k + (s > 0 ? 1 : 0)) % 3 === 1 && k < n) bits.push(bone(s * R(from + 0.8, 3.6), y + R(-0.4, 0.4), R(-0.7, 0.7))); if ((k + (s > 0 ? 2 : 0)) % 4 === 2 && k < n) bits.push(shell(s * R(from + 0.9, 3.8), y - 0.2, 0.42));
      if (k === 0) { bits.push(put(box(w, 0.2, 1.42, 0.08), grass, [s * (from + w / 2), -0.08, 0]), row(26, (i) => put(cone(5), i % 2 ? grass : this.th.ground[0], [s * (from + 0.12 + i * 0.28), -0.17, 0.7], [0.1, 0.2 + (i % 3) * 0.07, 0.05], [Math.PI, 0, 0])), row(4, (i) => put(cap(0.03, 0.4 + (i % 2) * 0.35), '#c79a6b', [s * (from + 0.5 + i * 1.35), -0.5, 0.64], 1, [0, 0, R(-0.5, 0.5)]))); }
      if (k > 0 && (k + (s > 0 ? 1 : 0)) % 2 === 0) { const c = RAINBOW[(k * 2 + (s > 0 ? 1 : 0)) % 6], x = s * (cave ? 4.0 : from + 0.55); [-0.5, 0, 0.45].forEach((a, i) => gems.push(put(cone(5), c, [x + a * 0.36, y - 0.35 + (i === 1 ? 0.14 : 0), 0.7], [0.11, 0.46 + (i === 1 ? 0.22 : 0), 0.11], [0.35, 0, -a * 1.1]))); }
      this.scene.add(mesh(shade(weld(bits), 0.25), MAT.solid));
    }
    if (gems.length) this.scene.add(mesh(weld(gems), MAT.lamp, false));
    // Брили в колодязі. Скарб трохи визирає.
    const loot = LOOT.map((f) => shade(weld(f()), 0.5)); this.blocks = row(n, (k) => {
      const g = group(mesh(shade(weld(put(box(2.44, H - 0.03, 1.22, 0.14), tone(k, 0.045), [0, -H / 2, 0]), row(7, (i) => stone(R(-1, 1), -H / 2 + R(-0.95, 0.95), 0.6, R(0.06, 0.15), tone(k, i % 2 ? 0.13 : -0.05))), k === 0 && [put(box(2.46, 0.2, 1.34, 0.08), grass, [0, -0.08, 0]), row(9, (i) => put(cone(5), i % 2 ? grass : this.th.ground[0], [-1.08 + i * 0.27, -0.18, 0.66], [0.1, 0.22 + (i % 3) * 0.06, 0.05], [Math.PI, 0, 0]))]), 0.4), MAT.solid)), t = mesh(loot[k % loot.length], MAT.shiny);
      const crack = mesh(row2crack(), MAT.solid, false); crack.visible = false; this.scene.add(at(g, 0, -k * H, 0)); g.add(at(t, 0, -H / 2, 0.66), at(crack, 0, -0.75, 0.625)); g.loot = t; g.crack = crack; return g; });
    // Печера внизу: гора золота, скриня й кристали.
    const lid = group(mesh(shade(weld(LID()), 0.5), MAT.shiny)), box0 = group(mesh(shade(weld(CHEST()), 0.5), MAT.shiny), at(lid, 0, 0.62, -0.38)), pile = row(low ? 46 : 90, (i) => { const a = R(0, TAU), r = Math.sqrt(R(0, 1)); return put(cyl(1, 1, 12), i % 4 ? '#ffd23f' : '#ffb52e', [Math.cos(a) * r * 1.5, (1 - r) * 0.55 + 0.03, Math.sin(a) * r * 0.42], [0.13, 0.04, 0.13], [R(-0.6, 0.6), 0, R(-0.6, 0.6)]); });
    const heap = mesh(weld(put(sph(20, 10), '#f2a92c', [0, 0, 0], [1.45, 0.5, 0.42]), pile), MAT.shiny), glow = mesh(weld([-3.2, -2.5, 3.0, 3.6].map((x, j) => [-0.4, 0, 0.4].map((a, i) => put(cone(5), RAINBOW[(j + 3) % 6], [x + a * 0.42, 0.3 + (i === 1 ? 0.12 : 0), -0.42], [0.14, 0.62 + (i === 1 ? 0.4 : 0), 0.14], [0, 0, -a * 0.9])))), MAT.lamp, false), under = mesh(put(box(9, 0.3, 1.5, 0.05), tone(n + 1, 0.06), [0, -0.14, 0]), MAT.solid);
    this.scene.add(at(under, 0, Y, 0), at(glow, 0, Y, 0), at(heap, 1.5, Y, -0.12), at(box0, 1.5, Y + 0.26, -0.05)); box0.scale.setScalar(0.92);
    const worm = mesh(shade(weld(WORM()), 0.5), MAT.shiny); worm.visible = false; this.scene.add(worm);
    let spade = null; if (h?.arms) { spade = mesh(shade(weld(SPADE()), 0.4), MAT.shiny); h.arms[1].add(at(spade, 0, -0.33, 0.04)); }
    this.P = 0; const place = (y) => { this.floor = y - 0.62; h?.position.set(-0.12, y, 0.14); }; place(0); if (this.pal) { this.pal.at = [-0.92, 0]; this.heel = (dt) => { const p = this.pal, y = this.floor + 0.62 + (p.air ? 0.75 : 0); p.position.set(-0.86, lerp(p.position.y, y, 1 - Math.exp(-dt * 6)), 0.34); p.rotation.y = 0.5; p.tick(dt, 0); }; }
    this.layout = () => {}; this.step = () => { this.flock.visible = this.rise > -1.2; this.blocks.forEach((g, k) => { g.loot.rotation.y = Math.sin(this.t * 1.3 + k) * 0.35; }); };
    const smash = (k) => { const g = this.blocks[k]; if (!g.visible) return; g.visible = false; const y = -k * H; this.burst(0, y - 0.9, 0.7, { dust: true, n: 15, colors: [tone(k, 0.02), tone(k, 0.1), tone(k, 0.16)], up: 1.6, wide: 3.4, size: 0.2, life: 0.6 }); };
    const prize = (k) => { const m = new T.Group(), o = mesh(loot[k % loot.length], MAT.shiny); m.add(o); this.scene.add(at(m, 0.55, -(k + 0.5) * H, 0.75)); this.run(1.15, (p) => { m.position.y = lerp(-(k + 0.5) * H, -k * H + 1.0, bounce(Math.min(1, p * 1.5))); m.position.x = lerp(0.55, 0.85, p); m.rotation.y = p * 7; m.scale.setScalar(1.15 * (p > 0.8 ? (1 - p) * 5 : Math.min(1, p * 5)) + 0.001); }).then(() => { this.cues('coin'); this.burst(0.85, -k * H + 1, 0.8, { n: 12, colors: ['#ffd84a', '#fff3a8', '#ffffff'], up: 2.4, wide: 2.2, size: 0.16, life: 0.7 }); this.scene.remove(m); }); };
    const drop = async (from, to, sec = 0.42) => { this.pose('jump'); await this.run(sec, (p) => { place(lerp(from, to, p * p)); }); place(to); this.burst(0, to + 0.1, 0.4, { dust: true, n: 6, colors: ['#e9d2b0', '#ffffff'], up: 0.9, wide: 1.8, size: 0.18, life: 0.5 }); };
    this.skip = (ok) => { if (!ok) return; this.blocks[this.P++].visible = false; place(-this.P * H); };
    this.play = async (ok) => {
      const k = this.P, g = this.blocks[k], y = -k * H; this.face(0.55); this.pose('work'); g.crack.visible = true; let s = 0;
      await this.run(ok ? 0.8 : 0.55, (p, dt) => { g.crack.scale.setScalar(ok ? 0.4 + p * 1.1 : 0.4); g.rotation.z = Math.sin(p * 40) * 0.012; if ((s += dt) > 0.2) { s = 0; this.cues('hit'); this.burst(0.5, y + 0.1, 0.6, { dust: true, n: 4, colors: [tone(k, 0.1), '#e9d2b0'], up: 2, wide: 1.6, size: 0.17, life: 0.5 }); } }); g.rotation.z = 0;
      if (ok) { this.P++; smash(k); this.cues('jump'); prize(k); await drop(y, y - H); this.pose('cheer'); this.face(0.4); await this.run(0.6, () => {}); }
      else {
        // Замість скарбу визирнув черв’ячок.
        g.crack.visible = false; this.cues('bump'); worm.visible = true; this.pose('dizzy'); this.face(0.6); this.burst(0.7, y + 0.15, 0.5, { n: 6, colors: ['#ffffff', '#ffd84a'], up: 2, wide: 1.6, size: 0.13, life: 0.5 });
        await this.run(1.1, (p) => { const q = Math.sin(Math.min(1, p * 1.05) * Math.PI); worm.position.set(0.78, y - 0.85 + 0.88 * Math.min(1, q * 2.2), 0.36); worm.rotation.z = Math.sin(p * 16) * 0.16; worm.rotation.y = -0.3; }); worm.visible = false;
      }
      this.pose('idle'); this.face(0.4);
    };
    this.end = async () => {
      const left = n - this.P, sec = Math.max(0.16, Math.min(0.4, 2.2 / Math.max(1, left))); if (left) { this.cues('boost'); while (this.P < n) { const k = this.P++; smash(k); await drop(-k * H, -(k + 1) * H, sec); } }
      if (spade) spade.visible = false; await drop(-n * H, Y, 0.45); this.face(0.9); this.cues('hit'); await this.run(0.6, (p) => { lid.rotation.x = -1.9 * bounce(p); }); this.cues('win'); this.burst(1.5, Y + 1.1, 0.2, { n: 26, colors: ['#ffd84a', '#ffb52e', '#fff3a8', '#7fd4ff', '#ff8fc4'], up: 5, wide: 2.6, size: 0.2, life: 1.2 });
    };
  },
  /** Таємна картина: полотно закрите плитками, кожна правильна відповідь зафарбовує й відкриває кілька з них. */
  art() {
    const h = this.hero, n = this.total, C = 6, N = 24, W0 = 3.15, H0 = 2.2, Y = 1.78, secret = secretOf(this.bg, h?.kind, n), stage = new T.Group(), board = new T.Group(), upto = (r) => Math.floor((r * N) / n), wood = '#c98a4a';
    const cv = document.createElement('canvas'), g = cv.getContext('2d'), tex = new T.CanvasTexture(cv), load = (src) => new Promise((ok) => { const m = new Image(); m.onload = () => ok(m); m.onerror = () => ok(null); m.src = src; }); cv.width = 756; cv.height = 528; tex.colorSpace = T.SRGBColorSpace; g.fillStyle = '#bfe3ff'; g.fillRect(0, 0, 756, 528);
    Promise.all([load(`/bg/${secret.bg}.webp`), load(`/game/big-${secret.kind}.webp`)]).then(([b, m]) => { if (b) { const k = Math.max(756 / b.width, 528 / b.height); g.drawImage(b, (756 - b.width * k) / 2, 528 - b.height * k, b.width * k, b.height * k); } if (m) { const k = 440 / m.height; g.drawImage(m, (756 - m.width * k) / 2, 66, m.width * k, 440); } tex.needsUpdate = true; });
    const pic = new T.Mesh(new T.PlaneGeometry(W0, H0), new T.MeshBasicMaterial({ map: tex, fog: false })), side = (w, hh, x, y) => put(box(w, hh, 0.16, 0.05), wood, [x, y, 0.02]);
    board.add(mesh(shade(weld(side(W0 + 0.34, 0.2, 0, H0 / 2 + 0.07), side(W0 + 0.34, 0.2, 0, -H0 / 2 - 0.07), side(0.2, H0 + 0.3, -W0 / 2 - 0.07, 0), side(0.2, H0 + 0.3, W0 / 2 + 0.07, 0), put(box(W0 + 0.1, H0 + 0.1, 0.05, 0.02), '#fff8ea', [0, 0, -0.05]), both((k) => put(sph(), '#ffd84a', [k * (W0 / 2 + 0.07), H0 / 2 + 0.07, 0.1], 0.1))), 0.25), MAT.solid), pic); board.position.y = Y;
    const tiles = Array.from({ length: N }, (_, k) => { const x = k % C, y = Math.floor(k / C), m = mesh(shade(weld(put(box(W0 / C * 0.985, H0 / 4 * 0.985, 0.07, 0.03), (x + y) % 2 ? '#7a5cf0' : '#6a4be0'), put(star(1, 0.3), '#ffd84a', [0, 0, 0.04], 0.11)), 0.2), MAT.shiny); board.add(at(m, (x + 0.5) * (W0 / C) - W0 / 2, H0 / 2 - (y + 0.5) * (H0 / 4), 0.06)); return m; });
    stage.add(mesh(shade(weld(both((k) => put(box(0.13, 3.3, 0.13, 0.04), '#a86d35', [k * 0.95, 1.5, -0.2], 1, [0.09, 0, k * 0.13])), put(box(0.12, 3.2, 0.12, 0.04), '#8f5a2b', [0, 1.4, -0.75], 1, [-0.3, 0, 0]), put(box(2.5, 0.12, 0.34, 0.04), '#a86d35', [0, Y - H0 / 2 - 0.22, 0])), 0.3), MAT.solid), board); this.scene.add(stage);
    const guest = makeHero({ kind: secret.kind, wear: [] }), blob = mesh(weld(put(sph(16, 12), '#ffffff', [0, 0, 0], 0.17)), MAT.shiny); guest.visible = blob.visible = false; blob.material = blob.material.clone(); this.scene.add(guest, blob);
    if (h?.arms) { const b = mesh(shade(weld(put(cap(0.035, 0.34), '#e5383b', [0, 0.02, 0]), put(cyl(1, 1, 12), '#ffd84a', [0, -0.2, 0], [0.055, 0.1, 0.055]), put(sph(), '#4aa8ff', [0, -0.31, 0], [0.075, 0.13, 0.075])), 0.3), MAT.shiny); b.rotation.x = -1.1; h.arms[1].add(at(b, 0, -0.36, 0.12)); this.brush = b; }
    this.R = 0; let cx = 0, k0 = 1; const left = () => tiles.filter((m) => m.visible);
    this.layout = () => { const W = this.W * 0.97; cx = h ? Math.min(0.95, Math.max(0.05, W - 1.75)) : 0; k0 = Math.min(1, W / 1.85); stage.scale.setScalar(k0); stage.position.set(cx, 0, -0.9); h?.position.set(Math.max(-W + 0.5, cx - 2.35 * k0), 0, 0.55); if (h && !this.riding) h.rotation.y = this.turn = 0.85; };
    this.step = (dt) => { if (guest.visible) guest.tick(dt); };
    const spot = (m) => [cx + m.position.x * k0, (Y + m.position.y) * k0, -0.8 + 0.1];
    const show = async (m, sec = 0.3) => { const z = m.position.z; await this.run(sec, (p) => { m.rotation.y = p * 2.6; m.position.z = z + Math.sin(p * 3.14) * 0.5; m.scale.setScalar(Math.max(0.01, 1 - p * p)); }); m.visible = false; };
    const throwTo = async (to, c) => { const a = [(h?.position.x ?? -1.5) + 0.5, 1.15, 0.8]; blob.material.color.set(c); blob.visible = true; await this.run(0.34, (p) => { blob.position.set(lerp(a[0], to[0], p), lerp(a[1], to[1], p) + Math.sin(p * 3.14) * 0.45, lerp(a[2], to[2], p)); blob.scale.setScalar(1 + p * 0.5); }); blob.visible = false; };
    this.skip = (ok) => { if (!ok) return; this.R++; for (let k = 0; k < upto(this.R); k++) tiles[secret.order[k]].visible = false; };
    this.play = async (ok) => {
      const c = RAINBOW[(this.R * 2 + (ok ? 0 : 1)) % 6]; this.pose('work'); await this.run(0.3, () => {}); this.cues('jump');
      if (ok) {
        const a = upto(this.R), b = upto(++this.R), open = secret.order.slice(a, b).map((k) => tiles[k]), aim = spot(open[0] ?? tiles[secret.order[Math.max(0, a - 1)]]); await throwTo(aim, c); this.cues('hit'); this.burst(aim[0], aim[1], aim[2] + 0.2, { n: this.low ? 10 : 22, colors: [c, '#ffffff', c], up: 2.2, wide: 3, size: 0.17, life: 0.7 });
        await Promise.all(open.map(async (m, i) => { await this.run(0.01 + i * 0.07, () => {}); await show(m); })); this.cues('coin'); this.pose('cheer'); await this.run(0.6, () => {});
      } else { const y = 0.35; await throwTo([cx - 1.2 * k0, y, -0.3], c); this.cues('bump'); this.pose('dizzy'); this.burst(cx - 1.2 * k0, y, 0, { n: 14, colors: [c, c, '#ffffff'], up: 2.6, wide: 2.2, size: 0.17, life: 0.7 }); await this.run(0.9, (p) => { board.rotation.z = Math.sin(p * 18) * 0.05 * (1 - p); }); board.rotation.z = 0; }
      this.pose('idle');
    };
    this.end = async () => {
      this.cues('boost'); await Promise.all(left().map(async (m, i) => { await this.run(0.01 + i * 0.05, () => {}); await show(m, 0.26); })); if (this.brush) this.brush.visible = false; this.ring(cx, Y * k0, 0, '#ffd84a', 0.8); this.pose('cheer');
      // Той, хто сховався на картині, вистрибує з неї.
      guest.visible = true; guest.scale.setScalar(0.9 * k0); guest.pose('jump'); const gx = cx + (this.W > 2.4 ? 1.22 : 0.7) * k0; await this.run(0.7, (p) => { guest.position.set(lerp(cx, gx, p), lerp(1.1 * k0, 0, p * p) + Math.sin(p * 3.14) * 0.7, lerp(-0.7, 0.45, p)); guest.rotation.y = lerp(2.4, -0.35, p); }); guest.position.y = 0; guest.pose('cheer');
      this.cues('win'); this.burst(cx, 2.9 * k0, 0.2, { n: 40, colors: RAINBOW, up: 4.2, wide: 4, size: 0.18, life: 1.5 });
    };
  },
  /** Торт: шари падають згори один за одним, а наприкінці запалюються свічки й приходять гості. */
  cake() {
    const h = this.hero, n = this.total, taste = TASTE[this.bg] ?? 'berry', HI = 0.68, stage = new T.Group(), top = new T.Group(), L = CAKE(taste).map((f) => { const m = mesh(shade(weld(f()), 0.35), MAT.shiny); m.visible = false; top.add(m); return m; }), upto = (r) => Math.floor((r * L.length) / n);
    const fire = new T.Mesh(weld(FIRE()), new T.MeshBasicMaterial({ color: '#ffd25a', fog: false })), flags = mesh(weld(FLAGS(2.05)), MAT.solid), puffs = both(() => mesh(balloons(), MAT.shiny)), guests = pals(h?.kind, 4, n + 3).map((kind) => { const g = makeHero({ kind, wear: ['party'] }); g.visible = false; this.scene.add(g); return g; });
    fire.visible = false; top.add(fire); top.position.y = HI; top.rotation.y = 0.2; stage.add(mesh(shade(weld(TABLE()), 0.3), MAT.solid), top, at(flags, 0, 0, -1.75)); puffs.forEach((m, i) => { m.scale.setScalar(0.62); m.side = i ? 1 : -1; stage.add(m); }); this.scene.add(stage);
    if (h?.arms) { const w = mesh(shade(weld(WHISK()), 0.4), MAT.shiny); w.rotation.x = -0.9; h.arms[1].add(at(w, 0, -0.36, 0.1)); this.whisk = w; }
    this.R = 0; let cx = 0, squash = 0;
    this.layout = () => {
      const W = this.W * 0.97; cx = h ? Math.min(1.05, Math.max(0.1, W - 1.4)) : 0; stage.position.set(cx, 0, -0.35); const s = Math.min(1, W / 1.55); stage.scale.setScalar(s); puffs.forEach((m) => m.position.set(m.side * 2.05, 2.0, -1.8)); h?.position.set(Math.max(-W + 0.55, cx - 2.15), 0, 0.5); if (h && !this.riding) h.rotation.y = this.turn = 0.7;
      const seats = W > 2.9 ? [[-1.0, -1.5], [1.72, -0.75], [2.6, -0.2], [-3.2, -0.9]] : [[-0.95, -1.35], [0.95, -1.35], [1.7, -1.5], [-1.7, -1.5]]; guests.forEach((g, i) => { g.home = [cx + seats[i][0] * s, seats[i][1]]; g.scale.setScalar(0.86 * s); g.rotation.y = seats[i][0] > 0 ? -0.4 : 0.4; if (g.visible && !g.fly) g.position.set(g.home[0], 0, g.home[1]); });
    };
    this.step = (dt) => {
      if (squash > 0) { squash = Math.max(0, squash - dt * 2.6); const q = Math.sin(squash * 12) * squash * 0.11; top.scale.set(1 + q, 1 - q, 1 + q); }
      puffs.forEach((m, i) => { m.position.y = 2 + Math.sin(this.t * 1.4 + i * 2) * 0.09; m.rotation.z = Math.sin(this.t * 1.1 + i) * 0.07; }); if (fire.visible) fire.scale.y = 1 + Math.sin(this.t * 17) * 0.02;
      guests.forEach((g, i) => { if (!g.visible) return; g.tick(dt); if (!g.fly) g.position.y = Math.abs(Math.sin(this.t * 5 + i)) * 0.14; });
    };
    const cream = CREAM[taste], tall = (k) => HI + [0.5, 0.55, 0.72, 0.95, 1, 1.15, 1.3, 1.75][k] * stage.scale.x;
    const drop = async (k, sec = 0.42) => { const m = L[k]; if (m.visible) return; m.visible = true; this.cues('jump'); await this.run(sec, (p) => { m.position.y = 2.1 * (1 - p * p); m.rotation.y = (1 - p) * 1.4; m.scale.setScalar(Math.min(1, 0.4 + p * 1.2)); }); m.position.y = m.rotation.y = 0; m.scale.setScalar(1); squash = 0.55; this.cues('hit'); this.burst(cx, tall(k), 0.5, { n: this.low ? 8 : 16, colors: [cream[1], cream[2], '#ffffff', cream[3]], up: 2.4, wide: 3, size: 0.15, life: 0.7 }); };
    this.skip = (ok) => { if (!ok) return; this.R++; for (let k = 0; k < upto(this.R); k++) L[k].visible = true; };
    this.play = async (ok) => {
      this.pose('work'); let s = 0; await this.run(ok ? 0.55 : 0.4, (p, dt) => { if (this.whisk) this.whisk.rotation.z = Math.sin(p * 30) * 0.4; if ((s += dt) > 0.13) { s = 0; this.burst((h?.position.x ?? cx - 1.4) + 0.6, 0.9, 0.7, { dust: true, n: 3, colors: ['#ffffff', cream[2]], up: 1.2, wide: 1, size: 0.17, life: 0.6 }); } });
      if (ok) {
        const a = upto(this.R), b = upto(++this.R); for (let k = a; k < b; k++) await drop(k, b - a > 2 ? 0.3 : 0.42);
        // Коли пунктів більше, ніж шарів, на торт сиплються цукерки.
        if (a === b) { this.cues('hit'); squash = 0.4; this.burst(cx, HI + 2.1, 0.2, { n: 24, colors: RAINBOW, up: 1, wide: 1.6, size: 0.13, life: 1 }); }
        this.cues('coin'); this.pose('cheer'); await this.run(0.55, () => {});
      } else { this.cues('bump'); this.pose('dizzy'); this.burst((h?.position.x ?? cx) + 0.2, 1.5, 0.7, { dust: true, n: 16, colors: ['#ffffff', '#fff3dc', '#eef2fb'], up: 1.8, wide: 2, size: 0.3, life: 0.9 }); await this.run(0.95, (p) => { top.rotation.z = Math.sin(p * 18) * 0.06 * (1 - p); }); top.rotation.z = 0; }
      this.pose('idle');
    };
    this.end = async () => {
      this.cues('boost'); for (let k = 0; k < L.length; k++) if (!L[k].visible) await drop(k, 0.24); if (this.whisk) this.whisk.visible = false; fire.visible = true; this.cues('coin'); this.ring(cx, HI + 1.75 * stage.scale.x, 0.4, '#ffd84a', 1.2); this.pose('cheer');
      const come = guests.slice(0, this.W > 2 ? 4 : 2); await Promise.all(come.map(async (g, i) => { await this.run(0.05 + i * 0.16, () => {}); g.visible = g.fly = true; g.pose('jump'); const [x, z] = g.home, from = x + (x > cx ? 1.8 : -1.8); await this.run(0.6, (p) => { g.position.set(lerp(from, x, p), Math.sin(p * Math.PI) * 0.9, z); }); g.fly = false; g.pose('cheer'); }));
      this.cues('win'); this.burst(cx, HI + 2, 0.3, { n: 40, colors: RAINBOW, up: 4.4, wide: 4, size: 0.18, life: 1.5 });
    };
  },
};
