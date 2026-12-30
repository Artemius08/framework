// Вільне місце на диску: щоб копії та завантажені файли не забрали його у відповідей учнів.
import { statfsSync, statSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const MB = 1048576;
/** На спільному хостингу диск великий, а нам дозволено лише частину: DISK_LIMIT_MB — скільки може зайняти тека даних. */
const quota = () => (Number(process.env.DISK_LIMIT_MB) || 0) * MB;
/** Стільки завжди лишаємо базі: на останні 512 МБ (або восьму частину дозволеного) нові файли вчителів не приймаємо. */
export const keepFree = () => (quota() ? Math.min(512 * MB, quota() / 8) : 512 * MB);
/** Запас, який має лишитися після ще однієї копії. */
export const spare = () => (quota() ? Math.min(1024 * MB, quota() / 8) : 1024 * MB);
const sizeOf = (dir) => readdirSync(dir, { withFileTypes: true }).reduce((n, x) => { try { return n + (x.isDirectory() ? sizeOf(join(dir, x.name)) : statSync(join(dir, x.name)).size); } catch { return n; } }, 0);
/** Скільки байтів вільно для теки даних. Якщо система не каже, вважаємо, що місця досить. */
export const freeIn = (data) => {
  let free = Infinity; try { const s = statfsSync(data); free = s.bavail * s.bsize; } catch { /* невідомо */ }
  try { if (quota()) free = Math.min(free, Math.max(0, quota() - sizeOf(data))); } catch { /* теки ще немає */ }
  return free;
};
