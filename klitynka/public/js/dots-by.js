// Вправа «З’єднай крапки»: у якому порядку йдуть написи біля крапок. Потрібно і сайту, і серверу.
import { $ } from './i18n.js';
import { SHAPES } from './dots.js';
export { SHAPES };

const ABC = { uk: 'АБВГҐДЕЄЖЗИІЇЙКЛМНОП', en: 'ABCDEFGHIJKLMNOPQRST' };
const steps = (k) => (n) => Array.from({ length: n }, (_, i) => String((i + 1) * k));
export const DOTS_BY = {
  one: { name: $('1, 2, 3…'), ask: () => $('З’єднай крапки по порядку'), names: steps(1) },
  back: { name: $('Від більшого до меншого'), ask: () => $('З’єднай крапки від найбільшого числа до найменшого'), names: (n) => steps(1)(n).reverse() },
  two: { name: $('Двійками: 2, 4, 6…'), ask: () => $('З’єднай крапки, рахуй двійками'), names: steps(2) },
  five: { name: $('П’ятірками: 5, 10, 15…'), ask: () => $('З’єднай крапки, рахуй п’ятірками'), names: steps(5) },
  ten: { name: $('Десятками: 10, 20, 30…'), ask: () => $('З’єднай крапки, рахуй десятками'), names: steps(10) },
  abc: { name: $('За абеткою'), ask: () => $('З’єднай крапки за абеткою'), names: (n, lang) => [...ABC[lang === 'en' ? 'en' : 'uk']].slice(0, n) },
};
/** Скільки крапок можна обрати для картинки: простий контур багато крапок не вмістить. */
export const sizesOf = (pic) => { const most = SHAPES[pic]?.split(' ').length ?? 0; return [...new Set([8, 10, 12, 15, 20].map((n) => Math.min(n, most)))]; };
/** Крапки контуру по колу: n найважливіших, перша — нагорі. */
export const ringOf = (pic, n) => SHAPES[pic].split(' ').map((p) => p.split(',').map(Number)).filter((p) => p[2] < n).map(([x, y]) => [x, y]);
