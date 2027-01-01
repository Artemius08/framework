// Збирає пробу всього сайту в proba/sait. Потрібні: npm i --no-save esbuild @sqlite.org/sqlite-wasm @noble/hashes buffer (тека з ними — у змінній LIBS).
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, rmSync, mkdirSync, copyFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { gzipSync } from 'node:zlib';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url)), root = join(here, '../..'), out = join(root, 'proba/sait'), libs = process.env.LIBS, need = createRequire(join(libs, 'x.js'));
rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true });
// База з демоданими й кабінетом власника.
const file = join(out, 'tmp.db'), env = { ...process.env, DB_FILE: file, OWNER_LOGIN: 'vlasnyk', OWNER_PASSWORD: 'Proba-saitu-2027' }, flag = '--disable-warning=ExperimentalWarning';
execFileSync(process.execPath, [flag, join(root, 'server/seed.js')], { env, stdio: 'inherit' });
execFileSync(process.execPath, [flag, '--input-type=module', '-e', `import{openDb}from${JSON.stringify(join(root, 'server/db.js'))};import{firstOwner}from${JSON.stringify(join(root, 'server/first-owner.js'))};import{DatabaseSync as D}from'node:sqlite';const d=openDb(process.env.DB_FILE);await firstOwner(d);d.close();const r=new D(process.env.DB_FILE);r.exec('PRAGMA journal_mode=DELETE');r.exec('VACUUM');r.close()`], { env, stdio: 'inherit' });
const text = (name, b) => writeFileSync(join(out, name), gzipSync(b, { level: 9 }).toString('base64'));
text('data.txt', readFileSync(file)); for (const x of ['', '-wal', '-shm']) rmSync(file + x, { force: true });
text('sqlite.txt', readFileSync(join(libs, 'node_modules/@sqlite.org/sqlite-wasm/dist/sqlite3.wasm')));
const own = { 'node:sqlite': 'sqlite', 'node:crypto': 'crypto' };
// Сервер збираємо окремо: у нього своя мова й шкала, не такі, як на сторінці.
for (const [name, more] of [['server', {}], ['page', { splitting: true, external: ['./server.js'] }]]) await need('esbuild').build({
  ...more, entryPoints: [join(here, `${name}.js`)], outdir: out, bundle: true, format: 'esm', target: 'safari16', charset: 'utf8', minify: true, legalComments: 'none', logLevel: 'error', nodePaths: [join(libs, 'node_modules')], chunkNames: '[name]-[hash]',
  plugins: [{ name: 'proba', setup(b) {
    b.onResolve({ filter: /^node:/ }, (a) => ({ path: join(here, 'node', `${own[a.path] ?? 'rest'}.js`) }));
    b.onResolve({ filter: /^\.\/(assets|pages|mail)\.js$/ }, (a) => (a.importer.includes('/server/') ? { path: join(here, 'node/rest.js') } : null));
    b.onResolve({ filter: /^@anthropic-ai/ }, () => ({ path: join(here, 'node/rest.js') }));
    b.onResolve({ filter: /^\/vendor\// }, (a) => ({ path: join(root, 'public', a.path) }));
    // Посилання «поділитися» ведуть на цю саму сторінку.
    b.onLoad({ filter: /public\/js\/\w+\.js$/ }, (a) => ({ contents: readFileSync(a.path, 'utf8').replaceAll(/\.style\.backgroundImage = ([^;]+);/g, ".style.setProperty('background-image', $1);").replaceAll(/(?<!a\.origin !== )location\.origin/g, "(location.href.split('#')[0] + '#')"), loader: 'js' }));
  } }],
});
for (const f of ['style', 'play', 'arcade', 'home', 'print']) writeFileSync(join(out, `${f}.css`), readFileSync(join(root, `public/${f}.css`), 'utf8').replace(/url\((["']?)\//g, 'url($1../../public/'));
copyFileSync(join(root, 'public/three-LICENSE.txt').replace('public/', 'public/vendor/'), join(out, 'three-LICENSE.txt'));
const page = readFileSync(join(root, 'public/index.html'), 'utf8').replace(/<link rel="(manifest|preload)"[^>]*>\n/g, '').replace(/href="\/(\w+\.css)"/g, 'href="$1"').replace(/(href|src)="\/(icon|js\/boot)/g, '$1="../../public/$2')
  .replace(/(href)="\/icons/g, '$1="../../public/icons').replace('<script type="module" src="/js/begin.js"></script>', `<meta name="robots" content="noindex"><link rel="stylesheet" href="proba.css"><script>window.PROBA=${Date.now()}</script>\n<script type="module" src="page.js"></script>`)
  .replace('<a class="skip"', '<nav id="proba" aria-label="Проба сайту"><button data-who="">Гість</button><button data-who="teacher">Учитель</button><button data-who="student1">Учень</button><button data-who="student13">Малюк</button><button data-who="vlasnyk">Власник</button><button data-who="again" aria-label="Почати пробу спочатку">↺</button></nav>\n<a class="skip"');
writeFileSync(join(out, 'index.html'), page);
copyFileSync(join(here, 'proba.css'), join(out, 'proba.css'));
