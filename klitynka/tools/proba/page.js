// Проба всього сайту за одним посиланням: сервер працює на самій сторінці, а файли беруться з теки public поруч.
import { start, call, fileOf, Events, wipe } from './server.js';
const BASE = new URL('../../public/', document.baseURI).href, real = window.fetch.bind(window);
const fix = (u) => {
  if (typeof u !== 'string' || u[0] !== '/' || u[1] === '/') return u;
  const f = /^\/api\/files\/([a-f0-9]{32})/.exec(u); if (f) return fileOf(f[1]) ?? u;
  return /^\/[\w./-]+\.\w+(\?[^/]*)?$/.test(u) ? BASE + u.slice(1) : u;
};
const inCss = (v) => (typeof v === 'string' && v.includes('url(') ? v.replace(/url\((["']?)(\/[^)"']+)\1\)/g, (_, q, u) => `url("${fix(u)}")`) : v);
const many = (v) => String(v).replace(/(^|,\s*)(\/\S+)/g, (_, a, u) => a + fix(u));
const swap = (P, name, fn) => { const d = Object.getOwnPropertyDescriptor(P, name); if (d?.set) Object.defineProperty(P, name, { ...d, set(v) { d.set.call(this, fn(v, this)); } }); };
// Файли можуть прийти з іншої адреси, а 3D читає картинку по пікселях: просимо на це дозвіл.
const open = (v, el) => { if (el.tagName === 'IMG' && typeof v === 'string' && v[0] === '/' && !v.startsWith('/api/')) el.crossOrigin = 'anonymous'; return fix(v); };
const set = Element.prototype.setAttribute;
Element.prototype.setAttribute = function (k, v) { return set.call(this, k, k === 'src' || k === 'poster' ? open(v, this) : k === 'srcset' ? many(v) : k === 'style' ? inCss(v) : k === 'href' && this.tagName !== 'A' ? fix(v) : v); };
swap(HTMLImageElement.prototype, 'src', open); swap(HTMLMediaElement.prototype, 'src', open);
const C = CSSStyleDeclaration.prototype, put = C.setProperty;
C.setProperty = function (k, v, p) { return put.call(this, k, inCss(v), p ?? ''); };
for (const k of ['cssText', 'background', 'backgroundImage']) swap(C, k, inCss);
const Sound = window.Audio; window.Audio = function (u) { return u === undefined ? new Sound() : new Sound(fix(u)); };
window.fetch = (u, o) => (typeof u === 'string' && u.startsWith('/api/') ? call(u, o) : real(fix(u), o));
window.EventSource = Events;
// Фото й музику сайт надсилає через XMLHttpRequest, бо лише він показує відсотки: запити до /api теж ведемо в сервер на сторінці.
const Wire = window.XMLHttpRequest;
window.XMLHttpRequest = class extends Wire {
  open(method, u, ...more) { this.own = typeof u === 'string' && u.startsWith('/api/') ? { u, method, headers: {} } : null; if (!this.own) super.open(method, fix(u), ...more); }
  setRequestHeader(k, v) { if (this.own) this.own.headers[k] = v; else super.setRequestHeader(k, v); }
  send(body) {
    if (!this.own) { super.send(body); return; }
    const { u, ...o } = this.own;
    call(u, { ...o, body }).then(async (r) => { const t = await r.text(); for (const [k, v] of [['status', r.status], ['responseText', t], ['readyState', 4]]) Object.defineProperty(this, k, { value: v, configurable: true }); this.onload?.(); }, () => this.onerror?.());
  }
};
if (navigator.serviceWorker) navigator.serviceWorker.register = () => Promise.reject(new Error('проба'));
// ── Адреси сторінок живуть після «#» ──
const hash = (u) => (typeof u === 'string' && u[0] === '/' ? (u.startsWith('/#') ? u.slice(1) : `#${u}`) : u);
for (const k of ['pushState', 'replaceState']) { const was = history[k].bind(history); history[k] = (s, t, u) => was(s, t, hash(u)); }
if (!location.hash.startsWith('#/')) history.replaceState(null, '', '/');
document.addEventListener('click', (e) => {
  const a = e.target.closest?.('a[href^="/"]'); if (!a) return; const to = a.getAttribute('href');
  if (to.startsWith('/api/')) {
    e.preventDefault(); call(to).then(async (r) => { const b = document.createElement('a'); b.href = URL.createObjectURL(await r.blob()); b.download = /filename="([^"]+)"/.exec(r.headers.get('content-disposition') ?? '')?.[1] ?? a.download ?? 'file'; b.click(); });
  } else if (/^\/[\w./-]+\.\w+$/.test(to)) set.call(a, 'href', fix(to));
  else if (a.target) { e.preventDefault(); e.stopPropagation(); window.open(hash(to)); }
}, true);
// ── Смужка проби: увійти будь-ким одним дотиком ──
const bar = document.getElementById('proba');
bar.addEventListener('click', async (e) => {
  const who = e.target.dataset?.who; if (who === undefined) return; bar.classList.add('busy');
  if (who === 'again') { if (!confirm('Стерти все, що ви зробили в пробі, і почати спочатку?')) { bar.classList.remove('busy'); return; } await wipe(); }
  else { const send = (u, v) => call(u, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(v) }); await send('/api/logout', {}); if (who) await send('/api/login', { login: who, password: who === 'vlasnyk' ? 'Proba-saitu-2027' : 'demo123' }); }
  history.replaceState(null, '', '/'); location.reload();
});
// Чекаємо всередині функції, а не просто в модулі: якщо піти зі сторінки саме під час такого очікування, Safari зависає назавжди.
(async () => {
  try {
    await start(window.PROBA); await (await import('../../public/js/begin.js')).begun;
    const me = await call('/api/me').then((r) => r.json()); for (const b of bar.querySelectorAll('[data-who]')) b.setAttribute('aria-pressed', String(b.dataset.who === (me?.login ?? '')));
  } catch (e) { console.error(e); const m = document.getElementById('main'); m.textContent = `Не вдалося запустити пробу: ${e?.message ?? e}`; }
})();
