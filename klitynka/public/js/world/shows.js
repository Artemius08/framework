// Два сюжети гри: «Концерт друзів» і «Політ до зірок». Кожна функція працює всередині World.
import { T, TAU, put, weld, move, shade, sph, cyl, cone, cap, ring, box, flat, star, lathe, smooth, mesh, group, at, MAT, lerp, clamp, ease, bounce, dice, clockU } from './kit.js';
import { MODELS as M } from './themes.js';
import { makeHero } from './hero.js';
import { pals, banner, jelly } from './plots.js';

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
    for (let i = 0; i < n * 2 + 3; i++) { const y = 2.4 + (i / (n * 2 + 3)) * Y * 0.66; add(bare(puffs[i % 2]), (i % 2 ? 1 : -1) * R(1.7, 6.6), y, R(-5, -2), (o, t) => { o.position.x += Math.sin(t * 0.4 + y) * 0.002; }).scale.setScalar(R(0.7, 1.35)); }
    const balls = PLANETS.map((f) => shade(weld(f()), 0.6)); let u = 0;
    for (let y = Y * 0.56; y < Y - 2.6; y += H * 0.55, u++) add(bare(balls[u % 6]), (u % 2 ? 1 : -1) * R(2.3, 5.4), y + R(-0.4, 0.4), R(-6, -3), (o, t) => { o.rotation.y = Math.sin(t * 0.25 + u) * 0.6; }).scale.setScalar(R(0.55, 1.05));
    if (n > 2) { const s = add(bare(sat()), 3.1, Y * 0.6, -1.6, (o, t) => { o.rotation.set(0.3, t * 0.5, 0.25); }); s.scale.setScalar(0.7); }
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
};
