// Відповіді всередині світу: на кожній зупинці стоять двері, над ними таблички з варіантами, а герой біжить до обраних.
import { T, TAU, put, weld, shade, sph, cyl, box, star, mesh, group, at, MAT, lerp, clamp, ease, clockU } from './kit.js';
import { blueprint } from './themes.js';

/** Відстань між зупинками. Сусідні двері в кадр не потрапляють навіть на широкому екрані. */
export const GAP = 13.5;
const TONES = ['#2f7ff0', '#e67a14', '#22a65b', '#e0509b'], HIGH = 2.12, WIDE = 1.5, BACK = -0.9, HOME = 1.05;
const SOIL = { sea: '#e9c98f', space: '#7a5fd0', winter: '#dfeaf8', candy: '#ffc4dc', desert: '#eec27e', city: '#7c86a8', rainbow: '#ffe3f3', autumn: '#d9953f' };

/** Скільки місця над дверима потрібно табличці, пікселів. */
export const signRoom = ({ pic, chars }, slot) => (pic ? 78 : 30 + 20 * Math.min(3, Math.ceil((chars * 8) / Math.max(40, slot - 62))));
/** Двері в один ряд чи у два: на телефоні чотири довгі слова поруч не прочитати. */
export const rowsFor = ({ n, pic, chars }, w) => (n < 3 || Math.min(w, 1100) / n >= (pic ? 80 : Math.min(150, 46 + chars * 9)) ? 1 : 2);

const frame = (c) => {
  const stones = Array.from({ length: 9 }, (_, i) => { const a = Math.PI * (i / 8); return put(box(0.3, 0.24, 0.42, 0.07), i % 2 ? '#e9dfd0' : '#d3c5b2', [Math.cos(a) * 0.68, 1.28 + Math.sin(a) * 0.68, 0], 1, [0, 0, a]); });
  return shade(weld(stones, [-1, 1].map((k) => [0, 1, 2, 3].map((i) => put(box(0.27, 0.33, 0.42, 0.07), (i + (k > 0)) % 2 ? '#e9dfd0' : '#d3c5b2', [k * 0.68, 0.17 + i * 0.32, 0]))), put(box(1.75, 0.12, 0.62, 0.04), '#c4b49f', [0, 0.05, 0.08]), put(star(0.17, 0.1), c, [0, 1.98, 0.24])), 0.7);
};
/** Стулка: дошки, залізні смуги й кругла ручка. Вісь лівого краю — петлі. */
const leaf = (c) => {
  const dark = new T.Color(c).multiplyScalar(0.66), s = new T.Shape(); s.moveTo(0, 0); s.lineTo(1.1, 0); s.lineTo(1.1, 1.22); s.absarc(0.55, 1.22, 0.55, 0, Math.PI); s.lineTo(0, 0);
  const g = new T.ExtrudeGeometry(s, { depth: 0.09, bevelEnabled: false, curveSegments: 18 });
  return shade(weld(put(g, c, [0, 0.08, -0.045]), [0.28, 0.55, 0.82].map((x) => put(box(0.022, 1.5, 0.12, 0.006), `#${dark.getHexString()}`, [x, 0.84, 0])), [0.42, 1.12].map((y) => put(box(1.0, 0.09, 0.13, 0.02), '#4b4f66', [0.53, y, 0])), put(sph(16, 12), '#ffd34a', [0.94, 0.78, 0.09], 0.075)), 0.5);
};
const bricks = () => shade(weld(put(box(1.16, 1.86, 0.08, 0.01), '#8d5a45', [0, 0.95, -0.1]), Array.from({ length: 7 }, (_, r) => [-1, 0, 1].map((k) => { const x = k * 0.37 + (r % 2 ? 0.18 : 0); return Math.abs(x) < 0.5 && put(box(0.34, 0.2, 0.1, 0.03), (r + k) % 2 ? '#c97a58' : '#b96a4a', [x, 0.18 + r * 0.24, -0.06]); })), [-1, 1].map((k) => put(sph(10, 8), '#ffffff', [k * 0.15, 1.12, 0.02], [0.09, 0.11, 0.05])), [-1, 1].map((k) => put(sph(8, 6), '#1b2140', [k * 0.14, 1.1, 0.065], [0.04, 0.055, 0.03]))), 0.6);
const glow = () => {
  const s = new T.Shape(); s.moveTo(-0.55, 0); s.lineTo(0.55, 0); s.lineTo(0.55, 1.22); s.absarc(0, 1.22, 0.55, 0, Math.PI); s.lineTo(-0.55, 0);
  const m = new T.Mesh(new T.ExtrudeGeometry(s, { depth: 0.01, bevelEnabled: false, curveSegments: 18 }), new T.ShaderMaterial({ uniforms: { time: clockU }, vertexShader: 'varying vec2 u;void main(){u=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform float time;varying vec2 u;void main(){vec2 p=u-vec2(0.,.95);float r=length(p),a=atan(p.y,p.x);float w=.5+.5*sin(a*3.+r*9.-time*5.);vec3 c=mix(vec3(1.,.98,.82),vec3(1.,.74,.25),smoothstep(0.,1.05,r));c+=w*.16*(1.-r);gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}' }));
  m.position.set(0, 0.08, -0.16); m.visible = false; return m;
};

export function gates() {
  const h = this.hero, spec = this.gate ?? { n: 3, pic: false, chars: 10 }, th = this.th, G = TONES.map(frame), L = TONES.map(leaf), B = bricks();
  const terrace = () => shade(weld(put(box(9, 1, 1.9, 0.16), SOIL[this.bg] ?? '#b98a58', [0, -0.52, 0]), put(box(9.06, 0.16, 1.98, 0.07), th.ground[1], [0, -0.06, 0]), Array.from({ length: 14 }, (_, i) => put(sph(10, 7), i % 2 ? th.ground[0] : th.ground[1], [-4.4 + i * 0.68, -0.1, 0.95], [0.3, 0.13, 0.12]))), 0.6);
  // Двох наборів дверей досить: поки герой біжить, попередні вже за кадром.
  const sets = [0, 1].map(() => {
    const g = new T.Group(), shelf = mesh(terrace(), MAT.solid), doors = TONES.map((c, i) => { const hinge = at(group(mesh(L[i], MAT.solid)), -0.55, 0, 0.02), wall = mesh(B, MAT.solid, false), light = glow(), d = group(mesh(G[i], MAT.solid), hinge, wall, light); d.hinge = hinge; d.wall = wall; d.light = light; g.add(d); return d; });
    g.add(shelf); g.visible = false; this.scene.add(g); return { g, doors, shelf, k: -1, n: 0 };
  });
  const goal = mesh(weld(shade(weld(blueprint(th.build)), 0.8), []), MAT.solid); this.scene.add(at(goal, this.L + 1.5, 0, -2.2)); goal.scale.setScalar(1.08);
  const chest = mesh(shade(weld(put(box(0.8, 0.44, 0.52, 0.07), '#a8652f', [0, 0.22, 0]), put(cyl(1, 1, 16), '#c98042', [0, 0.44, 0], [0.26, 0.8, 0.26], [0, 0, 1.57]), put(box(0.15, 0.2, 0.08, 0.02), '#ffd84a', [0, 0.4, 0.28])), 0.5), MAT.solid); this.scene.add(at(chest, this.L - 0.9, 0, 0));
  const setOf = (k) => sets.find((s) => s.k === k), v = new T.Vector3();
  const put2 = (s) => {
    const two = this.rows === 2 && s.n > 2, front = two ? Math.ceil(s.n / 2) : s.n, half = Math.min(this.W * 0.96, this.wide ? s.n * 2.3 : two ? 6 : s.n === 2 ? 3 : 4.9), scale = clamp(((half * 2) / Math.max(front, 2)) / WIDE / 1.12, 0.5, two ? 1 : 1.14);
    s.scale = scale; this.slot = (half * 2) / front; s.g.position.set(s.k * GAP, 0, 0); s.shelf.visible = two; const up = this.up; s.shelf.position.set(0, up, BACK - 1.75); s.shelf.scale.set(Math.min(1, (half * 1.6 + 0.6) / 9), up / 1.02, 1);
    s.doors.forEach((d, i) => { d.visible = i < s.n; const back = two && i >= front, c = back ? s.n - front : front, j = back ? i - front : i; d.position.set(((j + 0.5) / c - 0.5) * half * 2, back ? up : 0, back ? BACK - 1.5 : BACK); d.scale.setScalar(scale); });
    s.home = s.n > 1 ? (s.doors[0].position.x + s.doors[1].position.x) / 2 : 0;
  };
  const shut = (s) => { s.doors.forEach((d) => { d.hinge.rotation.y = 0; d.light.visible = false; }); };
  /** Нове запитання: стільки дверей, скільки варіантів. «Далі» можуть натиснути, поки герой ще біжить: тоді він спершу добіжить, а потім піде далі. */
  this.station = (k, n) => { let s = setOf(k); if (!s) { s = sets.reduce((a, b) => (a.k < b.k ? a : b)); s.k = k; } s.n = n; s.g.visible = true; s.g.scale.y = this.wide && (this.wait || this.busy) ? 0.001 : 1; shut(s); put2(s); if (this.wait || (this.busy && k > here)) this.act(async () => { const w = this.wait; this.wait = null; if (w) await leave(w); s.g.scale.y = 1; }); else if (!this.busy && h) h.position.set(k * GAP + s.home, 0, HOME); };
  /** Де на екрані верхівки дверей: туди стають таблички. */
  this.signs = (k) => { const s = setOf(k); if (!s) return []; return s.doors.slice(0, s.n).map((d) => { v.set(s.g.position.x + d.position.x, d.position.y + HIGH * s.scale + 0.06, d.position.z).project(this.cam); return [(v.x + 1) / 2, (1 - v.y) / 2]; }); };
  /** Скільки світу має вміститися в смузі під завданням. */
  // Телефон набік: смуга низька й довга, тож двері стоять в один ряд на всю ширину.
  this.need = (w, band) => { this.wide = w > 560 && band < 215; if (this.wide) { this.rows = 1; this.up = 0; return Math.max((HIGH * 1.08 + 0.55) / (1 - 46 / band), (18.8 * band) / w); } const r = this.rows = rowsFor(spec, w), slot = Math.min(w, 1100) / (r === 2 ? 2 : spec.n), room = signRoom(spec, slot) + 12, S = r === 2 ? 0.98 : 1.08, tall = HIGH * S + 0.55; const u = r === 2 ? (tall * 2 - 0.3) / Math.max(0.42, 1 - (2 * room) / band) : tall / Math.max(0.45, 1 - room / band); this.up = r === 2 ? HIGH * S + 0.1 + (room * u) / band : 0; return u; };
  this.layout = () => { for (const s of sets) if (s.k >= 0) put2(s); if (this.busy) return; for (const s of sets) if (s.k < here) s.g.visible = false; const s = setOf(here), d = this.wait && s?.doors[this.wait.i]; this.x = here * GAP; if (h) h.position.set(this.x + (d ? d.position.x : s?.home ?? 0), d ? d.position.y : 0, d ? d.position.z + 0.95 * s.scale : HOME); };
  this.scenery = true;

  let here = 0; this.wait = null;
  const turnTo = (x, z) => this.face(Math.atan2(x - h.position.x, z - h.position.z));
  const go = async (x, y, z, sec, up = 0) => { const a = h.position.clone(); if (Math.hypot(x - a.x, z - a.z) < 0.05) return; turnTo(x, z); let puff = 0; await this.run(sec, (p, dt) => { const e = ease(p); h.position.set(lerp(a.x, x, e), lerp(a.y, y, e) + 4 * p * (1 - p) * up, lerp(a.z, z, e)); if (!up && (puff += dt) > 0.13) { puff = 0; this.dust(h.position.x, h.position.z); } }); };
  /** Підбігає до дверей; на другий ярус застрибує. */
  const near = async (s, i) => { const d = s.doors[i], x = s.g.position.x + d.position.x, y = d.position.y, z = d.position.z + 0.95 * s.scale, far = Math.hypot(x - h.position.x, z - h.position.z); this.pose('run'); if (y > h.position.y + 0.1) { await go(x, h.position.y, BACK + 1.9, 0.12 + Math.abs(x - h.position.x) * 0.11); this.pose('jump'); this.cues('jump'); await go(x, y, z, 0.62, 1.1); } else if (y < h.position.y - 0.1) { this.pose('jump'); await go(x, y, z, 0.6, 0.8); } else await go(x, y, z, 0.16 + far * 0.13); this.face(Math.PI); };
  const open = async (d, ok) => { d.light.visible = ok; d.wall.visible = !ok; this.cues('door', ok); await this.run(0.32, (p) => { d.hinge.rotation.y = -1.85 * ease(p); }); };
  const gone = (on) => { h.visible = !on; if (this.pal) this.pal.visible = !on; };
  /** Двері відчинено: герой радіє на порозі й чекає, доки дитина прочитає пояснення. */
  const greet = async (s, i, prize) => {
    const d = s.doors[i], x = s.g.position.x + d.position.x, y = d.position.y; await open(d, true); this.wait = { s, i };
    if (prize) { this.pose('cheer'); this.face(0.2); for (let c = 0; c < 3; c++) { this.cues('coin', c + Math.min(5, this.streak)); this.burst(x, y + 1.2 * s.scale, d.position.z + 0.3, { n: 7, colors: ['#ffd84a', '#fff3a8', '#ffb52e'], up: 3.6, wide: 2.6, size: 0.2, life: 0.8 }); await this.run(0.13, () => {}); } await this.run(0.35, () => {}); }
    this.pose('idle'); this.face(0.3);
  };
  const enter = async (s, i) => {
    const d = s.doors[i], x = s.g.position.x + d.position.x, y = d.position.y; this.pose('run'); await go(x, y, d.position.z - 0.1, 0.26); gone(true); this.ring(x, y + 0.95 * s.scale, d.position.z + 0.2, '#fff3b0', 1.9 * s.scale);
  };
  /** Камера переїжджає далі, а герой наздоганяє її зліва. */
  const leave = async ({ s: old, i }) => {
    if (i >= 0) await enter(old, i); else { this.pose('run'); await go(this.x + this.W + 1.4, 0, HOME, 0.8); }
    const n = ++here, a = this.x, b = n * GAP, s = setOf(n), to = b + (n >= this.total ? -0.2 : s?.home ?? 0), from = a - this.W - 1.6; h.position.set(from, 0, HOME); this.trail = []; this.gap = 0; this.pose('run'); this.face(1.35); gone(false); let puff = 0;
    // Коли двері стоять широко, наступні не вміщаються поруч із попередніми: ті ховаються в землю, а нові виростають.
    const wide = this.wide; await this.run(1.25, (p, dt) => { if (wide) { if (old.k < n) old.g.scale.y = Math.max(0.001, 1 - p * 4); if (s) s.g.scale.y = Math.max(0.001, ease(clamp((p - 0.3) * 2.4))); } this.x = this.camX = lerp(a, b, ease(clamp(p * 1.15))); h.position.x = lerp(from, to, 1 - (1 - p) ** 1.5); if ((puff += dt) > 0.13) { puff = 0; this.dust(h.position.x - 0.3, HOME); } });
    if (old.k < n) old.g.visible = false; if (s) s.g.scale.y = 1; this.x = b; this.pose('idle'); this.face(0.3);
  };
  this.skip = (ok, n) => { here = n + 1; this.x = (n + 1) * GAP; h?.position.set(this.x, 0, HOME); };
  this.pickDoor = (i) => { const n = this.n, s = setOf(n); this.at = i; return this.act(async () => { if (h && s?.doors[i]) await near(s, i); }); };
  this.giveUp = () => this.act(async () => { const s = setOf(this.n); this.at = undefined; if (!h || !s) return; this.pose('run'); await go(s.g.position.x + s.home, 0, HOME, 0.5, h.position.y > 0.1 ? 0.6 : 0); this.pose('idle'); this.face(0.3); });
  this.play = async (ok, n, right = -1) => {
    const s = setOf(n), i = this.at ?? -1; this.at = undefined; if (!h || !s) { here = n + 1; this.x = here * GAP; return; }
    if (ok && i >= 0) await greet(s, i, true);
    else {
      if (i >= 0) {
        const d = s.doors[i], z = h.position.z; await open(d, false); this.pose('fall'); this.quake = 0.12; this.cues('bump'); this.burst(h.position.x, h.position.y + 1, h.position.z, { n: 8, colors: ['#ffffff', '#ffd84a'], wide: 2, up: 2.4, size: 0.14, life: 0.6 });
        await this.run(0.4, (p) => { h.position.z = z + 0.35 * ease(p); h.position.y = d.position.y + 4 * p * (1 - p) * 0.3; }); this.pose('dizzy'); this.face(0.4); await this.run(0.6, () => {});
      }
      // Правильні двері відчиняються самі. Якщо вчитель приховав відповіді, герой просто біжить далі стежкою.
      if (right >= 0 && right < s.n) { await near(s, right); await greet(s, right, false); } else { this.pose('run'); await go(s.g.position.x + s.home, 0, HOME, 0.5, h.position.y > 0.1 ? 0.5 : 0); this.pose('idle'); this.face(0.3); this.wait = { s, i: -1 }; }
    }
    if (n === this.total - 1) { const w = this.wait; this.wait = null; await leave(w); this.pose('cheer'); await this.end(); }
  };
  this.end = async () => { this.cues('win'); this.burst(this.L - 0.9, 0.7, 0.2, { n: 20, colors: ['#ffd84a', '#fff3a8'], up: 5, wide: 2.4, size: 0.2, life: 1.1 }); };
}
