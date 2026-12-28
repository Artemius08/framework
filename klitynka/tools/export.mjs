// Викладає сцени фонів для Blender: node tools/export.mjs <куди> [назви]. Далі: python tools/blender.py scene <куди>/meadow
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const need = createRequire(process.env.RENDER_LIBS ? `${process.env.RENDER_LIBS}/x.js` : import.meta.url), { chromium } = need('playwright'), esbuild = need('esbuild');
const at = (p) => fileURLToPath(new URL(p, import.meta.url)), [dir, ...asked] = process.argv.slice(2);
const vendor = { name: 'vendor', setup: (b) => b.onResolve({ filter: /^\/vendor\/three/ }, () => ({ path: at('./three-entry.js') })) };
const code = (await esbuild.build({ entryPoints: [at('./scenes.js')], bundle: true, write: false, format: 'iife', plugins: [vendor], nodePaths: [process.env.RENDER_LIBS ? `${process.env.RENDER_LIBS}/node_modules` : at('../node_modules')] })).outputFiles[0].text;
const browser = await chromium.launch(), page = await browser.newPage(); page.on('console', (m) => console.error(m.text())); page.on('pageerror', (e) => console.error(e.stack));
await page.setContent('<body></body>'); await page.addScriptTag({ content: code }); mkdirSync(dir, { recursive: true });
for (const n of asked.length ? asked : (await page.evaluate(() => window.names)).flat()) {
  const d = await page.evaluate((x) => window.dump(x), n); writeFileSync(`${dir}/${n}.json`, JSON.stringify(d.info)); writeFileSync(`${dir}/${n}.bin`, Buffer.from(d.bin, 'base64')); console.log(n, d.info.parts.length, d.bin.length >> 20);
}
await browser.close();
