// Готові картинки малюнків для розфарбовування: public/game/art-*.webp. Запуск: node tools/arts.mjs [назви]
import { createServer } from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const pub = new URL('../public', import.meta.url).pathname, TYPE = { js: 'text/javascript', css: 'text/css', webp: 'image/webp' };
const srv = createServer(async (q, r) => {
  if (q.url === '/') { r.setHeader('content-type', 'text/html'); r.end('<!doctype html><link rel=stylesheet href=/play.css><body style="margin:0;background:none">'); return; }
  try { const b = await readFile(pub + q.url.split('?')[0]); r.setHeader('content-type', TYPE[q.url.split('.').at(-1)] ?? 'application/octet-stream'); r.end(b); } catch { r.statusCode = 404; r.end(); }
}).listen(0);
const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: 420, height: 340 }, deviceScaleFactor: 2 });
await page.goto(`http://localhost:${srv.address().port}/`);
const names = await page.evaluate(async () => { window.P = await import('/js/paint.js'); return Object.keys((await import('/js/arts.js')).ARTS); });
for (const n of process.argv.length > 2 ? process.argv.slice(2) : names) {
  // Полотно в білій рамці: так воно добре стоїть і на постаменті картки, і в редакторі.
  await page.evaluate((k) => { const b = document.createElement('div'); b.id = 'b'; b.style.cssText = 'width:320px;padding:9px;background:#fff;border-radius:20px;box-shadow:inset 0 -4px 0 #d3dcef'; b.append(window.P.painted(k)); document.body.replaceChildren(b); }, n);
  await page.waitForTimeout(60);
  const png = (await page.locator('#b').screenshot({ omitBackground: true })).toString('base64');
  const url = await page.evaluate(async (d) => { const i = new Image(); i.src = `data:image/png;base64,${d}`; await i.decode(); const c = document.createElement('canvas'); c.width = 480; c.height = Math.round(480 * i.height / i.width); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); return c.toDataURL('image/webp', 0.88); }, png);
  await writeFile(`${pub}/game/art-${n}.webp`, Buffer.from(url.split(',')[1], 'base64'));
}
await browser.close(); srv.close();
