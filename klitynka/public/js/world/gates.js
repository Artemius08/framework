// Відповіді всередині світу: на кожній зупинці стоять двері чи інші цілі, над ними таблички з варіантами, а герой дістається до обраної.
import { T, put, weld, shade, sph, cyl, box, mesh, at, MAT, lerp, clamp, ease } from './kit.js';
import { KITS, TONES, BACK, HOME } from './targets.js';
import { blueprint } from './themes.js';

/** Відстань між зупинками. Сусідні двері в кадр не потрапляють навіть на широкому екрані. */
export const GAP = 13.5;
const WIDE = 1.5;
const SOIL = { sea: '#e9c98f', space: '#7a5fd0', winter: '#dfeaf8', candy: '#ffc4dc', desert: '#eec27e', city: '#7c86a8', rainbow: '#ffe3f3', autumn: '#d9953f' };

/** Скільки місця над дверима потрібно табличці, пікселів. */
export const signRoom = ({ pic, chars }, slot) => (pic ? 78 : 30 + 20 * Math.min(3, Math.ceil((chars * 8) / Math.max(40, slot - 62))));
/** Двері в один ряд чи у два: на телефоні чотири довгі слова поруч не прочитати. */
export const rowsFor = ({ n, pic, chars }, w) => (n < 3 || Math.min(w, 1100) / n >= Math.max(126, pic ? 0 : Math.min(150, 46 + chars * 9)) ? 1 : 2);

export function gates() {
  const h = this.hero, spec = this.gate ?? { n: 3, pic: false, chars: 10 }, th = this.th, stay = !!spec.stay; this.kind = h?.hero?.kind ?? h?.kind;
  const spot = (s, i) => { const d = s.doors[i]; return [s.g.position.x + d.position.x, d.position.y, d.position.z]; }, frontOf = (s) => (this.rows === 2 && s.n > 2 ? Math.ceil(s.n / 2) : s.n);
  const hand = { spot, front: frontOf, mid: (s) => s.g.position.x, go: (...a) => go(...a), look: (k) => look(k), kit: null }, kit = hand.kit = (KITS[spec.mode] ?? KITS.gates)(this, hand), HIGH = kit.high, all = () => sets.flatMap((s) => (s.k >= 0 ? s.doors : []));
  this.step = (dt) => { kit.step?.(dt, all()); if (kit.ride && h) { h.rotation.y = lerp(h.rotation.y, this.yaw ?? 0, 1 - Math.exp(-dt * 9)); } };
  const terrace = () => shade(weld(put(box(9, 1, 1.9, 0.16), kit.shelf?.[0] ?? SOIL[this.bg] ?? '#b98a58', [0, -0.52, 0]), put(box(9.06, 0.16, 1.98, 0.07), kit.shelf?.[1] ?? th.ground[1], [0, -0.06, 0]), Array.from({ length: 14 }, (_, i) => put(sph(10, 7), kit.shelf?.[1] ?? (i % 2 ? th.ground[0] : th.ground[1]), [-4.4 + i * 0.68, -0.1, 0.95], [0.3, 0.13, 0.12]))), 0.6);
  // Двох наборів дверей досить: поки герой біжить, попередні вже за кадром.
  const sets = [0, 1].map(() => {
    const g = new T.Group(), shelf = mesh(terrace(), MAT.solid), doors = TONES.map((c, i) => { const d = kit.make(c, i); g.add(d); return d; }), dress = kit.dress?.(g);
    g.add(shelf); g.visible = false; this.scene.add(g); return { g, doors, shelf, dress, k: -1, n: 0 };
  });
  const goal = mesh(weld(shade(weld(blueprint(th.build)), 0.8), []), MAT.solid); this.scene.add(at(goal, this.L + 1.5, 0, -2.2)); goal.scale.setScalar(1.08);
  const chest = mesh(shade(weld(put(box(0.8, 0.44, 0.52, 0.07), '#a8652f', [0, 0.22, 0]), put(cyl(1, 1, 16), '#c98042', [0, 0.44, 0], [0.26, 0.8, 0.26], [0, 0, 1.57]), put(box(0.15, 0.2, 0.08, 0.02), '#ffd84a', [0, 0.4, 0.28])), 0.5), MAT.solid); this.scene.add(at(chest, this.L - 0.9, 0, 0));
  const setOf = (k) => sets.find((s) => s.k === k), v = new T.Vector3();
  const put2 = (s) => {
    const two = this.rows === 2 && s.n > 2, front = two ? Math.ceil(s.n / 2) : s.n, half = Math.min(this.W * 0.96, this.wide ? s.n * 2.3 : two ? 6 : s.n === 2 ? 3 : 4.9), scale = clamp(((half * 2) / Math.max(front, 2)) / WIDE / 1.12, 0.5, two ? 1 : 1.14);
    s.scale = scale; s.dress?.(half); this.slot = (half * 2) / front; s.g.position.set(s.k * GAP, 0, 0); s.shelf.visible = two; const up = this.up; s.shelf.position.set(0, up, BACK - 1.75); s.shelf.scale.set(Math.min(1, (half * 1.6 + 0.6) / 9), up / 1.02, 1);
    s.doors.forEach((d, i) => { d.visible = i < s.n; const back = two && i >= front, c = back ? s.n - front : front, j = back ? i - front : i; d.position.set(((j + 0.5) / c - 0.5) * half * 2, back ? up : 0, back ? BACK - 1.5 : BACK); d.scale.setScalar(scale); });
    s.home = s.n > 1 ? (s.doors[0].position.x + s.doors[1].position.x) / 2 : 0;
    // Коли цілей дві, посередині стоїть воротар, тож герой чекає збоку.
    if (spec.mode === 'goal' && s.n === 2) s.home = -half * 0.86;
  };
  const shut = (s) => { s.doors.forEach((d) => kit.shut(d)); };
  /** Нове запитання: стільки дверей, скільки варіантів. «Далі» можуть натиснути, поки герой ще біжить: тоді він спершу добіжить, а потім піде далі. */
  this.station = (k, n) => { let s = setOf(k); if (!s) { s = sets.reduce((a, b) => (a.k < b.k ? a : b)); s.k = k; } if (stay && s.n) return; s.n = n; s.g.visible = true; s.g.scale.y = this.wide && (this.wait || this.busy) ? 0.001 : 1; put2(s); shut(s); if (!this.wait && !this.busy) kit.set?.(s); if (this.wait || (this.busy && k > here)) this.act(async () => { const w = this.wait; this.wait = null; if (w) await leave(w); s.g.scale.y = 1; }); else if (!this.busy && h) h.position.set(k * GAP + s.home + (kit.homeward ?? 0), 0, HOME); };
  /** Де на екрані верхівки дверей: туди стають таблички. */
  this.signs = (k) => { const s = setOf(k); if (!s) return []; return s.doors.slice(0, s.n).map((d) => { v.set(s.g.position.x + d.position.x, d.position.y + HIGH * s.scale + 0.06, d.position.z).project(this.cam); return [(v.x + 1) / 2, (1 - v.y) / 2]; }); };
  /** Скільки світу має вміститися в смузі під завданням. */
  // Телефон набік: смуга низька й довга, тож двері стоять в один ряд на всю ширину.
  this.need = (w, band) => { this.wide = w > 560 && band < 215; if (this.wide) { this.rows = 1; this.up = 0; return Math.max((HIGH * 1.08 + 0.55) / (1 - 46 / band), (18.8 * band) / w); } const r = this.rows = stay && spec.n < 4 ? 1 : rowsFor(spec, w), slot = Math.min(w, 1100) / (r === 2 ? 2 : spec.n), room = signRoom(spec, slot) + 12, S = r === 2 ? 0.98 : 1.08, tall = Math.max(HIGH, r === 2 ? 1.5 : 1.95) * S + 0.55; const u = r === 2 ? (tall * 2 - 0.3) / Math.max(0.42, 1 - (2 * room) / band) : Math.max(tall / Math.max(0.45, 1 - room / band), ((spec.n * 1.9 + 0.7) * band) / w); this.up = r === 2 ? Math.max(HIGH, 1.5) * S + 0.1 + (room * u) / band : 0; return u; };
  this.layout = () => { for (const s of sets) if (s.k >= 0) put2(s); if (this.busy) return; for (const s of sets) if (s.k < here) s.g.visible = false; const s = setOf(here), at3 = this.wait && s?.doors[this.wait.i] && stand(s, this.wait.i); this.x = here * GAP; if (s && !this.wait) kit.set?.(s); if (h) h.position.set(...(at3 || [this.x + (s?.home ?? 0) + (s ? kit.homeward ?? 0 : 0), 0, HOME])); };
  this.scenery = true;

  let here = 0; this.wait = null;
  /** Куди дивиться герой: 0 — до нас, π — у світ. Машинка повертається всім корпусом. */
  const look = (k) => { this.yaw = k - Math.PI / 2; this.face(k); }, home = (s) => s.g.position.x + s.home + (kit.homeward ?? 0);
  const go = async (x, y, z, sec, up = 0) => { const a = h.position.clone(); if (Math.hypot(x - a.x, z - a.z) < 0.05 && Math.abs(y - a.y) < 0.05) return; look(Math.atan2(x - a.x, z - a.z)); if (kit.ride) h.speed = 7; let puff = 0; await this.run(sec, (p, dt) => { const e = ease(p); h.position.set(lerp(a.x, x, e), lerp(a.y, y, e) + 4 * p * (1 - p) * up, lerp(a.z, z, e)); if (!up && (puff += dt) > 0.13) { puff = 0; this.dust(h.position.x, h.position.z); } }); if (kit.ride) h.speed = 0; };
  const stand = kit.stand ?? ((s, i) => { const [x, y, z] = spot(s, i); return [x, y, z + 0.95 * s.scale]; });
  /** Підбігає до цілі; на другий ярус застрибує. */
  const near = kit.near ?? (async (s, i) => { const [x, y, z] = stand(s, i), far = Math.hypot(x - h.position.x, z - h.position.z); this.pose('run'); if (y > h.position.y + 0.1) { await go(x, h.position.y, BACK + 1.9, 0.12 + Math.abs(x - h.position.x) * 0.11); this.pose('jump'); this.cues('jump'); await go(x, y, z, 0.62, 1.1); } else if (y < h.position.y - 0.1) { this.pose('jump'); await go(x, y, z, 0.6, 0.8); } else await go(x, y, z, 0.16 + far * 0.13); look(Math.PI); });
  const gone = (on) => { h.visible = !on; if (this.pal) this.pal.visible = !on; };
  /** Правильна відповідь: герой радіє й чекає, доки дитина прочитає пояснення. */
  const greet = async (s, i, prize) => {
    const [x, y, z] = spot(s, i); await kit.open(s.doors[i], true, s, i); this.wait = { s, i };
    if (prize) { this.pose('cheer'); look(0.2); for (let c = 0; c < 3; c++) { this.cues('coin', c + Math.min(5, this.streak)); this.burst(x, y + 1.2 * s.scale, z + 0.3, { n: 7, colors: ['#ffd84a', '#fff3a8', '#ffb52e'], up: 3.6, wide: 2.6, size: 0.2, life: 0.8 }); await this.run(0.13, () => {}); } await this.run(0.35, () => {}); }
    this.pose('idle'); look(kit.ride ? Math.PI : 0.3);
  };
  /** У двері й під шлагбаум герой заходить, від решти цілей біжить далі стежкою. */
  const enter = async (s, i) => {
    kit.rest?.(); await kit.leaving?.(); this.pose('run');
    if (!kit.inside) { if (h.position.y > 0.1) { this.pose('jump'); await go(h.position.x + 0.5, 0, HOME, 0.45, 0.6); this.pose('run'); } await go(this.x + this.W + 1.4, 0, HOME, 0.25 + Math.max(0, this.x + this.W - h.position.x) * 0.09); return; }
    const [x, y, z] = spot(s, i); await go(x, y, z - 0.1, 0.26); gone(true); this.ring(x, y + 0.95 * s.scale, z + 0.2, '#fff3b0', 1.9 * s.scale);
  };
  /** Камера переїжджає далі, а герой наздоганяє її зліва. */
  const leave = async ({ s: old, i }) => {
    if (i >= 0) await enter(old, i); else { kit.rest?.(); this.pose('run'); await go(this.x + this.W + 1.4, 0, HOME, 0.8); }
    kit.hide?.(); const n = ++here, a = this.x, b = n * GAP, s = setOf(n), last = !s || s === old, to = b + (last ? -0.2 : s.home + (kit.homeward ?? 0)), from = a - this.W - 1.6; h.position.set(from, 0, HOME); this.trail = []; this.gap = 0; this.pose('run'); look(Math.PI / 2 - 0.2); if (kit.ride) h.speed = 7; gone(false); let puff = 0, set = false;
    // Коли цілі стоять широко, наступні не вміщаються поруч із попередніми: ті ховаються в землю, а нові виростають.
    const wide = this.wide; await this.run(1.25, (p, dt) => { if (!set && p > 0.35) { set = true; if (last) kit.gone?.(); else kit.set?.(s); } if (wide) { if (old.k < n) old.g.scale.y = Math.max(0.001, 1 - p * 4); if (!last) s.g.scale.y = Math.max(0.001, ease(clamp((p - 0.3) * 2.4))); } this.x = this.camX = lerp(a, b, ease(clamp(p * 1.15))); h.position.x = lerp(from, to, 1 - (1 - p) ** 1.5); if ((puff += dt) > 0.13) { puff = 0; this.dust(h.position.x - 0.3, HOME); } });
    if (old.k < n) old.g.visible = false; if (!last) s.g.scale.y = 1; this.x = b; if (kit.ride) h.speed = 0; this.pose('idle'); look(kit.ride ? Math.PI - 0.5 : 0.3);
  };
  const back = async (s, sec = 0.5) => { this.pose('run'); await go(home(s), 0, HOME, sec, h.position.y > 0.1 ? 0.6 : 0); this.pose('idle'); look(kit.ride ? Math.PI - 0.5 : 0.3); }, idx = (n) => (stay ? 0 : n);
  this.skip = (ok, n) => { if (stay) return; here = n + 1; this.x = (n + 1) * GAP; h?.position.set(this.x, 0, HOME); };
  this.pickDoor = (i) => { const n = idx(this.n), s = setOf(n); this.at = i; return this.act(async () => { if (h && s?.doors[i]) await near(s, i); }); };
  this.giveUp = () => this.act(async () => { const s = setOf(idx(this.n)); this.at = undefined; if (!h || !s) return; kit.rest?.(); h.visible = true; await back(s); });
  this.play = async (ok, n, right = -1) => {
    const s = setOf(idx(n)), i = this.at ?? -1; this.at = undefined; if (!h || !s) { if (!stay) { here = n + 1; this.x = here * GAP; } return; }
    if (ok && i >= 0) await greet(s, i, true);
    else {
      if (i >= 0) {
        const y = spot(s, i)[1], z = h.position.z; await kit.open(s.doors[i], false, s, i);
        if (!kit.calm && !kit.plain) { this.pose('fall'); this.quake = 0.12; this.cues('bump'); this.burst(h.position.x, h.position.y + 1, h.position.z, { n: 8, colors: ['#ffffff', '#ffd84a'], wide: 2, up: 2.4, size: 0.14, life: 0.6 }); if (!kit.ride) await this.run(0.4, (p) => { h.position.z = z + 0.35 * ease(p); h.position.y = y + 4 * p * (1 - p) * 0.3; }); }
        if (!stay) { this.pose('dizzy'); look(kit.ride ? Math.PI : 0.4); await this.run(0.6, () => {}); }
      }
      // Правильна ціль відкривається сама. Якщо вчитель приховав відповіді, герой просто біжить далі стежкою.
      if (right >= 0 && right < s.n) { await near(s, right); await greet(s, right, false); } else { kit.rest?.(); h.visible = true; await back(s); this.wait = { s, i: -1 }; }
    }
    if (stay && n < this.total - 1) { this.wait = null; kit.rest?.(); await back(s, 0.35); }
    if (n === this.total - 1) { const w = this.wait; this.wait = null; await leave(w); this.pose('cheer'); await this.end(); }
  };
  this.end = async () => { this.cues('win'); this.burst(this.L - 0.9, 0.7, 0.2, { n: 20, colors: ['#ffd84a', '#fff3a8'], up: 5, wide: 2.4, size: 0.2, life: 1.1 }); };
}
