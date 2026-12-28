// Малює картинки героїв, речей, чудовиськ і споруд для шкільної смужки гри та «Мого героя» з тих самих 3D-моделей.
// Потрібно лише тому, хто змінює моделі: npm i --no-save playwright, потім node tools/sprites.mjs [hero wear big pet show dig kart boss build thing arcade], частину картинок можна назвати так: arcade:chest або wear:w-owl,w-lion
// Для Blender: DUMP=<папка> node tools/sprites.mjs … викладає моделі, а малює їх python tools/blender.py sprites <папка> public/game
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const { chromium } = createRequire(process.env.RENDER_LIBS ? `${process.env.RENDER_LIBS}/x.js` : import.meta.url)('playwright');
const pub = fileURLToPath(new URL('../public', import.meta.url)), only = process.argv.slice(2);
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), page = await browser.newPage();
page.on('pageerror', (e) => console.error(e.stack));
await page.route('http://sprites/**', (r) => { const p = new URL(r.request().url()).pathname; return p === '/' ? r.fulfill({ contentType: 'text/html', body: '<body></body>' }) : r.fulfill({ contentType: 'text/javascript', body: readFileSync(['/soft.js', '/arcade.js', '/dump.js'].includes(p) ? fileURLToPath(new URL(`.${p}`, import.meta.url)) : pub + p) }); });
const DUMP = process.env.DUMP; if (DUMP) mkdirSync(DUMP, { recursive: true });
await page.exposeFunction('give', (n, info, bin) => { writeFileSync(`${DUMP}/${n}.bin`, Buffer.from(bin, 'base64')); writeFileSync(`${DUMP}/${n}.json`, JSON.stringify(info)); });
await page.goto('http://sprites/');
const out = await page.evaluate(async ([only, samples, raw]) => {
  const { softShot } = await import('/soft.js'), { dump, camOf, b64 } = await import('/dump.js'), gifts = [];
  const { makeHero, makeRide, WEAR, KIND_NAMES } = await import('/js/world/hero.js'), { T, weld, mesh, MAT, shade, studio, Q } = await import('/js/world/kit.js'), { COIN } = await import('/js/world/world.js'), { makeBoss, BOSS_BGS } = await import('/js/world/boss.js'), { blueprint, THEMES } = await import('/js/world/themes.js'), { HOMES } = await import('/js/world/homes.js'), { LANDS, NEW } = await import('/js/world/lands.js'), P = await import('/js/world/plots.js'); Q.k = 2;
  const S = 960, r = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); r.setClearColor(0, 0); r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; const env = studio(r, '#a9d2ff', '#e6dcec', '#fff2dc');
  const pics = {}, part = only.filter((x) => x.includes(':')).flatMap((x) => x.split(':')[1].split(',')), wanted = (n) => !part.length || part.some((x) => n.startsWith(x)), want = (k) => !only.length || only.some((x) => x.split(':')[0] === k);
  const shot = (name, obj, { w = 1, h = 1, size = 3, y = 1.28, px = 240, hold } = {}) => {
    if (!wanted(name)) return; if (typeof obj === 'function') obj = obj();
    const s = new T.Scene(), c = new T.PerspectiveCamera(16, w / h, 0.1, 60), d = size / 2 / Math.tan(Math.PI / 22.5), sun = new T.DirectionalLight('#fff0dc', 2.5); r.setSize(S * w, S * h, false); s.environment = env.texture; s.environmentIntensity = 0.5; sun.target.position.set(0, y, 0); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.02; sun.shadow.radius = 3; Object.assign(sun.shadow.camera, { left: -size * 0.8, right: size * 0.8, top: size * 0.8, bottom: -size * 0.8, near: 1, far: 26 });
    s.add(new T.HemisphereLight('#eef5ff', '#d5cbe0', 0.5), sun, sun.target, obj); sun.position.set(-4, 7, 8); c.position.set(0, y + 0.5, d); c.lookAt(0, y, 0);
    // Речі: сам герой лише закриває їх собою, кольору не лишає.
    if (hold) { hold.traverse((o) => { if (o.material) { o.material = o.material.clone(); o.material.colorWrite = false; o.renderOrder = -1; } }); s.add(hold); }
    if (raw) { const g = new T.Group(); g.add(obj); if (hold) g.add(hold); const d = dump(T, g, { name, size: [Math.round(px * w), Math.round(px * h)], cam: camOf(T, c) }); gifts.push(window.give(name, d.info, b64(d.all))); pics[name] = ''; return; }
    softShot(T, r, s, c, sun, { samples, spread: 1.2, ground: -0.2, skyPower: 2.1 }); const k = document.createElement('canvas'); k.width = px * w; k.height = px * h; const g = k.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(r.domElement, 0, 0, k.width, k.height); pics[name] = k.toDataURL('image/webp', 0.86);
  };
  const pose = (o, yaw) => { o.pose('idle'); for (let i = 0; i < 4; i++) o.tick(0); o.rotation.y = yaw; return o; };
  const still = Math.random; Math.random = () => 0;
  for (const kind of KIND_NAMES) {
    if (want('hero')) shot(`h-${kind}`, () => pose(makeHero({ kind }), 0.62));
    // Річ — це різниця між одягненим і звичайним героєм: малюємо одягненого, а звичайний закриває все своє.
    if (want('wear')) for (const w of Object.keys(WEAR)) if (wanted(`w-${kind}-${w}`)) { const o = pose(makeHero({ kind, wear: [w], bare: true }), 0.62), base = pose(makeHero({ kind }), 0.62); shot(`w-${kind}-${w}`, o, { hold: base }); }
  }
  if (want('big')) for (const [i, kind] of KIND_NAMES.entries()) if (wanted(`big-${kind}`)) { const o = makeHero({ kind }); o.pose(['cheer', 'wave', 'wave', 'cheer', 'idle', 'wave', 'idle', 'wave', 'cheer', 'idle'][i % 10]); for (let k = 0; k < 40; k++) o.tick(0.0205); o.rotation.y = -0.35; shot(`big-${kind}`, o, { size: 2.95, y: 1.27, px: 560 }); }
  if (want('kart')) for (const [n, c] of [['a', '#e5383b'], ['b', '#2f7de1'], ['c', '#38b27a'], ['d', '#ff9a2e']]) { const o = makeRide('kart', c, makeHero()); o.hero.visible = false; o.rotation.y = -0.45; shot(`kart-${n}`, o, { w: 1.4, size: 2.1, y: 0.75, px: 168 }); }
  // Машинка з кожним героєм, якщо дивитися ззаду: для траси.
  if (want('rear')) for (const kind of KIND_NAMES) if (wanted(`rear-${kind}`)) { const o = makeRide('kart', '#e5383b', makeHero({ kind })); for (let i = 0; i < 3; i++) o.tick(0); o.rotation.y = Math.PI / 2;
    const K = await import('/js/world/kit.js'), tube = (z) => K.put(new T.CylinderGeometry(0.075, 0.095, 0.34, 14).rotateZ(Math.PI / 2), '#cfd7e8', [-1.06, 0.2, z]), hole = (z) => K.put(new T.CylinderGeometry(0.05, 0.05, 0.02, 14).rotateZ(Math.PI / 2), '#1b2140', [-1.236, 0.2, z]);
    o.add(mesh(weld(tube(0.2), tube(-0.2), hole(0.2), hole(-0.2), ...[-1, 1].map((q) => K.put(K.box(0.08, 0.15, 0.2, 0.05), '#ffd23f', [-0.97, 0.43, q * 0.33])), K.put(K.box(0.06, 0.17, 0.3, 0.04), '#ffffff', [-0.97, 0.43, 0]), K.put(K.box(0.02, 0.05, 0.2, 0.01), '#2f7de1', [-1.01, 0.43, 0])), MAT.solid));
    // Камера в грі дивиться на машинку трохи згори.
    const tip = new T.Group(); tip.add(o); tip.rotation.x = 0.27; shot(`rear-${kind}`, tip, { size: 2.75, y: 0.8, px: 280 }); }
  if (want('boss')) for (const bg of BOSS_BGS) if (wanted(`boss-${bg}`)) { const o = makeBoss(bg); o.tick(0.4); o.rotation.y = -0.4; shot(`boss-${bg}`, o, { size: 3.9, y: 1.36, px: 340 }); }
  if (want('build')) for (const k of ['castle', 'rocket', 'temple', 'pyramid', 'ginger', 'high', 'barn', 'fossil', 'hut', 'fort', 'mill', 'school', 'tree', 'pearl', 'ice', 'pumpkin', 'dream', 'books']) if (wanted(`build-${k}`)) { const o = mesh(shade(weld(blueprint(k)), 0.7), MAT.solid); o.rotation.y = -0.25; shot(`build-${k}`, o, { size: 5, y: k === 'tree' ? 2.3 : HOMES[k] ? 2.14 : 2.25, px: 300 }); }
  if (want('thing')) { const o = mesh(COIN()); o.rotation.y = 0.5; shot('coin', o, { size: 0.62, y: 0, px: 96 }); const T0 = THEMES.meadow(), T1 = THEMES.school(); [T0.obstacle[0], T0.obstacle[1], T1.obstacle[0]].forEach((g, i) => { const o = mesh(shade(g, 0.7)); o.rotation.y = 0.5; shot(`ob-${i}`, o, { size: 1.7, y: 0.36, px: 130 }); }); }
  // Перешкоди на доріжці: свої в кожного світу.
  if (want('path')) for (const [bg, make] of Object.entries({ ...THEMES, ...LANDS })) if (bg !== 'my') make().obstacle.forEach((g, i) => { if (!wanted(`ob-${bg}`)) return; g.computeBoundingBox(); const B = g.boundingBox, h = B.max.y, wide = (B.max.x - B.min.x) * 0.95 + (B.max.z - B.min.z) * 0.4; shot(`ob-${bg}-${i}`, () => { const o = mesh(shade(g, 0.7)); o.rotation.y = -0.4; return o; }, { size: Math.max(1.7, h * 1.12, wide * 1.06), y: Math.max(0.36, h / 2 - 0.05), px: 130 }); });
  // Підйом, сад і потяг друзів.
  const worlds = Object.entries({ ...THEMES, ...LANDS }).filter(([k]) => k !== 'my');
  if (want('isle')) { for (const [bg, make] of worlds) if (wanted(`isle-${bg}`)) shot(`isle-${bg}`, () => { const o = mesh(P.isle(bg, make(), 1.05, 2), MAT.solid); o.rotation.x = 0.1; return o; }, { w: 1.6, size: 1.75, y: -0.52, px: 150 });
    if (wanted('summit')) shot('summit', () => { const o = new T.Group(), b = mesh(P.banner(), MAT.solid); b.position.set(-0.15, 0, 0); o.add(mesh(P.isle('meadow', THEMES.meadow(), 1.05, 2), MAT.solid), b); o.rotation.x = 0.1; return o; }, { size: 3.4, y: 0.52, px: 200 }); if (wanted('lift')) shot('lift', () => mesh(P.balloons(), MAT.shiny), { w: 0.85, size: 2.9, y: 0.65, px: 170 }); }
  if (want('grow')) { for (const [bg] of worlds) if (bg !== 'zoshyt' && wanted(`grow-${bg}`)) P.grown(bg, 1.9, 1.75).forEach((g, i) => shot(`grow-${bg}-${i}`, () => { const o = mesh(g, MAT.solid); o.rotation.y = 0.25; return o; }, { size: 2.12, y: 0.96, px: 150 }));
    if (wanted('sprout')) shot('sprout', () => mesh(P.sprout(), MAT.solid), { size: 0.95, y: 0.34, px: 80 }); if (wanted('bed')) for (const [n, c] of [['', '#7a4c2a'], ['-candy', '#6b3a20'], ['-space', '#3b2c86'], ['-winter', '#8fb0d8']]) shot(`bed${n}`, () => { const o = mesh(P.bed(c), MAT.solid); o.rotation.x = 0.16; return o; }, { w: 2.6, size: 0.86, y: 0.08, px: 72 }); if (wanted('can')) shot('can', () => mesh(P.can(), MAT.shiny), { w: 1.4, size: 0.85, y: 0.05, px: 90 }); }
  if (want('train')) { const o = makeRide('train', '#e5383b', makeHero()); o.hero.visible = false; o.rotation.y = -0.16; shot('loco', o, { w: 1.35, size: 2.05, y: 0.88, px: 190 }); for (let i = 0; i < 6; i++) shot(`wagon-${i}`, () => { const g = mesh(P.wagon(i), MAT.shiny); g.rotation.y = -0.16; return g; }, { w: 1.75, size: 1.22, y: 0.5, px: 112 }); }
  if (want('air')) { const A = await import('/arcade.js'); for (const [n, f] of Object.entries(A.FLY)) shot(`fly-${n}`, f, { w: 1.2, size: 2.75, y: 0.36, px: 130 }); for (const n of ['lolly', 'donut', 'cupcake']) shot(`fly-${n}`, () => { const g = shade(NEW[n](), 0.6); g.center(); const o = mesh(g); o.rotation.set(n === 'donut' ? 1.1 : 0.15, -0.3, 0.2); return o; }, { size: n === 'lolly' ? 2.5 : 1.9, y: 0, px: 110 }); shot('fly-camel', () => { const g = shade(NEW.camel(), 0.6); g.center(); return mesh(g); }, { w: 1.2, size: 2.4, y: 0, px: 130 }); }
  if (want('arcade')) {
    const A = await import('/arcade.js');
    A.TONES.forEach((_, i) => { shot(`balloon-${i}`, A.balloon(i), { size: 3, y: -0.2, h: 1.2, px: 200 }); shot(`fish-${i}`, A.fish(i), { w: 1.3, size: 2.66, y: 0.02, px: 200 }); });
    shot('plane', A.plane(), { w: 1.5, size: 2.9, y: 0.62, px: 250 }); shot('saucer', A.saucer(), { w: 1.6, size: 2.3, y: 0.5, px: 230 });
    [0, 1].forEach((d) => shot(`cloud-${d}`, A.cloudy(d), { w: 1.7, size: 2, y: d ? -0.06 : 0.12, px: 200 })); [0, 1, 2].forEach((k) => shot(`chest-${k}`, A.chest(k), { w: 1.1, size: 2.5, y: 0.78, px: 210 }));
    for (const n of A.SOILS) for (const f of [0, 1]) shot(`hole-${n}-${f}`, A.burrow(n, !!f), { w: 2.2, size: 1.62, y: 0.14, px: 140 });
    A.TONES.forEach((_, i) => { shot(`target-${i}`, () => A.target(i), { size: 2.5, y: 0, px: 190 }); shot(`egg-${i}`, () => A.egg(i), { w: 0.9, size: 3, y: 0.92, px: 200 }); shot(`rock-${i}`, () => A.asteroid(i), { w: 1.1, size: 2.45, y: 0, px: 190 }); shot(`potion-${i}`, () => A.potion(i), { w: 0.8, size: 2.95, y: 0.28, px: 220 }); });
    ['dino', 'dragon', 'turtle', 'penguin', 'owl', 'dino'].forEach((kind, i) => shot(`hatch-${i}`, () => { const b = makeHero({ kind }); b.pose('cheer'); for (let n = 0; n < 5; n++) b.tick(0.05); return A.hatch(i, b); }, { w: 0.9, size: 3, y: 0.92, px: 200 }));
    shot('shell', () => A.shell(), { w: 0.9, size: 3, y: 0.92, px: 200 }); shot('ball', () => A.ball(), { size: 2.2, y: 0, px: 160 }); shot('gem', () => A.gem(), { size: 2.5, y: 0.1, px: 170 }); shot('ship', () => A.ship(), { w: 0.85, size: 3.9, y: 0.08, px: 260 });
    [0, 1, 2].forEach((k) => shot(`cauldron-${k}`, () => A.cauldron(k), { size: 3.9, y: 0.66, px: 230 }));
  }
  if (want('arc3')) {
    const A = await import('/arcade.js');
    A.TONES.forEach((_, i) => { shot(`lily-${i}`, () => A.lily(i), { w: 1.85, size: 1.7, y: 0.02, px: 150 }); shot(`hoop-${i}`, () => A.hoop(i), { w: 1.1, size: 2.75, y: 0.06, px: 210 }); shot(`pin-${i}`, () => A.pin(i), { w: 0.5, size: 2.95, y: -0.02, px: 170 }); shot(`circus-${i}`, () => A.circus(i), { size: 2.75, y: 0.1, px: 190 }); });
    shot('basket', () => A.basket(), { size: 2.2, y: 0, px: 160 }); shot('bowl', () => A.bowl(), { size: 2.2, y: 0, px: 170 }); shot('barrel', () => A.barrel(), { w: 0.6, size: 3.1, y: 0.16, px: 230 }); shot('mount', () => A.mount(), { size: 2.3, y: 0, px: 150 });
  }
  if (want('arc4')) {
    const A = await import('/arcade.js');
    A.TONES.forEach((_, i) => { shot(`chute-${i}`, () => A.chute(i), { size: 3.05, y: -0.05, px: 190 }); shot(`duck-${i}`, () => A.duck(i), { size: 2.75, y: 0.36, px: 190 }); });
    shot('halves', () => A.halves(), { size: 2.95, y: 0, px: 190 }); shot('snake', () => A.snake(), { size: 2.95, y: 0, px: 190 }); shot('wicker', () => A.wicker(), { w: 1.25, size: 2.35, y: 0.06, px: 190 }); shot('sling', () => A.sling(), { w: 0.75, size: 2.95, y: -0.1, px: 220 });
  }
  if (want('arc2')) {
    const A = await import('/arcade.js'); [0, 1].forEach((k) => shot(`porch-${k}`, () => A.porch(k), A.DOOR_SHOT)); [0, 1].forEach((k) => shot(`claw-${k}`, () => A.claw(k), { size: 2.7, y: -0.24, px: 150 })); shot('panel', () => A.panel(), { w: 2.1, size: 1.75, y: 0.42, px: 110 });
    A.TONES.forEach((_, i) => { shot(`door-${i}`, () => A.door(i), A.DOOR_SHOT); shot(`caps-${i}`, () => { const b = makeHero({ kind: ['bunny', 'cat', 'bear', 'unicorn', 'penguin', 'panda'][i] }); b.pose('cheer'); for (let n = 0; n < 5; n++) b.tick(0.05); return A.capsule(i, b); }, { size: 2.35, y: 0, px: 190 }); shot(`food-${i}`, () => A.food(i, NEW), { size: 2.5, y: 0, px: 170 }); });
    [0, 1, 2].forEach((k) => { shot(`yum-${k}`, () => A.yum(k), { size: 3.7, y: 0.2, px: 300 }); shot(`ghost-${k}`, () => A.ghost(k), { size: 2.35, y: 0.06, px: 110 }); });
  }
  if (want('paint')) { const A = await import('/arcade.js'); for (let i = 0; i < 8; i++) shot(`pot-${i}`, () => A.pot(i), { size: 3.0, y: 0.34, px: 220 }); shot('brush', () => A.brush(), { size: 2.7, x: 0.3, y: 0.42, px: 180 }); }
  // Концерт і політ: інструменти малюємо поверх лиса, щоб вони збіглися з будь-яким героєм.
  if (want('show')) { const W = await import('/js/world/shows.js');
    W.TUNES.forEach((n, i) => shot(`band-${i}`, () => { const parts = W.BAND[n][1](); const o = parts.length ? mesh(shade(weld(parts), 0.5), MAT.shiny) : new T.Group(); if (!parts.length) [-1, 1].forEach((k) => { const m = mesh(W.maraca(k < 0 ? '#4cc38a' : '#ff9f43'), MAT.shiny); m.rotation.z = Math.PI - k * 0.25; m.position.set(k * 0.46, 0.42, 0.3); o.add(m); }); o.rotation.y = 0.62; return o; }, { hold: pose(makeHero({ kind: 'fox' }), 0.62) }));
    shot('mic', () => mesh(W.mic(), MAT.shiny), { w: 0.5, size: 1.5, y: 0.62, px: 110 }); [0, 1, 2].forEach((i) => shot(`note-${i}`, () => mesh(W.NOTE(), new T.MeshStandardMaterial({ color: ['#ff5d73', '#ffd84a', '#4aa8ff'][i], roughness: 0.4 })), { size: 0.78, y: 0.16, px: 60 }));
    shot('craft', () => { const o = makeRide('craft', '#e5383b', makeHero()); o.hero.visible = false; o.speed = 5; o.tick(0.05); o.rotation.y = 0.35; return o; }, { size: 3.4, y: 1.35, px: 200 }); W.PLANETS.forEach((f, i) => shot(`planet-${i}`, () => { const o = mesh(shade(weld(f()), 0.6), MAT.solid); o.rotation.y = 0.2; return o; }, { size: [3.9, 2.3, 2.3, 3.2, 3.4, 3][i], y: 0, px: 130 }));
    shot('moon', () => { const o = new T.Group(), m = mesh(W.moon(), MAT.solid), b = mesh(P.banner(), MAT.solid); m.scale.set(2, 0.85, 1.4); m.position.y = -0.85; b.position.set(1.12, -0.2, 0); o.add(m, b); return o; }, { w: 1.3, size: 3.6, y: 0.2, px: 170 }); }
  if (want('dig')) { const W = await import('/js/world/shows.js'); W.LOOT.forEach((f, i) => shot(`dig-${i}`, () => { const o = mesh(shade(weld(f()), 0.5), MAT.shiny); o.rotation.y = 0.35; return o; }, { size: 1.12, y: 0, px: 110 })); shot('worm', () => { const o = mesh(shade(weld(W.WORM()), 0.5), MAT.shiny); o.rotation.y = -0.35; return o; }, { w: 0.6, size: 1.05, y: 0.38, px: 90 }); shot('spade', () => { const o = mesh(shade(weld(W.SPADE()), 0.4), MAT.shiny); o.rotation.y = 0.9; return o; }, { size: 1.3, y: -0.35, px: 90 }); }
  // Поле командної гри: клітинки двох кольорів і ще вільні.
  if (want('field')) { const K = await import('/js/world/kit.js'), C = ['#e5384f', '#e5384f', '#ffffff', '#ffffff', '#2f7de1', '#e5384f', '#2f7de1', '#2f7de1', '#ffffff']; shot('field', () => { const o = mesh(shade(weld(K.put(K.box(3.1, 0.24, 3.1, 0.14), '#5a6bb0', [0, -0.12, 0]), C.map((c, i) => K.put(K.box(0.86, 0.3, 0.86, 0.12), c, [(i % 3 - 1) * 0.96, 0.13, (Math.floor(i / 3) - 1) * 0.96]))), 0.3), MAT.shiny), g = new T.Group(); o.rotation.y = 0.5; g.add(o); g.rotation.x = 0.55; return g; }, { size: 3.9, y: 0, px: 180 }); }
  if (want('cake')) {
    const W = await import('/js/world/shows.js'), body = (parts, turn = 0.2) => () => { const o = mesh(shade(weld(parts), 0.35), MAT.shiny); o.rotation.y = turn; return o; }, frame = { size: 3.1, y: 1.4, px: 250 }, up = (f, y = 0.4) => () => { const g = new T.Group(), o = f(); o.position.y = y; g.add(o); return g; };
    for (const t of ['berry', 'choco', 'mint', 'sky']) W.CAKE(t).forEach((f, k) => { if (wanted(`cake-${t}-${k}`)) shot(`cake-${t}-${k}`, up(body(f())), frame); });
    shot('cake-table', body(W.TABLE(0.34)), frame); shot('cake-fire', up(() => { const o = new T.Mesh(weld(W.FIRE()), new T.MeshBasicMaterial({ color: '#ffd25a' })); o.rotation.y = 0.2; return o; }), frame);
    shot('cake-icon', () => { const g = new T.Group(); W.CAKE('berry').forEach((f) => g.add(mesh(shade(weld(f()), 0.35), MAT.shiny))); g.rotation.y = 0.2; return g; }, { size: 2.02, y: 0.86, px: 150 }); shot('whisk', body(W.WHISK(), 0.3), { size: 1.05, y: -0.2, px: 80 });
  }
  if (want('pet')) { const { makePet, PET_NAMES } = await import('/js/world/pets.js'); for (const k of PET_NAMES) shot(`pet-${k}`, () => { const o = makePet(k); o.tick(0.25); o.rotation.y = 0.45; return o; }, { size: k === 'crab' ? 1.36 : 1.12, y: k === 'crab' ? 0.36 : 0.4, px: 180 }); }
  Math.random = still; await Promise.all(gifts); return pics;
}, [only.filter((x) => !/^\d/.test(x)), Number(only.find((x) => /^\d/.test(x)) ?? 24), !!DUMP]);
mkdirSync(`${pub}/game`, { recursive: true });
if (!DUMP) for (const [n, u] of Object.entries(out)) writeFileSync(`${pub}/game/${n}.webp`, Buffer.from(u.split(',')[1], 'base64'));
console.log(Object.keys(out).length); await browser.close();
