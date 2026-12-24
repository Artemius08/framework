// Озвучення власних вправ: сервер потроху записує тексти, яких немає в готовому наборі. Працює, лише якщо встановлено голос (npm run voice).
import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { Worker } from 'node:worker_threads';
import { isKid } from './content.js';
import { linesOf, forVoice } from './voice-lines.js';
import { lineId } from '../public/js/lines.js';

const PACK = fileURLToPath(new URL('../public/voice', import.meta.url)), QUEUE = 2000, FILES = 20_000, IDLE = 3 * 6e4;
export const engineReady = (dir) => existsSync(join(dir, 'engine', 'ready.json'));

/** make(line, file) можна підмінити в тестах. */
export function createVoice(dir, { make = null } = {}) {
  const on = !!make || engineReady(dir), queue = [], waiting = new Set();
  const path = (lang, id) => join(dir, lang, `${id}.mp3`);
  if (on) for (const l of ['uk', 'en']) mkdirSync(join(dir, l), { recursive: true });
  const count = () => ['uk', 'en'].reduce((n, l) => n + (existsSync(join(dir, l)) ? readdirSync(join(dir, l)).filter((f) => f.endsWith('.mp3')).length : 0), 0);
  let made = count(), busy = false, worker = null, idle = null;

  /** Синтез забирає процесор на секунди, тож працює в окремому потоці й не гальмує сайт. */
  const inWorker = (line, file) => new Promise((ok, no) => {
    clearTimeout(idle);
    worker ??= new Worker(new URL('./voice-engine.js', import.meta.url), { workerData: { dir: join(dir, 'engine') } }).on('exit', () => { worker = null; });
    const w = worker, done = (fn) => (v) => { w.off('message', hear); w.off('error', fall); idle = setTimeout(() => w.terminate(), IDLE); idle.unref(); fn(v); };
    const hear = (m) => (m.error ? done(no)(new Error(m.error)) : done(ok)()), fall = done(no);
    w.on('message', hear); w.on('error', fall); w.postMessage({ ...line, file });
  });
  async function work() {
    if (busy) return;
    busy = true;
    let failed = 0;
    while (queue.length && failed < 3 && made < FILES) {
      const line = queue.shift();
      try { await (make ?? inWorker)(line, path(line.lang, line.id)); made++; failed = 0; } catch (e) { failed++; console.error('Голос не записано:', e.message); } finally { waiting.delete(`${line.lang}/${line.id}`); }
    }
    if (failed >= 3) { queue.length = 0; waiting.clear(); }
    busy = false;
  }
  /** Ставить у чергу все, чого ще немає. */
  function add(type, content) {
    if (!on || !isKid(type)) return;
    for (const { lang, text } of linesOf(type, content)) {
      const id = lineId(lang, text), key = `${lang}/${id}`;
      if (text.length > 300 || queue.length >= QUEUE || waiting.has(key) || existsSync(join(PACK, `${key}.mp3`)) || existsSync(path(lang, id))) continue;
      waiting.add(key); queue.push({ id, lang, text: forVoice(lang, text) });
    }
    work();
  }
  const each = (type, content, variants) => { try { for (const c of [content, ...Object.values(variants ? JSON.parse(variants) : {})]) add(type, typeof c === 'string' ? JSON.parse(c) : c); } catch (e) { console.error('Голос:', e.message); } };
  return {
    path,
    /** Рядок, який щойно зберегли: [назва, предмет, вид, вміст, оформлення, рівні, мова]. */
    want: ([, , type, content, , variants]) => { if (on) setImmediate(each, type, content, variants); },
    /** Після запуску дописуємо те, що не встигли раніше, і вправи, створені до встановлення голосу. */
    catchUp: (db) => { if (on) setImmediate(() => { for (const a of db.all('SELECT type, content, variants FROM activities ORDER BY updated DESC LIMIT 3000')) each(a.type, a.content, a.variants); }); },
    state: () => ({ on, waiting: waiting.size, made }),
    stop: () => { queue.length = 0; return worker?.terminate(); },
  };
}
