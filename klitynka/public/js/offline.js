// Робота без інтернету: відкриту вправу можна доробити, а відповіді надійдуть учителю, щойно з’явиться зв’язок.
import { $ } from './i18n.js';
import { post, toast, ApiError, pl, picsIn } from './ui.js';

const KEY = 'klitynka-queue';
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) ?? []; } catch { return []; } };
const write = (q) => { try { if (q.length) localStorage.setItem(KEY, JSON.stringify(q)); else localStorage.removeItem(KEY); return true; } catch { return false; } };
export const queued = (path) => read().filter((x) => x.path === path);
const waitingWorks = () => new Set(read().map((x) => x.path)).size;

/** Відповідь і завершення з чергою. path — адреса спроби: /my/attempts/5 або /run/ключ. */
export async function sendAnswer(path, item, answer) {
  if (!queued(path).length) { try { return await post(`${path}/answer`, { item, answer }); } catch (e) { if (e.status !== 0) throw e; } }
  if (!write([...read(), { path, item, answer }])) throw new ApiError(0, $('Немає зв’язку, а пам’ять браузера недоступна. Відповідь не збережено'));
  draw(); return { correct: null, saved: true };
}
/** true, якщо роботу здано одразу; false, якщо вона чекає на інтернет. */
export async function sendFinish(path) {
  if (!queued(path).length) { try { await post(`${path}/finish`); return true; } catch (e) { if (e.status !== 0) throw e; } }
  write([...read(), { path, finish: true }]); draw(); return false;
}
/** Додає до спроби те, що ще не надіслано. */
export const withQueue = (path, a) => {
  // Картинки наступних завдань беремо одразу, щоб вони були й тоді, коли зв’язок зникне.
  if (a.state === 'open' && navigator.serviceWorker?.controller) for (const u of picsIn(`${JSON.stringify(a)}🎈`)) fetch(u).catch(() => {});
  const q = queued(path); if (!q.length || a.state !== 'open') return a;
  const have = new Set(a.answered.map((x) => x.item));
  return { ...a, answered: [...a.answered, ...q.filter((x) => !x.finish && !have.has(x.item)).map((x) => ({ item: x.item, given: x.answer, correct: null, saved: true }))], waiting: q.some((x) => x.finish) };
};
let busy = null;
/** Надсилає чергу по порядку. Завершується true, якщо щось надіслано. */
export function flush() {
  return (busy ??= (async () => {
    let sent = 0, late = 0; const works = waitingWorks();
    for (let q = read(); q.length; q = read()) {
      const x = q[0];
      try { await post(`${x.path}/${x.finish ? 'finish' : 'answer'}`, x.finish ? {} : { item: x.item, answer: x.answer }); sent++; } catch (e) {
        if (e.status === 0 || e.status === 401 || e.status >= 500 || e.status === 429) break;
        late++;
      }
      write(read().slice(1));
    }
    draw();
    if (late) toast($('Частину відповідей не зараховано: час на завдання вже минув')); else if (sent && !read().length) toast($`Зв’язок є. ${pl(works, $('роботу'), $('роботи'), $('робіт'))} надіслано`);
    return sent > 0;
  })().finally(() => { busy = null; }));
}
let bar = null;
function draw() {
  const n = waitingWorks(), off = !navigator.onLine;
  bar ??= document.body.appendChild(Object.assign(document.createElement('div'), { id: 'net' })); bar.setAttribute('role', 'status');
  bar.hidden = !n && !off;
  bar.textContent = n ? $('Без інтернету. Відповіді збережено на цьому пристрої, вони надішлються самі') : off ? $('Немає інтернету. Відкриту вправу можна доробити') : '';
}
/** Запасні копії сторінок працюють лише на https або на цьому самому комп’ютері: так вимагають браузери. */
export function startOffline(refresh) {
  if ('serviceWorker' in navigator && window.isSecureContext) navigator.serviceWorker.register('/sw.js').catch(() => {});
  window.addEventListener('online', () => { draw(); flush().then((x) => { if (x) refresh(); }); });
  window.addEventListener('offline', draw);
  setInterval(() => { if (read().length && navigator.onLine) flush().then((x) => { if (x && !read().length) refresh(); }); }, 20000);
  draw();
}
/** Під час виходу з кабінету копії чужих сторінок стираються. */
export const forget = () => { navigator.serviceWorker?.controller?.postMessage('forget'); };
