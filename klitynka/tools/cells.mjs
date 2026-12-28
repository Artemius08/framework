// Малює клітинки-світи: плакат першого екрана (board) й обкладинки вправ (tiles). node tools/cells.mjs [board bare tiles] [світи] [проб]
// Для Blender: DUMP=<папка> node tools/cells.mjs …, далі python tools/blender.py cells <папка> public/bg
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const { chromium } = createRequire(process.env.RENDER_LIBS ? `${process.env.RENDER_LIBS}/x.js` : import.meta.url)('playwright');
const pub = fileURLToPath(new URL('../public', import.meta.url)), here = fileURLToPath(new URL('.', import.meta.url)), args = process.argv.slice(2), what = args.filter((x) => !/^\d/.test(x)), samples = Number(args.find((x) => /^\d/.test(x)) ?? 64), out = process.env.OUT ?? `${pub}/bg`;
const names = ['meadow', 'school', 'forest', 'sea', 'space', 'winter', 'autumn', 'rainbow', 'zoshyt', 'jungle', 'desert', 'candy', 'city', 'farm', 'castle', 'dino', 'mountains', 'toys'], some = names.filter((n) => what.includes(n)), list = some.length ? some : names, jobs = [...(!what.length || what.includes('board') ? ['board'] : []), ...(!what.length || what.includes('bare') ? list.map((n) => `cell-${n}`) : []), ...(!what.length || what.includes('tiles') || (some.length && !what.includes('bare')) ? list.map((n) => `tile-${n}`) : [])];
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
await Promise.all([0, 1, 2].map(async () => {
  const page = await browser.newPage(); page.on('pageerror', (e) => console.error(e.stack)); page.on('console', (m) => m.type() === 'error' && console.error(m.text().slice(0, 900)));
  await page.route('http://cells/**', (r) => { const p = new URL(r.request().url()).pathname; return p === '/' ? r.fulfill({ contentType: 'text/html', body: '<body></body>' }) : r.fulfill({ contentType: 'text/javascript', body: readFileSync(['/soft.js', '/dump.js'].includes(p) ? here + p.slice(1) : pub + p) }); });
  if (process.env.DUMP) { mkdirSync(process.env.DUMP, { recursive: true }); await page.exposeFunction('give', (n, info, bin) => { writeFileSync(`${process.env.DUMP}/${n}.bin`, Buffer.from(bin, 'base64')); writeFileSync(`${process.env.DUMP}/${n}.json`, JSON.stringify(info)); }); }
  await page.goto('http://cells/');
  while (jobs.length) {
    const job = jobs.shift();
    const url = await page.evaluate(async ([job, samples, raw]) => {
      const { T, studio } = await import('/js/world/kit.js'), { Board, makeCell } = await import('/js/world/cells.js'), { softShot } = await import('/soft.js');
      const board = job === 'board', bare = job.startsWith('cell-'), [w, h] = board ? [1800, 1500] : bare ? [960, 768] : [900, 900], r = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); r.setClearColor(0, 0); r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.setSize(w, h, false);
      let scene, cam, sun;
      if (board) { const b = new Board({ env: studio(r, '#9fd0ff', '#cfd8ee', '#fff2dc'), still: true, shadow: 3072 }); b.resize(w, h); b.t = 0; b.tick(0.0001); b.hero.pose('wave'); for (let i = 0; i < 20; i++) b.hero.tick(0.03); ({ scene, cam, sun } = b); b.sh.material.opacity = 0.42; scene.children.find((o) => o.isHemisphereLight).intensity = 0.35; } else {
        const bg = job.slice(5), c = makeCell(bg, { still: true, bare }); scene = new T.Scene(); scene.add(c); const env = studio(r, '#9fd0ff', '#cfd8ee', '#fff2dc'); scene.environment = env.texture; scene.environmentIntensity = 0.45; scene.add(new T.HemisphereLight('#e8f2ff', '#c9d3ec', 0.35));
        sun = new T.DirectionalLight('#fff0d6', 2.7); sun.position.set(-7, 13, 6); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.02; sun.shadow.radius = 4; Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 34 }); scene.add(sun, sun.target);
        const sh = new T.Mesh(new T.PlaneGeometry(30, 30).rotateX(-Math.PI / 2), new T.ShadowMaterial({ color: '#2a3f86', opacity: 0.34 })); sh.position.y = -1.1; sh.receiveShadow = true; scene.add(sh);
        cam = new T.PerspectiveCamera(bare ? 12 : 15, w / h, 1, 80); const a = Math.PI / 4, e = bare ? 0.5 : 0.56, d = bare ? 25 : 24.5, y = bare ? 0.1 : 0.42; cam.position.set(Math.sin(a) * Math.cos(e) * d, y + Math.sin(e) * d, Math.cos(a) * Math.cos(e) * d); cam.lookAt(0, y, 0); cam.updateProjectionMatrix();
      }
      if (raw) { const { dump, camOf, b64 } = await import('/dump.js'), to = board ? 1800 : bare ? 560 : 640, d = dump(T, scene, { name: job, size: [to, Math.round(to * h / w)], cam: camOf(T, cam) }); await window.give(job, d.info, b64(d.all)); r.dispose(); r.forceContextLoss(); return ''; }
      softShot(T, r, scene, cam, sun, { samples }); const k = document.createElement('canvas'), to = board ? 1800 : bare ? 560 : 640; k.width = to; k.height = to * h / w; const g = k.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(r.domElement, 0, 0, k.width, k.height);
      // Тінь тане до країв картинки, щоб не було видно, де вона закінчується.
      g.globalCompositeOperation = 'destination-in';
      if (board) for (const f of [g.createLinearGradient(0, 0, k.width, 0), g.createLinearGradient(0, 0, 0, k.height)]) { [[0, '#0000'], [0.025, '#000'], [0.975, '#000'], [1, '#0000']].forEach(([p, c]) => f.addColorStop(p, c)); g.fillStyle = f; g.fillRect(0, 0, k.width, k.height); }
      else { const f = g.createRadialGradient(0, 0, 0.44, 0, 0, 0.5); f.addColorStop(0, '#000'); f.addColorStop(1, '#0000'); g.setTransform(k.width, 0, 0, k.height * (bare ? 1.2 : 1.04), k.width / 2, k.height / 2); g.fillStyle = f; g.fillRect(-0.6, -0.6, 1.2, 1.2); }
      const u = k.toDataURL('image/webp', 0.86); r.dispose(); r.forceContextLoss(); return u;
    }, [job, samples, !!process.env.DUMP]);
    if (!url) { console.log(job); continue; } const buf = Buffer.from(url.split(',')[1], 'base64'); writeFileSync(`${out}/${job}.webp`, buf); console.log(job, buf.length);
  }
}));
await browser.close();
