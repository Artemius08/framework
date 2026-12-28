// Оформлення вправи: фон, музика, герой і ефект. Спільний перелік для сервера й браузера.
import { $ } from './i18n.js';
import { ITEMS, CHARS } from './heroes.js';
export const BGS = {
  zoshyt: $('Шкільна парта'), meadow: $('Галявина'), school: $('Шкільне подвір’я'), forest: $('Ліс'), sea: $('Море'), space: $('Космос'), winter: $('Зима'), autumn: $('Осінь'), rainbow: $('Веселка'),
  jungle: $('Джунглі'), desert: $('Пустеля'), candy: $('Цукеркова країна'), city: $('Нічне місто'), farm: $('Ферма'), castle: $('Королівство'), dino: $('Країна динозаврів'), mountains: $('Карпати'), toys: $('Кімната іграшок'),
};
/** Сцени, на яких складають пазл. */
export const PUZZLE_BGS = ['meadow', 'forest', 'sea', 'space', 'winter', 'autumn', 'rainbow', 'jungle', 'desert', 'candy', 'city', 'farm', 'castle', 'dino', 'mountains', 'toys'];
export const MUSIC = { none: $('Без музики'), happy: $('Весела'), calm: $('Спокійна'), march: $('Похідна'), dream: $('Чарівна') };
/** Герой вправи: мешканець світу або будь-хто з героїв крамнички. */
export const HEROES = { local: [$('Мешканець світу')], none: [$('Без героя')], ...Object.fromEntries(Object.entries(CHARS).map(([k, [name]]) => [k, [name]])) };
/** Хто живе у світі: у вправі без власного героя учня бігає хтось із цих двох. */
const LOCALS = { meadow: ['fox', 'bunny'], school: ['owl', 'cat'], forest: ['hedgehog', 'bear'], rainbow: ['unicorn', 'fairy'], autumn: ['raccoon', 'hedgehog'], winter: ['penguin', 'snowman'], space: ['astronaut', 'alien'], sea: ['mermaid', 'shark'], zoshyt: ['cat', 'panda'], jungle: ['monkey', 'tiger'], desert: ['giraffe', 'lion'], candy: ['axolotl', 'panda'], city: ['ninja', 'robot'], farm: ['cow', 'pig'], castle: ['knight', 'princess'], dino: ['dino', 'croc'], mountains: ['kozak', 'deer'], toys: ['bear', 'elephant'] };
/** Герой вправи: той, кого обрав учитель, або мешканець світу. Для тієї самої вправи завжди однаковий. */
export const residentOf = (look) => (Object.hasOwn(CHARS, look.hero) ? look.hero : (LOCALS[look.bg] ?? LOCALS.meadow)[`${look.game}${look.music}${look.fx}`.length % 2]);
export const FX = { none: $('Без ефекту'), confetti: $('Конфеті'), stars: $('Зорепад'), balloons: $('Кульки') };

/** Господарі світів: з ними змагаються в «Битві з босом». */
export const BOSSES = {
  meadow: $('Равлик Бурмотун'), school: $('Рюкзак-Ненажера'), forest: $('Дід Деревун'), sea: $('Капітан Щупальце'), space: $('Циклоп Зорік'), winter: $('Єті Сніжило'), autumn: $('Гарбузовий Король'), rainbow: $('Хмара Гримуля'), zoshyt: $('Клякса Чорнильна'),
  jungle: $('Квітка Кусайка'), desert: $('Мумія Замотун'), candy: $('Торт Буркотун'), city: $('Робот Гуркотрон'), farm: $('Бик Копитько'), castle: $('Дракон Вогнедих'), dino: $('Тиранозавр Гучнорик'), mountains: $('Чугайстер Кошлатий'), toys: $('Неваляйко Дзень-Дзень'),
};
/** Смак торта в кожному світі; без запису торт ягідний. */
export const TASTE = { winter: 'sky', sea: 'sky', space: 'sky', city: 'sky', zoshyt: 'sky', forest: 'choco', autumn: 'choco', desert: 'choco', castle: 'choco', mountains: 'choco', jungle: 'mint', dino: 'mint', farm: 'mint', school: 'mint' };
/** Кухар: той самий герой у ковпаку замість іншого головного убору. */
/** Таємна картина: який світ на ній намальовано, хто там сховався і в якому порядку відкриваються клаптики. */
export function secretOf(bg, kind, n) {
  const seed = [...`${bg}${n}`].reduce((s, c) => (s * 31 + c.charCodeAt(0)) % 9973, 7), take = (l, k) => l[(seed * k) % l.length], places = ['castle', 'toys', 'jungle', 'candy', 'dino', 'mountains', 'farm', 'sea', 'winter', 'rainbow'].filter((b) => b !== bg), who = Object.keys(CHARS).filter((k) => k !== kind);
  const order = Array.from({ length: 24 }, (_, k) => k); let s = seed + 1; for (let i = 23; i > 0; i--) { s = (s * 16807) % 2147483647; const j = s % (i + 1); [order[i], order[j]] = [order[j], order[i]]; }
  return { bg: take(places, 7), kind: take(who, 13), order };
}
export const cook = (hero) => ({ ...hero, wear: [...(hero.wear ?? []).filter((w) => ITEMS[w]?.[2] !== 'head'), 'chef'] });
/** Що відбувається у світі, коли учень відповідає: назва, пояснення, картинка з /game. */
export const GAMES = { quest: [$('Пригода'), $('Герой біжить, стрибає й збирає монети'), 'h-fox'], race: [$('Перегони'), $('Правильна відповідь додає швидкості'), 'kart-a'], boss: [$('Битва з босом'), $('Кожна відповідь забирає силу чудовиська'), 'boss-sea'], build: [$('Будівництво'), $('За відповіді росте замок, місто чи ракета'), 'build-castle'],
  climb: [$('Підйом на вершину'), $('Герой стрибає острівцями вгору, до прапорця'), 'summit'], garden: [$('Сад'), $('Кожна відповідь вирощує нову квітку'), 'grow-meadow-0'], train: [$('Потяг друзів'), $('На кожній станції у вагон сідає новий друг'), 'loco'], band: [$('Концерт друзів'), $('На сцену виходить новий музикант'), 'band-icon'], flight: [$('Політ до зірок'), $('Ракета піднімається дедалі вище, до місяця'), 'craft'], art: [$('Таємна картина'), $('Кожна відповідь відкриває клаптик: хто там сховався?'), 'brush'], dig: [$('Скарби під землею'), $('Герой копає глибше й глибше та знаходить скарби'), 'dig-1'], cake: [$('Велетенський торт'), $('Кожна відповідь додає торту корж, глазур чи ягоди'), 'cake-icon'], none: [$('Без гри'), $('Лише вправа'), null] };

/** Як учень обирає варіант: назва, пояснення, картинка з /game. Перевірка однакова, змінюється лише вигляд. */
export const PICKS = { cards: [$('Картки'), $('Звичайні кнопки з варіантами'), null], balloons: [$('Кульки'), $('Лусни кульку з відповіддю'), 'balloon-3'], fish: [$('Рибки'), $('Злови рибку з відповіддю'), 'fish-1'], plane: [$('Політ'), $('Влети в правильну хмаринку'), 'plane'], moles: [$('Схованки'), $('Знайди, хто тримає відповідь'), 'h-bunny'], chest: [$('Скриньки'), $('Відчини скриньку зі скарбом'), 'chest-1'],
  goal: [$('Футбол'), $('Забий гол у мішень із відповіддю'), 'ball'], eggs: [$('Яйця'), $('Розбий яйце, з якого вилупиться малюк'), 'egg-1'], rocks: [$('Астероїди'), $('Влуч ракетою в потрібний астероїд'), 'ship'], potion: [$('Зілля'), $('Вилий у казан правильне зілля'), 'potion-4'],
  doors: [$('Двері'), $('Відчини двері, за якими чекає друг'), 'door-0'], claw: [$('Хапайко'), $('Дістань лапою капсулу з відповіддю'), 'caps-3'], feed: [$('Смаколики'), $('Нагодуй пухнастика правильною відповіддю'), 'yum-0'], chase: [$('Гонитва'), $('Добіжи лабіринтом до відповіді й не попадися привидикам'), 'ghost-1'],
  hoops: [$('Баскетбол'), $('Закинь м’яч у кошик із відповіддю'), 'basket'], pads: [$('Латаття'), $('Перестрибни на листок із відповіддю'), 'lily-3'], bowling: [$('Боулінг'), $('Збий кеглі біля правильної відповіді'), 'bowl'], circus: [$('Цирк'), $('Вистрель героєм з гармати в потрібний обруч'), 'circus-1'], wagons: [$('Паровозик'), $('Причепи вагон із правильною відповіддю'), 'loco'],
  road: [$('Траса'), $('Заїдь машинкою на смугу з відповіддю'), 'kart-a'],
  catch: [$('Дощ відповідей'), $('Лови кошиком правильне, решту пропускай'), 'wicker'], shoot: [$('Тир'), $('Збий з рогатки правильну качечку'), 'duck-1'], collect: [$('Збирання в польоті'), $('Лети й збирай правильне, решту оминай'), 'plane'], slice: [$('Розріж'), $('Розріж у повітрі правильну картку'), 'halves'], snake: [$('Змійка'), $('Доповзи до правильного й не зачепи зайвого'), 'snake'] };
/** Ігри, де відповіді рухаються, а учень ловить, збиває чи збирає правильні. Лише в них можна зібрати й кілька. */
export const FIELDS = ['catch', 'shoot', 'collect', 'slice', 'snake'];
/** Шаблони, де відповідь обирають із варіантів. Лише для них є кульки, рибки та інше. */
export const canPick = (type) => ['quiz', 'truefalse', 'wheel', 'count', 'pics', 'compare', 'pattern', 'shadow', 'letter', 'sums'].includes(type);

/** Чи пасує спосіб відповідати до шаблону. */
export const fits = (type, pick) => pick === 'cards' || canPick(type) || (type === 'multi' && FIELDS.includes(pick));

/** Оформлення для іншого виду вправи: гра, якої там немає, поступається звичайним кнопкам, а решта лишається. */
export const suit = (look, type, kid) => (fits(type, look.pick) ? look : { ...look, pick: 'cards', game: kid ? 'quest' : 'none' });

/** Гра у вправі завжди одна: або нею відповідають (кульки, футбол), або герой діє після кожної відповіді (пригода, сад). */
const FIELD_PLAYS = Object.fromEntries(FIELDS.map((k) => [k, PICKS[k]]));
export const playsOf = (type) => ({ ...(type === 'multi' && FIELD_PLAYS), ...(canPick(type) && Object.fromEntries(Object.entries(PICKS).filter(([k]) => k !== 'cards'))), ...GAMES });
export const playOf = (look) => (look.pick !== 'cards' ? look.pick : look.game);
export const asPlay = (k) => (Object.hasOwn(GAMES, k) ? { pick: 'cards', game: k } : { pick: k, game: 'none' });

/** Власний файл учителя записано як my:номер. */
export const isMine = (v) => typeof v === 'string' && /^my:[a-f0-9]{32}$/.test(v);
export const fileUrl = (v) => `/api/files/${v.slice(3)}`;
export const bgUrl = (v) => (isMine(v) ? fileUrl(v) : `/bg/${v}.webp`);
export const bgStyle = (v) => `background-image:url(${bgUrl(v)})`;
/** Мала копія для обкладинок і мініатюр. Парта на них порожня, тож замість неї колір шаблону. */
export const thumbStyle = (v) => (isMine(v) ? bgStyle(v) : `background-image:url(/bg/${v}-s.webp)`);
export const coverStyle = (v) => (v === 'zoshyt' ? null : thumbStyle(v));

// ── Як проходить гра ──
export const MOTION = { on: $('Рухомий'), off: $('Нерухомий') };
/** Коли відкривається наступний пункт: сам чи після кнопки «Далі». */
export const PACE = { auto: $('Само, після паузи'), hand: $('Після кнопки «Далі»') };
/** Пауза після відповіді в секундах: wait — після правильної, waitBad — після помилки. */
export const WAIT = { min: 0.5, max: 20, step: 0.5 };
export const TIMER = { none: $('Без таймера'), 10: $('10 секунд'), 20: $('20 секунд'), 30: $('30 секунд'), 60: $('Хвилина') };
export const LIVES = { none: $('Без обмежень'), 3: $('3 життя'), 5: $('5 життів') };
export const POINTS = { off: $('Без балів'), on: $('Бали й серії') };
/** Порядок запитань: у кожного учня свій, щоб відповіді не можна було підглянути в сусіда. */
export const ORDER = { same: $('Однаковий в усіх'), mix: $('У кожного свій') };
export const canOrder = (type) => ['quiz', 'multi', 'truefalse', 'typing', 'anagram', 'guess'].includes(type);
/** Аудіювання: запитання можна лише почути, текст відкривається після відповіді. */
export const HEAR = { both: $('Текст і звук'), ear: $('Лише звук') };
export const HINT = { off: $('Без підказок'), on: $('З підказками') };

const PLAY = { pick: 'cards', motion: 'on', timer: 'none', lives: 'none', points: 'off', hint: 'off', order: 'same', hear: 'both' };
export const KID_LOOK = { bg: 'meadow', music: 'happy', hero: 'local', game: 'quest', fx: 'confetti', ...PLAY, pace: 'auto', wait: '1.5', waitBad: '3.5' };
export const SCHOOL_LOOK = { bg: 'zoshyt', music: 'none', hero: 'none', game: 'none', fx: 'confetti', ...PLAY, pace: 'hand', wait: '2', waitBad: '5' };
const SETS = { bg: BGS, music: MUSIC, hero: HEROES, game: GAMES, pick: PICKS, fx: FX, motion: MOTION, timer: TIMER, lives: LIVES, points: POINTS, hint: HINT, order: ORDER, hear: HEAR, pace: PACE };
/** Невідомі значення замінює типовими, тож старі вправи теж мають оформлення. */
export function cleanLook(v, kid) {
  const base = kid ? KID_LOOK : SCHOOL_LOOK, from = v && typeof v === 'object' ? v : {};
  const pick = (k, set) => ((k === 'bg' || k === 'music') && isMine(from[k]) ? from[k] : typeof from[k] === 'string' && Object.hasOwn(set, from[k]) ? from[k] : base[k]);
  // Раніше замість повзунків був вибір «швидко» або «повільно».
  const slow = from.pace === 'slow', secs = (k) => { const n = from[k] === undefined || from[k] === null || from[k] === '' ? NaN : Number(from[k]); return String(Number.isFinite(n) ? Math.min(WAIT.max, Math.max(WAIT.min, Math.round(n / WAIT.step) * WAIT.step)) : base[k] * (slow ? 2 : 1)); };
  const out = { ...Object.fromEntries(Object.entries(SETS).map(([k, set]) => [k, k === 'pace' && slow ? 'auto' : pick(k, set)])), wait: secs('wait'), waitBad: secs('waitBad') };
  // Колись героєм були ще й ракета, потяг і вітрильник: замість них тепер мешканець світу.
  if (['rocket', 'train', 'boat'].includes(from.hero)) out.hero = 'local';
  if (out.pick !== 'cards') out.game = 'none';
  return out;
}
