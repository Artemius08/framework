/* 3D-світ: усі будівлі, техніка й тварини складені з примітивів у коді, без зовнішніх моделей. */
(function () {
'use strict';
const T = THREE, { HOUSES } = Sim, { Kit, MAT, MAKE, TOP, water, time, wind, frost } = Models, _c = new T.Color(), PLOT = .9; // PLOT: будівлі трохи менші за ділянку, щоб вмістився тротуар
let seed = 7; const R = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const rr = (a, b) => a + R() * (b - a);
const LITE = matchMedia('(max-width: 900px), (pointer: coarse)').matches; // телефон: рідший ліс і рідші тіні
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- Розміщення ---------- */
const POS = {
  field: { x: -60, z: 15, w: 25, d: 56, h: 2, lx: 4, lz: -8 }, elev: { x: -30, z: -30, w: 25, d: 24, h: 16 }, mill: { x: 0, z: -60, w: 25, d: 24, h: 14 },
  parent: { x: -30, z: 0, w: 25, d: 24, h: 6 }, pump: { x: 0, z: -30, w: 24, d: 24, h: 6 }, hatch: { x: -30, z: 30, w: 24, d: 24, h: 8 },
  h1: { x: 0, z: -6.6, w: 25, d: 10.5, h: 6, lx: -7 }, h2: { x: 0, z: 6.6, w: 25, d: 10.5, h: 6, lx: 7 },
  h3: { x: 30, z: -36.6, w: 25, d: 10.5, h: 6, lx: -7 }, h4: { x: 30, z: -23.4, w: 25, d: 10.5, h: 6, lx: 7 },
  kill: { x: 0, z: 30, w: 25, d: 24, h: 9 }, store: { x: 30, z: 0, w: 25, d: 24, h: 8, lx: 4, lz: 4 },
  vet: { x: 0, z: 60, w: 24, d: 22, h: 6 }, fuel: { x: 60, z: 0, w: 24, d: 24, h: 6 }, lab: { x: -30, z: 60, w: 24, d: 22, h: 7, lx: 5, lz: 6 }, gate: { x: 22, z: 55, w: 8, d: 7, h: 5 },
  cafe: { x: 31.5, z: 90, w: 24, d: 22, h: 8, lx: 2 }, shop: { x: 60, z: 90, w: 24, d: 22, h: 8 }, proc: { x: 30, z: 120, w: 25, d: 24, h: 9 }, land: { x: 45, z: 104, w: 58, d: 56, h: 1 }
};
/* ---------- Сцена ---------- */
let S, renderer, scene, cam, sun, sky, tiles, hens, rain, snow, combine, ring, smoke = [], clouds = [], cars = [], flags = [], ducks = [];
let warm = true, intro = 2.2, glide = 0, vx = 0, vy = 0; const pop = {};
const MILLS = [[60, -53, 14], [-66, 62, 12], [-88, 0, 17]];
const pend = {}, groups = {}, lvls = {}, view = { x: 6, z: 6, zoom: 1, tz: 1 };
let W = 1, H = 1, base = 60, dayMul = 1;
const DIR = new T.Vector3(1, 1.12, 1).normalize();

function init(canvas, state) {
  S = state;
  renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
  scene = new T.Scene(); scene.background = new T.Color('#5f8f3a');
  cam = new T.OrthographicCamera(-1, 1, 1, -1, 1, 900);
  sky = new T.HemisphereLight('#dcefff', '#7a8a4a', 1.5); scene.add(sky);
  sun = new T.DirectionalLight('#fff1d2', 2.6); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .12;
  Object.assign(sun.shadow.camera, { left: -105, right: 105, top: 95, bottom: -95, near: 10, far: 420 }); scene.add(sun, sun.target);
  ground(); river(); roads(); patches(); beyond(); forest(); pond(); decor(); fields(); poultry(); weather();
  for (const id in POS) if (id !== 'field' && id !== 'land') { groups[id] = new T.Group(); groups[id].position.set(POS[id].x, 0, POS[id].z); scene.add(groups[id]); }
  ring = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ color: '#ffe27a', transparent: true, opacity: .34, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.y = .22; ring.visible = false; scene.add(ring);
  FX.init({ town: () => owned, scene, LITE, calm, MILLS, RP, tilt: DIR.y, BOAT: [RP.findIndex(p => p.z > 8), RP.findIndex(p => p.x < 27)] });
  traffic(); sync();
}
function relabel() { Models.label.reset(); for (const k in lvls) delete lvls[k]; sync(true); }

/* перебудувати будівлі, рівень яких змінився */
function sync(quiet) {
  const own = !!S.land; if (own !== owned) { const was = owned; owned = own; town.visible = own; wild.visible = !own; FX.lamps('land', own ? townLamps : []); renderer.shadowMap.needsUpdate = true; if (was === false && own && !quiet && !calm) for (let i = 0; i < 26; i++) puff(rr(18, 74), 1, rr(80, 134), '#d8c7a0', 3); }
  for (const id in groups) {
    const l = away(id) ? -2 : id === 'gate' ? 1 : S.b[id] || (Sim.lock(S, id) ? -1 : 0); if (lvls[id] === l) continue;   // −1: луг, ділянка ще закрита
    const name = HOUSES.includes(id) ? 'house' : id; let art = null;
    if (Assets.has(name) && l > 0 && !Assets.failed(name, l)) {
      art = Assets.get(name, l);
      if (!art) { if (lvls[id] !== undefined || pend[id]) continue; pend[id] = true; const k = new Kit(); MAKE.lot(k, 0, id); const m = k.mesh(); m.scale.setScalar(PLOT); groups[id].add(m); continue; }   // поки модель вантажиться, видно майданчик
    }
    const first = pend[id]; delete pend[id];
    const g = groups[id]; g.traverse(o => o.geometry && o.geometry.dispose()); g.clear();
    const k = new Kit(); (art ? TOP[name] : l > 0 ? MAKE[HOUSES.includes(id) ? 'house' : id] || MAKE.lot : l === -2 ? () => {} : l ? MAKE.meadow : MAKE.lot)(k, l, id); if (art) for (const q of art.glass) k.glass(...q.slice(0, 6)); const mesh = k.mesh(); if (art) mesh.add(art.mesh); mesh.scale.setScalar(PLOT); g.add(mesh); if (l > 0) g.add(shade(POS[id].w * PLOT, POS[id].d * PLOT));
    FX.lamps(id, l > 0 ? [...k.lamps.map(([x, z]) => [POS[id].x + x * PLOT, POS[id].z + z * PLOT, 2.9, 8]), [POS[id].x, POS[id].z, 0, POS[id].w * 1.5, POS[id].d * 1.6]] : []);
    if (lvls[id] !== undefined && l > 0 && !quiet && !calm && !first) { pop[id] = { t: 0, big: true }; g.scale.y = .02; FX.burst(POS[id].x, 5, POS[id].z, undefined, 46); for (let i = 0; i < 10; i++) puff(POS[id].x + rr(-9, 9), 1, POS[id].z + rr(-7, 7), '#d8c7a0', 2.6); }
    lvls[id] = l; if (Assets.has(name)) { warm = true; }
  }
  if (warm) {   // наступний рівень вантажимо заздалегідь, щоб покращення з'являлося одразу
    const need = new Set(); let ready = true;
    for (const id in lvls) { const name = HOUSES.includes(id) ? 'house' : id; if (!Assets.has(name)) continue; const l = Math.max(0, lvls[id]); if (l) need.add(`${name}-${l}`); if (Assets.ahead(name, l + 1) && lvls[id] >= 0) { need.add(`${name}-${l + 1}`); if (!Assets.failed(name, l + 1) && !Assets.get(name, l + 1)) ready = false; } }
    if (ready) { Assets.keep(need); warm = false; }
  }
  const on = S.b.field > 0; soilMesh.visible = tiles.visible = combine.visible = on; fieldLot.visible = !on;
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
/* м'яка тінь під ділянкою */
let shTex; function shade(w, d) {
  if (!shTex) { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.filter = 'blur(9px)'; g.fillStyle = '#1c2a10'; g.fillRect(20, 20, 88, 88); shTex = new T.CanvasTexture(c); }
  const m = new T.Mesh(new T.PlaneGeometry(w * 1.36, d * 1.36), new T.MeshBasicMaterial({ map: shTex, transparent: true, opacity: .42, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.y = .02; m.renderOrder = 2; return m;
}
/* [вісь, стала координата, від, до] */
const ROADS = [['z', -45, -45, 45], ['z', -15, -45, 45], ['z', 15, -45, 260], ['z', 45, -45, 45], ['x', -45, -45, 45], ['x', -15, -45, 260], ['x', 15, -45, 45], ['x', 45, -45, 45]], NODES = [-45, -15, 15, 45];
/* вулиці другої ділянки з'являються після купівлі */
const TOWN = [['x', 105, 15, 75], ['x', 135, 15, 75], ['z', 45, 105, 135], ['z', 75, 105, 135]], XN = [...NODES, 75], ZN = [...NODES, 105, 135];
const cross = (L, a, c, u) => L.some(([b, k, p, q]) => b !== a && k === u && c >= p && c <= q);
let town, wild, owned = null; const townLamps = [], away = id => !S.land && !!Sim.BUILD[id]?.land;
function roads() { scene.add(streets(ROADS, [])); }
function streets(L, old) {
  const G = new T.Group(), k = new Kit(), all = [...L, ...old];
  for (const [a, c, p, q] of L) { const NN = (a === 'x' ? XN : ZN).filter(u => cross(all, a, c, u));
    const L = q - p, m = (p + q) / 2, o = a === 'x' ? .004 : 0, X = (w, h, d, u, y, v, col) => a === 'x' ? k.box(w, h, d, u, y, v, col) : k.box(d, h, w, v, y, u, col);
    k.m('pave'); X(L + 7.6, .05 + o, 7.6, m, 0, c, '#cfccc0'); k.m(); X(L + 6, .075 + o, 6, m, 0, c, '#efede3'); k.m('asphalt'); X(L + 5.4, .1 + o, 5.4, m, 0, c, '#6a7074'); k.m();
    for (const s of [-1, 1]) for (let u = p; u < q; u += 30) X(20, .115, .09, Math.min(u + 15, q - 10), 0, c + s * 2.35, '#dcdacf');
    for (let u = p + 1; u < q; u += 3) if (!NN.some(n => Math.abs(u - n) < 7.2)) X(1.5, .12, .15, u, 0, c, '#fbf9ee');
    for (const n of NN) for (const s of [-1, 1]) { const u = n + s * 5.9; if (n < p || n > q || u < p || u > q) continue; for (let i = -2.1; i <= 2.2; i += .84) X(1.7, .12, .44, u, 0, c + i, '#fbf9ee'); X(.28, .12, 2.5, n + s * 7.2, 0, c - s * 1.3 * (a === 'x' ? 1 : -1), '#fbf9ee'); }
  }
  G.add(k.mesh());
  // заокруглені кути перехресть
  const arc = (r, y, col, mt) => { const s = new T.Shape(); s.moveTo(0, 0); s.lineTo(2.2, 0); s.absarc(2.2, 2.2, r, -Math.PI / 2, -Math.PI, true); s.lineTo(0, 0); const K = new Kit().m(mt); return (x, z, sx, sz) => { const g = new T.ShapeGeometry(s, 8), P = g.attributes.position.array, I = g.index.array; for (let i = 0; i < P.length; i += 3) { const u = P[i], v = P[i + 1]; P[i] = x + sx * (2.7 + u); P[i + 1] = y; P[i + 2] = z + sz * (2.7 + v); } if (sx * sz > 0) for (let i = 0; i < I.length; i += 3) { const t = I[i]; I[i] = I[i + 1]; I[i + 1] = t; } const N = g.attributes.normal.array; for (let i = 0; i < N.length; i += 3) { N[i] = 0; N[i + 1] = 1; N[i + 2] = 0; } K.add(g, 0, 0, 0, col); return K; }; };
  const curb = arc(1.9, .108, '#efede3'), tar = arc(2.2, .112, '#6a7074', 'asphalt'); let A, B;
  const arm = (x, z, dx, dz) => all.some(([a, c, p, q]) => dx ? a === 'x' && c === z && x + dx * 5 >= p && x + dx * 5 <= q : a === 'z' && c === x && z + dz * 5 >= p && z + dz * 5 <= q);
  for (const x of XN) for (const z of ZN) if (!old.length || z > 50) for (const sx of [1, -1]) for (const sz of [1, -1]) if (arm(x, z, sx, 0) && arm(x, z, 0, sz)) { A = curb(x, z, sx, sz); B = tar(x, z, sx, sz); }
  G.add(A.mesh(), B.mesh()); return G;
}
/* ---------- За річкою: до купівлі дикий луг із вивіскою, потім вулиці й ярмаркова площа ---------- */
function beyond() {
  town = new T.Group(); wild = new T.Group(); town.visible = false; scene.add(town, wild); town.add(streets(TOWN, [['z', 15, -45, 260]]));
  const k = new Kit(), X = 60, Z = 120; k.box(24, .1, 23, X, 0, Z, '#d8d6cb').m('pave').box(23.4, .14, 22.4, X, 0, Z, '#dccfb2').m();
  // кругла клумба з водограєм-глечиком, ятки по колу, гірлянди
  k.m('grass').cyl(4.2, 4.2, .3, X, 0, Z, '#84b84a', 32).m('pave').cyl(2, 2.1, .6, X, .1, Z, '#e8e4d8', 24).m().cyl(1.7, 1.7, .62, X, .1, Z, '#5fb9d2', 24).cyl(.5, .3, 1.5, X, .6, Z, '#e8e4d8', 14).ball(.55, X, 2.5, Z, '#ffc24a', 14);
  for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283; k.ball(.36, X + Math.cos(a) * 3.2, .5, Z + Math.sin(a) * 3.2, ['#e2543d', '#ffd24a', '#fff', '#e58ab5'][i % 4], 6); }
  const stall = (x, z, c, goods) => { for (const a of [-1.4, 1.4]) for (const b of [-.95, .95]) k.box(.13, 2.5, .13, x + a, .1, z + b, '#fff8ec'); k.m('wood').box(3, .95, 1.1, x, .1, z + .5, '#b98a55').m(); for (let i = 0; i < 8; i++) k.box(.41, .1, 2.7, x - 1.44 + i * .41, 2.55, z, i % 2 ? c : '#fff8ec').box(.41, .36, .06, x - 1.44 + i * .41, 2.25, z + 1.35, i % 2 ? c : '#fff8ec'); for (let i = 0; i < 6; i++) k.ball(.22, x - 1.1 + i * .44, 1.18, z + .5, goods[i % goods.length], 7); };
  stall(51.5, 112.5, '#e2503b', ['#e0382c', '#f2b632']); stall(56.3, 111.3, '#f0a928', ['#fff3df', '#e9c79a']); stall(63.7, 111.3, '#3f9a4a', ['#7ab84f', '#e58a2c']); stall(68.5, 112.5, '#2f7fd0', ['#8f6fd6', '#e58ab5']);
  for (const [x, z] of [[51, 119], [51, 124.5], [69, 119], [69, 124.5]]) k.bed(x, z, 2.4, 3.2);
  for (const [x, z] of [[55, 127], [60, 128], [65, 127]]) k.m('wood').box(2.2, .12, .65, x, .5, z, '#b98a55').box(2.2, .5, .1, x, .7, z + .3, '#b98a55').m().box(.1, .45, .5, x - .8, .1, z, '#46525a').box(.1, .45, .5, x + .8, .1, z, '#46525a');
  const P = [[53.5, 116], [66.5, 116], [66.5, 126], [53.5, 126]]; P.forEach(([x, z], i) => { k.cyl(.07, .1, 4.4, x, 0, z, '#46525a', 7).ball(.16, x, 4.45, z, '#ffc24a', 8); townLamps.push([x, z, 4.2, 9]); const [u, v] = P[(i + 1) % 4]; let a = [x, 4.3, z]; for (let j = 1; j <= 10; j++) { const t = j / 10, y = 4.3 - Math.sin(t * Math.PI) * 1, b = [x + (u - x) * t, y, z + (v - z) * t]; k.rod(...a, ...b, .025, '#46525a').ball(.15, b[0], b[1] - .16, b[2], ['#ffd24a', '#ff7a59', '#7fd0ff'][j % 3], 6); a = b; } });
  // набережна: доріжка, ліхтарі, лавки, очерет лишається при воді
  k.m('wood').box(5, .2, 2.4, 46, .2, 68.5, '#b98a55').box(2.2, .2, 9, 46, .2, 64.6, '#b98a55').m(); for (const z of [61, 64.5, 68]) for (const x of [45, 47]) k.cyl(.12, .12, 1.3, x, -.2, z, '#7a5a38', 6);
  k.m('gravel').box(2, .08, 8.6, 46, 0, 73.6, '#dccfb2').box(52, .08, 2, 46, .004, 77.4, '#dccfb2').m();
  for (const [x, z, t] of [[26, 105, 0], [56, 105, 0], [68, 105, 0], [26, 135, 0], [58, 135, 0], [45, 114, 1], [45, 127, 1], [75, 113, 1], [75, 127, 1]]) { const a = t ? x + 3.3 : x, b = t ? z : z + 3.3; k.cyl(.07, .12, 4.8, a, 0, b, '#46525a', 7).cyl(.18, .22, .4, a, 0, b, '#46525a', 8).rod(a, 4.7, b, a - .9, 5, b, .05, '#46525a').box(.8, .1, .26, a - 1.2, 4.98, b, '#46525a').glass(.6, .07, .2, a - 1.2, 4.92, b); townLamps.push([a - 1.2, b, 4.95, 11]); }
  town.add(k.mesh(), shadeAt(X, Z, 24, 23));
  // дикий луг
  const w = new Kit(); for (let i = 0; i < 90; i++) { const x = rr(20, 74), z = rr(80, 134); w.add(new T.IcosahedronGeometry(rr(.25, .7), 0), x, .15, z, ['#8fbf4e', '#a9c95c', '#7aab40'][i % 3]); if (i % 2) w.ball(.18, x + .6, .45, z + .3, ['#fff', '#ffd24a', '#e58ab5'][i % 3], 5); if (i % 9 === 0) w.add(new T.IcosahedronGeometry(rr(.4, .9), 0), x + 1, .2, z - 1, '#a8aca3', R(), R()); }
  for (const x of [20.6, 31.4]) w.m('wood').box(.45, 6.6, .45, x, 0, 96, '#8a5a34'); w.box(12.6, 4.6, .3, 26, 2.8, 96.2, '#fff4d6').box(13, .3, .4, 26, 7.4, 96.2, '#e9a21f').box(13, .3, .4, 26, 2.6, 96.2, '#e9a21f').m().sign('Ділянка продається', 12, 2, 26, 5.95, 96.38, 'z', { color: '#24508c', size: 74 }).sign(Sim.HOLDING, 8, 1.6, 26, 4, 96.38, 'z', { hen: '#e9a21f', color: '#24508c' }); wild.add(w.mesh());
}
const shadeAt = (x, z, w, d) => { const m = shade(w * .9, d * .9); m.position.x = x; m.position.z = z; return m; };
/* ---------- Річка з двома мостами ---------- */
const RIVER = new T.CatmullRomCurve3([[150, -150], [136, -70], [118, -15], [98, 14], [80, 34], [60, 50], [38, 64], [15, 81], [-12, 95], [-44, 122], [-70, 170]].map(([x, z]) => new T.Vector3(x, 0, z))), RP = RIVER.getSpacedPoints(150);
const nearRiver = (x, z, d) => RP.some(p => Math.abs(p.x - x) < d && Math.hypot(p.x - x, p.z - z) < d);
function river() {
  const rib = (w, y, mat, ph) => { const P = [], I = [], N = []; RP.forEach((p, i) => { const a = RP[Math.max(0, i - 1)], b = RP[Math.min(RP.length - 1, i + 1)], L = Math.hypot(b.x - a.x, b.z - a.z), nx = -(b.z - a.z) / L, nz = (b.x - a.x) / L, l = w + Math.sin(i * .55 + ph) * .5, r = w + Math.cos(i * .47 + ph) * .5; P.push(p.x - nx * l, y, p.z - nz * l, p.x + nx * r, y, p.z + nz * r); N.push(0, 1, 0, 0, 1, 0); if (i) { const k = i * 2; I.push(k - 2, k - 1, k, k - 1, k + 1, k); } });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setIndex(I); mat.side = T.DoubleSide; const m = new T.Mesh(g, mat); m.receiveShadow = true; scene.add(m); };
  rib(6.2, .025, new T.MeshLambertMaterial({ color: '#9aa55c' }), 0); rib(5.4, .035, new T.MeshLambertMaterial({ color: '#d9c48c' }), 1); rib(4.5, .045, water('#62b3c4'), 2); rib(3.2, .055, water('#358fb3', 1), 3);
  const k = new Kit(); RP.forEach((p, i) => { if (Math.abs(p.x) > 110 || Math.abs(p.x - 15) < 5) return; for (const s of [-1, 1]) if (R() < .75) { const a = RP[Math.min(i + 1, RP.length - 1)], L = Math.hypot(a.x - p.x, a.z - p.z) || 1, d = s * rr(4.7, 5.9), x = p.x - (a.z - p.z) / L * d, z = p.z + (a.x - p.x) / L * d; if (R() < .55) k.add(new T.IcosahedronGeometry(rr(.3, .75), 0), x, .12, z, ['#a3a79f', '#bcbfb5', '#8b918a'][i % 3], R(), R(), R()); else for (let j = 0; j < 4; j++) { const u = x + rr(-.6, .6), v = z + rr(-.6, .6), h = rr(1, 1.8); k.cyl(.04, .05, h, u, 0, v, '#6d9440', 4).cyl(.1, .1, .4, u, h, v, '#7a5230', 5); } } });
  for (const [x, z, ax] of [[15, 81, 0], [118, -15, 1]]) { const b = (w, h, d, u, y, v, c) => ax ? k.box(d, h, w, x + v, y, z + u, c) : k.box(w, h, d, x + u, y, z + v, c);
    k.m('pave'); b(8.4, .5, 17, 0, -.35, 0, '#c9c5b8'); for (const s of [-1, 1]) { b(.6, 1, 17, s * 4, .1, 0, '#ddd9cc'); for (const v of [-8.3, 0, 8.3]) b(1, 1.7, 1, s * 4, 0, v, '#ddd9cc'); } k.m(); for (const s of [-1, 1]) for (const v of [-8.3, 8.3]) { const g = ax ? [x + v, z + s * 4] : [x + s * 4, z + v]; k.glass(.5, .6, .5, g[0], 1.7, g[1]).cyl(.05, .45, .3, g[0], 2.3, g[1], '#46525a', 4); } }
  scene.add(k.mesh());
}
/* ---------- Сад, соняшники, лаванда ---------- */
const PATCH = [[-30, -61, 24, 22], [62, -30, 24, 22], [60, 28, 22, 18]];
function patches() {
  const k = new Kit(), D = new T.Object3D(), put = (kit, at) => { const m = new T.InstancedMesh(kit.geo(), MAT.leaf, at.length); m.castShadow = m.receiveShadow = true; at.forEach(([x, z, s], i) => { D.position.set(x, .1, z); D.rotation.set(0, R() * 6, 0); D.scale.setScalar(s); D.updateMatrix(); m.setMatrixAt(i, D.matrix); }); scene.add(m); };
  const grid = ([x, z, w, d], sx, sz, j) => { const a = []; for (let u = -w / 2 + 1.3; u < w / 2 - 1; u += sx) for (let v = -d / 2 + 1.3; v < d / 2 - 1; v += sz) a.push([x + u + rr(-j, j), z + v + rr(-j, j), rr(.85, 1.15)]); return a; };
  PATCH.forEach(([x, z, w, d], i) => { k.m('grass').box(w, .09, d, x, 0, z, ['#94bf55', '#8a6b42', '#9a8456'][i]).m(); if (i) for (let v = -d / 2 + 1.3; v < d / 2 - 1; v += i > 1 ? 1.9 : 1.6) k.m('gravel').box(w - 1.4, .16, .7, x, 0, z + v, '#7c5e3a').m(); k.fence(x - w / 2, z + d / 2, x + w / 2, z + d / 2, i ? '#b08a5a' : '#f1eee2').fence(x + w / 2, z - d / 2, x + w / 2, z + d / 2, i ? '#b08a5a' : '#f1eee2'); });
  const apple = new Kit().cyl(.14, .22, 1.2, 0, 0, 0, '#7a5a38', 6); for (const [r, x, y, z, c] of [[1.1, 0, 1.9, 0, '#5c9a3a'], [.8, .6, 1.7, .4, '#6cab45'], [.8, -.5, 1.8, .5, '#549035'], [.75, .1, 2.6, 0, '#7ab84f']]) apple.add(new T.IcosahedronGeometry(r, 1), x, y, z, c); for (let i = 0; i < 14; i++) { const a = R() * 6.28, b = rr(-.5, 1); apple.ball(.13, Math.cos(a) * 1.12 * Math.sqrt(1 - b * b), 1.95 + b * .95, Math.sin(a) * 1.12 * Math.sqrt(1 - b * b) + .15, '#e0382c', 4); } put(apple, grid(PATCH[0], 4.1, 3.9, .1));
  const sf = new Kit().cyl(.05, .07, 1.5, 0, 0, 0, '#5d8f34', 5).add(new T.CylinderGeometry(.44, .44, .07, 10), .12, 1.6, .12, '#ffc91f', .6, 0, -.6).add(new T.CylinderGeometry(.22, .22, .1, 8), .15, 1.63, .15, '#5a3517', .6, 0, -.6); for (const a of [0, 2, 4]) sf.add(new T.SphereGeometry(.3, 6, 4).scale(1, .2, .6), Math.cos(a) * .3, .8, Math.sin(a) * .3, '#6aa23b'); put(sf, grid(PATCH[1], .95, 1.6, .16));
  const lv = new Kit(); for (let i = 0; i < 12; i++) { const x = rr(-.45, .45), z = rr(-.35, .35); lv.cyl(.02, .03, .5, x, 0, z, '#7a9a5a', 4).add(new T.ConeGeometry(.1, .55, 5), x, .72, z, ['#8f6fd6', '#a98be6', '#7a58c4'][i % 3]); } lv.ball(.42, 0, .15, 0, '#7f9f62', 6); put(lv, grid(PATCH[2], .95, 1.9, .06));
  for (let i = 0; i < 5; i++) { const x = 53 + i * 2.6, z = 17.4, c = ['#f2c94c', '#6fb4e0', '#f1eee2', '#e58a4a', '#8fc06a'][i]; k.m('wood').box(1, .75, .85, x, .35, z, c).box(1, .55, .85, x, 1.12, z, c).m().box(1.2, .14, 1.05, x, 1.68, z, '#dfe4e7').box(.8, .35, .7, x, 0, z, '#8a6a43'); }
  scene.add(k.mesh());
}
const inZone = (x, z, m = 1.5) => {
  for (const id in POS) { const p = POS[id]; if (Math.abs(x - p.x) < p.w / 2 + m && Math.abs(z - p.z) < p.d / 2 + m) return true; }
  if (x > 17 && x < 80 && z > 73 && z < 140 || Math.abs(x - 46) < 4 && z > 58 && z < 80) return true;
  if (Math.abs(x + 60) < 14.5 && z > -45 && z < 45) return true;
  if (MILLS.some(([a, b]) => Math.hypot(x - a, z - b) < 5)) return true;
  if (Math.hypot((x - 31) / 1.25, z + 61) < 11.5) return true;
  if (x > 17 && x < 43 && z > 17 && z < 43) return true;
  if (x > 17 && x < 33 && z > 50 && z < 68) return true;
  if (PATCH.some(([a, b, c, d]) => Math.abs(x - a) < c / 2 + m && Math.abs(z - b) < d / 2 + m) || nearRiver(x, z, 7) || Math.abs(x - 57) < 9 && z > 38 && z < 50) return true;
  return ROADS.some(([a, c, p, q]) => { const u = a === 'x' ? x : z, v = a === 'x' ? z : x; return Math.abs(v - c) < 4.4 && u > p - 5 && u < q + 5; });
};
const leafy = [];
function forest() {
  const o = new Kit().cyl(.18, .28, 1.4, 0, 0, 0, '#71502f', 6);
  const blob = (r, x, y, z, c) => o.add(new T.IcosahedronGeometry(r, 1), x, y, z, c);
  blob(1.35, 0, 2.4, 0, '#cfcfcf'); blob(1, .8, 2, .5, '#e6e6e6'); blob(.95, -.75, 2.1, .4, '#b9b9b9'); blob(.95, .1, 3.3, .1, '#ffffff'); blob(.8, .2, 2, -.9, '#a6a6a6');
  const p = new Kit().cyl(.16, .24, 1, 0, 0, 0, '#6a4a2c', 6);
  [[1.7, 2.2, 1.7, '#bdbdbd'], [1.35, 2, 3, '#d6d6d6'], [.95, 1.8, 4.2, '#efefef'], [.5, 1.2, 5.3, '#ffffff']].forEach(([r, h, y, c]) => p.add(new T.ConeGeometry(r, h, 9), 0, y, 0, c));
  const t3 = new Kit().cyl(.13, .2, 1.4, 0, 0, 0, '#e6e3da', 6); for (const [r, y, c] of [[.75, 1.9, '#b4b4b4'], [.95, 2.8, '#cfcfcf'], [.85, 3.8, '#e4e4e4'], [.6, 4.8, '#fff']]) t3.add(new T.IcosahedronGeometry(r, 1).scale(1, 1.15, 1), 0, y, 0, c);
  const b4 = new Kit(); for (const [r, x, z, c] of [[.6, 0, 0, '#e8e8e8'], [.45, .55, .2, '#cfcfcf'], [.42, -.45, .3, '#bdbdbd'], [.35, .1, -.5, '#fff']]) b4.add(new T.IcosahedronGeometry(r, 1), x, r * .7, z, c);
  const at = [[], [], [], []];
  for (let i = 0; i < 9000 && at[0].length + at[1].length + at[2].length < (LITE ? 660 : 1350); i++) {
    const x = rr(-150, 190), z = rr(-150, 210); if (inZone(x, z)) continue;
    const u = (x - z) / 1.414, v = (x + z) / 1.414, core = Math.abs(x) < 76 && Math.abs(z) < 76;
    if (Math.abs(u) > 125 || v < -130 || v > 205) continue; if (core && R() < .5) continue;
    const q = R(); at[q < .34 ? 1 : q < .5 ? 2 : 0].push([x, z, rr(.75, 1.3)]); for (let j = 0; j < 2; j++) { const bx = x + rr(-3, 3), bz = z + rr(-3, 3); if (R() < .5 && !inZone(bx, bz)) at[3].push([bx, bz, rr(.7, 1.3)]); }
  }
  /* алеї вздовж вулиць: липи й тополі в рівному кроці */
  for (const c of NODES) for (const s of [-4.4, 4.4]) for (let u = -40; u <= 40; u += 5) { if (NODES.some(n => Math.abs(u - n) < 7)) continue; for (const [x, z] of [[c + s, u], [u, c + s]]) if (Math.abs(x) < 50 && Math.abs(z) < 50 && x > -48 && R() < .5 && !(z > 48 && x > 12)) at[R() < .3 ? 2 : 0].push([x, z, rr(.42, .56)]); }
  /* дерева, які вирубують під нову вулицю: окремий шар, що зникає разом із лугом */
  const cut = [[], [], [], []]; for (let i = 0; i < 64; i++) { const x = rr(19, 76), z = rr(80, 136), q = R(); if (x < 40 && z > 92 && z < 110) continue; cut[q < .3 ? 1 : q < .45 ? 2 : q < .7 ? 3 : 0].push([x, z, rr(.75, 1.25)]); }
  const plant = (at, to) => [o, p, t3, b4].forEach((k, i) => {
    if (!at[i].length) return;
    const m = new T.InstancedMesh(k.geo(), MAT.leaf, at[i].length), M = new T.Object3D(); m.castShadow = true;
    m.userData.tone = at[i].map(() => R());
    at[i].forEach(([x, z, s], j) => { M.position.set(x, 0, z); M.scale.set(s, s * rr(.9, 1.15), s); M.rotation.y = R() * 6; M.updateMatrix(); m.setMatrixAt(j, M.matrix); m.setColorAt(j, _c.set('#fff')); });
    to.add(m); leafy.push(Object.assign(m, { kind: i }));
  }); /* ліс ділянками: чого немає в кадрі, те й не малюється */
  const cell = ([x, z]) => (x + z < -50 ? 0 : x + z < 95 ? 1 : 2) * 3 + (x - z < -45 ? 0 : x - z < 45 ? 1 : 2);
  for (let c = 0; c < 9; c++) plant(at.map(l => l.filter(q => cell(q) === c)), scene); plant(cut, wild);
}
let paintedSeason = -1;
function season(s) {
  if (s === paintedSeason) return; paintedSeason = s;
  const pal = [['#6fae3c', '#8cc152'], ['#4f9136', '#6faa3f'], ['#d98a2b', '#c4552d'], ['#c9d3d2', '#aebcb8']][s], pin = [['#3f7f45', '#2f6b3f'], ['#3a7a42', '#2c653a'], ['#3a7040', '#2f5f38'], ['#8fb0a4', '#6f978a']][s];
  leafy.forEach(m => { const [a, b] = (m.kind === 1 ? pin : pal).map(c => new T.Color(c)); m.userData.tone.forEach((t, j) => m.setColorAt(j, _c.copy(a).lerp(b, t))); m.instanceColor.needsUpdate = true; });
}
function pond() {
  const P = r => { const s = new T.Shape(); for (let i = 0; i <= 40; i++) { const a = i / 40 * Math.PI * 2, q = r * (1 + .1 * Math.sin(a * 3 + 1) + .05 * Math.sin(a * 5)); s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q * 1.25, Math.sin(a) * q); } return s; };
  const add = (r, y, c) => { const m = new T.Mesh(new T.ShapeGeometry(P(r)), typeof c === 'string' ? new T.MeshLambertMaterial({ color: c }) : c); m.rotation.x = -Math.PI / 2; m.position.set(31, y, -61); m.receiveShadow = true; scene.add(m); return m; };
  add(10.6, .03, '#c8b27a'); add(9.9, .05, water('#6bbccb')); add(8.4, .07, water('#3c97b8', 1)); add(5.4, .085, water('#2b7fa3', 1));
  const k = new Kit(); for (let i = 0; i < 34; i++) { const a = R() * 6.28, r = rr(9.7, 10.6); k.ball(rr(.25, .6), 31 + Math.cos(a) * r * 1.25, .1, -61 + Math.sin(a) * r, ['#9da39c', '#b5b9b0', '#858c86'][i % 3], 6); }
  for (let i = 0; i < 26; i++) { const a = rr(2.6, 5), r = rr(8.8, 9.7), x = 31 + Math.cos(a) * r * 1.25, z = -61 + Math.sin(a) * r; k.cyl(.04, .05, rr(1, 1.7), x, 0, z, '#6d9440', 4).cyl(.1, .1, .4, x, 1.3, z, '#7a5230', 5); }
  k.m('wood').box(5.6, .16, 1.7, 22, .35, -58, '#b98a55').m(); for (const x of [20, 24]) for (const z of [-58.8, -57.2]) k.cyl(.1, .1, 1, x, 0, z, '#7a5a38', 6); k.m('wood').box(3.4, .3, 1.3, 29, .12, -56, '#a3572f').box(2.9, .1, .9, 29, .4, -56, '#d9b684').m(); for (const x of [38, 41]) k.m('wood').box(1.8, .12, .6, x, .5, -49.6, '#b98a55').box(1.8, .5, .1, x, .7, -49.3, '#b98a55').m().box(.1, .5, .5, x - .7, 0, -49.6, '#46525a').box(.1, .5, .5, x + .7, 0, -49.6, '#46525a'); for (const [x, z] of [[27, -57], [36, -64], [38, -58]]) k.cyl(.7, .7, .05, x, .09, z, '#5e9e3f', 9); scene.add(k.mesh());
  for (let i = 0; i < 4; i++) { const d = new Kit().add(new T.SphereGeometry(.55, 10, 8).scale(1.4, .8, .9), 0, .25, 0, i ? '#fff' : '#a87b4f').ball(.28, .75, .85, 0, i ? '#fff' : '#2f7d4c', 8).cyl(.12, .16, .5, .62, .4, 0, '#fff', 6).box(.32, .1, .18, 1.05, .8, 0, '#f0a429').mesh(); scene.add(d); ducks.push(d); }
}
function decor() {
  const k = new Kit();
  // парковка
  k.box(22.5, .1, 10.6, 30, 0, 24, '#d8d6cb').m('asphalt').box(22, .13, 10.1, 30, 0, 24, '#7b8185').m(); for (let i = 0; i < 9; i++) k.box(.13, .14, 4.2, 20.4 + i * 2.4, 0, 21.4, '#fbf9ee');
  ['#d8402f', '#3f73e6', '#f7f7f4', '#30383f', '#e9a21f', '#8fb0a0'].forEach((c, i) => k.car(21.6 + [0, 1, 2, 4, 5, 7][i] * 2.4, 21.4, c, true));
  // парк із фонтаном
  k.box(22.5, .1, 11.4, 30, 0, 35.6, '#d8d6cb').m('grass').box(22.1, .14, 11, 30, 0, 35.6, '#84b84a').m('pave');
  for (const [w, d, x, z] of [[22, 1.7, 30, 35.6], [1.7, 11, 30, 35.6]]) k.box(w, .17, d, x, 0, z, '#dccfb2'); k.cyl(4.6, 4.6, .19, 30, 0, 35.6, '#dccfb2', 36).cyl(3, 3.1, .7, 30, 0, 35.6, '#e8e4d8', 32).m(); k.cyl(2.7, 2.7, .72, 30, 0, 35.6, '#5fb9d2', 32).cyl(.3, .5, 1.6, 30, .6, 35.6, '#e8e4d8', 14).cyl(1.4, .5, .4, 30, 2, 35.6, '#e8e4d8', 22).cyl(1.25, 1.25, .06, 30, 2.38, 35.6, '#8fd6e6', 22).cyl(.12, .2, .8, 30, 2.4, 35.6, '#e8e4d8', 10).add(new T.SphereGeometry(.42, 14, 12).scale(1, 1.3, 1), 30, 3.5, 35.6, '#fff6e6');
  for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; k.rod(30 + Math.cos(a) * 1.35, 2.4, 35.6 + Math.sin(a) * 1.35, 30 + Math.cos(a) * 2.1, .75, 35.6 + Math.sin(a) * 2.1, .035, '#d5f1f7'); }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const x = 30 + sx * 7.4, z = 35.6 + sz * 3.3; k.bed(x, z, 4.6, 2.2); k.hedge(x - 2.8, z + sz * 1.7, x + 2.8, z + sz * 1.7, .6); k.m('wood').box(1.9, .12, .6, 30 + sx * 6.6, .5, 35.6 + sz * 1.3, '#b98a55').m().box(.1, .4, .5, 30 + sx * 6.6 - .7, .1, 35.6 + sz * 1.3, '#46525a').box(.1, .4, .5, 30 + sx * 6.6 + .7, .1, 35.6 + sz * 1.3, '#46525a').lamp(30 + sx * 3.9, 35.6 + sz * 3.9); }
  // паркан і в'їзна арка
  const bars = (x1, x2, z) => { k.m('brick').box(x2 - x1, .6, .5, (x1 + x2) / 2, 0, z, '#c98262').m(); for (let x = x1; x <= x2; x += .6) k.box(.08, 1.5, .08, x, .6, z, '#33414a').add(new T.ConeGeometry(.09, .22, 4), x, 2.2, z, '#33414a'); k.box(x2 - x1, .08, .1, (x1 + x2) / 2, .8, z, '#33414a').box(x2 - x1, .08, .1, (x1 + x2) / 2, 1.9, z, '#33414a'); for (let x = x1; x <= x2 + .1; x += (x2 - x1) / Math.round((x2 - x1) / 5)) k.m('brick').box(.75, 2.3, .75, x, 0, z, '#c98262').m().box(.95, .18, .95, x, 2.3, z, '#efe8d6').ball(.28, x, 2.7, z, '#efe8d6', 8); };
  bars(26.4, 47, 52.4); bars(-15, 9.6, 52.4 - 4 + 24.4);
  for (const x of [10.6, 19.4]) k.m('brick').box(1.3, 5.4, 1.3, x, 0, 52.4, '#c98262').m().box(1.6, .3, 1.6, x, 5.4, 52.4, '#efe8d6').box(1.5, .5, 1.5, x, 0, 52.4, '#efe8d6');
  k.box(9.4, 1.5, .6, 15, 5.7, 52.4, '#24508c').box(9.7, .18, .8, 15, 7.2, 52.4, '#efe8d6').box(9.7, .18, .8, 15, 5.6, 52.4, '#efe8d6').sign(Sim.HOLDING.toUpperCase(), 6.4, 1.3, 15, 6.45, 52.74, 'z', { hen: '#ffc24a', color: '#fff' });
  // вуличні ліхтарі
  for (const c of NODES) for (const u of [-30, 0, 30]) for (const [x, z] of [[c + 3.3, u + 7.6], [u - 7.6, c + 3.3]]) { FX.lamps(null, [[x - 1.2, z, 4.95, 11]]); k.cyl(.07, .12, 4.8, x, 0, z, '#46525a', 7).cyl(.18, .22, .4, x, 0, z, '#46525a', 8).rod(x, 4.7, z, x - .9, 5, z, .05, '#46525a').box(.8, .1, .26, x - 1.2, 4.98, z, '#46525a').glass(.6, .07, .2, x - 1.2, 4.92, z); }
  // польова стежка й тюки
  for (let i = 0; i < 9; i++) k.add(new T.CylinderGeometry(.8, .8, 1.3, 14), -50 - (i % 2) * 1.7, .8, -47 + i * .1 + (i >> 1) * 1.9, '#dcb14e', 0, 0, Math.PI / 2);
  FX.lamps(null, k.lamps.map(([x, z]) => [x, z, 3.2, 8])); scene.add(k.mesh());
  // білборд вигаданого холдингу
  const b = new Kit().box(.4, 4, .4, -3, 0, 0, '#59656d').box(.4, 4, .4, 3, 0, 0, '#59656d').box(10, 5, .4, 0, 3.6, 0, '#e8ecee').sign(Sim.HOLDING, 9.4, 3, 0, 6.8, .24, 'z', { hen: '#e9a21f', color: '#24508c', bg: '#fff' }).sign('Курка з характером', 9.4, 1.3, 0, 4.5, .24, 'z', { color: '#fff', bg: '#24508c', size: 74 }).mesh();
  b.position.set(57, 0, 42); b.rotation.y = .5; scene.add(b);
  // прапор України
  for (const [x, z, a, c] of [[30, 30.4, '#0057b7', '#ffd700']]) {
    scene.add(new Kit().m('pave').cyl(1, 1.2, .5, x, 0, z, '#e8e4d8', 20).m().cyl(.1, .16, 13, x, 0, z, '#eef1f2', 10).ball(.24, x, 13.1, z, '#ffc24a', 10).mesh());
    const g = new T.PlaneGeometry(6, 3.8, 16, 2), col = []; for (let i = 0; i < g.attributes.position.count; i++) col.push(1, 1, 1); g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    const cv = document.createElement('canvas'); cv.width = 4; cv.height = 4; const q = cv.getContext('2d'); q.fillStyle = a; q.fillRect(0, 0, 4, 2); q.fillStyle = c; q.fillRect(0, 2, 4, 2);
    const t = new T.CanvasTexture(cv); t.magFilter = T.NearestFilter; t.colorSpace = T.SRGBColorSpace;
    const f = new T.Mesh(g, new T.MeshLambertMaterial({ map: t, side: T.DoubleSide, emissive: '#fff', emissiveMap: t, emissiveIntensity: .45 })); f.position.set(x + 2.16, 10.9, z - 2.16); f.rotation.y = Math.PI / 4; f.castShadow = true; scene.add(f); flags.push(f);
  }
  // хмари
  const cc = document.createElement('canvas'); cc.width = 256; cc.height = 128; const cg = cc.getContext('2d');
  for (const [x, y, r] of [[70, 76, 44], [120, 58, 54], [172, 68, 48], [205, 82, 34], [44, 86, 30], [130, 84, 42]]) { const q = cg.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, 'rgba(255,255,255,.75)'); q.addColorStop(1, 'rgba(255,255,255,0)'); cg.fillStyle = q; cg.fillRect(0, 0, 256, 128); }
  const ct = new T.CanvasTexture(cc); ct.colorSpace = T.SRGBColorSpace;
  for (let i = 0; i < 7; i++) { const m = new T.Sprite(new T.SpriteMaterial({ map: ct, transparent: true, depthWrite: false })); m.scale.set(rr(26, 40), rr(13, 19), 1); m.position.set(rr(-90, 90), 46, rr(-90, 90)); clouds.push(m); scene.add(m); }
}

/* ---------- Поле: 24×56 плиток колосся, комбайн іде смугами ---------- */
let soilMesh, fieldLot; const NX = 6, FZ = 21, TS = 4;
function fields() {
  const soil = new Kit(); soil.m('gravel').box(25, .1, 86, -61.3, 0, 0, '#94704a').m(); for (let i = 0; i < 24; i++) soil.box(.35, .14, 85, -73 + i, 0, 0, '#7a5a37'); soilMesh = soil.mesh(); scene.add(soilMesh);
  const lot = new Kit(); for (let i = 0; i < 60; i++) { const x = rr(-72, -50), z = rr(-41, 41); lot.add(new T.IcosahedronGeometry(rr(.25, .6), 0), x, .2, z, ['#8fbf4e', '#a9c95c', '#7aab40'][i % 3]); if (i % 3 === 0) lot.ball(.16, x + .6, .5, z, ['#fff', '#ffd24a', '#e58ab5'][i % 9 / 3 | 0], 5); } lot.fence(-49.6, -42, -49.6, 42, '#b08a5a'); fieldLot = lot.mesh(); scene.add(fieldLot);
  const k = new Kit(); k.box(TS, .74, TS, 0, 0, 0, '#dcdcdc');
  for (let i = 0; i < 85; i++) k.add(new T.ConeGeometry(.17, rr(.55, .85), 3, 1, true), rr(-2, 2), .92, rr(-2, 2), ['#fff', '#f0f0f0', '#dedede'][i % 3], rr(-.22, .22), 0, rr(-.22, .22));
  const wheat = new T.MeshLambertMaterial({ vertexColors: true });
  wheat.onBeforeCompile = s => {   // хвилі вітру біжать полем: колосся хилиться, гребінь світлішає
    s.uniforms.uT = time; s.uniforms.uW = wind; s.vertexShader = 'uniform float uT,uW;varying float vV;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
{vec3 w=(instanceMatrix*vec4(position,1.)).xyz;float a=sin(w.x*.16+w.z*.11-uT*1.5)*.6+sin(w.x*.07-w.z*.2-uT*.9)*.4;vV=a*clamp(w.y-.3,0.,1.);transformed.xz+=vec2(.3,.16)*(a+.3)*smoothstep(.5,1.2,position.y)*uW;transformed.y-=max(a,0.)*.07*step(.7,position.y);}`);
    s.fragmentShader = 'varying float vV;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=1.+vV*.3;');
  };
  tiles = new T.InstancedMesh(k.geo(), wheat, NX * FZ); tiles.castShadow = tiles.receiveShadow = true; tiles.frustumCulled = false; scene.add(tiles);
  const c = new Kit().box(2.2, 1.5, 3.4, 0, .9, -.3, '#3f9a3a').box(1.9, 1.3, 1.3, 0, 2.2, .7, '#2d3f4a').box(2, .16, 1.5, 0, 3.4, .7, '#3f9a3a').box(1.6, .7, 1.8, 0, 2.4, -1, '#f2c230').box(4.2, .5, .9, 0, .35, 2.5, '#e9a21f').rod(.8, 2.8, -1, 3.2, 3.2, -1, .15, '#3f9a3a');
  for (const x of [-1.25, 1.25]) c.add(new T.CylinderGeometry(.85, .85, .5, 14), x, .85, .9, '#23292e', 0, 0, Math.PI / 2).add(new T.CylinderGeometry(.5, .5, .4, 12), x, .5, -1.6, '#23292e', 0, 0, Math.PI / 2).add(new T.CylinderGeometry(.4, .4, .54, 10), x, .85, .9, '#f2c230', 0, 0, Math.PI / 2);
  combine = c.mesh(); scene.add(combine);
}
const tO = new T.Object3D(), GREEN = new T.Color('#6fb83a'), GOLD = new T.Color('#ffc94a'); let fieldKey = '';
function drawField() {
  const f = S.field, cutN = f.cut * NX * FZ, key = f.g.toFixed(3) + '|' + cutN.toFixed(1); if (key !== fieldKey) {
    fieldKey = key;
    for (let i = 0; i < NX; i++) for (let j = 0; j < FZ; j++) {
      const n = i * FZ + (i % 2 ? FZ - 1 - j : j), g = f.cut && n < cutN ? 0 : f.g, corn = j < 6;
      tO.position.set(-71.4 + i * TS, .1, -40 + j * TS); tO.scale.set(1, g < .03 ? .02 : .12 + g * (corn ? 1.7 : 1.15), 1); tO.updateMatrix(); tiles.setMatrixAt(n, tO.matrix);
      _c.copy(GREEN).lerp(GOLD, Math.max(0, (g - .45) / .55) * (corn ? .25 : 1)); if (g < .03) _c.set('#c9a45a'); tiles.setColorAt(n, _c);
    }
    tiles.instanceMatrix.needsUpdate = true; tiles.instanceColor.needsUpdate = true;
  }
  if (f.cut) { const i = Math.min(NX - 1, Math.floor(cutN / FZ)), q = cutN - i * FZ, up = i % 2; combine.position.set(-71.4 + i * TS, .1, up ? 42 - q * TS : -42 + q * TS); combine.rotation.y = up ? Math.PI : 0; if (!calm && Math.random() < .3) puff(combine.position.x, 1.4, combine.position.z, '#e6cf8f', 1.2); }
  else { combine.position.set(-50, .1, 45.5); combine.rotation.y = 1.2; }
}

/* ---------- Кури ---------- */
const HENS = 150, henAt = [];
function poultry() {
  const k = new Kit().add(new T.SphereGeometry(.34, 8, 5).scale(1.25, 1, .95), 0, .5, 0, '#fff').ball(.19, .42, .86, 0, '#fff', 8).add(new T.ConeGeometry(.24, .5, 6), -.46, .74, 0, '#ededed', 0, 0, .8).box(.16, .15, .06, .42, 1.02, 0, '#e23b2e').box(.16, .06, .08, .64, .83, 0, '#f0a429').box(.05, .3, .05, .04, 0, .1, '#f0a429').box(.05, .3, .05, .04, 0, -.1, '#f0a429');
  hens = new T.InstancedMesh(k.geo(), new T.MeshLambertMaterial({ vertexColors: true }), HENS); hens.castShadow = true; hens.frustumCulled = false; scene.add(hens);
  for (let i = 0; i < HENS; i++) {
    const own = i < 70 ? 'parent' : HOUSES[i % 4], p = POS[own], [x, z] = own === 'parent' ? [rr(-10, 10), rr(.6, 10)] : [rr(-11, 7), rr(3.9, 4.8)];
    henAt.push({ own, x: p.x + x * PLOT, z: p.z + z * PLOT, r: own === 'parent' ? 1 : .35, a: R() * 9, k: rr(.3, .8), i: R() }); hens.setColorAt(i, _c.set(R() < .72 ? '#fff' : R() < .5 ? '#d99a5b' : '#b8763f'));
  }
}
function drawHens(t) {
  henAt.forEach((h, i) => {
    const on = h.own === 'parent' ? S.b.parent && h.i < .35 + S.b.parent * .13 : S.houses[h.own].n > 0; const a = h.a + (calm ? 0 : t * h.k * .4), stop = Math.sin(a * 1.7) > .2;
    tO.position.set(h.x + Math.sin(a) * h.r * 1.6, on ? .12 + (stop ? 0 : Math.abs(Math.sin(t * 9 + i)) * .07) : -9, h.z + Math.cos(a * .8) * h.r); tO.rotation.set(0, Math.atan2(Math.sin(a * .8) * .8 * h.r, Math.cos(a) * 1.6 * h.r), stop && Math.sin(t * 5 + i) > .3 ? -.5 : 0);
    const sc = h.own === 'parent' ? 1.15 : .45 + .6 * S.houses[h.own].p; tO.scale.set(sc, sc, sc); tO.updateMatrix(); hens.setMatrixAt(i, tO.matrix);
  }); tO.rotation.set(0, 0, 0); hens.instanceMatrix.needsUpdate = true;
}

/* ---------- Транспорт ---------- */
function truck(cab, name, bg, fg) {
  const k = new Kit().box(1.8, 1.1, 1.9, 2.9, .5, 0, cab).box(1.55, 1, 1.8, 2.78, 1.6, 0, cab).box(1.3, .16, 1.7, 2.7, 2.6, 0, cab).add(new T.BoxGeometry(.9, .7, 1.7), 2.35, 2.8, 0, cab, 0, 0, -.5).glass(.12, .75, 1.6, 3.54, 1.68, 0).glass(.8, .65, 1.86, 2.95, 1.72, 0).box(.2, .4, 2, 3.84, .42, 0, '#e8ebec').box(.1, .5, 1.1, 3.82, .95, 0, '#2b3238');
  k.m('rib').box(5.5, 2.5, 2.05, -.75, .85, 0, bg).m().box(5.6, .14, 2.15, -.75, 3.32, 0, '#e8ebec').box(5.6, .24, 2.15, -.75, .8, 0, cab).box(7, .3, 1.3, 0, .5, 0, '#2b3238').glass(.08, .22, .34, 3.86, .78, .62).glass(.08, .22, .34, 3.86, .78, -.62); for (const s of [-.8, .8]) k.box(.08, .2, .3, -3.54, .9, s, '#d0281b').box(1.6, .5, .1, .9, .4, s * 1.2, '#aab2b7');
  for (const x of [2.8, -1.5, -2.6]) for (const z of [-.88, .88]) k.add(new T.CylinderGeometry(.46, .46, .32, 16), x, .46, z, '#1f2529', Math.PI / 2).add(new T.CylinderGeometry(.24, .24, .35, 10), x, .46, z, '#c9d0d4', Math.PI / 2);
  k.sign(name, 4.9, 1.15, -.7, 2.1, 1.04, 'z', { color: fg }); const g = k.mesh(), b = g.children[g.children.length - 1].clone(); b.position.z = -1.04; b.rotation.y = Math.PI; g.add(b); return g;
}
function lane(pts, off = 1.35) {
  const seg = pts.slice(1).map((p, i) => { const a = pts[i], L = Math.hypot(p[0] - a[0], p[1] - a[1]) || 1; return [-(p[1] - a[1]) / L, (p[0] - a[0]) / L]; });
  return pts.map((p, i) => { const a = seg[i - 1] || seg[i], b = seg[i] || a, same = a[0] * b[0] + a[1] * b[1] > .5; return new T.Vector2(p[0] + (same ? b[0] : a[0] + b[0]) * off, p[1] + (same ? b[1] : a[1] + b[1]) * off); });
}
function drive(mesh, pts, speed, o = {}) { const p = lane(pts); mesh.position.set(p[0].x, .1, p[0].y); const d = p[1].clone().sub(p[0]); mesh.rotation.y = Math.atan2(-d.y, d.x); FX.headlights(mesh, o.small ? 1.6 : 3.9); scene.add(mesh); cars.push({ m: mesh, p, i: 0, v: speed, wait: o.wait || 0, ...o }); }
function traffic() {
  const own = () => truck('#24508c', Sim.HOLDING.toUpperCase(), '#f6f7f7', '#24508c'), loop = { loop: true };
  drive(own(), [[-15, 15], [-15, -15], [-15, -45], [15, -45], [15, -15], [15, 15], [-15, 15]], 6, { loop: true, need: 'elev' });
  drive(truck('#e9a21f', 'КОРМ', '#f4efe0', '#8a5a10'), [[15, -45], [45, -45], [45, -15], [15, -15], [-15, -15], [-15, -45], [15, -45]], 5.4, { loop: true, need: 'mill' });
  drive(own(), [[45, 15], [45, 45], [15, 45], [-15, 45], [-15, 15], [15, 15], [45, 15]], 5.6, { loop: true, need: 'store' });
  drive(own(), [[15, 105], [15, 135], [45, 135], [45, 105], [15, 105]], 5.2, { loop: true, need: 'proc' });
  const car = (c, p, v) => drive(new Kit().car(0, 0, c).mesh(), p, v, { loop: true, small: true });
  car('#d8402f', [[-45, -15], [-45, 15], [-45, 45], [-15, 45], [-15, 15], [-15, -15], [-45, -15]], 8); car('#f1f1ec', [[15, 45], [45, 45], [45, 15], [45, -15], [15, -15], [15, 15], [15, 45]], 7.6); car('#3f73e6', [[-15, -45], [-45, -45], [-45, -15], [-15, -15], [-15, -45]], 7);
  car('#e9a21f', [[75, 105], [75, 135], [45, 135], [45, 105], [75, 105]], 7.2); cars[cars.length - 1].need = 'land'; car('#3fa867', [[15, 15], [15, 105], [45, 105], [75, 105], [75, 135], [45, 135], [15, 135], [15, 105], [15, 15]], 8); cars[cars.length - 1].need = 'land';
}
const send = {
  deal(c) { const b = Sim.BUYERS[c.who]; drive(truck(b.color, b.name.toUpperCase(), '#fbfbf9', b.color), [[33, 15], [15, 15], [15, 45], [15, 250]], 9); },
  grain() { drive(truck('#5b8c33', 'ЗЕРНО', '#f1dfae', '#6d5312'), [[170, -15], [45, -15], [15, -15], [-15, -15], [-15, -30]], 13); },
  feed() { drive(truck('#c77f1a', 'КОРМ', '#f4efe0', '#8a5a10'), [[15, 170], [15, 45], [15, 15], [15, 2]], 13); },
  ship(id) { const p = POS[id]; drive(truck('#d8402f', Sim.HOLDING.toUpperCase(), '#f6f7f7', '#d8402f'), p.x ? [[45, p.z], [45, -15], [45, 15], [4, 15]] : [[15, p.z], [15, 15], [4, 15]], 7); },
  live(id) { const p = POS[id]; drive(truck('#3c7a4a', 'ПТИЦЯ', '#f6f7f7', '#3c7a4a'), p.x ? [[45, p.z], [45, -15], [15, -15], [15, 15], [15, 45], [15, 250]] : [[15, p.z], [15, 15], [15, 45], [15, 250]], 9); },
  fill(id) { const p = POS[id]; drive(truck('#1f6fb5', 'КУРЧАТА', '#fff4c9', '#b07a08'), p.x ? [[170, -15], [45, -15], [45, p.z]] : [[170, -15], [45, -15], [15, -15], [15, p.z]], 14); }
};
/* готова продукція їде з цеху за межі мапи */
send.goods = () => drive(truck('#c8412e', 'СМАКОТА', '#fff4d6', '#c8412e'), [[40, 105], [15, 105], [15, 250]], 9);
send.sell = () => drive(truck('#5a6670', 'ГУРТ', '#eceff0', '#30383f'), [[33, 15], [15, 15], [15, 45], [15, 250]], 9);
function moveCars(dt) {
  for (let n = cars.length; n--;) {
    const c = cars[n], b = c.p[c.i + 1]; if (c.need && !(c.m.visible = c.need === 'land' ? !!S.land : S.b[c.need] > 0)) continue; if (!b) { if (c.loop) { c.i = 0; continue; } scene.remove(c.m); cars.splice(n, 1); continue; }
    const p = c.m.position, dx = b.x - p.x, dz = b.y - p.z, L = Math.hypot(dx, dz);
    let go = Math.min(L, c.v * dt * 1.0);
    /* не в'їжджати в авто попереду */
    const fx = Math.cos(c.m.rotation.y), fz = -Math.sin(c.m.rotation.y);
    if (cars.some(o => { if (o === c || !o.m.visible) return false; const ax = o.m.position.x - p.x, az = o.m.position.z - p.z, f = ax * fx + az * fz; return f > 0 && f < 8 && Math.abs(ax * fz - az * fx) < 1.4 && Math.cos(o.m.rotation.y - c.m.rotation.y) > .5; })) go = 0;
    if (L > .01) { p.x += dx / L * go; p.z += dz / L * go; const want = Math.atan2(-dz, dx); let d = want - c.m.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); c.m.rotation.y += d * Math.min(1, dt * 7); }
    if (L - go < .05) c.i++;
  }
}

/* ---------- Дим, пил, погода ---------- */
let pTex; function puff(x, y, z, col, r = 1.4) {
  if (smoke.length > 60) return; if (!pTex) { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(255,255,255,.9)'); q.addColorStop(.5, 'rgba(255,255,255,.4)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); pTex = new T.CanvasTexture(c); }
  const m = new T.Sprite(new T.SpriteMaterial({ map: pTex, color: col, transparent: true, depthWrite: false })); m.position.set(x, y, z); scene.add(m); smoke.push({ m, t: 0, r: r * 2.6 }); }
function weather() {
  const g = new T.BufferGeometry(), a = []; for (let i = 0; i < 1400; i++) { const x = rr(-95, 95), y = rr(0, 60), z = rr(-95, 95); a.push(x, y, z, x + .15, y + 1.7, z); }
  g.setAttribute('position', new T.Float32BufferAttribute(a, 3)); rain = new T.LineSegments(g, new T.LineBasicMaterial({ color: '#d6e8f5', transparent: true, opacity: .5 })); rain.visible = false; rain.frustumCulled = false; scene.add(rain);
}

/* ---------- Кадр ---------- */
const NIGHT = new T.Color('#5872b8'), NOON = new T.Color('#fff1d2'), DUSK = new T.Color('#ffb070'); let slow = 0, frames = 0, tOld = 0;
function frame(t, dt, run) {
  const h = S.t % 24, sunH = Math.sin((h - 5) / 15 * Math.PI) * (h > 5 && h < 20 ? 1 : 0), day = Math.min(1, Math.max(0, sunH * 2.6)), w = S.weather.k, dull = w === 'sun' ? 1 : w === 'cloud' ? .78 : .62;
  dayMul += (day - dayMul) * Math.min(1, dt * 2);
  const a = (h - 12.5) / 15; const far = view.x + view.z > 92 ? 1 : 0; sun.target.position.set(34 * far, 0, 72 * far); sun.position.set(-40 - 70 * a, 95, 40 + 50 * a + 20).normalize().multiplyScalar(200).add(sun.target.position);
  sun.color.copy(NIGHT).lerp(dayMul < .75 ? DUSK : NOON, Math.min(1, dayMul * 1.4)); sun.intensity = (.62 + 2.02 * dayMul) * dull;
  sky.intensity = .62 + 1.08 * dayMul; sky.color.set('#7f97e0').lerp(_c.set('#e4f1ff'), dayMul); MAT.glow.emissiveIntensity = (1 - dayMul) * 1.55; wind.value += ((w === 'rain' ? 2 : w === 'cloud' ? 1.4 : 1) - wind.value) * Math.min(1, dt);
  const s = Sim.season(S); season(s); snow.material.opacity += ((s === 3 ? .8 : 0) - snow.material.opacity) * Math.min(1, dt); frost.value = snow.material.opacity / .8;
  if (!calm) time.value = t; drawField(); drawHens(t);
  if (run) { moveCars(dt * Math.min(run, 2)); }
  if (!calm) {
    flags.forEach(f => { const p = f.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) + 3; p.setZ(i, Math.sin(x * 1.3 - t * 4) * .09 * x); } p.needsUpdate = true; });
    ducks.forEach((d, i) => { const q = t * .12 + i * 1.7; d.position.set(31 + Math.cos(q) * (4 + i), .05 + Math.sin(t * 2 + i) * .04, -61 + Math.sin(q * 1.3) * 4); d.rotation.y = Math.atan2(-Math.cos(q * 1.3) * 1.3, -Math.sin(q)); });
    clouds.forEach(c => { c.position.x += dt * 1.1; c.position.z -= dt * .5; if (c.position.x > 110) { c.position.x = -110; c.position.z = Math.random() * 180 - 60; } c.material.opacity = (w === 'sun' ? .4 : .75) * (.4 + .6 * dayMul); });
    if (run && S.b.mill && Math.random() < dt * 2.4 && S.grain > 1) puff(-9.2, 14, -64.9, '#eef0f0', 1.7);
    for (let i = smoke.length; i--;) { const p = smoke[i]; p.t += dt * .45; p.m.position.y += dt * 1.8; p.m.position.x += dt * .9; p.m.scale.setScalar(.3 + p.t * p.r); p.m.material.opacity = .55 * (1 - p.t); if (p.t >= 1) { scene.remove(p.m); p.m.material.dispose(); smoke.splice(i, 1); } }
    rain.position.set(view.x, 0, view.z); rain.visible = w === 'rain'; if (rain.visible) { const P = rain.geometry.attributes.position, A = P.array, v = 75; for (let i = 0; i < A.length; i += 6) { let y = A[i + 1] - dt * v; if (y < 0) y += 60; A[i + 1] = y; A[i + 4] = y + 1.7; } P.needsUpdate = true; }
  }
  // нова будівля пружно виростає, після продажу будівля легко підстрибує
  for (const id in pop) { const q = pop[id], g = groups[id]; q.t += dt; const k = q.big ? 1 - Math.exp(-5.5 * q.t) * Math.cos(11 * q.t) : 1 + Math.exp(-6 * q.t) * Math.sin(16 * q.t) * .09; g.scale.set(2 - k > 1.25 ? 1 : 1 + (1 - k) * .35, Math.max(.02, k), 2 - k > 1.25 ? 1 : 1 + (1 - k) * .35); if (q.t > 1.3) { g.scale.setScalar(1); delete pop[id]; } }
  if (goal) { const q = Math.min(1, dt * 3.2); view.x += (goal.x - view.x) * q; view.z += (goal.z - view.z) * q; if (Math.hypot(goal.x - view.x, goal.z - view.z) < .3) goal = null; }
  if (glide) { pan(vx * dt, vy * dt); const q = Math.exp(-dt * 4.5); vx *= q; vy *= q; if (Math.hypot(vx, vy) < 12) glide = 0; }
  if (intro > 0) intro -= dt; view.zoom += (view.tz - view.zoom) * Math.min(1, dt * (intro > 0 ? 2.4 : 10)); aim();
  const hh = base / view.zoom; FX.frame(time.value, dt, { day: dayMul, h, w, season: s, run, x: view.x, z: view.z, hh, hw: hh * W / H, px: H * renderer.getPixelRatio() / (2 * hh) }); if (frames % (LITE ? 4 : 2) === 0) renderer.shadowMap.needsUpdate = true; renderer.render(scene, cam);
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
/* точка над дахом будівлі або над серединою вільної ділянки */
const ROOF = { elev: 9, mill: 13, parent: 6, pump: 6, hatch: 11.5, kill: 9, store: 8.5, vet: 7.5, fuel: 7, lab: 10, gate: 5, field: 2, proc: 10, shop: 9.5, cafe: 10, land: 1 };
function labelAt(id) { const p = POS[id]; return project(p.x, id !== 'gate' && !S.b[id] ? id === 'land' ? 3 : 1 : HOUSES.includes(id) ? 6 : ROOF[id], p.z); }
/* після швидкого руху пальцем карта ще трохи ковзає */
let lastPan = 0; function drag(dx, dy) { const n = performance.now(), dt = Math.max(8, n - lastPan) / 1000; lastPan = n; glide = 0; goal = null; if (dt > .12) vx = vy = 0; else { vx += (dx / dt - vx) * .35; vy += (dy / dt - vy) * .35; } pan(dx, dy); }
function release() { glide = !calm && performance.now() - lastPan < 60 && Math.hypot(vx, vy) > 120 ? 1 : 0; }
function bounce(id) { if (groups[id] && !pop[id] && !calm) pop[id] = { t: 0 }; }
function pan(dx, dy) { const u = 2 * base / view.zoom / H, k = DIR.y; const r = -dx * u / 1.41421, f = -dy * u / k / 1.41421; view.x = Sim.clamp(view.x + r + f, -72, 82); view.z = Sim.clamp(view.z - r + f, -72, 126); }
function zoom(f, x, y) {
  const o = view.tz; view.tz = Sim.clamp(o * f, .8, 4); if (x === undefined) return;
  const k = 1 - o / view.tz; pan(-(x - W / 2) * k, -(y - H / 2) * k);
}
const ray = new T.Raycaster(), box = new T.Box3(), hitV = new T.Vector3();
function pickAt(x, y) {
  ray.setFromCamera(new T.Vector2(x / W * 2 - 1, 1 - y / H * 2), cam); let best, bd = 1e9;
  for (const id in POS) { if (id === 'land' ? S.land : away(id)) continue; const p = POS[id], h = id !== 'gate' && id !== 'field' && !S.b[id] ? 1 : p.h * .75; box.min.set(p.x - p.w / 2, 0, p.z - p.d / 2); box.max.set(p.x + p.w / 2, h, p.z + p.d / 2); if (id === 'field') { box.min.z = -43; } if (ray.ray.intersectBox(box, hitV)) { const d = hitV.distanceTo(ray.ray.origin); if (d < bd) { bd = d; best = id; } } }
  return best;
}
function mark(id) { ring.visible = !!id; if (id) { const p = POS[id]; ring.position.x = p.x; ring.position.z = id === 'field' ? 0 : p.z; ring.scale.set(p.w + 1, id === 'field' ? 87 : p.d + 1, 1); } }
/* плавний переліт камери; кнопка «Уся карта» по черзі показує ферму й ділянку за річкою */
let goal = null; function fly(x, z, k) { if (calm) { view.x = x; view.z = z; } else goal = { x, z }; view.tz = k; glide = 0; }
function tour() { const near = view.x + view.z > 92; if (S.land && !near) return fly(W > 900 ? 41 : 42.5, W > 900 ? 110 : 105.5, W > 900 ? 1.25 : Sim.clamp(W / 620, .62, 1)); const v = { ...view }; home(); const { x, z, tz } = view; Object.assign(view, { x: v.x, z: v.z, tz: v.tz }); fly(x, z, tz); }
function focus(id, z = 1.7) { const p = POS[id]; view.x = p.x; view.z = p.z; view.tz = Math.max(view.tz, z); }
function home() { const o = W > 900 ? 3.4 : 0, u = W > 900 ? 5 : 0; goal = null; view.x = 3 - o - u; view.z = 3 + o - u; view.tz = W > 900 ? .93 : 1; }

window.World = { info: () => renderer.info.render, init, frame, resize, labelAt, project, pan, drag, release, bounce, zoom, pickAt, mark, focus, home, tour, sync, relabel, send, POS, view, setState: s => { S = s; fieldKey = ''; sync(true); } };
})();
