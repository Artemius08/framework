// Герої та речі: спільний перелік для крамнички учня, гри й сервера. Ціна в монетах, 0 — доступне одразу.
import { $ } from './i18n.js';
export const CHARS = { fox: [$('Лис'), 0], bear: [$('Ведмідь'), 0], cat: [$('Кіт'), 0], bunny: [$('Зайчик'), 60], turtle: [$('Черепаха'), 80], panda: [$('Панда'), 100], bee: [$('Бджілка'), 120], dino: [$('Динозавр'), 140], robot: [$('Робот'), 180], unicorn: [$('Єдиноріг'), 220] };
/** Одночасно можна вдягти одну річ на кожне місце. */
export const ITEMS = {
  cap: [$('Кепка'), 30, 'head'], bow: [$('Бантик'), 30, 'head'], party: [$('Святковий ковпак'), 50, 'head'], chef: [$('Кухарський ковпак'), 60, 'head'], wizard: [$('Капелюх чарівника'), 120, 'head'], helmet: [$('Шолом космонавта'), 140, 'head'], crown: [$('Корона'), 200, 'head'],
  glasses: [$('Окуляри'), 40, 'face'], shades: [$('Темні окуляри'), 60, 'face'], phones: [$('Навушники'), 80, 'face'],
  scarf: [$('Шарф'), 40, 'neck'], pack: [$('Наплічник'), 80, 'back'], cape: [$('Плащ героя'), 100, 'back'],
};
export const priceOf = (id) => (Object.hasOwn(CHARS, id) ? CHARS[id][1] : Object.hasOwn(ITEMS, id) ? ITEMS[id][1] : null);
/** Прибирає невідоме й те, чого учень не має. */
export function cleanHero(v, owned = []) {
  const has = (id) => priceOf(id) === 0 || owned.includes(id), slots = new Set();
  return { kind: Object.hasOwn(CHARS, v?.kind) && has(v.kind) ? v.kind : 'fox', wear: (Array.isArray(v?.wear) ? v.wear : []).filter((w) => { const s = Object.hasOwn(ITEMS, w) && has(w) && ITEMS[w][2]; return s && !slots.has(s) && slots.add(s); }) };
}
/** Монети за здану роботу: за кожну правильну відповідь і за те, що довів до кінця. */
export const reward = (score, first) => score * 5 + (first ? 10 : 0);
