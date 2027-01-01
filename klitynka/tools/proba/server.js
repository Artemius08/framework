// Сервер «Клітинки» просто на сторінці: fetch і EventSource до /api ідуть у нього, а не в мережу.
import { Buffer } from './node/buffer.js';
import { ready, first, save } from './node/sqlite.js';
import { handle } from './node/rest.js';
import { openDb } from '../../server/db.js';
import { createApp } from '../../server/app.js';

const unzip = async (name) => new Uint8Array(await new Response((await fetch(new URL(name, import.meta.url)).then(async (r) => { if (!r.ok) throw Error(`${name}: ${r.status}`); return new Blob([Uint8Array.from(atob(await r.text()), (c) => c.charCodeAt(0))]); })).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
// ── Пам’ять: база лежить у цьому браузері ──
const KEY = 'klitynka-proba', ask = (mode, fn) => new Promise((ok, no) => {
  const o = indexedDB.open(KEY, 1); o.onupgradeneeded = () => o.result.createObjectStore('s'); o.onerror = () => no(o.error);
  o.onsuccess = () => { const t = o.result.transaction('s', mode), r = fn(t.objectStore('s')); t.oncomplete = () => { o.result.close(); ok(r.result); }; t.onerror = t.onabort = () => { o.result.close(); no(t.error); }; };
});
const keep = async () => { const b = save(), name = KEY, jar = cookie; await ask('readwrite', (s) => { s.put(b, name); return s.put(jar, 'cookie'); }).catch(() => {}); };
export const wipe = () => ask('readwrite', (s) => s.clear()).catch(() => {});
let cookie = '', db, chain = Promise.resolve();

export async function start(build) {
  const [wasm, old, was, ver] = await Promise.all([unzip('sqlite.txt'), ...[KEY, 'cookie', 'build'].map((k) => ask('readonly', (s) => s.get(k)).catch(() => null))]);
  await ready(wasm); const fresh = !old || ver !== build;
  first.bytes = fresh ? await unzip('data.txt') : old; cookie = fresh ? '' : was ?? '';
  db = openDb('proba'); createApp(db);
  if (fresh) { await ask('readwrite', (s) => s.put(build, 'build')).catch(() => {}); await keep(); }
}
const rows = new Map();
/** Завантажений файл одразу стає адресою, зрозумілою картинці чи звуку. */
export function fileOf(id) {
  if (!rows.has(id)) { const f = db.get('SELECT mime, data FROM files WHERE id = ?', id); if (!f) return null; rows.set(id, URL.createObjectURL(new Blob([f.data], { type: f.mime }))); }
  return rows.get(id);
}
function ask1(url, { method = 'GET', headers = {}, body } = {}, onchunk) {
  const head = new Headers(), on = {}; let status = 200, done;
  const over = new Promise((ok) => { done = ok; }), parts = [];
  const res = { headersSent: false, writableEnded: false, destroyed: false, on(k, f) { on[k] = f; return res; }, setHeader(k, v) { if (k === 'Set-Cookie') cookie = /Max-Age=0/.test(v) ? '' : v.split(';')[0]; else head.set(k, v); },
    writeHead(s, h = {}) { status = s; for (const [k, v] of Object.entries(h)) head.set(k, v); res.headersSent = true; if (onchunk) done(); return res; },
    write(v) { onchunk?.(v); return true; }, end(v) { if (res.writableEnded) return; if (v !== undefined) parts.push(v); res.writableEnded = true; done(); onchunk?.(null); } };
  const small = { host: 'localhost', cookie, 'user-agent': navigator.userAgent }; new Headers(headers).forEach((v, k) => { small[k] = v; });
  const req = { method, url, headers: small, socket: { remoteAddress: 'proba' }, async *[Symbol.asyncIterator]() { if (body) yield Buffer.from(typeof body === 'string' ? new TextEncoder().encode(body) : new Uint8Array(await new Response(body).arrayBuffer())); } };
  return { res, run: async () => { await Promise.race([handle(req, res), over]); await over; if (method !== 'GET') await keep(); return { status, head, parts, close: () => { res.destroyed = true; on.close?.(); } }; } };
}
const queue = (x) => { const r = chain.then(x.run); chain = r.catch(() => {}); return r; };
export async function call(url, o) { const { status, head, parts } = await queue(ask1(url, o)); return new Response([204, 304].includes(status) ? null : new Blob(parts), { status, headers: head }); }
export class Events {
  static CLOSED = 2; readyState = 0;
  constructor(url) {
    const x = ask1(url, {}, (v) => setTimeout(() => { if (this.readyState === 2) return; if (v === null) { this.readyState = 2; this.onerror?.(); } else if (v.startsWith('data: ')) this.onmessage?.({ data: v.slice(6).trim() }); }));
    queue(x).then((r) => { if (r.status !== 200) { this.readyState = 2; this.onerror?.(); } else if (this.readyState === 2) r.close(); else { this.readyState = 1; this.stop = r.close; } });
  }
  close() { this.readyState = 2; this.stop?.(); }
}
