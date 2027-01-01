// Решта модулів Node.js, яких торкається сервер. Запити тут ідуть по одному, тож «поточний запит» завжди один.
let now, handler;
export class AsyncLocalStorage {
  getStore() { return now; }
  run(v, fn) { const was = now; now = v; let r; try { r = fn(); } catch (e) { now = was; throw e; } if (typeof r?.then === 'function') return r.finally(() => { now = was; }); now = was; return r; }
}
export const promisify = (fn) => (...a) => new Promise((ok, no) => fn(...a, (e, v) => (e ? no(e) : ok(v))));
export const createServer = (fn) => { handler = fn; return {}; };
export const handle = (...a) => handler(...a);
const none = async () => { throw new Error('У пробі цього немає'); };
export const readFile = none, mkdirSync = () => {}, existsSync = () => false, readdirSync = () => [], statSync = none, statfsSync = none, createReadStream = none, rmSync = none, renameSync = none, readFileSync = () => '';
export const extname = (p) => /\.\w+$/.exec(p)?.[0] ?? '', join = (...p) => p.join('/'), dirname = (p) => p, fileURLToPath = String;
// Стиснення й готові сторінки потрібні лише справжньому серверу.
export const asset = async () => null, release = none, pack = async () => null, packOnce = async () => null, ways = () => null, tagOf = () => '"p"', MIME = {}, warm = none;
export const pageOf = none, robots = none, sitemap = none, createMail = () => null;
export default class {}
