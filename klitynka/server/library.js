// Готові вправи. Порядок важливий лише для посилань /try/N.
import { canPick } from '../public/js/looks.js';
import { cleanContent } from './content.js';
import { MORE } from './library-more.js';
import { english } from './library-en.js';
import { NEXT_UK, NEXT_EN } from './library-next.js';
import { PLUS_UK, PLUS_EN, PUZZLES_UK, PUZZLES_EN, NMT_UK } from './library-plus.js';
import { PAINT_UK, PAINT_EN } from './library-paint.js';
import { DOTS_UK, DOTS_EN } from './library-dots.js';
import { SPOTS_UK, SPOTS_EN } from './library-spots.js';
import { PEEK_UK, PEEK_EN } from './library-peek.js';
import { GRADES_UK, GRADES_EN } from './library-grades.js';
import { YOUNG_UK, YOUNG_EN } from './library-young.js';
import { WINTER_UK, WINTER_EN } from './library-winter.js';
import { MULTI_UK, MULTI_EN } from './library-multi.js';
import { ORDER_UK, ORDER_EN, WORDS_UK, WORDS_EN } from './library-order.js';

const P = (...rows) => ({ pairs: rows.map(([a, b]) => ({ a, b })) });
const Q = (...rows) => ({ questions: rows.map(([q, ...options]) => ({ q, options, correct: 0 })) });
const SCHOOL = [
  ['Частини мови', 'Українська мова', 'groups', { groups: [{ name: 'Іменник', words: ['річка', 'дружба', 'біг'] }, { name: 'Дієслово', words: ['біжить', 'читати', 'співаймо'] }, { name: 'Прикметник', words: ['зелений', 'мамин', 'швидкий'] }] }],
  ['Animals', 'Англійська мова', 'match', P(['hedgehog', 'їжак'], ['squirrel', 'білка'], ['deer', 'олень'], ['owl', 'сова'], ['badger', 'борсук'], ['beaver', 'бобер'])],
  ['Дії з дробами', 'Математика', 'quiz', { questions: [
    { q: '1/2 + 1/4 = ?', options: ['3/4', '2/6', '1/6', '2/4'], correct: 0, hint: 'Спершу зведи дроби до спільного знаменника 4', why: '1/2 — це 2/4. Тоді 2/4 + 1/4 = 3/4.' },
    { q: '2/3 від 12 — це', options: ['8', '4', '6', '9'], correct: 0, hint: 'Знайди третину від 12, а потім візьми дві такі частини', why: '12 : 3 = 4, а 4 · 2 = 8.' },
    { q: 'Скоротіть дріб 6/8', options: ['3/4', '2/3', '4/6', '1/2'], correct: 0, hint: 'На яке число діляться і 6, і 8?', why: 'Чисельник і знаменник ділимо на 2: 6 : 2 = 3, 8 : 2 = 4.' },
    { q: '1/2 : 1/4 = ?', options: ['2', '1/8', '1/2', '4'], correct: 0, hint: 'Скільки чвертей поміститься в половині?', why: 'Ділення на дріб замінюємо множенням на обернений: 1/2 · 4 = 2.' },
    { q: 'Який дріб більший за 1/2?', options: ['5/8', '3/7', '2/5', '4/9'], correct: 0, hint: 'Порівняй чисельник із половиною знаменника', why: 'Половина від 8 — це 4, а 5 більше за 4.' }] }],
  ['Козацька доба', 'Історія України', 'truefalse', { statements: [{ q: 'Богдан Хмельницький став гетьманом у 1648 році', answer: true }, { q: 'Запорозька Січ була лише одна й ніколи не змінювала місця', answer: false }, { q: 'Пилип Орлик написав Конституцію 1710 року', answer: true }, { q: 'Битва під Берестечком відбулася 1651 року', answer: true }, { q: 'Іван Мазепа був першим гетьманом Війська Запорозького', answer: false }] }],
  ['Апостроф', 'Українська мова', 'typing', P(['п’ять', 'Число між 4 і 6'], ['сім’я', 'Батьки й діти разом'], ['м’яч', 'Ним грають у футбол'], ['подвір’я', 'Місце біля будинку'], ['комп’ютер', 'Машина для обчислень'])],
  ['Географія України', 'Географія', 'gaps', { text: 'Столиця України — [Київ]. Найдовша річка, що тече Україною, — [Дніпро]. Найвища гора Українських Карпат — [Говерла]. На півдні країну омивають [Чорне] та Азовське моря.' }],
  ['Клітина', 'Біологія', 'anagram', P(['ядро', 'Містить ДНК клітини'], ['мембрана', 'Відмежовує клітину від середовища'], ['рибосома', 'Тут синтезуються білки'], ['вакуоля', 'Порожнина з клітинним соком'])],
  ['Колесо знань', 'Я досліджую світ', 'wheel', { questions: Q(['Скільки днів у високосному році?', '366', '365', '364'], ['Яка планета найближча до Сонця?', 'Меркурій', 'Венера', 'Марс'], ['Хто написав «Кобзар»?', 'Тарас Шевченко', 'Іван Франко', 'Леся Українка'], ['Скільки градусів має прямий кут?', '90', '180', '45'], ['Яка річка тече через Київ?', 'Дніпро', 'Дністер', 'Десна'], ['Що вимірюють термометром?', 'Температуру', 'Тиск', 'Вагу'], ['Скільки хвилин у двох годинах?', '120', '60', '200'], ['Яке море омиває Одесу?', 'Чорне', 'Азовське', 'Балтійське']).questions }],
  ['Irregular verbs', 'Англійська мова', 'flash', P(['go', 'went, gone'], ['see', 'saw, seen'], ['write', 'wrote, written'], ['take', 'took, taken'], ['bring', 'brought, brought'], ['know', 'knew, known'])],
  ['Будова рослини', 'Біологія', 'crossword', P(['корінь', 'Закріплює рослину в ґрунті'], ['стебло', 'Несе листя і квітки'], ['листок', 'Тут відбувається фотосинтез'], ['квітка', 'З неї утворюється плід'], ['насінина', 'З неї виростає нова рослина'], ['брунька', 'Зачаток пагона'], ['хлорофіл', 'Зелений пігмент']) ],
  ['Міста України', 'Географія', 'wordsearch', { find: ['Київ', 'Львів', 'Одеса', 'Харків', 'Дніпро', 'Полтава', 'Луцьк', 'Рівне'] }],
  ['Частини дому', 'Я досліджую світ', 'labels', { pic: '🏠', marks: [{ x: 70, y: 33, name: 'дах' }, { x: 25, y: 19, name: 'димар' }, { x: 65, y: 59, name: 'вікно' }, { x: 36, y: 66, name: 'двері' }, { x: 80, y: 90, name: 'трава' }] }],
];

const C = (...cards) => ({ cards: cards.map(([q, ...options]) => ({ q, options, correct: 0 })) });
const KIDS = [
  ['Порахуй звірят', 'Лічба', 'count', { counts: [{ pic: '🐱', n: 2 }, { pic: '🐰', n: 4 }, { pic: '🐤', n: 3 }, { pic: '🐟', n: 5 }, { pic: '🐝', n: 6 }] }],
  ['Знайди зайве', 'Логіка', 'pics', C(['Усі це фрукти, а що зайве?', '🚗', '🍎', '🍐', '🍌'], ['Усі це тварини, а що зайве?', '🌳', '🐶', '🐱', '🐰'], ['Усе це одяг, а що зайве?', '🍞', '👕', '👖', '🧥'], ['Усе це транспорт, а що зайве?', '🐸', '🚌', '🚂', '🚲'], ['Усе це меблі, а що зайве?', '🍓', '🪑', '🛏'])],
  ['Продовж ряд', 'Логіка', 'pattern', { rows: [{ seq: ['🍎', '🍌', '🍎', '🍌'], next: '🍎' }, { seq: ['🔴', '🔵', '🔴', '🔵', '🔴'], next: '🔵' }, { seq: ['⭐', '⭐', '🌙', '⭐', '⭐'], next: '🌙' }, { seq: ['🐱', '🐶', '🐰', '🐱', '🐶'], next: '🐰' }, { seq: ['🌷', '🌻', '🌻', '🌷', '🌻'], next: '🌻' }] }],
  ['Чия це тінь?', 'Увага', 'shadow', { shadows: ['🦒', '🐢', '🦋', '🐘', '🐟', '🦆'] }],
  ['Перша літера', 'Грамота', 'letter', { words: ['🐱', '🦁', '🦉', '🐵', '🍉', '🏠'] }],
  ['Де більше?', 'Лічба', 'compare', { compares: [{ pic: '🍎', a: 2, b: 5 }, { pic: '🎈', a: 6, b: 3 }, { pic: '🍓', a: 4, b: 5 }, { pic: '🐞', a: 7, b: 4 }, { pic: '🍪', a: 5, b: 8 }] }],
  ['Лічимо до десяти', 'Лічба', 'count', { counts: [{ pic: '🍓', n: 7 }, { pic: '⭐', n: 9 }, { pic: '🌷', n: 6 }, { pic: '🎈', n: 8 }, { pic: '🍒', n: 10 }] }],
  ['Кольори й фігури', 'Світ навколо', 'pics', C(['Покажи червоне коло', '🔴', '🔵', '🟥'], ['Покажи трикутник', '🔺', '🟦', '🟢'], ['Покажи синій квадрат', '🟦', '🔵', '🟨'], ['Покажи жовте коло', '🟡', '🟨', '🟢'], ['Що буває зеленим?', '🥒', '🍋', '🍓'])],
  ['Хто де живе', 'Світ навколо', 'pics', C(['Хто живе в лісі?', '🦊', '🐮', '🐳'], ['Хто живе в морі?', '🐙', '🐔', '🐻'], ['Хто дає молоко?', '🐮', '🐺', '🦉'], ['Хто робить мед?', '🐝', '🐌', '🐸'], ['Хто живе на фермі?', '🐷', '🦁', '🐬'])],
  ['Як почувається?', 'Емоції', 'pics', C(['Покажи, хто радіє', '😀', '😢', '😡'], ['Покажи, хто сумує', '😢', '😀', '😴'], ['Покажи, хто злиться', '😡', '😀', '😴'], ['Покажи, хто злякався', '😱', '😴', '😀'], ['Покажи, хто спить', '😴', '😡', '😢'])],
  ['Одягаємося за погодою', 'Світ навколо', 'pics', C(['Що вдягнемо на руки взимку?', '🧤', '👒', '👟'], ['Що візьмемо, коли йде дощ?', '🌂', '👓', '⚽'], ['Що вдягнемо на ноги?', '🧦', '🧣', '👕'], ['Чим зігріємо шию?', '🧣', '👖', '👟'], ['Коли ліплять сніговика?', '❄', '☀', '🌷'])],
  ['Збираємо рюкзак', 'Готовність до школи', 'pics', C(['Чим пишуть?', '✏', '🥄', '🔨'], ['Чим ріжуть папір?', '✂', '🔑', '🥄'], ['У що складають книжки?', '🎒', '🛁', '🪣'], ['Що кличе на урок?', '🔔', '🎈', '🧸'], ['Чим малюють?', '🎨', '🧼', '⏰'])],
  ['Обведи літери', 'Грамота', 'trace', { glyphs: ['І', 'Т', 'О', 'С', 'Л', 'А', 'М'] }],
  ['Обведи цифри', 'Письмо', 'trace', { glyphs: ['1', '4', '7', '2', '3', '5'] }],
  ['Знайди пари', 'Пам’ять', 'memory', { memory: ['🦊', '🐼', '🐸', '🦁', '🐧', '🐙'] }],
  ['Овочі чи фрукти', 'Логіка', 'sort', { baskets: [{ name: 'Фрукти', pics: ['🍎', '🍌', '🍐', '🍊'] }, { name: 'Овочі', pics: ['🥕', '🥒', '🥔', '🥬'] }] }],
  ['Хто що їсть', 'Світ навколо', 'links', { q: 'Хто що любить їсти?', links: [{ a: '🐰', b: '🥕' }, { a: '🐵', b: '🍌' }, { a: '🐭', b: '🧀' }, { a: '🐝', b: '🌻' }, { a: '🐶', b: '🦴' }] }],
  ['Що спочатку?', 'Логіка', 'order', { orders: [{ q: 'Як з’являється курка?', seq: ['🥚', '🐣', '🐔'] }, { q: 'Як росте дерево?', seq: ['🌰', '🌱', '🌳'] }, { q: 'Від найменшого до найбільшого', seq: ['🐜', '🐱', '🐘'] }, { q: 'Від найповільнішого до найшвидшого', seq: ['🐌', '🚲', '🚗', '🚀'] }] }],
  ['Додаємо', 'Лічба', 'sums', { sums: [{ pic: '🍎', a: 1, b: 1, op: '+' }, { pic: '🐤', a: 2, b: 1, op: '+' }, { pic: '🎈', a: 3, b: 2, op: '+' }, { pic: '🍓', a: 4, b: 2, op: '+' }, { pic: '⭐', a: 5, b: 3, op: '+' }] }],
  ['Забираємо', 'Лічба', 'sums', { sums: [{ pic: '🍪', a: 3, b: 1, op: '-' }, { pic: '🍌', a: 4, b: 2, op: '-' }, { pic: '🎈', a: 5, b: 1, op: '-' }, { pic: '🍒', a: 6, b: 3, op: '-' }, { pic: '🐟', a: 7, b: 4, op: '-' }] }],
  ['Лабіринти', 'Увага', 'maze', { mazes: [{ hero: '🐝', goal: '🌻', size: 4 }, { hero: '🐭', goal: '🧀', size: 5 }, { hero: '🚀', goal: '🌙', size: 6 }] }],
  ['День чи ніч', 'Світ навколо', 'sort', { baskets: [{ name: 'День', pics: ['☀', '🎒', '🥣', '⚽'] }, { name: 'Ніч', pics: ['🌙', '⭐', '🛏', '🦉'] }] }],
  ['Моє тіло', 'Світ навколо', 'pics', C(['Чим ми слухаємо?', '👂', '👃', '✋'], ['Чим ми дивимося?', '👁', '👂', '🦷'], ['Чим ми нюхаємо?', '👃', '👁', '✋'], ['Чим ми жуємо?', '🦷', '👂', '👁'], ['Чим ми тримаємо олівець?', '✋', '👃', '🦷'])],
  ['Пари з морем', 'Пам’ять', 'memory', { memory: ['🐙', '🐬', '🐳', '🦀', '🐟', '🐢', '⚓', '⛵'] }],
];
// Фон, музика, герой і святковий ефект для кожної дошкільної вправи, у тому самому порядку.
const PLOTS = ['quest', 'race', 'build', 'boss'];
const LOOKS = `meadow happy fox confetti|school march train stars|rainbow dream bee balloons|forest calm turtle confetti|meadow happy fox stars|autumn happy turtle confetti|rainbow happy bee balloons|rainbow dream boat confetti|
forest calm fox stars|meadow calm bee balloons|winter dream train confetti|school march fox confetti|meadow happy bee stars|space dream rocket stars|forest dream none confetti|autumn happy train confetti|meadow happy turtle balloons|
meadow calm bee stars|meadow happy fox balloons|autumn happy train confetti|space dream rocket stars|space dream rocket stars|school march fox confetti|sea calm none balloons`
  .split('|').map((x, i) => { const [bg, music, hero, fx] = x.trim().split(' '); return { bg, music, hero, fx, game: PLOTS[i % 4] }; });
const SCHOOL_LOOKS = { 'Частини мови': { bg: 'school' }, 'Animals': { bg: 'forest' }, 'Апостроф': { bg: 'autumn' }, 'Географія України': { bg: 'meadow' }, 'Клітина': { bg: 'space' }, 'Міста України': { bg: 'meadow' }, 'Дії з дробами': { hint: 'on', bg: 'space', game: 'boss' }, 'Козацька доба': { timer: '30', lives: '3', points: 'on', pace: 'auto', bg: 'meadow', game: 'race' }, 'Колесо знань': { bg: 'space', fx: 'stars', points: 'on' }, 'Будова рослини': { hint: 'on' }, 'Irregular verbs': { bg: 'autumn' }, 'Частини дому': { bg: 'meadow' } };

/** Вправи, що одразу відкриваються кульками, рибками чи скриньками: номер у добірці й спосіб. */
const WAYS = { 1: 'eggs', 6: 'goal', 7: 'potion', 11: 'goal', 26: 'potion', 36: 'eggs', 40: 'eggs', 42: 'goal', 44: 'rocks', 64: 'potion', 71: 'rocks', 73: 'goal', 77: 'rocks', 97: 'potion', 2: 'fish', 3: 'moles', 4: 'balloons', 18: 'chest', 27: 'plane', 31: 'chest', 37: 'balloons', 38: 'plane', 39: 'chest', 41: 'balloons', 43: 'fish', 45: 'moles', 51: 'plane', 56: 'moles', 57: 'fish', 62: 'balloons', 65: 'moles', 66: 'balloons', 67: 'fish', 70: 'chest', 72: 'balloons', 76: 'plane', 86: 'plane', 93: 'moles', 96: 'chest', 99: 'plane' };
const UK = [...KIDS, ...SCHOOL, ...MORE].map(([title, subject, type, raw, own], i) => ({ title, subject, type, raw, look: WAYS[i] ? { ...(own ?? LOOKS[i] ?? SCHOOL_LOOKS[title]), pick: WAYS[i] } : own ?? LOOKS[i] ?? SCHOOL_LOOKS[title] }));
const made = (lang) => ({ title, subject, type, raw, look }) => { const content = cleanContent(type, raw); return { title, subject, type, look, lang, content: lang === 'uk' ? content : { ...content, lang } }; };
const plain = ([title, subject, type, raw, look]) => ({ title, subject, type, raw, look });
// Адреса вправи — її номер у цьому списку, тож нове додаємо лише в самий кінець.
/** Те саме для новіших добірок, за адресою вправи. */
const LATER = { road: [5, 105, 40, 128, 66, 71, 165, 193, 246, 298, 327, 338, 370], goal: [188, 213, 224, 242, 261, 311, 341, 379], potion: [190, 243, 303, 329, 346], rocks: [191, 194, 215, 244, 247, 369], eggs: [237, 252, 296, 336], doors: [8, 108, 9, 109, 50, 138, 70, 202, 208, 211, 307, 308, 335, 343, 348, 356], claw: [10, 110, 63, 151, 230, 249, 269, 301, 311, 326, 347, 363, 374], feed: [19, 119, 62, 150, 64, 152, 233, 271, 312, 342, 382], chase: [22, 122, 67, 201, 218, 265, 299, 315, 319, 324, 329, 339, 344, 364] }, later = Object.fromEntries(Object.entries(LATER).flatMap(([w, l]) => l.map((i) => [i, w])));
/** Новіші світи: які готові вправи в них живуть, теж за адресою. */
const PLACES = { dino: [22, 122, 45, 133, 50, 138, 192, 222, 325, 380, 395, 407], mountains: [5, 105, 49, 137, 29, 66, 97, 98, 213, 307, 318], toys: [1, 101, 2, 102, 7, 107, 18, 118, 39, 127, 44, 132, 57, 145, 58, 146, 60, 148, 68, 79], farm: [15, 115, 37, 125, 40, 128, 46, 134, 52, 140, 61, 149, 334], candy: [36, 124, 43, 131, 53, 141, 56, 144, 64, 152, 92], jungle: [14, 114, 94, 177, 221, 256, 286, 292, 323], desert: [55, 143, 214, 267, 215, 268, 297, 337, 321, 349, 198, 248], city: [21, 121, 34, 51, 139, 63, 151, 96, 183, 185, 217, 264, 235, 236, 320, 351], castle: [17, 117, 65, 153, 72, 158, 85, 176, 210, 211, 255, 277, 285, 343] }, places = Object.fromEntries(Object.entries(PLACES).flatMap(([w, l]) => l.map((i) => [i, w])));
/** Сюжет гри для вправ, де пасує підйом, сад чи потяг. */
const STORIES = { art: [26, 130, 7, 107, 33, 121, 66, 154, 357, 363, 188, 224, 246, 298, 327, 341, 404, 390, 411, 419], cake: [394, 406, 18, 118, 44, 132, 52, 140, 233, 271, 159, 386, 398], dig: [36, 124, 50, 138, 60, 148, 215, 268, 297, 321, 349, 273, 283, 198, 248], garden: [4, 104, 16, 116, 37, 125, 53, 141, 62, 150, 14, 114, 78, 88, 24, 98, 205, 220, 241, 251, 258, 313, 333, 354, 334, 304], band: [56, 144, 58, 146, 43, 131, 9, 109, 234, 272, 249, 201, 237, 252], flight: [38, 126, 20, 120, 13, 113, 89, 194, 70, 156], climb: [5, 105, 48, 136, 49, 137, 17, 117, 66, 73, 99, 178, 213, 218, 265, 247, 274, 276, 280, 282, 318, 353, 371, 376, 383, 85, 255], train: [6, 106, 10, 110, 15, 115, 40, 128, 47, 135, 55, 143, 61, 149, 90, 214, 217, 264, 236, 267, 287, 293, 317, 320, 351, 352] }, stories = Object.fromEntries(Object.entries(STORIES).flatMap(([w, l]) => l.map((i) => [i, w])));
/** З цієї адреси починаються вправи, додані в останній версії: їх показуємо як новинки. */
export const FRESH = 460;
const DOORS = [465, 467, 469, 471, 474, 482, 488, 496, 498, 505, 534, 563];
const NEWEST = ['hoops', 'catch', 'pads', 'shoot', 'bowling', 'collect', 'circus', 'slice', 'wagons', 'snake']; let seat = 0;
export const LIBRARY = [...UK.map(made('uk')), ...english(UK).map(made('en')), ...NEXT_UK.map(plain).map(made('uk')), ...NEXT_EN.map(plain).map(made('en')), ...ORDER_UK.map(plain).map(made('uk')), ...ORDER_EN.map(plain).map(made('en')), ...WORDS_UK.map(plain).map(made('uk')), ...WORDS_EN.map(plain).map(made('en')), ...PLUS_UK.map(plain).map(made('uk')), ...PLUS_EN.map(plain).map(made('en')), ...PUZZLES_UK.map(plain).map(made('uk')), ...PUZZLES_EN.map(plain).map(made('en')), ...NMT_UK.map(plain).map(made('uk')), ...PAINT_UK.map(plain).map(made('uk')), ...PAINT_EN.map(plain).map(made('en')), ...DOTS_UK.map(plain).map(made('uk')), ...DOTS_EN.map(plain).map(made('en')), ...SPOTS_UK.map(plain).map(made('uk')), ...SPOTS_EN.map(plain).map(made('en')), ...PEEK_UK.map(plain).map(made('uk')), ...PEEK_EN.map(plain).map(made('en')), ...MULTI_UK.map(plain).map(made('uk')), ...MULTI_EN.map(plain).map(made('en')), ...GRADES_UK.map(plain).map(made('uk')), ...GRADES_EN.map(plain).map(made('en')), ...YOUNG_UK.map(plain).map(made('uk')), ...YOUNG_EN.map(plain).map(made('en')), ...WINTER_UK.map(plain).map(made('uk')), ...WINTER_EN.map(plain).map(made('en'))].map((a, i) => (later[i] || places[i] || stories[i] ? { ...a, look: { ...a.look, ...(later[i] && { pick: later[i] }), ...(places[i] && { bg: places[i] }), ...(stories[i] && { game: stories[i] }) } } : a))
  // Замість лиса, що був усюди, у готових вправах бігає мешканець самого світу.
  .map((a) => (a.look?.hero === 'fox' ? { ...a, look: { ...a.look, hero: 'local' } } : a))
  // Найновіші ігри розходяться по добірці рівномірно: їх отримує кожна четверта вправа, де відповідь обирають із варіантів.
  .map((a) => { const turn = canPick(a.type) && (a.look?.pick || !a.look?.game) ? seat++ : 0; return turn % 4 === 1 ? { ...a, look: { ...a.look, pick: NEWEST[(turn >> 2) % NEWEST.length] } } : a; })
  .map((a) => (a.look?.pick && a.look.game ? { ...a, look: { ...a.look, game: undefined } } : a))
  // Варіанти стоять дверима в самому світі: це «Пригода» з короткими відповідями.
  .map((a, i) => (DOORS.includes(i) ? { ...a, look: { ...a.look, game: 'quest', ...([534, 563].includes(i) && { hero: 'fox' }) } } : a));
