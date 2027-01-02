// Робота без інтернету: відкриту вправу можна доробити, а відповіді надійдуть учителю, щойно з’явиться зв’язок.
import { $ } from './i18n.js';
import { post, toast, ApiError, pl, picsIn } from './ui.js';

const KEY = 'klitynka-queue', KEEP = 30 * 864e5;
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) ?? []; } catch { return []; } };
const write = (q) => { try { if (q.length) localStorage.setItem(KEY, JSON.stringify(q)); else localStorage.removeItem(KEY); return true; } catch { return false; } };
export const queued = (path) => read().filter((x) => x.path === path);
/** Чиї відповіді: на спільному планшеті роботу одного учня не надсилаємо від імені іншого, вона чекає на свого власника. */
let owner = null, bar = null;
export const ownQueue = (id) => { owner = id ?? null; if (bar) draw(); };
const mine = () => read().filter((x) => !x.path.startsWith('/my/') || x.who === undefined || x.who === owner);
const add = (x) => write([...read(), { ...x, who: owner, at: Date.now() }]);
/** Прибирає саме цей рядок, а не просто перший: сайт може бути відкрито у двох вкладках, і кожна надсилає чергу. */
const drop = (x) => write(read().filter((y) => y.path !== x.path || y.item !== x.item || !y.finish !== !x.finish));
const waitingWorks = () => new Set(mine().map((x) => x.path)).size;

/** Відповідь і завершення з чергою. path — адреса спроби: /my/attempts/5 або /run/ключ. */
export async function sendAnswer(path, item, answer) {
  if (!queued(path).length) { try { return await post(`${path}/answer`, { item, answer }); } catch (e) { if (e.status !== 0) throw e; } }
  if (!add({ path, item, answer })) throw new ApiError(0, $('Немає зв’язку, а пам’ять браузера недоступна. Відповідь не збережено'));
  draw(); return { correct: null, saved: true };
}
/** true, якщо роботу здано одразу; false, якщо вона чекає на інтернет. */
export async function sendFinish(path) {
  if (!queued(path).length) { try { await post(`${path}/finish`); return true; } catch (e) { if (e.status !== 0) throw e; } }
  add({ path, finish: true }); draw(); return false;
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
/** Дві вкладки не надсилають чергу водночас: друга чекає, доки перша закінчить, але не довше восьми секунд, бо першу телефон міг приспати. */
const alone = async (work) => {
  let began = false; const stop = new AbortController(), t = setTimeout(() => stop.abort(), 8000), go = () => { began = true; clearTimeout(t); return work(); };
  try { return await navigator.locks.request(KEY, { signal: stop.signal }, go); } catch (e) { if (began) throw e; return go(); }
};
/** Надсилає чергу по порядку. Завершується true, якщо щось надіслано, хай навіть з іншої вкладки. */
export function flush() {
  const had = mine().length; if (!had) return Promise.resolve(false);
  return (busy ??= alone(async () => {
    let sent = 0, late = 0; const works = waitingWorks();
    if (read().some((x) => Date.now() - x.at > KEEP)) write(read().filter((x) => !(Date.now() - x.at > KEEP)));
    for (let q = mine(); q.length; q = mine()) {
      const x = q[0];
      try { await post(`${x.path}/${x.finish ? 'finish' : 'answer'}`, x.finish ? {} : { item: x.item, answer: x.answer }); sent++; } catch (e) {
        if (e.status === 0 || e.status === 401 || e.status >= 500 || e.status === 429) break;
        late++;
      }
      if (!drop(x)) break;
    }
    draw();
    if (late) toast($('Частину відповідей не зараховано: завдання вже закрито')); else if (sent && !mine().length) toast($`Зв’язок є. ${pl(works, $('роботу'), $('роботи'), $('робіт'))} надіслано`);
    return sent > 0 || mine().length < had;
  }).finally(() => { busy = null; }));
}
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
  window.addEventListener('storage', (e) => { if (e.key === KEY) draw(); });
  setInterval(() => { if (navigator.onLine) flush().then((x) => { if (x && !mine().length) refresh(); }); }, 20000);
  draw();
}
/** Під час виходу з кабінету копії чужих сторінок стираються. */
export const forget = () => { navigator.serviceWorker?.controller?.postMessage('forget'); };
