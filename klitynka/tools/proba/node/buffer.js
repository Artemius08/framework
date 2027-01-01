// У Node.js таймери мають unref(), у браузері це звичайні числа.
Number.prototype.unref = function () { return Number(this); };
globalThis.process ??= { env: {}, versions: {}, memoryUsage: () => ({ rss: 0 }), uptime: () => 0, on() {} };
import { Buffer } from 'buffer/';
const was = Buffer.prototype.toString;
Buffer.prototype.toString = function (how, ...r) { return how === 'base64url' ? was.call(this, 'base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') : was.call(this, how, ...r); };
globalThis.Buffer = Buffer;
export { Buffer };
