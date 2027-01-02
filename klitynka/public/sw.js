// Запасні копії для роботи без інтернету. Спершу завжди мережа, копія лише тоді, коли її немає.
// Версію підставляє сервер: вона змінюється разом із кодом, і тоді копії оновлюються самі.
const V = '', SHELL = 'klitynka-dev', DATA = 'klitynka-data';
const JS = ['boot', 'begin', 'main', 'ui', 'layout', 'pics', 'audio', 'looks', 'heroes', 'public', 'teacher', 'student', 'library', 'live', 'share', 'print', 'stage', 'game', 'player', 'levels', 'templates', 'boards', 'rain', 'kidplay', 'dots', 'dots-by', 'scenes-by', 'road', 'catalog', 'shelves', 'charts', 'qr', 'upload', 'offline', 'hero', 'teams', 'parents', 'roster', 'classlist', 'folders', 'shared', 'mistakes', 'warmup', 'adventure', 'journey', 'start', 'whatsnew', 'import', 'i18n', 'en', 'scale', 'pics-en', 'lines', 'voice', 'record', 'record-wav', 'season', 'trash', 'terms', 'account', 'site', 'world/kit', 'world/world', 'world/gates', 'world/targets', 'world/themes', 'world/lands', 'world/realms', 'world/homes', 'world/plots', 'world/shows', 'world/friends', 'world/hero', 'world/pets', 'world/boss', 'world/post', 'world/cells', 'home', 'board', 'arcade', 'chase', 'paint', 'arts', 'types', 'install', 'oops', 'badges', 'path', 'draft', 'convert', 'remake', 'diploma', 'assign', 'said', 'foot', 'info', 'arrange', 'maths', 'seal', 'guess', 'lesson', 'kit', 'read', 'answers', 'exam'];
const FILES = ['/', ...['style', 'play', 'arcade', 'home', 'print'].map((n) => `${V}/${n}.css`), '/icon.svg', '/manifest.webmanifest', '/fonts/geologica-cyrillic.woff2', '/vendor/three-188.js', ...JS.map((n) => `${V}/js/${n}.js`)];
/** Що з даних потрібно, аби доробити відкриту вправу. */
const KEEP = /^\/api\/(me|my|my\/path|my\/attempts\/\d+|run\/[a-f0-9]{32}|files\/[a-f0-9]{32})$/;

self.addEventListener('install', (e) => { e.waitUntil(caches.open(SHELL).then((c) => Promise.allSettled(FILES.map((f) => c.add(f)))).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((all) => Promise.all(all.filter((k) => ![SHELL, DATA].includes(k)).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('message', (e) => { if (e.data === 'forget') e.waitUntil(caches.delete(DATA)); });
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || e.request.headers.has('range')) return;
  const api = url.pathname.startsWith('/api/'), page = e.request.mode === 'navigate';
  if (api && page) return;
  if (api && !KEEP.test(url.pathname)) return;
  e.respondWith((async () => {
    const cache = await caches.open(api ? DATA : SHELL);
    try {
      const r = await fetch(e.request);
      if (r.status === 200 && (!page || url.pathname === '/')) e.waitUntil(cache.put(e.request, r.clone()).catch(() => {}));
      return r;
    } catch (err) {
      // Оболонка в усіх сторінок одна, тож без інтернету годиться та, що збережена з головною.
      const hit = await cache.match(page ? '/' : e.request, { ignoreVary: true });
      // Дата в збереженій відповіді стара: без неї сайт не сплутає її з часом сервера.
      if (hit && api) { const headers = new Headers(hit.headers); headers.delete('Date'); return new Response(hit.body, { status: hit.status, headers }); }
      if (hit) return hit;
      throw err;
    }
  })());
});
