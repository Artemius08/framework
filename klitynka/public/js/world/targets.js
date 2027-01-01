// Цілі з відповідями у світі: двері, скрині, ворота, кошики, латаття та інші. Рушій зупинок у gates.js спільний, тут лише те, чим ігри різняться.
import { T, TAU, put, weld, shade, sph, cyl, cone, cap, ring, box, star, blob, lathe, smooth, mesh, group, at, MAT, lerp, clamp, ease, clockU, waterMaterial } from './kit.js';
import { makeHero, KIND_NAMES } from './hero.js';
import { makePet } from './pets.js';

export const TONES = ['#2f7ff0', '#e67a14', '#22a65b', '#e0509b'];
export const BACK = -0.9, HOME = 1.05;
const spin = (n, f) => Array.from({ length: n }, (_, i) => f((i / n) * TAU, i)), pair = (f) => [-1, 1].map(f);
const dim = (c, k = 0.66) => `#${new T.Color(c).multiplyScalar(k).getHexString()}`, pale = (c, k = 0.6) => `#${new T.Color(c).lerp(new T.Color('#ffffff'), k).getHexString()}`;
const solid = (...g) => mesh(shade(weld(...g), 0.65), MAT.solid), shiny = (...g) => mesh(shade(weld(...g), 0.5), MAT.shiny);
const GEMS = ['#ffd84a', '#ff7eb0', '#7fd0ff', '#8be08f', '#ffffff'];

// ── Двері ──
const frame = (c) => {
  const stones = Array.from({ length: 9 }, (_, i) => { const a = Math.PI * (i / 8); return put(box(0.3, 0.24, 0.42, 0.07), i % 2 ? '#e9dfd0' : '#d3c5b2', [Math.cos(a) * 0.68, 1.28 + Math.sin(a) * 0.68, 0], 1, [0, 0, a]); });
  return shade(weld(stones, pair((k) => [0, 1, 2, 3].map((i) => put(box(0.27, 0.33, 0.42, 0.07), (i + (k > 0)) % 2 ? '#e9dfd0' : '#d3c5b2', [k * 0.68, 0.17 + i * 0.32, 0]))), put(box(1.75, 0.12, 0.62, 0.04), '#c4b49f', [0, 0.05, 0.08]), put(star(0.17, 0.1), c, [0, 1.98, 0.24])), 0.7);
};
/** Стулка: дошки, залізні смуги й кругла ручка. Вісь лівого краю — петлі. */
const leaf = (c) => {
  const dark = dim(c), s = new T.Shape(); s.moveTo(0, 0); s.lineTo(1.1, 0); s.lineTo(1.1, 1.22); s.absarc(0.55, 1.22, 0.55, 0, Math.PI); s.lineTo(0, 0);
  const g = new T.ExtrudeGeometry(s, { depth: 0.09, bevelEnabled: false, curveSegments: 18 });
  const out = shade(weld(put(g, c, [0, 0.08, -0.045]), [0.28, 0.55, 0.82].map((x) => put(box(0.022, 1.5, 0.12, 0.006), dark, [x, 0.84, 0])), [0.42, 1.12].map((y) => put(box(1.0, 0.09, 0.13, 0.02), '#4b4f66', [0.53, y, 0])), put(sph(16, 12), '#ffd34a', [0.94, 0.78, 0.09], 0.075)), 0.5); out.userData.wood = true; return out;
};
const bricks = () => shade(weld(put(box(1.16, 1.86, 0.08, 0.01), '#8d5a45', [0, 0.95, -0.1]), Array.from({ length: 7 }, (_, r) => [-1, 0, 1].map((k) => { const x = k * 0.37 + (r % 2 ? 0.18 : 0); return Math.abs(x) < 0.5 && put(box(0.34, 0.2, 0.1, 0.03), (r + k) % 2 ? '#c97a58' : '#b96a4a', [x, 0.18 + r * 0.24, -0.06]); })), pair((k) => put(sph(10, 8), '#ffffff', [k * 0.15, 1.12, 0.02], [0.09, 0.11, 0.05])), pair((k) => put(sph(8, 6), '#1b2140', [k * 0.14, 1.1, 0.065], [0.04, 0.055, 0.03]))), 0.6);
const glow = () => {
  const s = new T.Shape(); s.moveTo(-0.55, 0); s.lineTo(0.55, 0); s.lineTo(0.55, 1.22); s.absarc(0, 1.22, 0.55, 0, Math.PI); s.lineTo(-0.55, 0);
  const m = new T.Mesh(new T.ExtrudeGeometry(s, { depth: 0.01, bevelEnabled: false, curveSegments: 18 }), new T.ShaderMaterial({ uniforms: { time: clockU }, vertexShader: 'varying vec2 u;void main(){u=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform float time;varying vec2 u;void main(){vec2 p=u-vec2(0.,.95);float r=length(p),a=atan(p.y,p.x);float w=.5+.5*sin(a*3.+r*9.-time*5.);vec3 c=mix(vec3(1.,.98,.82),vec3(1.,.74,.25),smoothstep(0.,1.05,r));c+=w*.16*(1.-r);gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}' }));
  m.position.set(0, 0.08, -0.16); m.visible = false; return m;
};
const gates = (w) => {
  const B = bricks();
  return {
    high: 2.12,
    make: (c) => { const hinge = at(group(mesh(leaf(c), MAT.solid)), -0.55, 0, 0.02), wall = mesh(B, MAT.solid, false), light = glow(), d = group(mesh(frame(c), MAT.solid), hinge, wall, light); return Object.assign(d, { hinge, wall, light }); },
    shut: (d) => { d.hinge.rotation.y = 0; d.light.visible = false; },
    open: async (d, ok) => { d.light.visible = ok; d.wall.visible = !ok; w.cues('door', ok); await w.run(0.32, (p) => { d.hinge.rotation.y = -1.85 * ease(p); }); },
    inside: true,
  };
};

// ── Те, до чого герой підходить і відкриває ──
/** Хто вискакує назустріч: друг, малюк чи іграшка. Кілька різних, щоб не повторювалися щоразу. */
const guests = (w, make, size) => {
  const list = Array.from({ length: w.low ? 1 : 3 }, (_, i) => { const m = make(i); m.visible = false; m.scale.setScalar(size); w.scene.add(m); return m; }); let k = 0, on = null;
  return {
    show: async (d, s, y0, y1, z = 0) => { const m = on = list[k++ % list.length], x = d.parent.position.x + d.position.x, S = s.scale; list.forEach((o) => { o.visible = o === m; }); m.rotation.y = 0.15; m.pose?.('cheer'); m.scale.setScalar(size * S); await w.run(0.42, (p) => { const e = p < 0.7 ? ease(p / 0.7) * 1.14 : lerp(1.14, 1, (p - 0.7) / 0.3); at(m, x, d.position.y + lerp(y0, y1, e) * S, d.position.z + z * S); }); m.joy?.(); },
    hide: () => { list.forEach((o) => { o.visible = false; }); on = null; }, tick: (dt) => on?.tick(dt),
  };
};
const friends = (w, size = 0.62) => { const all = KIND_NAMES.filter((k) => k !== w.hero?.hero?.kind && k !== w.kind); return guests(w, (i) => makeHero({ kind: all[(i * 7 + 3) % all.length] }), size); };
const puff = (w, d, s, y = 0.8) => { const x = d.parent.position.x + d.position.x; w.burst(x, d.position.y + y * s.scale, d.position.z + 0.3, { dust: true, n: 14, colors: ['#8e93a8', '#c3c7d6'], up: 1.5, wide: 1.8, size: 0.26, life: 0.8 }); };

const chest = (w) => ({
  high: 1.42,
  make: (c) => {
    const d0 = dim(c), body = solid(put(box(1.5, 0.12, 1.02, 0.04), '#d9cbb4', [0, 0.05, 0]), put(box(1.26, 0.62, 0.82, 0.06), c, [0, 0.42, 0]), pair((k) => put(box(0.15, 0.66, 0.86, 0.03), '#ffcf4a', [k * 0.5, 0.42, 0])), put(box(1.3, 0.1, 0.86, 0.03), d0, [0, 0.7, 0]), put(box(1.02, 0.02, 0.6, 0.01), '#2a1c2e', [0, 0.752, 0]));
    const lid = at(group(solid(put(cyl(1, 1, 22), c, [0, 0.02, 0.41], [0.4, 1.26, 0.4], [0, 0, 1.571]), pair((k) => put(cyl(1, 1, 22), '#ffcf4a', [k * 0.5, 0.02, 0.41], [0.43, 0.15, 0.43], [0, 0, 1.571])), put(box(0.26, 0.3, 0.1, 0.04), '#ffe27a', [0, -0.02, 0.83]), put(sph(10, 8), '#4b3a2a', [0, -0.03, 0.89], [0.05, 0.07, 0.03]))), 0, 0.76, -0.41);
    const gold = shiny(put(sph(22, 12), '#ffc21f', [0, 0.72, 0], [0.5, 0.26, 0.3]), spin(9, (a, i) => put(i % 3 ? cyl(1, 1, 14) : blob(0.1, i + 2, 0.1), i % 3 ? '#ffd84a' : GEMS[1 + (i % 3) + (i > 4)], [Math.cos(a) * 0.34, 0.9 - (i % 2) * 0.05, Math.sin(a) * 0.2], i % 3 ? [0.12, 0.03, 0.12] : 1, [0.6 * Math.sin(i), 0, 0.7 * Math.cos(i)])));
    return Object.assign(group(body, lid, gold), { lid, gold });
  },
  shut: (d) => { d.lid.rotation.x = 0; d.gold.visible = false; },
  open: async (d, ok, s) => { d.gold.visible = ok; w.cues('door', ok); await w.run(0.36, (p) => { const e = ease(p); d.lid.rotation.x = -1.9 * e; d.scale.y = s.scale * (1 + Math.sin(p * Math.PI) * 0.12); }); if (!ok) puff(w, d, s); },
});

const eggs = (w) => {
  const pets = guests(w, (i) => makePet(['chick', 'puppy', 'kitten'][i]), 1.15), N = 9, R = (y) => 0.56 * Math.sqrt(Math.max(0, 1 - ((y - 0.62) / (y > 0.62 ? 0.86 : 0.6)) ** 2));
  // Край шкаралупи — зубчиками, тож половинки сходяться без щілини.
  const shell = (c, top) => {
    const g = new T.CylinderGeometry(1, 1, 1, N * 4, 12, true), p = g.attributes.position; g.computeBoundingBox();
    for (let i = 0; i < p.count; i++) { const v = p.getY(i) + 0.5, a = Math.atan2(p.getZ(i), p.getX(i)), cut = 0.82 + 0.09 * (Math.abs(((a / TAU + 1) * N) % 1 - 0.5) * 4 - 1), y = top ? lerp(cut, 1.479, v) : lerp(0.021, cut, v), r = R(y); p.setXYZ(i, Math.cos(a) * r, y, Math.sin(a) * r); }
    g.computeVertexNormals(); const dots = spin(6, (a, i) => { const y = top ? 1.12 : 0.42 + (i % 2) * 0.2, r = R(y); return put(sph(12, 8), c, [Math.cos(a + top) * r * 0.97, y, Math.sin(a + top) * r * 0.97], [0.11, 0.12, 0.11]); });
    const m = mesh(shade(weld(put(g, pale(c, 0.72)), dots), 0.5), EGG); return m;
  };
  return {
    high: 1.62,
    make: (c) => { const nest = solid(put(sph(26, 10), '#a9773f', [0, 0.1, 0], [0.86, 0.17, 0.66]), spin(18, (a, i) => put(cap(0.035, 0.42), ['#c99550', '#8f6233', '#dbb06a'][i % 3], [Math.cos(a) * 0.74, 0.17 + (i % 3) * 0.05, Math.sin(a) * 0.56], 1, [0.25, -a, 1.35]))), low = at(shell(c, 0), 0, 0.1, 0), top = shell(c, 1), hat = at(group(top), 0, 0.1, 0); return Object.assign(group(nest, low, hat), { hat }); },
    shut: (d) => { at(d.hat, 0, 0.1, 0); d.hat.rotation.set(0, 0, 0); pets.hide(); }, hide: pets.hide, step: pets.tick,
    open: async (d, ok, s) => { await w.run(0.3, (p) => { d.rotation.z = Math.sin(p * 26) * 0.09; }); d.rotation.z = 0; w.cues('hit'); const fly = w.run(0.42, (p) => { const e = ease(p); at(d.hat, -0.72 * e, 0.1 + 0.35 * Math.sin(p * Math.PI) - 0.62 * e, 0.42 * e); d.hat.rotation.z = 0.5 * e; }); if (ok) await Promise.all([fly, pets.show(d, s, 0.2, 0.62)]); else { puff(w, d, s, 1); await fly; } },
  };
};
const EGG = MAT.shiny.clone(); EGG.onBeforeCompile = MAT.shiny.onBeforeCompile; EGG.customProgramCacheKey = MAT.shiny.customProgramCacheKey; EGG.side = T.DoubleSide;

const moles = (w) => {
  const who = friends(w, 0.66), [g0, g1] = w.th.ground;
  return {
    high: 1.2,
    make: (c) => { const eyes = mesh(weld(pair((k) => [put(sph(12, 9), '#ffffff', [k * 0.15, 0.6, 0.38], [0.11, 0.14, 0.06]), put(sph(8, 6), '#1b2140', [k * 0.14, 0.6, 0.44], [0.05, 0.075, 0.03])])), MAT.glow, false); return Object.assign(group(solid(put(lathe(smooth([[0.98, 0], [0.9, 0.2], [0.7, 0.36], [0.52, 0.4], [0.46, 0.3]], 4), 30), '#a87345'), spin(12, (a, i) => put(blob(0.15, i + 2, 0.16), i % 2 ? g0 : g1, [Math.cos(a) * 0.84, 0.09, Math.sin(a) * 0.84], [1.1, 0.8, 1])), put(ring(0.07), c, [0, 0.4, 0], [0.56, 0.56, 0.7], [1.571, 0, 0])), mesh(put(sph(24, 14), '#2a1a22', [0, 0.36, 0], [0.5, 0.3, 0.5]), MAT.solid, false), eyes), { eyes }); },
    shut: (d) => { d.eyes.visible = true; who.hide(); }, hide: who.hide, step: (dt, all) => { who.tick(dt); all.forEach((d, i) => { d.eyes.scale.y = (w.t * 0.37 + i * 0.31) % 1 < 0.04 ? 0.1 : 1; }); },
    open: async (d, ok, s) => { d.eyes.visible = false; w.cues('jump'); if (ok) await who.show(d, s, -0.9, 0.3, 0); else { const x = d.parent.position.x + d.position.x; w.burst(x, d.position.y + 0.5, d.position.z + 0.2, { dust: true, n: 18, colors: ['#a87345', '#7d5230'], up: 3, wide: 1.6, size: 0.2, life: 0.8 }); await w.run(0.3, () => {}); } },
  };
};

/** Хапайко: лапа їде над капсулами, опускається на обрану й відкриває її. */
const claw = (w, c) => {
  const pets = guests(w, (i) => makePet(['star', 'octopus', 'ufo'][i]), 1), rope = mesh(put(cyl(1, 1, 8), '#6b7391', [0, 5, 0], [0.035, 10, 0.035]), MAT.solid), head = shiny(put(cyl(0.7, 1, 20), '#ffcf4a', [0, 0.12, 0], [0.3, 0.24, 0.3]), put(sph(16, 10), '#e5383b', [0, 0.27, 0], 0.13)), arms = spin(3, (a) => { const m = group(shiny(put(cap(0.045, 0.34), '#cfd7e8', [0.2, -0.14, 0], 1, [0, 0, 0.75]), put(cap(0.045, 0.26), '#cfd7e8', [0.29, -0.42, 0], 1, [0, 0, -0.35]))); m.rotation.y = a + 0.5; return m; }), rig = group(rope, head, arms); w.scene.add(rig); let gap = 1;
  const grip = (k) => { gap = k; arms.forEach((m) => { m.children[0].rotation.z = k * 0.42; }); }, up = () => w.V + 0.5;
  const ride = async (x, y, z, sec) => { const a = rig.position.clone(); await w.run(sec, (p) => { const e = ease(p); rig.position.set(lerp(a.x, x, e), lerp(a.y, y, e), lerp(a.z, z, e)); }); };
  return {
    high: 1.5, calm: true,
    make: (t) => { const hat = at(group(mesh(shade(put(new T.SphereGeometry(0.52, 26, 12, 0, TAU, 0, Math.PI / 2), pale(t, 0.5)), 0.5), EGG)), 0, 0.82, 0), low = mesh(shade(put(new T.SphereGeometry(0.52, 26, 12, 0, TAU, Math.PI / 2, Math.PI / 2), t, [0, 0.82, 0]), 0.5), EGG); return Object.assign(group(solid(put(cyl(0.8, 1, 22), '#e9eefb', [0, 0.16, 0], [0.5, 0.32, 0.5]), put(cyl(1, 1, 22), t, [0, 0.3, 0], [0.47, 0.07, 0.47])), low, hat, shiny(put(ring(0.06), '#ffffff', [0, 0.82, 0], [0.53, 0.53, 0.6], [1.571, 0, 0]))), { hat }); },
    hide: pets.hide,
    shut: (d) => { at(d.hat, 0, 0.82, 0); d.hat.rotation.set(0, 0, 0); pets.hide(); if (!w.busy) at(rig, w.x, up(), BACK); },
    step: (dt) => { pets.tick(dt); if (!w.busy && rig.position.y > w.V * 0.7) at(rig, w.x + Math.sin(w.t * 0.8) * 0.5, up(), BACK); },
    near: async (s, i) => { const [x, y, z] = c.spot(s, i); w.pose('work'); c.look(Math.PI - 0.5); grip(1); rig.position.set(rig.position.x, up(), z); await ride(x, w.V * 0.72 + y * 0.3, z, 0.45); w.cues('step', w.bg); await ride(x, y + 1.72 * s.scale, z, 0.4); w.run(0.16, (p) => grip(1 - p)); },
    open: async (d, ok, s) => { const [x, y, z] = [rig.position.x, rig.position.y, rig.position.z]; w.cues('door', ok); await Promise.all([w.run(0.42, (p) => { const e = ease(p); d.hat.position.y = 0.82 + e * (ok ? 1.05 : 0.25); d.hat.position.x = ok ? 0.75 * e : 0; if (!ok) d.hat.rotation.z = Math.sin(p * 20) * 0.2; }), ok && pets.show(d, s, 0.4, 0.86), ok && w.run(0.3, (p) => { rig.position.y = y + p * 1.2; })]); if (!ok) { puff(w, d, s, 1); await w.run(0.2, (p) => { d.hat.position.y = lerp(1.07, 0.82, p); }); } w.run(0.4, (p) => { rig.position.set(x, lerp(rig.position.y, up(), p), z); grip(p); }); },
  };
};

// ── Кидаємо, б’ємо, котимо ──
/** Спільне для всіх кидків: герой стає навпроти, снаряд летить дугою, а влучання малює сама гра. */
const toss = (w, c, { ball, aim, hold = [0.46, 1.05, 0.05], arc = 1, sec = 0.55, spinning = 7, side = 0, yes, no, ...rest }) => {
  w.scene.add(ball); ball.visible = false; let last = null;
  const hand = () => { const p = w.hero.position; at(ball, p.x + hold[0], p.y + hold[1], p.z + hold[2]); ball.rotation.set(0, 0, 0); ball.visible = true; };
  const fly = (x, y, z, s, up) => { const a = ball.position.clone(), b = new T.Vector3(); return w.run(s, (p, dt) => { b.copy(ball.position); at(ball, lerp(a.x, x, p), lerp(a.y, y, p) + 4 * p * (1 - p) * up, lerp(a.z, z, p)); if (spinning) ball.rotation.x -= dt * spinning; else if (p < 0.98) ball.rotation.z = Math.atan2(ball.position.y - b.y, ball.position.x - b.x) - Math.PI / 2; }); };
  const where = (s, i) => { const [x, y, z] = c.spot(s, i); return [x, y + aim * s.scale, z]; };
  const throwAt = async (s, i) => { const [x, y, z] = where(s, i); w.pose('crouch'); await w.run(0.13, () => {}); w.pose('throw'); w.cues('jump'); await fly(x, y, z, sec, arc + (y > 1.9 ? 0.5 : 0)); };
  return {
    ...rest, calm: true, stand: (s, i) => [c.mid(s) + (s.g.position.x + s.doors[i].position.x - c.mid(s)) * 0.72 + side, 0, HOME + 0.1],
    near: async (s, i) => { const [x, y, z] = c.kit.stand(s, i); w.pose('run'); ball.visible = false; await c.go(x, y, z, 0.14 + Math.abs(x - w.hero.position.x) * 0.11, w.hero.position.y > 0.1 ? 0.6 : 0); const [tx] = where(s, i); c.look(Math.PI + clamp((x - tx) * 0.3, -0.7, 0.7)); w.pose('idle'); hand(); last = s; },
    open: async (d, ok, s, i) => { if (!ball.visible || last !== s) hand(); await throwAt(s, i); await (ok ? yes : no)(d, s, i, { ball, fly }); },
    rest: () => { ball.visible = false; },
  };
};
const BALLS = {
  goal: () => shiny(put(sph(24, 18), '#ffffff', [0, 0, 0], 0.2), spin(5, (a) => put(sph(8, 6), '#232a45', [Math.cos(a) * 0.165, 0.085, Math.sin(a) * 0.165], 0.062)), spin(5, (a) => put(sph(8, 6), '#232a45', [Math.cos(a + 0.6) * 0.165, -0.085, Math.sin(a + 0.6) * 0.165], 0.062)), pair((k) => put(sph(8, 6), '#232a45', [0, k * 0.18, 0], [0.065, 0.03, 0.065]))),
  hoops: () => shiny(put(sph(24, 18), '#f08a2c', [0, 0, 0], 0.22), [[0, 0, 0], [1.571, 0, 0], [0, 1.571, 0]].map((r) => put(ring(0.05), '#5a2f14', [0, 0, 0], [0.217, 0.217, 0.2], r))),
  bowling: () => shiny(put(sph(26, 20), '#5b3fd6', [0, 0, 0], 0.27), [[-0.06, 0.1], [0.06, 0.1], [0, -0.02]].map(([x, y]) => put(sph(8, 6), '#1b1440', [x, y, 0.245], 0.04)), put(ring(0.06), '#9d86ff', [0, 0, 0], [0.265, 0.265, 0.2], [0.6, 0.3, 0])),
  balloons: () => shiny(put(star(0.26, 0.14), '#ffd84a')),
  rocks: () => shiny(put(lathe(smooth([[0, 0.42], [0.09, 0.26], [0.13, 0], [0.1, -0.22], [0, -0.22]], 4), 18), '#ffffff'), put(cone(16), '#e5383b', [0, 0.36, 0], [0.095, 0.2, 0.095]), spin(3, (a) => put(box(0.16, 0.2, 0.03, 0.01), '#e5383b', [Math.cos(a) * 0.14, -0.14, Math.sin(a) * 0.14], 1, [0, -a, 0])), put(cone(10), '#ffb52e', [0, -0.36, 0], [0.09, 0.3, 0.09], [Math.PI, 0, 0])),
};
/** М’яч відскакує назад на землю. */
const rebound = async (w, s, [x, y, z], ball, fly, kx = 0.9) => { w.quake = 0.08; w.cues('bump'); w.burst(x, y, z + 0.3, { n: 7, colors: ['#ffffff', '#ffd84a'], wide: 2, up: 2, size: 0.13, life: 0.5 }); w.pose('fall'); await fly(x + kx, 0.22, HOME + 0.7, 0.42, 0.7); w.pose('dizzy'); await fly(x + kx * 1.6, 0.22, HOME + 1.1, 0.3, 0.25); ball.visible = false; };

const goal = (w, c) => {
  // Воротар один на всю вправу: у правильні ворота не встигає, у чужих ловить м’яч.
  const all = KIND_NAMES.filter((k) => k !== w.kind), keeper = makeHero({ kind: all[(w.total * 5 + 2) % all.length] }); keeper.scale.setScalar(0.72); w.scene.add(keeper); keeper.visible = false; let set = null, busy = false;
  const post = (s) => { set = s; const x = c.mid(s) + (s.n > 2 ? (s.doors[Math.min(s.n, c.front(s)) - 1].position.x + s.doors[Math.max(0, Math.min(s.n, c.front(s)) - 2)].position.x) / 2 : s.n === 2 ? 0 : 1); keeper.home = x; at(keeper, x, 0, BACK + 0.75); keeper.visible = true; keeper.rotation.set(0, 0, 0); keeper.pose('idle'); };
  const dive = async (x, y, sec = 0.4) => { busy = true; const a = keeper.position.clone(); keeper.pose('jump'); await w.run(sec, (p) => { at(keeper, lerp(a.x, x, ease(p)), lerp(0, y, p) + Math.sin(p * Math.PI) * 0.35, a.z); keeper.rotation.z = -Math.sign(x - a.x) * 0.7 * Math.sin(p * Math.PI * 0.6); }); busy = false; };
  const kit = toss(w, c, {
    ball: BALLS.goal(), aim: 0.8, hold: [0.12, 0.2, -0.42], arc: 0.25, sec: 0.42, high: 1.72, spinning: 14,
    make: (t) => { const net = []; for (let i = 0; i <= 7; i++) net.push(put(box(0.018, 1.3, 0.018, 0), '#ffffff', [-0.66 + i * 0.189, 0.68, -0.42 + 0.0], 1)); for (let j = 0; j <= 6; j++) net.push(put(box(1.34, 0.018, 0.018, 0), '#ffffff', [0, 0.08 + j * 0.2, -0.42])); const web = mesh(weld(net), MAT.solid, false), disc = mesh(shade(weld(put(cyl(1, 1, 28), t, [0, 0.8, -0.36], [0.46, 0.04, 0.46], [1.571, 0, 0]), put(cyl(1, 1, 28), '#ffffff', [0, 0.8, -0.34], [0.33, 0.04, 0.33], [1.571, 0, 0]), put(cyl(1, 1, 28), t, [0, 0.8, -0.32], [0.2, 0.04, 0.2], [1.571, 0, 0])), 0.4), MAT.solid, false); return Object.assign(group(solid(pair((k) => [put(cyl(1, 1, 14), '#ffffff', [k * 0.72, 0.72, 0.1], [0.065, 1.46, 0.065]), put(cyl(1, 1, 10), '#dfe5f3', [k * 0.72, 0.72, -0.15], [0.035, 1.5, 0.035], [0.34, 0, 0])]), put(cyl(1, 1, 14), t, [0, 1.44, 0.1], [0.075, 1.54, 0.075], [0, 0, 1.571])), web, disc), { disc, web }); },
    yes: async (d, s, i, { ball, fly }) => { const [x, y, z] = c.spot(s, i); w.cues('hit'); w.run(0.5, (p) => { d.web.position.z = -0.22 * Math.sin(p * Math.PI) * (1 - p); d.disc.rotation.z = p * 6; }); await fly(x, y + 0.24, z - 0.15, 0.3, 0); },
    no: async (d, s, i, { ball, fly }) => { const [x, y, z] = c.spot(s, i); w.cues('bump'); keeper.pose('cheer'); at(keeper, x, y, BACK + 0.75 + (y > 0.1 ? -1.4 : 0)); keeper.rotation.z = 0; at(ball, x + 0.34 * s.scale, y + 0.75, keeper.position.z + 0.3); w.quake = 0.07; w.pose('dizzy'); await w.run(0.8, () => {}); await fly(x + 1, 0.2, HOME + 1.2, 0.35, 0.5); ball.visible = false; at(keeper, keeper.home, 0, BACK + 0.75); keeper.pose('idle'); },
  }), open = kit.open;
  kit.open = (d, ok, s, i) => { const [x, y] = c.spot(s, i); w.run(0.2, () => {}).then(() => (ok ? dive(keeper.home + (x > keeper.home ? -0.7 : 0.7), 0) : y < 0.1 ? dive(x, 0, 0.35) : null)).then(() => { if (ok) { keeper.rotation.z = 0; keeper.pose('dizzy'); } }); return open(d, ok, s, i); };
  kit.set = post; kit.step = (dt) => { keeper.tick(dt); if (set && !busy && !w.busy && !w.wait) keeper.position.x = keeper.home + Math.sin(w.t * 2) * 0.16; }; kit.gone = () => { keeper.visible = false; };
  kit.shut = (d) => { d.web.position.z = 0; d.disc.rotation.z = 0; };
  return kit;
};
const hoops = (w, c) => toss(w, c, {
  ball: BALLS.hoops(), aim: 1.72, arc: 1.15, sec: 0.7, high: 2.3, shut: (d) => { d.net.scale.set(1, 1, 1); },
  make: (t) => { const net = mesh(weld(spin(12, (a) => [1, -1].map((q) => put(cyl(1, 1, 4), '#ffffff', [Math.cos(a + q * 0.12) * 0.24, 1.36, 0.36 + Math.sin(a + q * 0.12) * 0.24], [0.012, 0.42, 0.012], [Math.sin(a) * -0.25, 0, Math.cos(a) * 0.25 + q * 0.18]))), put(ring(0.03), '#ffffff', [0, 1.17, 0.36], [0.19, 0.19, 0.3], [1.571, 0, 0])), MAT.solid, false); return Object.assign(group(solid(put(cyl(1, 1, 24), '#5a648a', [0, 0.06, -0.12], [0.46, 0.12, 0.46]), put(cyl(1, 1, 14), '#8a94b8', [0, 0.85, -0.12], [0.07, 1.6, 0.07]), put(box(1.34, 0.9, 0.08, 0.04), '#ffffff', [0, 1.8, -0.02]), put(box(1.42, 0.08, 0.1, 0.02), t, [0, 2.23, -0.02]), put(box(1.42, 0.08, 0.1, 0.02), t, [0, 1.37, -0.02]), pair((k) => put(box(0.08, 0.92, 0.1, 0.02), t, [k * 0.68, 1.8, -0.02])), [[0, 1.95], [0, 1.6]].map(([x, y]) => put(box(0.5, 0.05, 0.03, 0.01), t, [x, y, 0.035])), pair((k) => put(box(0.05, 0.4, 0.03, 0.01), t, [k * 0.23, 1.78, 0.035]))), shiny(put(ring(0.09), '#f0503c', [0, 1.55, 0.36], [0.28, 0.28, 0.28], [1.571, 0, 0])), net), { net }); },
  yes: async (d, s, i, { ball, fly }) => { const [x, y, z] = c.spot(s, i), S = s.scale; ball.position.z = z + 0.36 * S; w.cues('hit'); w.run(0.45, (p) => { d.net.scale.set(1 + Math.sin(p * Math.PI) * 0.16, 1 + Math.sin(p * 12) * 0.12 * (1 - p), 1); }); await fly(x, y + 1.0 * S, z + 0.36 * S, 0.2, 0); await fly(x, y + 0.24, z + 0.5 * S, 0.24, 0); w.run(0.4, (p) => { ball.position.y = y + 0.22 + Math.abs(Math.sin(p * Math.PI)) * 0.4 * (1 - p); }); },
  no: async (d, s, i, { ball, fly }) => { const [x, y, z] = c.spot(s, i); await rebound(w, s, [x + 0.25 * s.scale, y + 1.72 * s.scale, z + 0.4], ball, fly); },
});
const PINS = [[0, 0.32], [-0.28, 0.02], [0.28, 0.02], [-0.5, -0.28], [0, -0.28], [0.5, -0.28]];
const bowling = (w, c) => toss(w, c, {
  ball: BALLS.bowling(), aim: 0.27, hold: [0.3, 0.3, -0.35], arc: 0.02, sec: 0.6, high: 1.34, spinning: 11, pinned: true,
  make: (t) => { const g = shade(weld(put(lathe(smooth([[0, 0], [0.12, 0.01], [0.17, 0.26], [0.13, 0.52], [0.065, 0.68], [0.09, 0.84], [0.055, 0.95], [0, 0.97]], 4), 18), '#ffffff'), [0.6, 0.72].map((y) => put(ring(0.16), t, [0, y, 0], [0.085, 0.085, 0.12], [1.571, 0, 0])), put(ring(0.1), t, [0, 0.26, 0], [0.165, 0.165, 0.3], [1.571, 0, 0])), 0.45), pins = PINS.map(([x, z]) => at(mesh(g, MAT.shiny), x, 0.06, z)); return Object.assign(group(solid(put(box(1.5, 0.08, 1.24, 0.03), '#e6b878', [0, 0.02, 0]), pair((k) => put(box(0.09, 0.13, 1.24, 0.03), t, [k * 0.74, 0.05, 0]))), pins), { pins }); },
  shut: (d) => d.pins.forEach((m, k) => { at(m, PINS[k][0], 0.06, PINS[k][1]); m.rotation.set(0, 0, 0); m.visible = true; }),
  yes: async (d, s, i, { ball, fly }) => { const [x, y, z] = c.spot(s, i); w.cues('hit'); w.quake = 0.1; w.run(0.8, (p) => d.pins.forEach((m, k) => { const [px, pz] = PINS[k], q = clamp(p * 1.4 - k * 0.05), v = (k % 2 ? -1 : 1) * (0.4 + k * 0.1); at(m, px + v * q, 0.06 + Math.sin(q * Math.PI) * (0.7 + (k % 3) * 0.3), pz - q * 0.4); m.rotation.set(-q * (2 + k * 0.4), 0, -v * q * 3.4); if (q >= 1) m.position.y = 0.16; })); await fly(x, y + 0.3, z - 1.2 * s.scale, 0.25, 0); ball.visible = false; await w.run(0.4, () => {}); },
  no: async (d, s, i, { ball, fly }) => { const [x, y, z] = c.spot(s, i); w.cues('bump'); w.pose('fall'); w.run(0.7, (p) => d.pins.forEach((m, k) => { m.rotation.z = Math.sin(p * 18 + k) * 0.16 * (1 - p); })); await fly(x + 0.85 * s.scale, y + 0.2, z - 0.6, 0.28, 0); w.pose('dizzy'); await w.run(0.5, () => {}); ball.visible = false; },
});
const balloons = (w, c) => toss(w, c, {
  ball: BALLS.balloons(), aim: 1.42, arc: 0.4, sec: 0.42, high: 2.12, spinning: 0,
  make: (t) => { const b = at(group(shiny(put(sph(28, 22), t, [0, 0, 0], [0.52, 0.62, 0.52]), put(cone(10), t, [0, -0.66, 0], [0.09, 0.12, 0.09]), put(sph(12, 8), '#ffffff', [-0.2, 0.25, 0.4], [0.07, 0.13, 0.05], [0, 0, -0.5])), mesh(put(cyl(1, 1, 5), '#ffffff', [0, -1.02, 0], [0.014, 0.68, 0.014]), MAT.solid, false)), 0, 1.42, 0); return Object.assign(group(solid(put(box(0.5, 0.36, 0.44, 0.06), dim(t, 0.8), [0, 0.18, 0]), put(box(0.12, 0.38, 0.46, 0.02), '#fff3d2', [0, 0.19, 0]), put(ring(0.2), '#fff3d2', [0, 0.4, 0], [0.1, 0.08, 0.1])), b), { b }); },
  shut: (d) => { d.b.visible = true; d.b.scale.setScalar(1); at(d.b, 0, 1.42, 0); d.loose = false; }, step: (dt, all) => all.forEach((d, i) => { if (!d.loose) { d.b.position.x = Math.sin(w.t * 1.3 + i * 1.9) * 0.05; d.b.rotation.z = Math.sin(w.t * 1.3 + i * 1.9) * -0.05; } }),
  yes: async (d, s, i, { ball }) => { const [x, y, z] = c.spot(s, i); w.cues('hit'); d.b.visible = false; ball.visible = false; w.ring(x, y + 1.42 * s.scale, z + 0.2, '#ffffff', 1.5); w.burst(x, y + 1.42 * s.scale, z + 0.2, { n: 22, colors: GEMS, up: 3.4, wide: 4, size: 0.18, life: 0.9 }); await w.run(0.25, () => {}); },
  no: async (d, s, i, { ball, fly }) => { const [x, y, z] = c.spot(s, i); d.loose = true; w.run(1.5, (p) => { d.b.position.y = 1.42 + p * p * 7; d.b.position.x = Math.sin(p * 9) * 0.3; }).then(() => { if (d.loose) d.b.visible = false; }); await rebound(w, s, [x, y + 1.42 * s.scale, z], ball, fly); },
});
const rocks = (w, c) => toss(w, c, {
  ball: BALLS.rocks(), aim: 1.2, arc: 0.7, sec: 0.55, high: 2.02, spinning: 0,
  make: (t) => { const rock = at(group(solid(put(blob(0.6, 4, 0.2), `#${new T.Color('#8f86a8').lerp(new T.Color(t), 0.5).getHexString()}`), [[0.4, 0.25, 0.35, 0.14], [-0.35, -0.1, 0.45, 0.17], [0.1, -0.35, 0.45, 0.11]].map(([x, y, z, r]) => put(sph(12, 8), '#6d648a', [x, y, z], [r, r, r * 0.5]))), mesh(weld(spin(5, (a, i) => put(cone(5), t, [Math.cos(a) * 0.6, Math.sin(a) * 0.6, 0.16], [0.15, 0.46, 0.15], [0, 0, a - 1.571]))), MAT.lamp)), 0, 1.2, 0), gem = at(mesh(weld(put(cone(6), '#7df9ff', [0, 0.2, 0], [0.3, 0.4, 0.3]), put(cone(6), '#38c6ff', [0, -0.2, 0], [0.3, 0.4, 0.3], [Math.PI, 0, 0])), MAT.lamp), 0, 1.2, 0); return Object.assign(group(rock, gem, mesh(weld(put(cyl(1, 1, 28), t, [0, 0.03, 0], [0.55, 0.03, 0.55]), put(cyl(1, 1, 28), pale(t), [0, 0.045, 0], [0.4, 0.03, 0.4])), MAT.solid)), { rock, gem }); },
  shut: (d) => { d.rock.visible = true; d.gem.visible = false; d.rock.position.x = 0; }, step: (dt, all) => all.forEach((d, i) => { d.rock.position.y = 1.2 + Math.sin(w.t * 1.4 + i * 1.7) * 0.07; d.rock.rotation.z = Math.sin(w.t * 0.5 + i) * 0.25; d.gem.rotation.y += dt * 2; }),
  yes: async (d, s, i, { ball }) => { const [x, y, z] = c.spot(s, i); w.cues('hit'); w.quake = 0.12; ball.visible = false; d.rock.visible = false; d.gem.visible = true; w.ring(x, y + 1.2 * s.scale, z + 0.2, '#ffb52e', 1.8); w.burst(x, y + 1.2 * s.scale, z + 0.2, { n: 20, colors: ['#8f86a8', '#6d648a', '#ffb52e'], up: 3, wide: 4.4, size: 0.24, life: 0.9 }); await w.run(0.35, (p) => { d.gem.scale.setScalar(0.4 + ease(p) * 0.75); }); },
  no: async (d, s, i, { ball, fly }) => { const [x, y, z] = c.spot(s, i); w.run(0.5, (p) => { d.rock.position.x = Math.sin(p * 24) * 0.12 * (1 - p); }); await rebound(w, s, [x, y + 1.2 * s.scale, z], ball, fly); },
});

// ── Стрибаємо самі ──
const pads = (w, c) => {
  const tone = w.bg === 'space' ? '#6a4fe0' : w.bg === 'candy' ? '#ff9ccb' : '#3fa9e8', water = w.tex ? waterMaterial(tone) : new T.MeshStandardMaterial({ color: tone, roughness: 0.12, metalness: 0.05, transparent: true, opacity: 0.93 });
  const splash = (x, z, n = 16) => { w.cues('land', 'sea'); w.burst(x, 0.15, z, { n, dust: true, colors: ['#ffffff', '#a8e2ff'], up: 3.2, wide: 2, size: 0.2, life: 0.7 }); };
  return {
    high: 1.7, shelf: ['#4fb2ea', '#c9efff'], plain: true,
    dress: (g) => { const m = new T.Mesh(new T.CircleGeometry(1, 56).rotateX(-Math.PI / 2), water), rim = new T.Mesh(new T.RingGeometry(1, 1.07, 56).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ color: new T.Color(w.th.ground[2] ?? '#e9d8a8'), roughness: 1 })); m.receiveShadow = rim.receiveShadow = true; g.add(at(m, 0, 0.03, BACK), at(rim, 0, 0.025, BACK)); return (half) => { m.scale.set(half * 1.12, 1, 1.35); rim.scale.set(half * 1.12, 1, 1.35); }; },
    make: (t) => { const s = new T.Shape(); s.moveTo(0, 0); s.absarc(0, 0, 0.78, 0.28 - 1.571, TAU - 0.28 - 1.571); s.lineTo(0, 0); const disc = put(new T.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2, curveSegments: 26 }), '#4fbf5a', [0, 0.06, 0], [1, 1, 1], [-1.571, 0, Math.PI]), pad = group(solid(disc, spin(9, (a) => Math.abs(a - 1.571) > 0.4 && put(box(0.6, 0.012, 0.02, 0), '#8be08f', [Math.cos(a) * 0.38, 0.15, Math.sin(a) * 0.38], 1, [0, -a, 0])))), petals = spin(10, (a, i) => { const q = group(mesh(shade(put(sph(12, 8), i % 2 ? t : pale(t, 0.35), [0, 0.26, 0], [0.13, 0.28, 0.06]), 0.5), MAT.solid, false)); q.rotation.order = 'YXZ'; q.rotation.y = a; q.in = i % 2; return q; }), bud = at(group(petals, mesh(put(sph(12, 8), '#ffd84a', [0, 0.08, 0], 0.11), MAT.solid, false)), 0, 1.02, -0.42), stem = solid(put(cap(0.045, 0.9), '#3f9f4a', [0, 0.55, -0.42])); return Object.assign(group(pad, bud, stem), { pad, bud, petals, bloom: (k) => petals.forEach((q) => { q.rotation.x = 0.16 + k * (q.in ? 0.6 : 1.15); }) }); },
    shut: (d) => { d.bloom(0); d.pad.position.y = 0; d.pad.rotation.set(0, 0, 0); d.bud.scale.setScalar(1.15); },
    step: (dt, all) => all.forEach((d, i) => { d.pad.position.y = d.sunk ?? Math.sin(w.t * 1.5 + i * 1.3) * 0.015; }),
    stand: (s, i) => { const [x, y, z] = c.spot(s, i); return [x, y + 0.13 * s.scale, z + 0.22 * s.scale]; },
    near: async (s, i) => { const [x, y, z] = c.kit.stand(s, i), h = w.hero.position; w.pose('run'); if (Math.abs(h.x - x) > 1.4 && h.y < 0.05) await c.go(h.x + (x - h.x) * 0.6, 0, HOME, 0.12 + Math.abs(x - h.x) * 0.06); w.pose('crouch'); await w.run(0.1, () => {}); w.pose('jump'); w.cues('jump'); await c.go(x, y, z, 0.55, 1.1); w.burst(x, y + 0.1, z, { n: 6, dust: true, colors: ['#ffffff', '#a8e2ff'], up: 1.2, wide: 2, size: 0.12, life: 0.5 }); c.look(0.2); w.pose('idle'); },
    open: async (d, ok, s, i) => { const [x, y, z] = c.kit.stand(s, i); if (ok) { w.cues('door', true); await w.run(0.45, (p) => { d.bloom(ease(p)); d.bud.scale.setScalar(1.15 + ease(p) * 0.35); }); return; } w.pose('fall'); w.cues('bump'); await w.run(0.4, (p) => { d.sunk = -0.5 * ease(p) * (p > 0.2); w.hero.position.y = y - ease(p) * 1.5; }); splash(x, z); w.hero.visible = false; await w.run(0.3, () => {}); splash(x, z + 0.2, 9); w.hero.visible = true; at(w.hero, x, -0.4, z); w.pose('jump'); w.run(0.5, (p) => { d.sunk = -0.5 * (1 - p); }).then(() => { d.sunk = undefined; }); await c.go(x, 0, HOME, 0.45, 1); },
    leaving: async () => { const h = w.hero.position; w.pose('jump'); await c.go(h.x + 0.5, 0, HOME, 0.45, 0.8); },
  };
};
/** Цирк: гармата вистрілює героєм в обруч. */
const circus = (w, c) => {
  const barrel = group(shiny(put(cyl(0.9, 1, 26), '#e5383b', [0, 0.42, 0], [0.4, 1.05, 0.4]), [0.02, 0.88].map((y) => put(ring(0.12), '#ffd84a', [0, y, 0], [0.4, 0.4, 0.5], [1.571, 0, 0])), put(cyl(1, 1, 24), '#2a1a22', [0, 0.95, 0], [0.32, 0.02, 0.32]), put(star(0.2, 0.08), '#ffd84a', [0, 0.45, 0.38]))), base = solid(pair((k) => [put(cyl(1, 1, 26), '#ffd84a', [k * 0.46, 0.34, 0], [0.34, 0.1, 0.34], [0, 0, 1.571]), put(cyl(1, 1, 20), '#e5383b', [k * 0.5, 0.34, 0], [0.2, 0.1, 0.2], [0, 0, 1.571])])), gun = group(base, at(barrel, 0, 0.36, 0)); w.scene.add(gun); let set = null;
  const AIM = 1.05, load = (s) => { set = s; at(gun, c.mid(s) + s.home, 0, HOME - 0.15); gun.visible = true; barrel.rotation.set(-0.5, 0, 0); };
  return {
    high: 1.95, calm: true, set: load, gone: () => { gun.visible = false; }, homeward: 0.95,
    make: (t) => { const wheel = at(group(shiny(put(ring(0.11), t, [0, 0, 0], [0.66, 0.66, 0.8]), spin(12, (a, i) => put(sph(10, 8), i % 2 ? '#ffd84a' : '#ffffff', [Math.cos(a) * 0.66, Math.sin(a) * 0.66, 0.07], 0.07)))), 0, 1.14, 0), paper = at(mesh(shade(weld(put(cyl(1, 1, 30), '#fff6e0', [0, 0, 0], [0.6, 0.02, 0.6], [1.571, 0, 0]), put(star(0.4, 0.04), t, [0, 0, 0.02])), 0.4), MAT.solid), 0, 1.14, 0); return Object.assign(group(solid(put(cyl(0.9, 1, 28), t, [0, 0.17, 0], [0.56, 0.32, 0.46]), put(ring(0.08), '#ffd84a', [0, 0.32, 0], [0.5, 0.42, 0.6], [1.571, 0, 0]), put(cyl(1, 1, 10), '#8a94b8', [0, 0.4, 0], [0.06, 0.3, 0.06])), wheel, paper), { wheel, paper }); },
    shut: (d) => { d.paper.visible = true; d.wheel.rotation.set(0, 0, 0); d.paper.rotation.set(0, 0, 0); },
    stand: (s, i) => { const [x, y, z] = c.spot(s, i); return [x + 0.62 * s.scale, y, z + 0.75 * s.scale]; },
    near: async (s, i) => { const [x, y, z] = c.spot(s, i), g = gun.position; if (w.wait) return; w.pose('run'); await c.go(g.x + 0.75, 0, HOME + 0.2, 0.3, w.hero.position.y > 0.1 ? 0.6 : 0); const a = Math.atan2(x - g.x, g.z - z); w.run(0.3, (p) => { barrel.rotation.set(-0.5, 0, -ease(p) * a * 0.75); }); w.pose('jump'); w.cues('jump'); await c.go(g.x, 0.9, g.z, 0.36, 0.9); w.hero.visible = false; },
    open: async (d, ok, s, i) => {
      const [x, y, z] = c.spot(s, i), g = gun.position, S = s.scale, h = w.hero; w.quake = 0.14; w.cues('boost'); w.burst(g.x, 1.3, g.z, { n: 16, dust: true, colors: ['#ffffff', '#ffd84a'], up: 2.6, wide: 2.4, size: 0.26, life: 0.7 }); h.visible = true; w.pose('jump'); c.look(Math.PI); w.run(0.3, (p) => { barrel.position.y = 0.36 - Math.sin(p * Math.PI) * 0.16; });
      const y1 = y + (1.14 - 0.75) * S; await w.run(0.5, (p) => { at(h, lerp(g.x, x, p), lerp(0.9, y1, p) + 4 * p * (1 - p) * 0.9, lerp(g.z, z + 0.15, p)); h.rotation.x = -p * TAU; }); h.rotation.x = 0;
      if (ok) { d.paper.visible = false; w.cues('hit'); w.burst(x, y + 1.14 * S, z + 0.1, { n: 16, colors: ['#fff6e0', '#ffd84a', '#ffffff'], up: 2.4, wide: 3.4, size: 0.2, life: 0.8 }); w.run(0.9, (p) => { d.wheel.rotation.z = p * 7; }); const b = c.kit.stand(s, i); await w.run(0.2, (p) => { h.position.z = lerp(z + 0.15, z - 0.5, p); }); c.look(0.2); await c.go(b[0], b[1], b[2], 0.45, 0.9); return; }
      w.cues('bump'); w.pose('fall'); c.look(0.3); w.run(0.7, (p) => { d.paper.rotation.x = d.wheel.rotation.x = Math.sin(p * 20) * 0.3 * (1 - p); }); await w.run(0.4, (p) => { at(h, lerp(x, x + 0.7, p), lerp(y1, 0, p * p) + Math.sin(p * Math.PI) * 0.4, lerp(z + 0.2, HOME, p)); });
    },
  };
};
/** Траса: машинка звертає на свою смугу й проїжджає під шлагбаумом. */
const road = (w, c) => ({
  high: 1.95, inside: true, ride: true,
  make: (t) => {
    const flags = Array.from({ length: 10 }, (_, i) => [0, 1].map((j) => put(box(0.14, 0.13, 0.05, 0), (i + j) % 2 ? '#ffffff' : '#232a45', [-0.63 + i * 0.14, 1.52 + j * 0.13, 0.06]))), bar = at(group(solid(Array.from({ length: 7 }, (_, i) => put(box(0.2, 0.12, 0.08, 0.02), i % 2 ? '#ffffff' : '#f0475a', [0.12 + i * 0.19, 0, 0])))), -0.68, 0.62, 0.18), light = mesh(weld([0.42, 0.68, 0.94].map((y, i) => put(sph(10, 8), ['#22a65b', '#6b7391', '#6b7391'][i], [0.74, y, 0.16], 0.07))), MAT.solid, false);
    const lane = at(mesh(weld(put(box(1.5, 0.04, 3.4, 0.01), '#56628a', [0, 0, 0]), pair((k) => Array.from({ length: 9 }, (_, i) => put(box(0.1, 0.05, 0.38, 0.01), i % 2 ? '#ffffff' : t, [k * 0.74, 0.004, -1.5 + i * 0.375]))), [0, 1, 2].map((i) => put(box(0.07, 0.045, 0.45, 0.01), '#ffffff', [0, 0.002, 1.1 - i * 0.9]))), MAT.solid), 0, 0.012, 1);
    return Object.assign(group(solid(pair((k) => put(cyl(1, 1, 14), t, [k * 0.76, 0.9, 0], [0.075, 1.8, 0.075])), put(box(1.62, 0.36, 0.08, 0.03), t, [0, 1.58, 0]), flags), bar, light, lane), { bar, lane });
  },
  shut: (d) => { d.bar.rotation.z = 0; d.lane.visible = d.position.y < 0.05; },
  stand: (s, i) => { const [x, y, z] = c.spot(s, i); return [x, y + 0.04, z + 1.35 * s.scale]; },
  open: async (d, ok, s, i) => { const h = w.hero.position, z = h.z; if (ok) { w.cues('boost'); await w.run(0.35, (p) => { d.bar.rotation.z = 1.35 * ease(p); }); return; } w.cues('bump'); w.quake = 0.12; await w.run(0.2, (p) => { h.z = z - 0.5 * p; }); w.burst(h.x, h.y + 0.7, h.z - 0.6, { n: 9, colors: ['#ffffff', '#ffd84a'], wide: 2, up: 2.4, size: 0.14, life: 0.6 }); w.run(0.6, (p) => { d.bar.rotation.z = Math.sin(p * 22) * 0.08 * (1 - p); }); await w.run(0.3, (p) => { h.z = lerp(z - 0.5, z + 0.35, ease(p)); }); },
});

/** Кошики для групування: зупинка одна на всю вправу, герой щоразу відносить картку. */
const baskets = (w, c) => {
  const card = shiny(put(box(0.5, 0.36, 0.07, 0.04), '#ffffff'), put(box(0.36, 0.05, 0.02, 0.01), '#2447d8', [0, 0.06, 0.04]), put(box(0.24, 0.05, 0.02, 0.01), '#9fb2e8', [-0.06, -0.05, 0.04])); card.visible = false; w.scene.add(card);
  const hand = () => { const p = w.hero.position; at(card, p.x + 0.1, p.y + 1.02, p.z + (Math.abs((w.turn ?? 0)) > 2 ? -0.4 : 0.4)); }; let held = false;
  const fly = (x, y, z, up = 0.9, sec = 0.4) => { const a = card.position.clone(); held = false; return w.run(sec, (p) => { at(card, lerp(a.x, x, p), lerp(a.y, y, p) + 4 * p * (1 - p) * up, lerp(a.z, z, p)); card.rotation.set(0, p * TAU, 0); }); };
  const into = (d, s, i) => { const [x, y, z] = c.spot(s, i); return fly(x, y + 0.6 * s.scale, z).then(() => { card.visible = false; d.pile[Math.min(d.pile.length - 1, d.full++)].visible = true; w.cues('hit'); w.run(0.3, (p) => { d.scale.y = s.scale * (1 + Math.sin(p * Math.PI) * 0.1); }); }); };
  return {
    high: 1.3, calm: true,
    make: (t) => { const pile = [[-0.3, 0.72, 0.1, 0.3], [0.28, 0.76, 0.06, -0.25], [0, 0.86, -0.08, 0.05], [-0.2, 0.95, -0.02, -0.4], [0.2, 0.98, 0, 0.35]].map(([x, y, z, r]) => { const m = shiny(put(box(0.46, 0.34, 0.06, 0.03), '#fffdf4'), put(box(0.32, 0.05, 0.02, 0.01), t, [0, 0.05, 0.035]), put(box(0.2, 0.05, 0.02, 0.01), pale(t), [-0.05, -0.05, 0.035])); at(m, x, y, z); m.rotation.set(-0.25, 0, r); m.visible = false; return m; });
      return Object.assign(group(solid(put(lathe([[0, 0.02], [0.56, 0.02], [0.72, 0.66], [0.66, 0.66], [0.52, 0.1], [0, 0.1]], 30), '#d9a45c'), [0.14, 0.3, 0.46].map((y, j) => spin(20, (a, i) => put(box(0.17, 0.12, 0.05, 0.02), (i + j) % 2 ? '#e8bb76' : '#bf8a44', [Math.cos(a) * (0.585 + y * 0.24), y, Math.sin(a) * (0.585 + y * 0.24)], 1, [0, -a + 1.571, 0]))), put(ring(0.09), t, [0, 0.66, 0], [0.7, 0.7, 0.8], [1.571, 0, 0])), pile), { pile, full: 0 }); },
    shut: () => {}, step: () => { if (held) hand(); },
    near: async (s, i) => { const [x, y] = c.spot(s, i); card.visible = true; card.rotation.set(0, 0, 0); held = true; w.pose('run'); await c.go(x - 0.1, 0, HOME, 0.15 + Math.abs(x - w.hero.position.x) * 0.11); c.look(Math.PI); w.pose('idle'); },
    open: async (d, ok, s, i) => { if (ok) { w.pose('throw'); await into(d, s, i); return; } const [x, y, z] = c.spot(s, i); w.pose('throw'); await fly(x, y + 0.7 * s.scale, z); w.cues('bump'); w.pose('fall'); w.quake = 0.07; await fly(x + 0.2, 1.1, HOME + 0.1, 0.6, 0.35); held = true; },
    rest: () => { card.visible = held = false; },
  };
};

export const KITS = { gates, doors: (w) => { const who = friends(w, 0.72), k = gates(w), open = k.open, shut = k.shut; return { ...k, hide: who.hide, step: who.tick, shut: (d) => { shut(d); who.hide(); }, open: async (d, ok, s) => { await open(d, ok); if (ok) await who.show(d, s, 0.12, 0.12, 0.02); } }; }, chest, eggs, moles, claw, goal, hoops, bowling, balloons, rocks, pads, circus, road, baskets };
