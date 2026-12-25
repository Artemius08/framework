// Герої та речі: спільний перелік для крамнички учня, гри й сервера. Ціна в монетах, 0 — доступне одразу.
import { $ } from './i18n.js';
export const CHARS = { fox: [$('Лис'), 0], bear: [$('Ведмідь'), 0], cat: [$('Кіт'), 0], hedgehog: [$('Їжачок'), 50], bunny: [$('Зайчик'), 60], kozak: [$('Козачок'), 70], kozachka: [$('Козачка'), 70], turtle: [$('Черепаха'), 80], frog: [$('Жабка'), 90], panda: [$('Панда'), 100], raccoon: [$('Єнот'), 105], penguin: [$('Пінгвін'), 110], deer: [$('Оленятко'), 115], bee: [$('Бджілка'), 120], koala: [$('Коала'), 130], stork: [$('Лелека'), 135], dino: [$('Динозавр'), 140], monkey: [$('Мавпочка'), 150], snowman: [$('Сніговик'), 155], owl: [$('Сова'), 160], elephant: [$('Слоненя'), 170], tiger: [$('Тигрик'), 175], robot: [$('Робот'), 180], pirate: [$('Пірат'), 190], lion: [$('Лев'), 200], axolotl: [$('Аксолотль'), 210], unicorn: [$('Єдиноріг'), 220], fairy: [$('Фея'), 230], alien: [$('Прибулець'), 240], astronaut: [$('Космонавт'), 250], dragon: [$('Дракончик'), 260], knight: [$('Лицар'), 280] };
/** Одночасно можна вдягти одну річ на кожне місце. */
export const ITEMS = {
  cap: [$('Кепка'), 30, 'head'], bow: [$('Бантик'), 30, 'head'], party: [$('Святковий ковпак'), 50, 'head'], wreath: [$('Вінок'), 60, 'head'], pirate: [$('Піратський капелюх'), 90, 'head'], halo: [$('Німб'), 120, 'head'], chef: [$('Кухарський ковпак'), 60, 'head'], wizard: [$('Капелюх чарівника'), 120, 'head'], helmet: [$('Шолом космонавта'), 140, 'head'], crown: [$('Корона'), 200, 'head'],
  glasses: [$('Окуляри'), 40, 'face'], shades: [$('Темні окуляри'), 60, 'face'], phones: [$('Навушники'), 80, 'face'],
  scarf: [$('Шарф'), 40, 'neck'], tie: [$('Краватка-метелик'), 40, 'neck'], medal: [$('Медаль'), 100, 'neck'], pack: [$('Наплічник'), 80, 'back'], wings: [$('Крильця'), 140, 'back'], cape: [$('Плащ героя'), 100, 'back'],
};
/** Улюбленець завжди один; третє — чи він літає. */
export const PETS = { chick: [$('Курчатко'), 40, 0], ladybug: [$('Сонечко'), 50, 0], snail: [$('Равлик'), 60, 0], mouse: [$('Мишка'), 70, 0], crab: [$('Крабик'), 90, 0], butterfly: [$('Метелик'), 100, 1], cloud: [$('Хмаринка'), 110, 1], octopus: [$('Восьминіжка'), 120, 1], parrot: [$('Папуга'), 140, 1], fish: [$('Рибка в бульбашці'), 150, 1], ghost: [$('Привидик'), 160, 1], star: [$('Зірочка'), 180, 1], drone: [$('Дрон'), 200, 1], wyrm: [$('Драконятко'), 240, 1] };
/** Усе, що продається в крамничці: [назва, ціна, …]. */
export const goods = (id) => [CHARS, ITEMS, PETS].find((x) => Object.hasOwn(x, id))?.[id];
export const priceOf = (id) => goods(id)?.[1] ?? null;
/** Прибирає невідоме й те, чого учень не має. */
export function cleanHero(v, owned = []) {
  const has = (id) => priceOf(id) === 0 || owned.includes(id), slots = new Set();
  return { kind: Object.hasOwn(CHARS, v?.kind) && has(v.kind) ? v.kind : 'fox', wear: (Array.isArray(v?.wear) ? v.wear : []).filter((w) => { const s = Object.hasOwn(ITEMS, w) && has(w) && ITEMS[w][2]; return s && !slots.has(s) && slots.add(s); }), ...(Object.hasOwn(PETS, v?.pet) && has(v.pet) && { pet: v.pet }) };
}
/** Монети за здану роботу: за кожну правильну відповідь і за те, що довів до кінця. */
export const reward = (score, first) => score * 5 + (first ? 10 : 0);
