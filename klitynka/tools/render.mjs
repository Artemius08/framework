// Малює 3D-сцени з tools/scenes.js у public/bg і власні моделі в public/pics.
// Потрібно лише тому, хто змінює сцени. Перед запуском: npm i --no-save three esbuild playwright && npx playwright install chromium
// Запуск: node tools/render.mjs [назви]   наприклад: node tools/render.mjs forest cloud
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const need = createRequire(process.env.RENDER_LIBS ? `${process.env.RENDER_LIBS}/x.js` : import.meta.url);
const { chromium } = need('playwright'), esbuild = need('esbuild');

const at = (p) => fileURLToPath(new URL(p, import.meta.url));
// Моделі світів беруть three з /vendor, тут його замінює повна бібліотека.
const vendor = { name: 'vendor', setup: (b) => b.onResolve({ filter: /^\/vendor\/three/ }, () => ({ path: at('./three-entry.js') })) };
const code = (await esbuild.build({ entryPoints: [at('./scenes.js')], bundle: true, write: false, format: 'iife', plugins: [vendor], nodePaths: [process.env.RENDER_LIBS ? `${process.env.RENDER_LIBS}/node_modules` : at('../node_modules')] })).outputFiles[0].text;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage();
await page.setContent('<body></body>');
await page.addScriptTag({ content: code });
const [scenes, models] = await page.evaluate(() => window.names), asked = process.argv.slice(2);
const save = async (png, file, scale, quality) => {
  const url = await page.evaluate(async ([src, k, q]) => {
    const im = new Image(); im.src = src; await im.decode();
    const c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
    const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, c.width, c.height);
    return c.toDataURL('image/webp', q);
  }, [png, scale, quality]);
  writeFileSync(at(file), Buffer.from(url.split(',')[1], 'base64'));
};
// Верхня або нижня третина сцени, що до середини поступово прозорішає.
const strip = async (png, low, file) => {
  const url = await page.evaluate(async ([src, low]) => {
    const im = new Image(); im.src = src; await im.decode();
    const c = document.createElement('canvas'), H = c.height = Math.round(im.height * 0.34); c.width = im.width;
    const x = c.getContext('2d'); x.drawImage(im, 0, low ? H - im.height : 0);
    const g = x.createLinearGradient(0, low ? 0 : H, 0, low ? H : 0); g.addColorStop(0, '#0000'); g.addColorStop(0.24, '#000'); x.globalCompositeOperation = 'destination-in'; x.fillStyle = g; x.fillRect(0, 0, c.width, H);
    return c.toDataURL('image/webp', 0.88);
  }, [png, low]);
  writeFileSync(at(`../public/bg/${file}.webp`), Buffer.from(url.split(',')[1], 'base64'));
};
for (const name of asked.length ? asked : [...scenes, ...models]) {
  const scene = scenes.includes(name);
  const png = await page.evaluate(([n, s]) => window.draw(n, 1, s), [name, Number(process.env.SAMPLES) || (scene ? 40 : 64)]);
  if (name === 'zoshyt-v') { await strip(png, 0, 'zoshyt-top'); await strip(png, 1, 'zoshyt-bottom'); console.log(name); continue; }
  await save(png, scene || name === 'cloud' ? `../public/bg/${name}.webp` : `../public/pics/${name}.webp`, 1, 0.88);
  if (scene) await save(png, `../public/bg/${name}-s.webp`, 560 / 2560, 0.86);
  console.log(name);
}
await browser.close();
