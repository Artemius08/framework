// Герої: один скелет, різні вушка, хвости й кольори. Речі з «Мого героя» кріпляться до тих самих місць.
import { T, put, weld, sph, cyl, cone, cap, ring, box, flat, star, lathe, mesh, group, at, MAT, lerp } from './kit.js';

const INK = '#1b2140';
const ear = (c, inner, p, s, r = [0, 0, 0]) => [put(sph(), c, p, s, r), inner && put(sph(), inner, [p[0], p[1] - 0.01, p[2] + s[2] * 0.62], [s[0] * 0.6, s[1] * 0.68, s[2] * 0.6], r)];
const both = (f) => [f(-1), f(1)];
/** c — шерсть, b — животик і мордочка, d — темніша деталь; add(c) — вушка та інше на голові, tail(c) — хвіст. */
const KINDS = {
  fox: { c: '#ff8a3c', b: '#fff4e6', d: '#7a3b1c', add: () => [both((k) => [put(cone(4), '#ff8a3c', [k * 0.33, 0.55, 0], [0.2, 0.42, 0.13], [0, 0, -k * 0.25]), put(cone(4), '#5b2b17', [k * 0.35, 0.62, 0.02], [0.12, 0.24, 0.11], [0, 0, -k * 0.25])]), both((k) => put(sph(), '#fff4e6', [k * 0.27, -0.2, 0.27], [0.24, 0.2, 0.22]))], tail: () => [put(sph(), '#ff8a3c', [0, 0.2, -0.45], [0.18, 0.2, 0.34], [-0.6, 0, 0]), put(sph(), '#fff4e6', [0, 0.42, -0.72], [0.13, 0.14, 0.2], [-0.6, 0, 0])] },
  bear: { c: '#a9714b', b: '#e9c9a4', d: '#6d4427', add: () => both((k) => ear('#a9714b', '#e9c9a4', [k * 0.38, 0.42, 0], [0.17, 0.17, 0.1])), tail: () => put(sph(), '#a9714b', [0, 0.02, -0.3], 0.1) },
  cat: { c: '#8f9bb8', b: '#ffffff', d: '#5e6a8a', add: () => [both((k) => [put(cone(4), '#8f9bb8', [k * 0.32, 0.52, 0], [0.19, 0.34, 0.12], [0, 0, -k * 0.22]), put(cone(4), '#ffb3c6', [k * 0.32, 0.5, 0.05], [0.11, 0.21, 0.09], [0, 0, -k * 0.22])]), [-0.14, 0, 0.14].map((x) => put(sph(), '#5e6a8a', [x, 0.47, 0.2], [0.035, 0.09, 0.1], [-0.6, 0, 0]))], tail: () => [put(cap(0.07, 0.5), '#8f9bb8', [0, 0.25, -0.42], 1, [-0.5, 0, 0]), put(sph(), '#5e6a8a', [0, 0.54, -0.58], 0.09)] },
  bunny: { c: '#f6f1ee', b: '#ffffff', d: '#d9c9c4', add: () => both((k) => ear('#f6f1ee', '#ffb3c6', [k * 0.17, 0.72, -0.02], [0.11, 0.38, 0.08], [0, 0, -k * 0.16])), tail: () => put(sph(), '#ffffff', [0, 0, -0.32], 0.14) },
  panda: { c: '#ffffff', b: '#ffffff', d: '#262b3f', limb: '#262b3f', add: () => [both((k) => put(sph(), '#262b3f', [k * 0.38, 0.4, 0], [0.16, 0.16, 0.1])), both((k) => put(sph(), '#262b3f', [k * 0.2, 0.03, 0.4], [0.14, 0.17, 0.09], [0, 0, k * 0.5]))], tail: () => put(sph(), '#262b3f', [0, 0, -0.3], 0.1) },
  dino: { c: '#5cc46a', b: '#e6f7b8', d: '#ff9f43', add: () => [0.5, 0.36, 0.12].map((y, i) => put(cone(4), '#ff9f43', [0, y, [-0.02, -0.3, -0.48][i]], [0.09, 0.24, 0.13], [-[0.1, 0.9, 1.5][i], 0, 0])), tail: () => [put(cone(10), '#5cc46a', [0, 0, -0.5], [0.2, 0.7, 0.2], [-1.75, 0, 0]), put(cone(4), '#ff9f43', [0, 0.2, -0.46], [0.07, 0.2, 0.1], [-0.2, 0, 0])] },
  robot: { c: '#7fb4ea', b: '#dcecfb', d: '#41618f', robot: true, add: () => [put(cyl(), '#41618f', [0, 0.6, 0], [0.03, 0.25, 0.03]), put(sph(), '#ff5d73', [0, 0.76, 0], 0.085), both((k) => put(cyl(), '#41618f', [k * 0.52, 0, 0], [0.14, 0.1, 0.14], [0, 0, Math.PI / 2]))] },
  unicorn: { c: '#fdf7ff', b: '#ffffff', d: '#c79bff', add: () => [put(cone(10), '#ffcf3d', [0, 0.68, 0.18], [0.08, 0.38, 0.08], [0.25, 0, 0]), both((k) => ear('#fdf7ff', '#ffb3c6', [k * 0.3, 0.5, 0], [0.09, 0.17, 0.07], [0, 0, -k * 0.3])), [['#ff8fc4', 0.46, 0.05], ['#b79cf2', 0.4, -0.2], ['#7fd0ff', 0.2, -0.38], ['#ff8fc4', -0.04, -0.44]].map(([c, y, z]) => put(sph(), c, [0, y, z], [0.13, 0.18, 0.18]))], tail: () => ['#ff8fc4', '#b79cf2', '#7fd0ff'].map((c, i) => put(sph(), c, [(i - 1) * 0.07, 0.02 - i * 0.05, -0.42], [0.08, 0.1, 0.26], [0.5, 0, 0])) },
  bee: { c: '#ffc933', b: '#fff0b8', d: '#3a2a1a', wings: true, stripes: '#3a2a1a', add: () => both((k) => [put(cyl(), '#3a2a1a', [k * 0.17, 0.6, 0.06], [0.022, 0.26, 0.022], [0.2, 0, -k * 0.35]), put(sph(), '#3a2a1a', [k * 0.22, 0.74, 0.09], 0.065)]), tail: () => put(cone(8), '#3a2a1a', [0, -0.05, -0.36], [0.06, 0.18, 0.06], [-1.57, 0, 0]) },
  turtle: { c: '#8fd06b', b: '#f3edb5', d: '#4f8f45', shell: true, add: () => [], tail: () => put(cone(8), '#8fd06b', [0, -0.12, -0.42], [0.07, 0.2, 0.07], [-1.8, 0, 0]) },
};
export const KIND_NAMES = Object.keys(KINDS);

const eyes = (robot) => both((k) => (robot ? [put(sph(), '#17345f', [k * 0.18, 0.04, 0.45], [0.1, 0.13, 0.05]), put(sph(), '#7df9ff', [k * 0.18, 0.04, 0.475], [0.065, 0.09, 0.05])]
  : [put(sph(), INK, [k * 0.19, 0.03, 0.44], [0.085, 0.115, 0.06]), put(sph(), '#ffffff', [k * 0.19 + 0.028, 0.075, 0.49], [0.032, 0.038, 0.02]), put(sph(), '#ffffff', [k * 0.19 - 0.025, -0.01, 0.49], [0.016, 0.018, 0.015])]));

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
  pack: ['back', () => [put(box(0.44, 0.5, 0.24, 0.09), '#2f7de1', [0, 0.12, -0.36]), put(box(0.32, 0.2, 0.1, 0.05), '#ffd84a', [0, 0.04, -0.49]), both((k) => put(ring(0.1, Math.PI), '#1f5bb0', [k * 0.16, 0.14, -0.05], [0.22, 0.27, 0.35], [0, k * 1.57, 0]))]],
};

/** hero = {kind, wear:[…]}, bare — лише речі без самого героя. Повертає об’єкт із методами pose(name) та tick(dt). */
export function makeHero({ kind = 'fox', wear = [], bare = false } = {}) {
  const K = KINDS[kind] ?? KINDS.fox, limb = K.limb ?? K.c, on = (slot) => wear.filter((w) => WEAR[w]?.[0] === slot).map((w) => WEAR[w][1]());
  const headG = K.robot ? put(box(0.92, 0.8, 0.8, 0.2), K.c) : put(sph(26, 20), K.c, [0, 0, 0], [0.53, 0.49, 0.48]);
  const muzzle = K.robot ? [put(box(0.7, 0.42, 0.06, 0.03), K.b, [0, 0.03, 0.4]), put(cap(0.025, 0.18), '#17345f', [0, -0.24, 0.42], 1, [0, 0, 1.57])]
    : [put(sph(), K.b, [0, -0.15, 0.36], [0.23, 0.16, 0.17]), put(sph(), kind === 'bunny' || kind === 'unicorn' ? '#ff9ebb' : kind === 'dino' || kind === 'turtle' ? K.d : INK, [0, -0.09, 0.53], [0.065, 0.045, 0.04]), both((k) => put(sph(), '#ff9ebb', [k * 0.34, -0.13, 0.33], [0.09, 0.055, 0.04])), put(ring(0.16, Math.PI), INK, [0, -0.17, 0.5], [0.07, 0.055, 0.1], [0.25, 0, Math.PI])];
  const head = group(mesh(weld(bare ? put(sph(4, 3), K.c, [0, 0, 0], 0.01) : [headG, muzzle, eyes(K.robot), K.add()], on('head'), on('face'))));
  const torso = K.robot ? [put(box(0.62, 0.6, 0.5, 0.12), K.c), put(sph(), '#ffd84a', [0, 0.05, 0.25], [0.1, 0.1, 0.04])] : [put(sph(20, 16), K.c, [0, 0, 0], [0.35, 0.4, 0.31]), put(sph(24, 18), K.b, [0, -0.05, 0.13], [0.235, 0.27, 0.215])];
  const body = group(mesh(weld(torso.slice(0, bare ? 0 : 9), put(sph(4, 3), K.c, [0, 0, 0], 0.01), !bare && K.stripes && [0.12, -0.12].map((y) => put(ring(0.2), K.stripes, [0, y, 0], [0.33, 0.29, 0.28], [1.57, 0, 0])), !bare && K.shell && [put(sph(), '#c98d4e', [0, 0.02, -0.17], [0.42, 0.44, 0.32]), put(sph(), '#a86d35', [0, 0.02, -0.27], [0.27, 0.29, 0.26])], !bare && K.tail?.(), on('neck'), on('back'))));
  const arm = () => mesh(weld(put(cap(0.095, 0.2), limb, [0, -0.15, 0]), put(sph(12, 8), K.robot ? K.d : limb, [0, -0.3, 0], 0.115)));
  const leg = () => mesh(weld(put(cap(0.115, 0.12), limb, [0, -0.1, 0]), put(sph(12, 8), K.d, [0, -0.24, 0.06], [0.13, 0.09, 0.19])));
  const L = { armL: at(arm(), -0.34, 0.2, 0), armR: at(arm(), 0.34, 0.2, 0), legL: at(leg(), -0.16, -0.27, 0), legR: at(leg(), 0.16, -0.27, 0) };
  at(head, 0, 0.72, 0.02);
  body.add(head, ...(bare ? [] : Object.values(L)));
  let wings = null;
  if (K.wings && !bare) { wings = both((k) => { const w = new T.Mesh(sph(), new T.MeshStandardMaterial({ color: '#ffffff', transparent: true, opacity: 0.72, roughness: 0.3 })); w.scale.set(0.34, 0.2, 0.03); return at(group(at(w, k * 0.3, 0.1, 0)), 0, 0.2, -0.26); }); body.add(...wings); }
  at(body, 0, 0.6, 0);
  const root = group(body);
  // Поза — кути суглобів. Перехід між позами плавний, тому рухи не смикаються.
  const J = { aL: 0.15, aR: -0.15, sL: 0, sR: 0, lL: 0, lR: 0, y: 0, lean: 0, hx: 0, hy: 0, sq: 1, roll: 0 }, want = { ...J };
  let name = 'idle', t = Math.random() * 9, blink = 0;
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
    duck: () => ({ aL: 0.9, aR: -0.9, sL: -1.8, sR: -1.8, y: -0.2, lean: 0.35, hx: 0.35, sq: 0.8 }),
    sit: () => ({ sL: -1.15, sR: -1.15, aL: 0.1, aR: -0.1, lL: -1.4, lR: -1.4, hy: Math.sin(t * 0.8) * 0.18, y: 0, sq: 1 + Math.sin(t * 3) * 0.01 }),
  };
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
    blink = (blink + dt) % 3.4;
  };
  root.tick(0.5);
  return root;
}

// ── Транспорт ──
const wheel = (r, c = '#262b3f', hub = '#dfe6f3') => weld(put(cyl(1, 1, 18), c, [0, 0, 0], [r, 0.18, r], [1.57, 0, 0]), put(cyl(1, 1, 12), hub, [0, 0, 0], [r * 0.52, 0.2, r * 0.52], [1.57, 0, 0]), put(box(r * 0.8, r * 0.16, 0.21, 0.02), c), put(box(r * 0.16, r * 0.8, 0.21, 0.02), c));
/** Дивляться в бік +x. seat — де сидить герой, spin — колеса, fly — висота польоту. */
const RIDES = {
  kart: (c) => ({ body: weld(put(box(1.9, 0.3, 0.95, 0.12), c, [0, 0.36, 0]), put(box(0.7, 0.26, 0.7, 0.11), c, [0.78, 0.5, 0]), put(box(0.16, 0.6, 0.8, 0.07), '#ffffff', [-0.62, 0.72, 0]), put(box(0.5, 0.05, 0.98, 0.02), '#ffffff', [0.75, 0.52, 0]), put(box(0.2, 0.2, 1.2, 0.06), '#262b3f', [-0.95, 0.75, 0]), put(ring(0.16), '#262b3f', [0.4, 0.85, 0], 0.17, [0, 1.57, 0.4]), both((k) => put(sph(12, 8), '#fff3a8', [1.1, 0.52, k * 0.24], [0.06, 0.1, 0.1]))), wheels: [[-0.62, 0.3, 0.56], [0.66, 0.26, 0.54], [-0.62, 0.3, -0.56], [0.66, 0.26, -0.54]], seat: [-0.22, 0.28, 0] }),
  rocket: (c) => ({ body: weld(put(lathe([[0, 1.25], [0.2, 1.05], [0.42, 0.55], [0.5, 0], [0.46, -0.55], [0.3, -0.85], [0, -0.85]]), '#f4f6fc', [0, 0.75, 0], [1.05, 1.05, 1.05], [0, 0, -1.57]), put(lathe([[0, 1.27], [0.21, 1.06], [0.4, 0.72]]), c, [0, 0.75, 0], 1.07, [0, 0, -1.57]), put(cyl(1, 1, 20), c, [-0.62, 0.75, 0], [0.49, 0.14, 0.49], [0, 0, 1.57]), [0, 2.1, 4.2].map((a) => put(flat([[0, 0], [-0.55, 0], [-0.75, 0.5], [-0.4, 0.45]], 0.08), c, [-0.4, 0.75 + Math.cos(a) * 0.4, Math.sin(a) * 0.4], 1, [a, 0, 0])), put(cyl(0.7, 1, 14), '#55607d', [-1, 0.75, 0], [0.3, 0.2, 0.3], [0, 0, -1.57])), seat: [0.05, 0.62, 0], fly: 0.5, flame: [-1.2, 0.75] }),
  train: (c) => ({ body: weld(put(box(2.1, 0.22, 0.95, 0.06), '#33415f', [0, 0.42, 0]), put(cyl(1, 1, 22), c, [0.42, 0.92, 0], [0.42, 1.15, 0.42], [0, 0, 1.57]), put(cyl(1, 1, 22), '#ffd84a', [0.98, 0.92, 0], [0.44, 0.1, 0.44], [0, 0, 1.57]), put(box(0.8, 0.62, 0.95, 0.06), c, [-0.6, 0.84, 0]), put(cyl(1.3, 0.85, 16), '#33415f', [0.66, 1.5, 0], [0.13, 0.46, 0.13]), put(sph(14, 8), '#ffd84a', [0.22, 1.36, 0], 0.14), put(cone(4), '#e5383b', [1.18, 0.34, 0], [0.4, 0.42, 0.5], [0, 0.78, -1.9])), wheels: [[-0.7, 0.27, 0.5], [0, 0.27, 0.5], [0.66, 0.27, 0.5], [-0.7, 0.27, -0.5], [0, 0.27, -0.5], [0.66, 0.27, -0.5]], seat: [-0.6, 0.62, 0], smoke: [0.66, 1.75] }),
  boat: (c) => ({ body: weld(put(flat([[-1, 0.52], [-0.78, 0], [0.7, 0], [1.25, 0.6]], 0.78, 0.09), '#b9713f', [0, 0.1, 0]), put(box(1.9, 0.1, 1, 0.04), '#ffe0ad', [-0.03, 0.62, 0]), put(cyl(1, 1, 10), '#8a5638', [0.28, 1.5, 0], [0.05, 1.9, 0.05]), put(flat([[0, 0], [0, 1.45], [0.85, 0.1]], 0.04), '#ffffff', [0.36, 0.88, 0]), put(flat([[0, 0], [0, 1.1], [-0.62, 0.05]], 0.04), c, [0.2, 1.05, 0]), put(flat([[0, 0], [0, 0.2], [-0.36, 0.1]], 0.02, 0.01), '#e5383b', [0.27, 2.28, 0])), seat: [-0.52, 0.5, 0], fly: 0.22, foam: true }),
};
export function makeRide(kind, color, hero) {
  const R = RIDES[kind](color), body = group(mesh(R.body, MAT.shiny)), wheels = (R.wheels ?? []).map(([x, y, z]) => at(mesh(wheel(y)), x, y, z));
  hero.pose('sit'); at(hero, R.seat[0], R.seat[1] - 0.24, R.seat[2]); hero.scale.setScalar(0.86); hero.rotation.y = 1.15;
  body.add(hero);
  let flame = null;
  if (R.flame) { flame = new T.Mesh(weld(put(cone(12), '#ff8a1f', [0, 0, 0], [0.24, 0.9, 0.24], [0, 0, 1.57]), put(cone(12), '#fff07a', [0.1, 0, 0], [0.14, 0.55, 0.14], [0, 0, 1.57])), MAT.glow); body.add(at(flame, R.flame[0] - 0.35, R.flame[1], 0)); }
  const root = group(body, wheels); let t = 0;
  root.hero = hero; root.ride = kind; root.speed = 0; root.smoke = R.smoke;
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
