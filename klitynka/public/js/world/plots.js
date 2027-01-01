// Ще три сюжети гри: підйом на вершину, сад і потяг друзів. Кожна функція працює всередині World.
import { T, TAU, put, weld, move, shade, sph, cyl, cone, cap, ring, box, flat, star, blob, lathe, smooth, puff, mesh, group, at, MAT, lerp, clamp, ease, bounce, dice, waterMaterial } from './kit.js';
import { MODELS as M, blueprint } from './themes.js';
import { NEW as N } from './lands.js';
import { makeHero, KIND_NAMES } from './hero.js';

/** Крок сюжету: на скільки світ просувається за одну відповідь. */
export const STRIDE = { climb: 2.7, garden: 3.3, train: 6.2, bridge: 8.6 };
const pair2 = (f) => [-1, 1].map(f), RISE = 1.3, e3 = new T.Object3D(), spin = (n, f) => Array.from({ length: n }, (_, i) => f((i / n) * TAU, i));
/** Під водою замість хмаринок пливуть медузи. */
export const jelly = () => weld(put(sph(20, 14), '#ff9fd0', [0, 0.3, 0], [0.52, 0.42, 0.5]), spin(9, (a) => put(sph(10, 8), '#ffc4e4', [Math.cos(a) * 0.4, 0.1, Math.sin(a) * 0.4], [0.17, 0.12, 0.17])), spin(6, (a, i) => Array.from({ length: 6 }, (_, j) => put(sph(8, 6), j % 2 ? '#ffb5dc' : '#ff9fd0', [Math.cos(a) * 0.26 + Math.sin(j * 1.3 + i) * 0.06, -0.02 - j * 0.14, Math.sin(a) * 0.26], [0.06 - j * 0.006, 0.09, 0.05]))), [-1, 1].map((k) => put(sph(10, 8), '#3b2350', [k * 0.16, 0.24, 0.47], [0.05, 0.065, 0.03])));

// ── Що росте в саду: у кожному світі своє ──
const GROW = {
  meadow: () => [N.sunflower(), M.flower('#ff6f91'), N.rosebush(), M.tulip('#b388ff')],
  school: () => [M.tulip('#ff5252'), N.appletree(), N.sunflower(), M.flower('#ffb52e')],
  forest: () => [M.shroom('#f0503c'), N.fern(), M.bush('#3f9f4a', '#ff5d73'), M.shroom('#ffb52e')],
  sea: () => [M.coral('#ff6b8b'), M.coral('#ffb52e'), M.weed('#2fbf86'), M.coral('#b388ff')],
  space: () => [M.crystal('#62e8cf'), M.starStand('#ffd84a'), M.crystal('#ff8ac6'), M.crystal('#8fb4ff')],
  winter: () => [M.pine(['#3f8f7a', '#4ea58c', '#62b89d'], true), N.rosebush('#7fc4ff'), M.snowman(), M.crystal('#a9dcff')],
  autumn: () => [M.pumpkin(), N.sunflower(), M.tree(['#e0701f', '#f39a2e', '#ffc04a']), M.shroom('#d9542f')],
  rainbow: () => [M.candy('#ff7eb0'), M.starStand('#ffd84a'), M.tulip('#7fb2ff'), M.flower('#b388ff')],
  jungle: () => [N.hibiscus(), N.palm(), N.hibiscus('#ffb52e'), N.monstera()],
  desert: () => [N.saguaro(), N.barrelCactus(), N.palm(), N.saguaro(1.4, 0.8)],
  candy: () => [N.lolly(), N.cupcake(), N.lolly('#4aa8ff'), N.icecream()],
  city: () => [N.topiary(), N.rosebush(), M.tulip('#ffd84a'), M.tree(['#2f7f66', '#3c9673', '#4bab80'])],
  farm: () => [N.sunflower(), N.cabbage(), N.corn(), N.appletree()],
  dino: () => [N.hibiscus('#ff7a3d'), N.horsetail(), N.hibiscus('#ffd23f'), N.cycad()],
  mountains: () => [N.crocus(), N.edelweiss(), N.crocus('#ff8fc4', '#ffc4e0'), N.smereka()],
  toys: () => [N.pinwheel(), N.felt(), N.pinwheel('#4aa8ff', '#ff9ec4'), N.felt('#ffb52e', '#ff5d73')],
  castle: () => [N.rosebush(), N.topiary('#46a24a', '#ff8fb3'), M.tulip('#b388ff'), N.rosebush('#ff7ba8')],
};
/** Усе однаково заввишки: тюльпан у грядці такий самий помітний, як дерево. */
const fit = (g, h, w) => { g.computeBoundingBox(); const b = g.boundingBox, k = Math.min(h / (b.max.y - b.min.y), w / Math.max(b.max.x - b.min.x, b.max.z - b.min.z)); return g.clone().scale(k, k, k); };
export const grown = (bg, h = 1.75, w = 1.7) => (GROW[bg] ?? GROW.meadow)().map((g) => shade(fit(g, h, w), 0.8));
export const sprout = () => shade(weld(put(cap(0.035, 0.3), '#5cae3f', [0, 0.18, 0]), [-1, 1].map((k) => put(sph(14, 9), k > 0 ? '#8be05f' : '#6fcf4b', [k * 0.17, 0.42, 0], [0.19, 0.045, 0.11], [0, 0, k * 0.5]))), 0.6);
export const bed = (soil = '#7a4c2a') => shade(weld(put(sph(24, 12), soil, [0, -0.04, 0], [0.78, 0.2, 0.46]), spin(13, (a, i) => put(blob(0.13, i + 2, 0.14), i % 2 ? '#d9cbb2' : '#c4b49a', [Math.cos(a) * 0.84, 0.05, Math.sin(a) * 0.52], [1, 0.8, 1]))), 0.7);
export const can = () => shade(weld(put(lathe(smooth([[0, -0.2], [0.21, -0.2], [0.23, 0], [0.18, 0.18], [0, 0.18]], 4), 22), '#3f8cff', [0, 0, 0]), put(cyl(0.6, 1, 12), '#3f8cff', [0.32, 0.07, 0], [0.055, 0.42, 0.055], [0, 0, -0.95]), put(cyl(1.5, 0.8, 16), '#ffd84a', [0.5, 0.2, 0], [0.065, 0.06, 0.065], [0, 0, -0.95]), put(ring(0.16, 3.6), '#ffd84a', [-0.17, 0.08, 0], [0.15, 0.19, 0.15], [0, 0, 1.2])), 0.6);

// ── Острівці, якими піднімається герой ──
const SIDE = { sea: '#c98f5a', space: '#4a379c', winter: '#7f9cc4', candy: '#8a4f2e', city: '#4c4470', desert: '#b9743f', castle: '#a49aa8', dino: '#a8745a', mountains: '#8f8a88', toys: '#c98d55' };
export function isle(bg, th, r = 1.05, seed = 1) {
  const [a, b] = th.ground, rock = SIDE[bg] ?? '#9a6a48', R = dice(seed * 17);
  if (bg === 'rainbow') return shade(weld(M.cloud('#ffffff').clone().scale(r * 0.95, r * 0.72, r * 0.95).translate(0, -0.5 * r, 0), put(sph(26, 10), '#fff2fb', [0, -0.13 * r, 0], [r * 0.95, 0.13 * r, r * 0.62])), 0.6);
  const under = lathe(smooth([[0, -1.25], [0.2, -1.08], [0.52, -0.72], [0.86, -0.34], [1, -0.12]], 4), 26), p = under.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), q = Math.atan2(z, x), k = 1 + 0.12 * Math.sin(q * 5 + seed) * Math.sin(y * 6 + seed) + 0.05 * Math.sin(q * 11); p.setXYZ(i, x * k, y + 0.07 * Math.sin(q * 7 + seed), z * k); }
  under.computeVertexNormals();
  const lip = spin(13, (q, i) => { const l = 0.13 + 0.12 * R(0, 1); return put(cap(0.085, l), i % 2 ? a : b, [Math.cos(q) * 0.97 * r, -0.12 - l * 0.4, Math.sin(q) * 0.62 * r]); });
  return shade(weld(put(under, rock, [0, 0, 0], [r, r * 0.85, r * 0.64]), put(lathe(smooth([[0, -0.2], [0.9, -0.2], [1.02, -0.11], [0.98, -0.01], [0.8, 0.012], [0, 0.012]], 3), 34), b, [0, 0, 0], [r, 1, r * 0.66]), lip,
    [0, 1, 2, 3].map((i) => put(cone(5), i % 2 ? a : b, [R(-0.8, 0.8) * r, 0.08, (i % 2 ? -0.36 : 0.36) * r], [0.035, 0.2, 0.035], [0, 0, R(-0.3, 0.3)])), M.flower && !['space', 'sea', 'winter', 'desert', 'candy', 'city'].includes(bg) && move(M.flower(M.petals[seed % 5]), [-0.66 * r, 0, -0.26 * r], 0.55)), 0.75);
}
export const banner = (c = '#ff5d73') => shade(weld(put(cyl(1, 1, 12), '#ffffff', [0, 0.95, 0], [0.05, 1.9, 0.05]), put(sph(14, 10), '#ffd84a', [0, 1.95, 0], 0.1), put(flat([[0, 0], [0.95, 0.04], [0.72, 0.3], [0.95, 0.56], [0, 0.6]], 0.05, 0.02), c, [0.04, 1.26, 0]), put(star(0.17, 0.08), '#fff3a8', [0.36, 1.57, 0.03])), 0.5);
export const balloons = () => shade(weld([['#ff5d73', -0.42, 1.0, 0.1], ['#4aa8ff', 0.42, 1.02, 0], ['#ffc928', 0, 1.38, -0.12]].map(([c, x, y, z]) => [put(sph(22, 18), c, [x, y, z], [0.42, 0.52, 0.42]), put(cone(8), c, [x, y - 0.55, z], [0.07, 0.1, 0.07]), put(cyl(1, 1, 5), '#ffffff', [x * 0.5, (y - 0.5) / 2 - 0.1, z / 2], [0.012, y - 0.3, 0.012], [0, 0, -x * 0.75])])), 0.5);

// ── Потяг ──
const WAGON = ['#3f8cff', '#38b27a', '#ffb52e', '#b36bff', '#ff7eb0', '#22b8c4'];
export const wagon = (i) => shade(weld(put(box(1.5, 0.2, 0.94, 0.06), '#33415f', [0, 0.4, 0]), put(box(1.5, 0.5, 0.1, 0.045), WAGON[i % 6], [0, 0.72, 0.43]), put(box(1.5, 0.5, 0.1, 0.045), WAGON[i % 6], [0, 0.72, -0.43]), [-1, 1].map((k) => [put(box(0.1, 0.62, 0.94, 0.045), WAGON[i % 6], [k * 0.72, 0.78, 0]), put(box(0.24, 0.1, 0.12, 0.03), '#33415f', [k * 0.84, 0.4, 0])]), put(box(1.54, 0.07, 0.13, 0.03), '#fff3d2', [0, 0.95, 0.43]), put(star(0.15, 0.07), '#fff3d2', [0, 0.7, 0.5]),
  [-0.45, 0.45].flatMap((x) => [0.5, -0.5].map((z) => [put(cyl(1, 1, 20), '#262b3f', [x, 0.25, z], [0.25, 0.12, 0.25], [1.57, 0, 0]), put(cyl(1, 1, 14), '#ffd84a', [x, 0.25, z * 1.13], [0.11, 0.06, 0.11], [1.57, 0, 0])]))), 0.6);
const gift = (i) => shade(weld(put(box(0.7, 0.62, 0.62, 0.05), WAGON[(i + 2) % 6], [0, 0.31, 0]), put(box(0.13, 0.65, 0.65, 0.02), '#fff3d2', [0, 0.32, 0]), put(box(0.74, 0.12, 0.66, 0.03), WAGON[(i + 3) % 6], [0, 0.62, 0]), [-1, 1].map((k) => put(ring(0.24), '#ff5d73', [k * 0.13, 0.74, 0], [0.13, 0.09, 0.13], [0, 0, k * 0.5]))), 0.5);
/** Хто чекає на станціях: усі різні й ніхто не схожий на самого гравця. */
export const pals = (me, n, seed = 3) => { const l = KIND_NAMES.filter((k) => k !== me), R = dice(seed); for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(R(0, i + 0.999)); [l[i], l[j]] = [l[j], l[i]]; } return Array.from({ length: n }, (_, i) => l[i % l.length]); };

export const PLOTS = {
  /** Міст для вправ на порядок: дошки лягають на місця, і герой переходить річку. Переплутав порядок — середина падає, і міст складається наново. */
  bridge() {
    const h = this.hero, D = STRIDE.bridge, N = 8, at0 = (k) => k * D + 4.3, arch = (u) => 0.1 + Math.sin(u * Math.PI) * 0.62, WOOD = ['#d99a55', '#c58443', '#e5ad68'], hue = { space: '#6a4fe0', candy: '#ff9ccb', winter: '#8fd0f2' }[this.bg] ?? '#3fa9e8';
    const water = this.tex ? waterMaterial(hue) : new T.MeshStandardMaterial({ color: hue, roughness: 0.12, transparent: true, opacity: 0.94 }), bank = shade(weld(pair2((k) => Array.from({ length: 11 }, (_, i) => put(blob(0.26, i + 3 + k, 0.16), i % 2 ? '#c9c1b4' : '#aba395', [k * (1.72 + (i % 3) * 0.06), 0.02, -6 + i * 0.95], [1, 0.62, 1.15]))), pair2((k) => [-0.62, 0.86].map((z) => [put(cyl(0.9, 1, 12), '#9a6235', [k * 2, 0.5, z], [0.1, 1, 0.1]), put(sph(12, 8), '#ffd84a', [k * 2, 1.04, z], 0.12)]))), 0.6);
    const boards = WOOD.map((c) => shade(weld(put(box(0.5, 0.1, 1.5, 0.03), c, [0, 0, 0]), pair2((k) => put(sph(8, 6), '#6b4426', [0, 0.055, k * 0.6], [0.035, 0.02, 0.035]))), 0.5)), spans = Array.from({ length: this.total }, (_, k) => {
      const g = new T.Group(), w = new T.Mesh(new T.PlaneGeometry(3.3, 11).rotateX(-Math.PI / 2), water); w.receiveShadow = true; g.add(at(w, 0, 0.035, -1.4), mesh(bank, MAT.solid));
      const set = Array.from({ length: N }, (_, i) => { const u = (i + 0.5) / N, m = mesh(boards[i % 3], MAT.solid); m.to = [(u - 0.5) * 3.9, arch(u), 0.12, Math.cos(u * Math.PI) * 0.46]; m.from = [-2.75 + (i % 2) * 0.12, 0.06 + (i >> 1) * 0.11, -1.35 + (i % 2) * 0.1, 0]; g.add(m); return m; });
      this.scene.add(at(g, at0(k), 0, 0)); return { g, set };
    });
    const lay = (m, [x, y, z, r]) => { at(m, x, y, z); m.rotation.set(0, 0, r); }; spans.forEach((s) => s.set.forEach((m) => lay(m, m.from)));
    const goal = mesh(shade(weld(blueprint(this.th.build)), 0.8), MAT.solid); goal.scale.setScalar(1.08); this.scene.add(at(goal, this.L + 2.6, 0, -2.4)); if (h) h.position.set(0, 0, 0.15);
    const build = (s, list, mix) => this.run(0.16 * list.length + 0.3, (p) => list.forEach((i, j) => { const m = s.set[i], q = clamp((p * (0.16 * list.length + 0.3) - j * 0.16) / 0.3), e = ease(q), a = m.at ??= [m.position.x, m.position.y, m.position.z, m.rotation.z], b = m.to; lay(m, [lerp(a[0], b[0], e), lerp(a[1], b[1], e) + Math.sin(q * Math.PI) * 1.1, lerp(a[2], b[2], e), lerp(a[3], b[3] + (mix ? (i % 2 ? 0.3 : -0.3) : 0), e)]); if (q >= 1 && !m.hit) { m.hit = true; this.cues('hit'); } })).then(() => list.forEach((i) => { s.set[i].at = undefined; s.set[i].hit = false; }));
    const walk = (k, a, b, sec) => { let puff = 0; return this.run(sec, (p, dt) => { const x = lerp(a, b, p), u = (x - at0(k)) / 3.9 + 0.5; this.x = x; h?.position.set(x, u > 0 && u < 1 ? arch(u) + 0.05 : 0, 0.15); if ((u < 0 || u > 1) && (puff += dt) > 0.13) { puff = 0; this.dust(x - 0.3); } }); };
    this.skip = (ok, n) => { spans[n].set.forEach((m) => lay(m, m.to)); this.x = (n + 1) * D; h?.position.set(this.x, 0, 0.15); };
    this.play = async (ok, n) => {
      const s = spans[n], a = n * D, X = at0(n), all = Array.from({ length: N }, (_, i) => i); if (!h) { this.skip(ok, n); return; }
      this.pose('work'); this.face(1.1); await build(s, all, !ok); this.pose('run'); this.face(this.side);
      if (!ok) {
        await walk(n, a, X - 0.2, 0.75); this.pose('fall'); this.cues('bump'); this.quake = 0.12; const y = h.position.y, mid = [2, 3, 4, 5];
        await this.run(0.45, (p) => { mid.forEach((i) => { const m = s.set[i]; at(m, m.to[0], m.to[1] - p * p * 1.1, 0.12 + p * 0.3); m.rotation.z = m.to[3] + p * (i % 2 ? 1 : -1); }); h.position.y = y - p * p * 1.9; });
        this.cues('land', 'sea'); this.burst(X - 0.2, 0.2, 0.4, { n: 20, dust: true, colors: ['#ffffff', '#a8e2ff'], up: 3.6, wide: 2.2, size: 0.2, life: 0.8 }); this.pose('jump');
        await this.run(0.6, (p) => { this.x = lerp(X - 0.2, X - 2.7, p); h.position.set(this.x, -0.9 * (1 - p) + Math.sin(p * Math.PI) * 1.3, 0.15); }); this.pose('dizzy'); this.face(0.5); await this.run(0.5, () => {}); await build(s, mid, false); all.forEach((i) => lay(s.set[i], s.set[i].to)); this.pose('run'); this.face(this.side);
      }
      await walk(n, this.x, a + D, 1.05); if (ok) { this.pose('cheer'); this.face(0.3); this.cues('coin'); this.burst(this.x, 1.7, 0.3, { n: 12, colors: ['#ffd84a', '#fff3a8'], up: 3, wide: 2.4, size: 0.18, life: 0.8 }); await this.run(0.5, () => {}); } this.pose('idle'); this.face(0.4);
    };
    this.end = async () => { this.cues('win'); };
  },

  /** Підйом: за правильну відповідь герой перестрибує на вищий острівець. */
  climb() {
    const h = this.hero, D = STRIDE.climb, n = this.total, cloud = this.bg === 'sea' ? jelly() : M.cloud(this.th.clouds || (this.th.stars ? '#8f86e8' : '#ffffff')), R = dice(5);
    const kinds = [1, 2, 3].map((s) => isle(this.bg, this.th, 1.08, s)), spot = (k) => [k * D, k * RISE];
    this.isles = Array.from({ length: n }, (_, k) => { const m = mesh(kinds[k % 3], MAT.solid), [x, y] = spot(k + 1); this.scene.add(at(m, x, y, 0)); return m; });
    this.gold = this.isles.map((_, k) => { const m = mesh(put(star(0.27, 0.13), '#ffd84a'), MAT.shiny), [x, y] = spot(k + 1); this.scene.add(at(m, x, y + 1.95, 0.05)); return m; });
    const [X, Y] = spot(n), top = group(mesh(isle(this.bg, this.th, 3.1, 4), MAT.solid), at(mesh(shade(move(weld(blueprint(this.th.build)), [0.5, 0, -0.95], 0.82), 0.8), MAT.solid), 0, 0, 0), at(mesh(banner(), MAT.solid), -1.95, 0, -0.5)); this.scene.add(at(top, X + 4.1, Y, -0.2));
    const im = new T.InstancedMesh(shade(cloud, 0.8, '#8fa8ff', '#ffffff'), MAT.solid, n * 2 + 4); for (let i = 0; i < im.count; i++) { const k = R(1, n + 3); e3.position.set(k * D + R(-6, 6), k * RISE + R(1.2, 5.4), R(-9, -3.4)); e3.rotation.set(0, 0, 0); e3.scale.setScalar(R(0.5, 1.25)); e3.updateMatrix(); im.setMatrixAt(i, e3.matrix); } im.computeBoundingSphere(); this.scene.add(im);
    const lift = mesh(balloons(), MAT.shiny); lift.visible = false; this.scene.add(lift);
    this.P = 0; const put3 = (x, y) => { this.x = x; this.floor = y; h?.position.set(x, y, 0.1); }; put3(0, 0);
    const puffs = (x, y) => this.burst(x, y + 0.12, 0.2, { dust: true, n: 7, colors: ['#ffffff', this.th.ground[1]], up: 0.9, wide: 1.4, size: 0.16, life: 0.5 });
    this.step = () => { this.gold.forEach((m, k) => { if (m.visible) { m.rotation.y = this.t * 1.8 + k; m.position.y = spot(k + 1)[1] + 1.95 + Math.sin(this.t * 2.4 + k) * 0.08; } }); this.isles.forEach((m, k) => { m.position.y = spot(k + 1)[1] + (k + 1 === this.P ? 0 : Math.sin(this.t * 1.1 + k * 1.7) * 0.05); }); };
    this.skip = (ok) => { if (!ok) return; this.gold[this.P].visible = false; this.P++; put3(...spot(this.P)); };
    this.play = async (ok) => {
      const [x, y] = spot(this.P); this.face(this.side);
      if (ok) {
        const k = this.P++, [u, v] = spot(this.P); this.pose('crouch'); await this.run(0.14, () => {}); this.pose('jump'); this.cues('jump');
        await this.run(0.72, (p) => { this.x = lerp(x, u, p); const q = lerp(y, v, p) + 4 * p * (1 - p) * 1.2; h?.position.set(this.x, q, 0.1); this.floor = p < 0.5 ? y : v; if (p > 0.62 && this.gold[k].visible) { this.gold[k].visible = false; this.cues('coin'); this.burst(u, v + 1.9, 0.2, { n: 10, colors: ['#ffd84a', '#fff3a8'], up: 2.4, wide: 2, size: 0.15, life: 0.6 }); } });
        const m = this.isles[k]; puffs(u, v); this.pose('cheer'); this.face(0.4); await this.run(0.45, (p) => { m.rotation.z = Math.sin(p * 12) * 0.05 * (1 - p); });
      } else {
        this.pose('crouch'); await this.run(0.12, () => {}); this.pose('jump'); await this.run(0.36, (p) => { this.x = lerp(x, x + D * 0.46, p); h?.position.set(this.x, y + Math.sin(p * Math.PI * 0.62) * 0.95, 0.1); });
        this.pose('fall'); this.cues('bump'); this.burst(x + D * 0.6, y + 1.2, 0.3, { n: 8, colors: ['#ffffff', '#ffd84a'], wide: 2, up: 2.4, size: 0.14, life: 0.6 }); const a = h?.position.y ?? y;
        await this.run(0.42, (p) => { this.x = lerp(x + D * 0.46, x + 0.15, p); h?.position.set(this.x, lerp(a, y, p * p), 0.1); }); puffs(this.x, y);
        this.pose('dizzy'); this.face(0.5); let s = 0; await this.run(0.85, (p, dt) => { if ((s += dt) > 0.16) { s = 0; const q = p * 14; this.burst(this.x + Math.cos(q) * 0.42, y + 1.55, 0.15 + Math.sin(q) * 0.3, { n: 1, wide: 0.1, up: 0.5, size: 0.13, life: 0.5 }); } }); this.x = x; h?.position.set(x, y, 0.1);
      }
      this.pose('idle'); this.face(0.4);
    };
    // Решту шляху допомагають повітряні кульки: до вершини дістаються всі.
    this.end = async () => {
      const [x, y] = spot(this.P), left = n - this.P; this.face(this.side);
      if (left > 0) { lift.visible = true; this.pose('cheer'); this.cues('boost'); await this.run(Math.min(2.6, 1.1 + left * 0.3), (p) => { const e = ease(p); this.x = lerp(x, X, e); const q = lerp(y, Y, e) + Math.sin(p * Math.PI) * 0.9; h?.position.set(this.x, q, 0.1); this.floor = q; lift.position.set(this.x + Math.sin(p * 9) * 0.06, q + 1.5, -0.05); lift.rotation.z = Math.sin(p * 7) * 0.08; }); this.run(1.4, (p) => { lift.position.y += 0.08 + p * 0.06; }).then(() => { lift.visible = false; }); this.P = n; }
      this.floor = Y; this.pose('run'); await this.run(0.7, (p) => { this.x = lerp(X, X + 2.9, p); h?.position.set(this.x, Y + Math.max(0, Math.sin(p * Math.PI * 1.6)) * 0.35 * (p < 0.62), 0.35); }); this.cues('win');
    };
  },

  /** Сад: полита грядка розквітає, а після помилки лишається паросток, який доросте наприкінці. */
  garden() {
    const h = this.hero, D = STRIDE.garden, plants = grown(this.bg), young = sprout(), soil = bed(this.bg === 'candy' ? '#6b3a20' : this.bg === 'space' ? '#3b2c86' : this.bg === 'winter' ? '#8fb0d8' : undefined), where = (k) => k * D + 2.35;
    const beds = new T.InstancedMesh(soil, MAT.solid, this.total); beds.receiveShadow = true; beds.castShadow = true;
    this.beds = Array.from({ length: this.total }, (_, k) => {
      const x = where(k); e3.position.set(x, 0.02, -0.98); e3.rotation.set(0, 0, 0); e3.scale.setScalar(1); e3.updateMatrix(); beds.setMatrixAt(k, e3.matrix);
      const a = at(mesh(plants[k % plants.length], MAT.solid), x, 0.1, -0.98), b = at(mesh(young, MAT.solid), x, 0.1, -0.9); a.scale.setScalar(0.001); b.scale.setScalar(0.001); a.rotation.y = 0.25; this.scene.add(a, b); return { a, b, x, on: false };
    });
    beds.computeBoundingSphere(); this.scene.add(beds);
    const pot = mesh(can(), MAT.shiny); pot.scale.setScalar(1.25); this.scene.add(pot); let tip = 0;
    if (h) h.position.set(0, 0, 0.25);
    this.step = () => { const p = h?.position; pot.visible = !!h && !this.over; if (p) { pot.position.set(p.x + 0.52, p.y + 0.78 + Math.sin(this.t * 2.2) * 0.02 + tip * 0.32, p.z + 0.12 - tip * 0.25); pot.rotation.set(0, tip * 0.45, -tip * 0.85); } for (const b of this.beds) if (b.on) b.a.rotation.z = Math.sin(this.t * 1.5 + b.x) * 0.035; };
    const bloom = async (b, sec = 0.75) => { b.on = true; this.run(sec * 0.5, (p) => { b.b.scale.setScalar(Math.max(0.001, (1 - p) * 1.1)); }); await this.run(sec, (p) => { const s = p < 0.6 ? ease(p / 0.6) * 1.16 : 1.16 - 0.16 * ease((p - 0.6) / 0.4); b.a.scale.set(Math.max(0.001, s), Math.max(0.001, s * (1 + Math.sin(p * Math.PI) * 0.12)), Math.max(0.001, s)); }); };
    const cols = ['#ff7eb0', '#ffd84a', '#ffffff', '#8be08f', '#b388ff'], stand = (k) => where(k) - 1.05;
    this.skip = (ok, n) => { const b = this.beds[n]; if (ok) { b.on = true; b.a.scale.setScalar(1); } else { b.b.scale.setScalar(1.1); b.b.rotation.z = -0.4; } this.x = stand(n); h?.position.set(this.x, 0, 0.25); };
    this.play = async (ok, n) => {
      const a = this.x, b = this.beds[n], to = stand(n); this.face(this.side); this.pose('run'); let s = 0;
      await this.run(clamp((to - a) / 4.4, 0.3, 0.75), (p, dt) => { this.x = lerp(a, to, p); h?.position.set(this.x, 0, 0.25); if ((s += dt) > 0.13) { s = 0; this.dust(this.x - 0.3); } });
      this.pose('wave'); this.face(0.85); await this.run(0.22, (p) => { tip = ease(p); }); this.cues('jump'); s = 0;
      await this.run(0.62, (p, dt) => { if ((s += dt) > 0.035) { s = 0; this.burst(to + 1.12, 1.18, -0.55, { dust: true, n: 2, colors: ['#7fd0ff', '#d4f1ff'], up: 0.35, wide: 0.5, size: 0.085, life: 0.6 }); } b.b.scale.setScalar(Math.max(0.001, ease(clamp(p * 1.4 - 0.4)) * 1.1)); });
      this.run(0.25, (p) => { tip = 1 - ease(p); });
      if (ok) { await bloom(b); this.cues('coin'); this.burst(b.x, 1.5, -0.6, { n: 16, colors: cols, up: 3, wide: 2.4, size: 0.17 }); this.pose('cheer'); this.face(0.4); await this.run(0.5, () => {}); } else { this.cues('bump'); await this.run(0.6, (p) => { b.b.rotation.z = -0.4 * ease(p) + Math.sin(p * 16) * 0.12 * (1 - p); }); this.face(0.4); await this.run(0.35, () => {}); }
      this.pose('idle');
    };
    this.end = async () => { this.pose('wave'); const late = this.beds.filter((b) => !b.on); this.cues('win'); await Promise.all(late.map(async (b, i) => { await this.run(0.05 + i * 0.16, () => {}); b.b.rotation.z = 0; await bloom(b, 0.8); this.burst(b.x, 1.4, -0.6, { n: 9, colors: cols, up: 2.6, wide: 2, size: 0.15 }); })); };
  },

  /** Потяг: на кожній станції чекає новий друг, правильна відповідь чіпляє для нього вагончик. */
  train() {
    const h = this.hero, S = STRIDE.train, n = this.total, crew = pals(h?.hero?.kind, Math.min(n, this.low ? 6 : 9)), Z = 0.12;
    const len = this.X1 - this.X0, mid = (this.X1 + this.X0) / 2, rails = mesh(weld([-0.5, 0.5].map((z) => put(box(len, 0.09, 0.09, 0.02), '#a7b2cc', [mid, 0.12, Z + z]))), MAT.shiny), ties = new T.InstancedMesh(put(box(0.24, 0.08, 1.5, 0.03), this.th.stars ? '#6a5a9c' : '#8a5a38'), MAT.solid, Math.floor(len / 0.72));
    for (let i = 0; i < ties.count; i++) { e3.position.set(this.X0 + i * 0.72, 0.05, Z); e3.rotation.set(0, 0, 0); e3.scale.setScalar(1); e3.updateMatrix(); ties.setMatrixAt(i, e3.matrix); } ties.receiveShadow = true; ties.computeBoundingSphere(); this.scene.add(rails, ties);
    // Станція: дощана платформа з ліхтариком-прапорцем, на ній друг або подарунок.
    const deck = shade(weld(put(box(1.7, 0.2, 0.95, 0.05), '#d99a55', [0, 0.12, 0]), [-0.5, 0, 0.5].map((x) => put(box(0.03, 0.21, 0.97, 0.01), '#a86a34', [x, 0.125, 0])), put(cyl(1, 1, 10), '#ffffff', [0.72, 0.85, -0.3], [0.035, 1.4, 0.035]), put(sph(12, 9), '#ffd84a', [0.72, 1.58, -0.3], 0.09), put(flat([[0, 0], [0.42, 0.12], [0, 0.26]], 0.04, 0.015), '#ff5d73', [0.75, 1.2, -0.3])), 0.7), decks = new T.InstancedMesh(deck, MAT.solid, n);
    const stop = (k) => (k + 1) * S, at0 = (k) => [stop(k) + 2.35, 0.22, -1.32];
    this.stops = Array.from({ length: n }, (_, k) => { e3.position.set(stop(k) + 2.35, 0, -1.35); e3.updateMatrix(); decks.setMatrixAt(k, e3.matrix); const pal = crew[k] ? makeHero({ kind: crew[k] }) : group(mesh(gift(k), MAT.solid)); if (crew[k]) { pal.pose('wave'); pal.scale.setScalar(0.92); pal.rotation.y = 0.2; } this.scene.add(at(pal, ...at0(k))); return pal; });
    decks.castShadow = decks.receiveShadow = true; decks.computeBoundingSphere(); this.scene.add(decks);
    this.cars = []; h?.position.set(0, 0, Z); let v = 0;
    const back = (j) => 1.98 + j * 1.78, X = this.L + 5.6;
    this.scene.add(at(mesh(shade(move(weld(blueprint(this.th.build)), [0, 0, 0], 1.05), 0.8), MAT.solid), X + 2.4, 0, -3.1), at(mesh(banner('#3f8cff'), MAT.solid), X + 0.1, 0, -1.5));
    const add = (k) => { const c = mesh(wagon(this.cars.length), MAT.shiny), g = group(c); g.j = this.cars.length; this.cars.push(g); at(g, this.x - back(g.j), 0, Z); this.scene.add(g); return g; }, seat = (g, k) => { const p = this.stops[k]; g.add(p); p.position.set(0, crew[k] ? 0.36 : 0.5, 0); p.rotation.set(0, crew[k] ? 0.85 : 0, 0); p.scale.setScalar(crew[k] ? 0.86 : 0.9); p.pose?.('sit'); };
    this.step = (dt) => { this.cars.forEach((g, j) => { g.position.x = this.x - back(j); g.position.y = v > 0.5 ? Math.abs(Math.sin(this.t * 15 + j * 1.3)) * 0.03 : 0; }); for (const p of this.stops) if (p.tick && Math.abs((p.parent === this.scene ? p.position.x : p.parent.position.x) - this.camX) < this.W + 3) p.tick(dt); };
    this.skip = (ok, k) => { this.x = stop(k); h?.position.set(this.x, 0, Z); if (ok) seat(add(k), k); };
    const roll = async (to, sec, bad) => { const a = this.x; let s = 0; await this.run(sec, (p, dt) => { const o = this.x; this.x = lerp(a, to, ease(p)); v = clamp((this.x - o) / Math.max(dt, 0.001), 0, 9); if (h) { h.position.set(this.x, 0, Z); h.speed = v; } if ((s += dt) > (bad ? 0.07 : 0.12)) { s = 0; this.burst(this.x + 0.6, 1.95, Z, { dust: true, n: bad ? 3 : 1, colors: bad ? ['#8b93a8', '#b9c0d0'] : ['#ffffff', '#eef4ff'], up: 1.1, wide: 0.5, size: 0.26, life: 0.9 }); } }); v = 0; if (h) h.speed = 0; };
    this.play = async (ok, k) => {
      this.cues(ok ? 'boost' : 'bump'); await roll(stop(k), ok ? 1.05 : 1.5, !ok); const p = this.stops[k];
      if (ok) {
        const g = add(k), [x, y, z] = at0(k), u = this.x - back(g.j); g.scale.setScalar(0.001); await this.run(0.42, (q) => { g.scale.setScalar(Math.max(0.001, bounce(q))); }); this.cues('hit'); p.pose?.('jump'); this.cues('jump');
        await this.run(0.6, (q) => { p.position.set(lerp(x, u, q), lerp(y, 0.4, q) + Math.sin(q * Math.PI) * 1.5, lerp(z, Z, ease(q))); }); seat(g, k); this.cues('coin'); this.burst(u, 1.4, 0.5, { n: 14, up: 3, wide: 2.2, size: 0.16 }); this.pose('cheer'); p.pose?.('cheer'); await this.run(0.6, () => {}); p.pose?.('sit');
      } else { p.pose?.('wave'); await this.run(0.75, (q) => { if (h) h.rotation.z = Math.sin(q * 20) * 0.025 * (1 - q); }); }
      this.pose('idle');
    };
    this.end = async () => { this.cues('boost'); await roll(X - 0.4, 1.7); this.cues('win'); for (const g of this.cars) g.children.forEach((c) => c.pose?.('cheer')); this.stops.forEach((p) => { if (p.parent === this.scene) p.pose?.('cheer'); }); };
  },
};
