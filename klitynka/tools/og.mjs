// Картинки для перегляду посилань (public/og) і значки застосунку (public/icons). Запуск: node tools/og.mjs. Потрібен Playwright.
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { extname } from 'node:path';

const { chromium } = createRequire(process.env.RENDER_LIBS ? `${process.env.RENDER_LIBS}/x.js` : import.meta.url)('playwright');
const PUBLIC = fileURLToPath(new URL('../public', import.meta.url)), TYPE = { '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const css = `@font-face{font-family:G;src:url(/fonts/geologica-cyrillic.woff2);font-weight:100 900;unicode-range:U+400-52F}@font-face{font-family:G;src:url(/fonts/geologica-latin.woff2);font-weight:100 900}
*{box-sizing:border-box;margin:0}body{font-family:G,sans-serif;color:#14204a;width:100vw;height:100vh;overflow:hidden;position:relative}
.logo{position:absolute;left:64px;top:56px;display:flex;gap:16px;align-items:center;font-weight:800;font-size:38px;letter-spacing:-.03em}.logo img{width:62px}`;
const GRID = 'background-color:#f4f7fc;background-image:linear-gradient(#dbe6f4 1.5px,transparent 1.5px),linear-gradient(90deg,#dbe6f4 1.5px,transparent 1.5px);background-size:42px 42px';
const main = (name, title) => `<style>${css}body{${GRID}}h1{position:absolute;left:64px;top:176px;width:560px;font-size:74px;line-height:.98;font-weight:860;letter-spacing:-.05em}
.w{position:absolute;width:300px}.w img{width:100%;display:block}</style><div class="logo"><img src="/icon.svg">${name}</div><h1>${title}</h1>
${[['meadow', 610, 48], ['space', 880, 6], ['sea', 640, 318], ['autumn', 910, 276]].map(([w, x, y]) => `<div class="w" style="left:${x}px;top:${y}px"><img src="/bg/cell-${w}.webp"></div>`).join('')}`;
const world = (w) => `<style>${css}body{background:url(/bg/${w}.webp) center/cover}.logo{background:#fff;border-radius:22px;padding:12px 26px 12px 14px;left:48px;top:44px}.logo img{width:54px}.c{position:absolute;right:24px;bottom:-6px;width:640px;filter:drop-shadow(0 18px 30px rgba(20,32,74,.32))}</style><img class="c" src="/bg/cell-${w}.webp"><div class="logo"><img src="/icon.svg"></div>`;
const icon = (k) => `<style>*{margin:0}body{background:${k < 1 ? '#2447d8' : 'transparent'};width:100vw;height:100vh;display:grid;place-items:center}img{width:${k * 100}%}</style><img src="/icon.svg">`;
const JOBS = {
  'og/uk.jpg': [main('Клітинка', 'Вправи, у які діти хочуть гратися ще раз'), 1200, 630], 'og/en.jpg': [main('Klitynka', 'Exercises children want to play again'), 1200, 630],
  ...Object.fromEntries(['zoshyt', 'school', 'meadow', 'forest', 'space', 'sea', 'winter', 'autumn', 'rainbow', 'jungle', 'desert', 'candy', 'city', 'farm', 'castle', 'dino', 'mountains', 'toys'].map((w) => [`og/${w}.jpg`, [world(w), 1200, 630]])),
  'icons/192.png': [icon(1), 192, 192], 'icons/512.png': [icon(1), 512, 512], 'icons/mask.png': [icon(0.8), 512, 512], 'icons/touch.png': [icon(0.9), 180, 180],
};
const b = await chromium.launch(), page = await b.newPage();
await page.route('**/*', (r) => {
  const p = new URL(r.request().url()).pathname;
  if (p === '/page') return r.fulfill({ contentType: 'text/html; charset=utf-8', body: html });
  try { return r.fulfill({ contentType: TYPE[extname(p)], body: readFileSync(PUBLIC + p) }); } catch { return r.abort(); }
});
let html;
const only = process.argv.slice(2);
for (const [file, [h, width, height]] of Object.entries(JOBS)) {
  if (only.length && !only.some((w) => file.includes(w))) continue;
  html = `<!doctype html><meta charset="utf-8">${h}`;
  await page.setViewportSize({ width, height }); await page.goto('http://og.local/page'); await page.evaluate(() => document.fonts.ready);
  writeFileSync(`${PUBLIC}/${file}`, await page.screenshot(file.endsWith('jpg') ? { type: 'jpeg', quality: 82 } : { omitBackground: true }));
}
await b.close();
