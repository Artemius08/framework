// Файли сайту: стиснення, легші картинки, версія коду в адресі.
import { readFile, stat, readdir, mkdir, writeFile, rename, rm } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { gzip, brotliCompress, constants } from 'node:zlib';
import { promisify } from 'node:util';
import { join, extname, dirname, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const zip = promisify(gzip), br = promisify(brotliCompress);
export const PUBLIC = fileURLToPath(new URL('../public', import.meta.url));
export const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8', '.webp': 'image/webp', '.avif': 'image/avif', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg', '.xml': 'application/xml; charset=utf-8', '.webmanifest': 'application/manifest+json; charset=utf-8' };
const YEAR = 'public, max-age=31536000, immutable', HOUR = 'public, max-age=3600, stale-while-revalidate=604800';
export const tagOf = (body) => `"${createHash('sha1').update(body).digest('base64url').slice(0, 16)}"`;
/** Brotli на найвищому рівні повільний, зате рахуємо його один раз на файл. Для сторінок, які створюються щоразу, рівень менший. */
export const pack = async (body, once = false) => { const [g, b] = await Promise.all([zip(body), br(body, { params: { [constants.BROTLI_PARAM_QUALITY]: once ? 11 : 5, [constants.BROTLI_PARAM_SIZE_HINT]: body.length } })]); return { gzip: g, br: b }; };
/** Стиснене один раз зберігаємо в PACK_DIR: на слабкому сервері кожен запуск інакше рахував би те саме по десять секунд. */
const packing = new Map();
export function packOnce(body) {
  const id = createHash('sha1').update(body).digest('hex');
  // Клас відкриває сайт разом: те саме стискаємо один раз, решта чекає на готове.
  if (!packing.has(id)) packing.set(id, packed(body, id).finally(() => packing.delete(id)));
  return packing.get(id);
}
async function packed(body, id) {
  const dir = process.env.PACK_DIR; if (!dir) return pack(body, true);
  const name = join(dir, id);
  try { const [g, b] = await Promise.all([readFile(`${name}.gz`), readFile(`${name}.br`)]); return { gzip: g, br: b }; } catch { /* ще не стискали */ }
  const p = await pack(body, true);
  try {
    await mkdir(dir, { recursive: true }); const old = await readdir(dir); if (old.length > 800) await Promise.all(old.map((f) => rm(join(dir, f), { force: true })));
    // Спершу поруч, потім на місце: обірваний запис не стане зіпсованим файлом.
    await Promise.all([['gz', p.gzip], ['br', p.br]].map(async ([x, v]) => { await writeFile(`${name}.${x}.part`, v); await rename(`${name}.${x}.part`, `${name}.${x}`); }));
  } catch (e) { console.error('Стиснене не збережено:', e.message); }
  return p;
}
export const ways = (req) => { const a = req.headers['accept-encoding'] ?? ''; return /\bbr\b/.test(a) ? 'br' : /\bgzip\b/.test(a) ? 'gzip' : null; };

// ── Версія коду ──
let known = null, at = 0, busy = null;
async function look() {
  const files = [];
  for (const d of ['', 'js', join('js', 'world')]) for (const f of await readdir(join(PUBLIC, d))) if (/\.(js|css)$/.test(f) && f !== 'sw.js') files.push(join(d, f));
  const marks = await Promise.all(files.sort().map(async (f) => { const s = await stat(join(PUBLIC, f)); return `${f}:${s.size}:${s.mtimeMs}`; }));
  const v = createHash('sha1').update(marks.join('|')).digest('hex').slice(0, 10);
  if (known?.v !== v) known = { v, first: Object.fromEntries(await Promise.all(Object.entries({ all: ['begin', 'main'], teacher: ['begin', 'main', 'teacher'], home: ['begin', 'main', 'home'] }).map(async ([k, from]) => [k, await graph(from)]))) };
  at = Date.now(); return known;
}
/** Модулі, потрібні одразу. Браузер дізнається про них із самої сторінки й бере всі разом, а не по черзі. */
async function graph(from) {
  const seen = new Set(), walk = async (n) => {
    if (seen.has(n)) return; seen.add(n);
    const src = await readFile(join(PUBLIC, 'js', `${n}.js`), 'utf8');
    await Promise.all([...src.matchAll(/^(?:import|export)[^;'"]*?(?:from )?'\.\/([\w/-]+)\.js';/gm)].map((m) => walk(m[1])));
  };
  await Promise.all(from.map(walk)); return [...seen];
}
/** Версія змінюється разом із кодом, тож її адреси браузер може зберігати рік. Перевіряємо не частіше, ніж раз на дві секунди. */
export const release = () => (known && Date.now() - at < 2000 ? Promise.resolve(known) : (busy ??= look().finally(() => { busy = null; })));

// ── Файли ──
/** Стискає код заздалегідь, щоб перший відвідувач після запуску не чекав. */
export async function warm() { const { first } = await release(); for (const f of [...new Set(Object.values(first).flat())].map((n) => `js/${n}.js`).concat('vendor/three-188.js', 'style.css', 'play.css', 'arcade.css', 'home.css', 'print.css')) await load(join(PUBLIC, f)); }
/** Картинки й звук тримаємо в пам’яті, доки їх менше ніж STATIC_CACHE_MB, решту щоразу читаємо з диска. Код лишається завжди. */
const kept = new Map(), room = (Number(process.env.STATIC_CACHE_MB) || 64) * 1048576; let heavy = 0;
const loading = new Map();
function load(path) {
  if (!loading.has(path)) loading.set(path, fresh(path).finally(() => loading.delete(path)));
  return loading.get(path);
}
async function fresh(path) {
  const ext = extname(path), s = await stat(path).catch(() => null);
  if (!s?.isFile()) return null;
  let f = kept.get(path);
  if (f?.at !== s.mtimeMs) {
    const body = await readFile(path);
    f = { at: s.mtimeMs, type: MIME[ext], body, tag: tagOf(body), small: /^\.(js|css|svg|webmanifest)$/.test(ext) && body.length > 900 ? await packOnce(body) : null };
    if (f.small || kept.has(path) || heavy + body.length <= room) { if (!f.small && !kept.has(path)) heavy += body.length; kept.set(path, f); }
  }
  return f;
}
/** Файл за адресою або null. */
export async function asset(req, pathname) {
  const old = /^\/v\/([a-f0-9]{10})(\/(?:js\/.+|\w+\.css))$/.exec(pathname), { v } = await release();
  let path;
  try { path = normalize(join(PUBLIC, decodeURIComponent(old ? old[2] : pathname))); } catch { return null; }
  const ext = extname(path);
  if (!path.startsWith(PUBLIC + sep) || !MIME[ext] || ext === '.html') return null;
  if (path === join(PUBLIC, 'sw.js')) { const f = await load(path), body = Buffer.from(f.body.toString().replace("const V = ''", `const V = '/v/${v}'`).replace("'klitynka-dev'", `'klitynka-${v}'`)); return { ...f, body, tag: tagOf(body), small: null, cache: 'no-cache' }; }
  const light = ext === '.webp' && dirname(path) === join(PUBLIC, 'bg') ? 'Accept' : null;
  const f = (light && /image\/avif/.test(req.headers.accept ?? '') && await load(path.replace(/webp$/, 'avif'))) || await load(path);
  // Стара версія в адресі буває у вкладці, відкритій до оновлення: віддаємо нинішній файл, але зберігати його не дозволяємо.
  return f && { ...f, vary: light, cache: old ? (old[1] === v ? YEAR : 'no-cache') : ext === '.woff2' || path.includes(`${sep}vendor${sep}`) ? YEAR : /^\.(webp|mp3|jpg|png|svg)$/.test(ext) ? HOUR : 'no-cache' };
}
