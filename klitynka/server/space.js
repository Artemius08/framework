// Вільне місце на диску: щоб копії та завантажені файли не забрали його у відповідей учнів.
import { statfsSync } from 'node:fs';

const MB = 1048576;
/** Стільки завжди лишаємо базі: на останні 512 МБ нові файли вчителів не приймаємо. */
export const KEEP_FREE = 512 * MB;
/** Скільки байтів вільно в теці. Якщо система не каже, вважаємо, що місця досить. */
export const freeIn = (dir) => { try { const s = statfsSync(dir); return s.bavail * s.bsize; } catch { return Infinity; } };
