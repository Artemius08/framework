/* Симуляція гри: жодного DOM, тому її можна ганяти в Node (див. test/sim.test.js).
   Одиниця часу — ігрова година.

   Собівартість птиці вагою 2,5 кг на старті: курча 21 ₴ + 4,1 кг купленого корму ≈ 64 ₴,
   живою вагою вона коштує ≈ 129 ₴. Кожна власна ланка (забій, корм, поле, інкубатор) додає маржі. */
(function (root) {
'use strict';

const DAY = 24, SEASON_DAYS = 10, CYCLE = 5;
const SEASONS = ['Весна', 'Літо', 'Осінь', 'Зима'];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const fmt = n => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0');
const dec = n => (Math.round(n * 10) / 10).toString().replace('.', ',');

/* Усі бренди вигадані. */
const HOLDING = 'Чубатка';
const BUYERS = {
  torb: { name: 'Торбинка', color: '#e2543d', size: [.05, .11], mul: 1.14, lvl: 1 },
  poly: { name: 'Полумисок', color: '#e9a21f', size: [.08, .16], mul: 1.09, lvl: 4 },
  gurt: { name: 'Гуртоград', color: '#3f73e6', size: [.14, .24], mul: 1.04, lvl: 6 },
  nord: { name: 'Нордія Експорт', color: '#1d9f98', size: [.18, .3], mul: 1.28, research: 'export' }
};

/* Місткість і продуктивність за рівнями (0 — не збудовано) */
const houseCap = l => [0, 5000, 8000, 12000, 18000, 26000][l];
const killRate = l => [0, 300, 600, 1100, 1900, 3000][l];
const storeBase = l => [0, 14000, 26000, 45000, 80000, 140000][l];
const capGrain = l => [0, 150, 280, 480, 800, 1300][l];
const millRate = l => [0, 12, 22, 36, 56, 84][l] / DAY;
const hectares = l => [0, 8, 14, 22, 32, 45][l];
const hatchCap = l => [0, 5000, 9000, 16000, 28000, 42000][l];
const hens = l => [0, 2500, 5000, 9000, 16000, 26000][l];
/* друга ділянка: переробка й роздріб, кг на годину */
const procRate = l => [0, 260, 460, 760, 1150, 1700][l], procCap = l => [0, 12000, 20000, 34000, 52000, 78000][l];
const shopRate = l => [0, 110, 200, 330, 520, 800][l], cafeRate = l => [0, 55, 100, 165, 250, 370][l];

/* cost — ціна будівництва, need — рівень гравця */
const BUILD = {
  h1:     { name: 'Пташник №1', cost: 380e3, eff: l => `${fmt(houseCap(l))} голів`, why: 'Тут росте птиця на м’ясо' },
  h2:     { name: 'Пташник №2', cost: 290e3, need: 2, eff: l => `${fmt(houseCap(l))} голів`, why: 'Друга партія птиці паралельно з першою' },
  store:  { name: 'Склад готової продукції', cost: 190e3, need: 3, eff: l => `місткість ${fmt(storeBase(l))} кг`, why: 'Відкриває контракти з торговими мережами' },
  kill:   { name: 'Забійний комплекс', cost: 320e3, need: 3, after: 'store', eff: l => `${fmt(killRate(l))} голів на годину`, why: 'М’ясо коштує дорожче за живу птицю' },
  elev:   { name: 'Елеватор і силоси', cost: 340e3, need: 4, eff: l => `місткість ${fmt(capGrain(l))} т`, why: 'Зберігає зерно для власного корму' },
  mill:   { name: 'Комбікормовий завод', cost: 560e3, need: 4, after: 'elev', eff: l => `${dec(millRate(l) * DAY)} т корму на день`, why: 'Власний корм на третину дешевший' },
  vet:    { name: 'Ветеринарний центр', cost: 380e3, need: 4, eff: l => `ризик хвороб −${l * 15}%`, why: 'Менше спалахів хвороб' },
  lab:    { name: 'Лабораторія', cost: 480e3, need: 5, eff: l => l > 1 ? `дослідження швидші на ${(l - 1) * 25}%` : 'відкриває дослідження', why: 'Технології для всього господарства' },
  field:  { name: 'Поля', cost: 450e3, need: 5, after: 'elev', eff: l => `${hectares(l)} га посівів`, why: 'Своє зерно замість купленого' },
  hatch:  { name: 'Інкубатор', cost: 520e3, need: 6, eff: l => `${fmt(hatchCap(l))} яєць у партії`, why: 'Курчата вдвічі дешевші за куплені' },
  parent: { name: 'Батьківське стадо', cost: 640e3, need: 6, after: 'hatch', eff: l => `${fmt(hens(l))} несучок`, why: 'Власне інкубаційне яйце' },
  pump:   { name: 'Насосна станція', cost: 420e3, need: 6, eff: l => `ріст птиці +${l * 4}%`, why: 'Чиста вода пришвидшує ріст птиці' },
  h3:     { name: 'Пташник №3', cost: 850e3, need: 7, eff: l => `${fmt(houseCap(l))} голів`, why: 'Більше птиці для великих контрактів' },
  fuel:   { name: 'Паливна станція', cost: 520e3, need: 7, eff: l => `доставка дешевша на ${l * 12}%`, why: 'Дешевша логістика' },
  h4:     { name: 'Пташник №4', cost: 1500e3, need: 9, eff: l => `${fmt(houseCap(l))} голів`, why: 'Повна потужність птахофабрики' },
  proc:   { name: 'Цех переробки', cost: 2400e3, need: 8, land: 1, eff: l => `до ${dec(procRate(l) * DAY / 1000)} т м’яса на день`, why: 'Нагетси, ковбаски й паштет коштують дорожче за м’ясо' },
  shop:   { name: 'Фірмовий магазин', cost: 1700e3, need: 9, land: 1, after: 'proc', eff: l => `продає ${dec(shopRate(l) * DAY / 1000)} т на день`, why: 'Роздрібна ціна на 20% вища за гуртову' },
  cafe:   { name: 'Кафе «Квочка»', cost: 2100e3, need: 10, land: 1, after: 'proc', eff: l => `готує ${dec(cafeRate(l) * DAY / 1000)} т на день`, why: 'Готові страви коштують у півтора раза дорожче' }
};
const LAND = { name: 'Ділянка за річкою', cost: 2500e3, need: 8, why: 'Нова вулиця для цеху переробки, фірмового магазину й кафе' };
/* що робить цех: дорожчий продукт готується повільніше */
const GOODS = {
  nug:  { name: 'Нагетси', mul: 1.6, speed: 1, note: 'Найшвидше. Добре, коли м’яса багато' },
  saus: { name: 'Ковбаски', mul: 1.95, speed: .68, note: 'Золота середина' },
  pate: { name: 'Паштет', mul: 2.4, speed: .4, note: 'Найдорожчий. Добре, коли м’яса мало' }
};
/* каса наповнюється, поки точка торгує; за TILL годин роботи її можна забрати */
const RETAIL = { cafe: { rate: cafeRate, k: 1.5 }, shop: { rate: shopRate, k: 1.2 } }, TILL = 30;
const MAXLVL = 5, HOUSES = ['h1', 'h2', 'h3', 'h4'];

const RECIPES = {
  start:  { name: 'Старт', note: 'Менше хвороб, повільніший ріст', grow: .92, risk: .5, cost: 2900 },
  grower: { name: 'Гровер', note: 'Збалансований раціон', grow: 1, risk: 1, cost: 2500 },
  finish: { name: 'Фінішер', note: 'Швидкий ріст, вищий ризик хвороб', grow: 1.15, risk: 1.5, cost: 3400 }
};
const RESEARCH = {
  auto:   { name: 'Автоматизація', cost: 450e3, days: 3, note: 'Бригада реагує втричі швидше й сама доглядає птицю' },
  vent:   { name: 'Мікроклімат', cost: 500e3, days: 3, note: 'Хвороби трапляються вдвічі рідше' },
  agro:   { name: 'Агрономія', cost: 550e3, days: 3, need: 6, note: 'Урожай з поля +25%' },
  feed:   { name: 'Точна годівля', cost: 900e3, days: 4, need: 7, note: 'Витрата корму −10%' },
  export: { name: 'Експортний сертифікат', cost: 1200e3, days: 5, need: 8, note: 'Відкриває контракти з «Нордія Експорт»' },
  cold:   { name: 'Шокове охолодження', cost: 1300e3, days: 4, need: 8, note: 'Місткість складу +50%, ціна м’яса +5%' },
  gene:   { name: 'Генетика', cost: 2200e3, days: 6, need: 9, note: 'Вага птиці +10%' },
  solar:  { name: 'Сонячна енергія', cost: 2600e3, days: 5, need: 10, note: 'Зарплати й податки 6% з виручки замість 10%' }
};

/* нескінченні покращення: ціна росте за експонентою, сила додається щоразу */
const PERKS = {
  brand: { name: 'Бренд «Чубатка»', cost: 120e3, k: 1.42, eff: l => `усі ціни продажу +${l * 6}%` },
  breed: { name: 'Швидка порода', cost: 150e3, k: 1.5, eff: l => `ріст птиці +${l * 5}%` },
  diet:  { name: 'Економний раціон', cost: 100e3, k: 1.5, eff: l => `витрата корму −${Math.round((1 - Math.pow(.97, l)) * 100)}%` },
  night: { name: 'Нічна зміна', cost: 200e3, k: 1.8, max: 16, eff: l => `без вас ферма працює до ${8 + l} год` }
};
const built = id => s => s.b[id] ? 1 : 0;
const QUESTS = [
  { id: 'fill', name: 'Заселити пташник №1', goal: 1, val: s => s.stats.fills, xp: 60, pay: 0, tip: 'Натисніть «Заселити» над пташником. Курчат привезуть із ринку.' },
  { id: 'care', name: 'Двічі доглянути птицю', goal: 2, val: s => has(s, 'auto') || s.stats.ships ? 2 : s.stats.care, xp: 50, pay: 10e3, tip: 'Над пташником з’являються сині кнопки догляду. Птиця росте швидше.' },
  { id: 'live', name: 'Продати першу партію птиці', goal: 1, val: s => s.stats.ships, xp: 170, pay: 60e3, tip: 'Бригада продасть дорослу птицю сама. Якщо встигнете натиснути «Продати», отримаєте на 10% більше.' },
  { id: 'h2', name: 'Побудувати пташник №2', goal: 1, val: built('h2'), xp: 120, pay: 40e3, open: 'build', tip: 'Дві партії дають дохід частіше.' },
  { id: 'store', name: 'Побудувати склад', goal: 1, val: built('store'), xp: 120, pay: 40e3, open: 'build', tip: 'Склад відкриє контракти з торговими мережами.' },
  { id: 'kill', name: 'Побудувати забійний комплекс', goal: 1, val: built('kill'), xp: 150, pay: 60e3, open: 'build', tip: 'М’ясо коштує дорожче за живу птицю.' },
  { id: 'deal', name: 'Виконати перший контракт', goal: 1, val: s => s.stats.deals, xp: 200, pay: 50e3, open: 'market', tip: 'Відправте птицю на забій, а продукцію віддайте мережі.' },
  { id: 'elev', name: 'Побудувати елеватор', goal: 1, val: built('elev'), xp: 150, pay: 50e3, open: 'build', tip: 'Перший крок до власного корму.' },
  { id: 'mill', name: 'Побудувати комбікормовий завод', goal: 1, val: built('mill'), xp: 200, pay: 80e3, open: 'build', tip: 'Власний корм на третину дешевший за куплений.' },
  { id: 'lab', name: 'Відкрити лабораторію', goal: 1, val: built('lab'), xp: 200, pay: 80e3, open: 'build', tip: 'Почніть з «Автоматизації»: бригада працюватиме швидше.' },
  { id: 'aut', name: 'Дослідити «Автоматизацію»', goal: 1, val: s => has(s, 'auto') ? 1 : 0, xp: 250, pay: 80e3, open: 'lab' },
  { id: 'field', name: 'Освоїти поля', goal: 1, val: built('field'), xp: 200, pay: 80e3, open: 'build' },
  { id: 'harv', name: 'Зібрати врожай', goal: 1, val: s => s.stats.harvests, xp: 200, pay: 60e3 },
  { id: 'hat', name: 'Вивести перших курчат', goal: 1, val: s => s.stats.chicks ? 1 : 0, xp: 250, pay: 80e3 },
  { id: 'd10', name: 'Виконати 10 контрактів', goal: 10, val: s => s.stats.deals, xp: 300, pay: 120e3, open: 'market' },
  { id: 'par', name: 'Завести батьківське стадо', goal: 1, val: built('parent'), xp: 300, pay: 100e3, open: 'build' },
  { id: 'b30', name: 'Тримати 30\u00a0000 голів птиці', goal: 30000, val: s => birds(s), xp: 500, pay: 200e3 },
  { id: 'exp', name: 'Виконати контракт на експорт', goal: 1, val: s => s.stats.exports, xp: 600, pay: 250e3 },
  { id: 'land', name: 'Купити ділянку за річкою', goal: 1, val: s => s.land ? 1 : 0, xp: 600, pay: 250e3, open: 'build', tip: 'За мостом є місце для цеху, магазину й кафе.' },
  { id: 'proc', name: 'Побудувати цех переробки', goal: 1, val: built('proc'), xp: 500, pay: 250e3, open: 'build', tip: 'Із м’яса вийдуть нагетси, ковбаски та паштет.' },
  { id: 'shop', name: 'Відкрити фірмовий магазин', goal: 1, val: built('shop'), xp: 500, pay: 250e3, open: 'build' },
  { id: 'cafe', name: 'Відкрити кафе «Квочка»', goal: 1, val: built('cafe'), xp: 600, pay: 300e3, open: 'build' },
  { id: 'b60', name: 'Тримати 60\u00a0000 голів птиці', goal: 60000, val: s => birds(s), xp: 900, pay: 400e3 },
  { id: 'max', name: 'Довести будь-яку будівлю до рівня 5', goal: 5, val: s => Math.max(...Object.values(s.b)), xp: 900, pay: 400e3 },
  { id: 'b100', name: 'Досягти 100\u00a0000 голів птиці', goal: 100000, val: s => birds(s), xp: 2500, pay: 1e6 }
];
const ACHIEVEMENTS = [
  { id: 'a1', name: 'Перші сто тонн', goal: 1e5, val: s => s.stats.kg, unit: 'кг' },
  { id: 'a2', name: 'Мільйон кілограмів', goal: 1e6, val: s => s.stats.kg, unit: 'кг' },
  { id: 'a3', name: 'Надійний партнер', goal: 50, val: s => s.stats.deals, unit: 'контрактів' },
  { id: 'a4', name: 'Хлібороб', goal: 10, val: s => s.stats.harvests, unit: 'жнив' },
  { id: 'a5', name: 'Айболит', goal: 10, val: s => s.stats.cures, unit: 'лікувань' },
  { id: 'a6', name: 'Квочка року', goal: 2e5, val: s => s.stats.chicks, unit: 'курчат' },
  { id: 'a7', name: 'Академік', goal: 8, val: s => s.research.done.length, unit: 'досліджень' },
  { id: 'a8', name: 'Чотири пори року', goal: 40, val: s => Math.floor(s.t / DAY), unit: 'днів' },
  { id: 'a10', name: 'Шеф-кухар', goal: 3e5, val: s => s.stats.goods, unit: 'кг страв' },
  { id: 'a9', name: 'Без боргів', goal: 10e6, val: s => s.loan ? 0 : s.money, unit: '₴ на рахунку' }
];

function fresh() {
  const s = {
    v: 2, t: 8, money: 300e3, grain: 0, feed: 0, eggs: 0, chicks: 0, meat: 0, xp: 0, lvl: 1,
    b: Object.fromEntries(Object.keys(BUILD).map(k => [k, k === 'h1' ? 1 : 0])),
    houses: Object.fromEntries(HOUSES.map(h => [h, { n: 0, p: 0, sick: false, rest: 0 }])),
    field: { g: 0, cut: 0, sown: false }, hatch: { n: 0, p: 0 }, kill: { n: 0, kg: 0 }, land: false, goods: { kg: 0, mul: 1.6 }, product: 'nug', tills: { shop: { sum: 0, h: 0 }, cafe: { sum: 0, h: 0 } },
    recipe: 'grower', auto: { first: false, trade: true, harvest: true, hatch: true, fill: true, ship: true },
    research: { done: [], cur: null, p: 0 },
    contracts: [], rep: { torb: 0, poly: 0, gurt: 0, nord: 0 }, cid: 1,
    price: { meat: 86, grain: 7500, egg: 4, chick: 21 }, old: { meat: 86, grain: 7500, egg: 4, chick: 21 }, glut: 0, weather: { k: 'sun', left: 20, temp: 14 },
    loan: 0, today: { inc: 0, exp: 0 }, hist: [], cats: {}, aid: 0,
    perks: { brand: 0, breed: 0, diet: 0, night: 0 }, stars: 0, tab: 0, op: 0, run: [], idle: {}, eco: 2, seen: 0,
    stats: { earned: 0, fills: 0, deals: 0, harvests: 0, ships: 0, hatches: 0, exports: 0, kg: 0, cures: 0, chicks: 0, feedBought: 0, care: 0, choices: 0, ups: 0, own: 0, goods: 0, tills: 0 },
    gold: 10, login: { n: 0, key: '' }, day: null,
    choice: null, evIn: 2.4 * DAY, evLog: [], mods: [], care: null, careIn: 8,
    quests: [], ach: [], events: [], news: ['Агрохолдинг «Чубатка» починає з одного пташника'], calm: 9 * DAY
  };
  event(s, 'star', 'Ласкаво просимо', 'Почніть із першого пташника');
  return s;
}

const has = (s, r) => s.research.done.includes(r);
const birds = s => HOUSES.reduce((a, h) => a + s.houses[h].n, 0);
const allCap = s => HOUSES.reduce((a, h) => a + houseCap(s.b[h]), 0);
const season = s => Math.floor(s.t / DAY / SEASON_DAYS) % 4;
const storeCap = s => storeBase(s.b.store) * (has(s, 'cold') ? 1.5 : 1);
const feedCap = s => 40 + 15 * HOUSES.reduce((a, h) => a + s.b[h], 0) + 40 * s.b.mill;
const weight = (s, p) => (.04 + 2.46 * Math.pow(p, 1.35)) * (has(s, 'gene') ? 1.1 : 1);
const perk = (s, k) => s.perks[k] || 0, perkCost = (s, k) => Math.round(PERKS[k].cost * Math.pow(PERKS[k].k, perk(s, k)) / 1e3) * 1e3;
/* множник усіх цін продажу */
const boost = s => (1 + .06 * perk(s, 'brand')) * (1 + .25 * s.stars) * (has(s, 'cold') ? 1.05 : 1) * mod(s, 'price');
const fee = s => has(s, 'solar') ? .06 : .1;
const starsFor = s => Math.floor(Math.sqrt(s.stats.earned / 30e6));
/* скільки годин бригада чекає на гравця, перш ніж зробити все сама */
const lag = s => has(s, 'auto') ? 2 : 6;
const recipe = s => RECIPES[s.b.mill ? s.recipe : 'grower'];
/* тимчасові наслідки подій: спека, поломка, премія тощо */
const mod = (s, k) => s.mods.reduce((a, m) => m.k === k && m.until > s.t ? a * m.f : a, 1);
const growRate = s => mod(s, 'grow') * (1 + .05 * perk(s, 'breed')) * recipe(s).grow * (1 + s.b.pump * .04) / (CYCLE * DAY);
const thrift = s => (has(s, 'feed') ? .9 : 1) * Math.pow(.97, perk(s, 'diet'));
const feedUse = (s, h) => h.n * 4.1 / (CYCLE * DAY) * (.4 + 1.2 * h.p) * (1 + .05 * perk(s, 'breed')) * thrift(s) / 1000;
const parentFeed = s => hens(s.b.parent) * .13 / DAY / 1000;
const feedNeed = s => parentFeed(s) + HOUSES.reduce((a, h) => a + feedUse(s, s.houses[h]), 0);
const eggRate = s => hens(s.b.parent) * .85 / DAY;
const upCost = (s, id) => Math.round(BUILD[id].cost * (s.b[id] ? 1.15 * Math.pow(1.85, s.b[id] - 1) : 1) / 1e3) * 1e3;
const upNeed = (s, id) => s.b[id] ? BUILD[id].land ? BUILD[id].need + s.b[id] * 2 - 1 : s.b[id] * 2 + 1 : (BUILD[id].need || 1);
/* чого бракує для будівництва, крім грошей */
const lock = (s, id) => BUILD[id].land && !s.land ? 'Спершу: ділянка за річкою' : s.lvl < upNeed(s, id) ? `Потрібен рівень ${upNeed(s, id)}` : !s.b[id] && BUILD[id].after && !s.b[BUILD[id].after] ? `Спершу: ${BUILD[BUILD[id].after].name.toLowerCase()}` : '';
const haul = (s, kg) => Math.round((3000 + kg * 1.6) * (1 - .12 * s.b.fuel));
const xpNeed = l => Math.round(200 * Math.pow(l, 1.55) / 10) * 10;
const yieldT = s => hectares(s.b.field) * 5.5 * (has(s, 'agro') ? 1.25 : 1);
const sowCost = s => hectares(s.b.field) * 12000;
const treatCost = h => Math.round(6000 + h.n * 4);
const feedPrice = s => s.price.grain + 6000;
const spot = s => s.price.meat * (1 - s.glut) * boost(s);
const livePrice = s => s.price.meat * .68 * (1 - s.glut * .6) * boost(s);
const liveWorth = (s, h) => h.n * weight(s, h.p) * livePrice(s);
/* ціна готового продукту за кг: гуртом, а в магазині чи кафе ще дорожче. У сонячний день кафе повне, у негоду порожніє. */
const goodsPrice = (s, k = 1) => s.price.meat * s.goods.mul * k * boost(s);
const guests = (s, id) => id === 'cafe' ? { sun: 1.25, cloud: 1, rain: .7, snow: .8 }[s.weather.k] : 1;
/* м'ясо, яке цех не чіпає: стільки треба на найменший відкритий контракт, тож контракти виконуються по черзі, а цех не простоює */
const reserve = s => { const k = s.auto.first ? s.contracts.filter(c => !(c.wait > 0)).map(c => c.kg) : []; return k.length ? Math.min(...k) : 0; };
const risk = s => clamp((1 - .15 * s.b.vet) * (has(s, 'vent') ? .5 : 1) * recipe(s).risk * (season(s) === 3 ? 1.5 : 1) * mod(s, 'risk'), 0, 5);
/* Курчат і корм постачальник дає наперед: їхня вартість (h.debt, s.tab) вираховується з виручки, тож рахунок сам не меншає. */
const fillPlan = (s, id) => { const cap = houseCap(s.b[id]), own = Math.min(cap, Math.floor(s.chicks)), buy = cap - own; return { n: cap, own, buy, cost: Math.round(buy * s.price.chick * (s.stats.fills ? 1 : 1.8)) }; };
/* що лишиться на руки від продажу партії живою вагою */
const liveNet = (s, h, k = 1) => { const v = liveWorth(s, h) * k; return Math.max(v * .15, v * (1 - fee(s)) - Math.min(haul(s, h.n * weight(s, h.p)), v * .5) - (h.debt || 0)); };
/* скільки корму ще з'їсть нинішня птиця до повної ваги */
const flockFeed = s => HOUSES.reduce((a, id) => { const h = s.houses[id]; return a + h.n * 4.2 / 1000 * (.4 * (1 - h.p) + .6 * (1 - h.p * h.p)); }, 0) / recipe(s).grow * thrift(s);
const buyers = s => Object.keys(BUYERS).filter(k => BUYERS[k].research ? has(s, BUYERS[k].research) : s.lvl >= BUYERS[k].lvl);


let sink = () => {}, quiet = false, hand = false;
const note = (type, data) => { if (!quiet) sink(type, data); };
function event(s, k, title, text) { s.events.unshift({ k, title, text, t: s.t }); s.events.length = Math.min(s.events.length, 12); note('event', s.events[0]); }
const ONEOFF = ['Будівництво', 'Дослідження', 'Розвиток', 'Кредит', 'Нагороди', 'Дотація', 'Події'];
function cash(s, cat, v) {
  s.money += v; s.cats[cat] = (s.cats[cat] || 0) + v; if (cat === 'Кредит') return;
  if (!ONEOFF.includes(cat)) s.op += v; if (v > 0) s.today.inc += v; else s.today.exp -= v;
}
/* поточні витрати беруть лише наявне: самі собою гроші в мінус не йдуть ніколи */
const drip = (s, cat, v) => { v = Math.min(v, Math.max(0, s.money)); if (v > 0) cash(s, cat, -v); };
/* виручка: одразу утримуємо доставку, зарплати з податком і частину кредиту. Повертає суму на руки. */
function income(s, cat, v, haulage = 0, debt = 0) {
  const m = s.money; cash(s, cat, v); s.stats.earned += v; if (haulage) drip(s, 'Доставка', Math.min(haulage, v * .5)); drip(s, 'Зарплати й податки', v * fee(s));
  if (debt) cash(s, 'Курчата й корм', -Math.min(debt, Math.max(0, s.money - m - v * .15)));
  if (s.tab) { const c = Math.min(s.tab, Math.max(0, Math.min(v * .6, s.money - m - v * .15))); if (c > 0) { cash(s, 'Курчата й корм', -c); s.tab -= c; } }
  if (s.loan) { const back = Math.min(s.loan, v * .25, Math.max(0, s.money - m)); cash(s, 'Кредит', -back); s.loan = s.loan - back < 1 ? 0 : s.loan - back; }
  return s.money - m;
}
/* середній прибуток за день без будівництва й досліджень */
const daily = s => s.run.length ? s.run.reduce((a, b) => a + b, 0) / s.run.length : 0;
function gainXp(s, n) {
  s.xp += Math.round(n);
  while (s.xp >= xpNeed(s.lvl)) {
    s.xp -= xpNeed(s.lvl); s.lvl++;
    const open = Object.keys(BUILD).filter(k => !s.b[k] && BUILD[k].need === s.lvl && (!BUILD[k].land || s.land)).map(k => BUILD[k].name);
    s.gold += 3; event(s, 'star', `Рівень ${s.lvl}`, open.length ? `Доступно: ${open.join(', ')}` : 'Нові покращення'); note('level', { lvl: s.lvl, open, land: s.lvl === LAND.need && !s.land });
  }
}
function newContract(s, who, wait = 0) {
  const b = BUYERS[who], base = Math.max(allCap(s), 8000) * 1.83;
  const kg = clamp(Math.round(base * rnd(...b.size) / 100) * 100, 500, Math.floor(storeCap(s) * .8 / 100) * 100);
  return { id: s.cid++, who, kg, price: Math.round(s.price.meat * boost(s) / mod(s, 'price') * b.mul * rnd(.97, 1.05) * (1 + Math.min(s.rep[who], 10) * .008)), left: rnd(5, 9) * DAY, wait };
}
/* великий обсяг за раз збиває ринкову ціну, за кілька днів вона відновлюється */
function press(s, kg) { const add = kg / (6000 + allCap(s) * .9) * .1, g = s.glut; s.glut = Math.min(.4, g + add); return (g + s.glut) / 2; }

const pay = (s, cat, c) => { if (s.money < c) return `Бракує ₴ ${fmt(c - s.money)}`; cash(s, cat, -c); };
/* Дії гравця. Повертають текст помилки або undefined. */
const ACT = {
  build(s, id) {
    if (s.b[id] >= MAXLVL) return 'Це найвищий рівень';
    const e = lock(s, id) || pay(s, 'Будівництво', upCost(s, id)); if (e) return e;
    s.b[id]++; s.stats.ups++; gainXp(s, 50 + 40 * s.b[id]); note('built', id);
    event(s, 'build', BUILD[id].name, s.b[id] === 1 ? 'Збудовано' : `Покращено до рівня ${s.b[id]}`);
  },
  land(s) {
    if (s.land) return 'Ділянка вже ваша'; if (s.lvl < LAND.need) return `Потрібен рівень ${LAND.need}`;
    const e = pay(s, 'Будівництво', LAND.cost); if (e) return e; s.land = true; s.stats.ups++; gainXp(s, 300); event(s, 'build', LAND.name, 'За мостом почалося будівництво'); note('land');
  },
  product(s, k) { s.product = k; },
  till(s, id) {
    const t = s.tills[id]; if (!t || t.sum < 1) return 'Каса порожня';
    const got = income(s, id === 'cafe' ? 'Кафе' : 'Магазин', t.sum * (hand ? 1.1 : 1)); s.tills[id] = { sum: 0, h: 0 }; s.stats.tills++; if (hand) s.stats.own++; gainXp(s, 30); if (!hand) note('sold', { id, sum: got });
  },
  sellGoods(s, part) {
    const kg = Math.floor(s.goods.kg * +part); if (kg < 100) return 'Готової продукції майже немає';
    press(s, kg * .3); const sum = kg * goodsPrice(s) * (1 - s.glut * .5); s.goods.kg -= kg; s.stats.kg += kg; s.stats.goods += kg; const got = income(s, 'Готова продукція', sum, haul(s, kg)); gainXp(s, kg / 90); if (!hand) note('sold', { id: 'proc', sum: got }); note('sell');
  },
  sow(s) {
    if (!s.b.field) return 'Поля ще не освоєні'; if (s.field.sown) return 'Поле вже засіяне';
    s.tab += sowCost(s); s.field = { g: 0, cut: 0, sown: true };
  },
  harvest(s) { if (s.field.cut) return 'Комбайн уже працює'; if (!s.field.sown || s.field.g < 1) return 'Урожай ще не достиг'; s.field.cut = .001; s.field.got = 0; s.stats.harvests++; },
  hatch(s) {
    if (!s.b.hatch) return 'Інкубатор ще не збудовано'; if (s.hatch.n) return 'Інкубатор зайнятий';
    const n = Math.floor(Math.min(s.eggs, hatchCap(s.b.hatch))); if (n < 500) return 'Потрібно щонайменше 500 яєць';
    s.eggs -= n; s.hatch = { n, p: 0 }; s.stats.hatches++;
  },
  /* спершу власні курчата, решту докуповуємо */
  fill(s, id) {
    const h = s.houses[id];
    if (!s.b[id]) return 'Пташник ще не збудовано'; if (h.n) return 'Пташник зайнятий'; if (h.rest > 0) return 'Триває прибирання';
    const p = fillPlan(s, id); s.chicks -= p.own;
    /* перша партія вже підрощена, щоб не чекати повний цикл */
    s.houses[id] = { n: p.n, p: s.stats.fills ? 0 : .5, sick: false, rest: 0, debt: p.cost }; s.stats.fills++; s.careIn = Math.min(s.careIn, 9); note('fill', id);
  },
  ship(s, id) {
    const h = s.houses[id];
    if (!s.b.kill) return 'Спершу побудуйте забійний комплекс'; if (!h.n) return 'Пташник порожній'; if (h.sick) return 'Спершу вилікуйте птицю'; if (h.p < .6) return 'Птиця ще замала';
    s.kill.n += h.n; s.kill.kg += h.n * weight(s, h.p) * .76; s.tab += h.debt || 0; empty(s, id); if (hand) s.stats.own++; note('ship', id);
  },
  live(s, id) {
    const h = s.houses[id];
    if (!h.n) return 'Пташник порожній'; if (h.sick) return 'Хвору птицю продавати не можна'; if (h.p < .6) return 'Птиця ще замала';
    const kg = h.n * weight(s, h.p), was = s.glut; press(s, kg * .5); const now = s.glut; s.glut = (was + now) / 2; const sum = liveWorth(s, h); s.glut = now;
    const got = income(s, 'Жива птиця', sum * (hand ? 1.1 : 1), haul(s, kg), h.debt); s.stats.kg += kg; gainXp(s, 20 + kg / 90); empty(s, id); event(s, 'truck', hand ? 'Продано з бонусом +10%' : 'Птицю продано', `+₴ ${fmt(got)}`); note('live', id); if (hand) s.stats.own++; if (!hand) note('sold', { id, sum: got });
  },
  treat(s, id) {
    const h = s.houses[id]; if (!h.sick) return 'Птиця здорова';
    if (hand) { const e = pay(s, 'Ветеринарія', treatCost(h)); if (e) return e; } else s.tab += treatCost(h);
    h.sick = false; h.safe = 48; s.stats.cures++; gainXp(s, 25); event(s, 'ok', 'Хворобу подолано', BUILD[id].name);
  },
  deal(s, id) {
    const i = s.contracts.findIndex(c => c.id == id), c = s.contracts[i];
    if (!c || c.wait > 0) return 'Пропозиції ще немає'; if (s.meat < c.kg) return `Бракує ${fmt(c.kg - s.meat)} кг продукції`;
    s.meat -= c.kg; const got = income(s, 'Контракти', dealPay(s, c) * (hand ? 1.1 : 1), haul(s, c.kg)); if (!hand) note('sold', { id: 'store', sum: got });
    s.rep[c.who]++; s.stats.deals++; if (hand) s.stats.own++; s.stats.kg += c.kg; if (c.who === 'nord') s.stats.exports++;
    if (c.rush) s.contracts.splice(i, 1); else s.contracts[i] = newContract(s, c.who, rnd(10, 30)); gainXp(s, 40 + c.kg / 40);
    event(s, 'truck', 'Відвантаження', `${BUYERS[c.who].name}: ${fmt(c.kg)} кг`); note('deal', c);
  },
  skip(s, id) { const i = s.contracts.findIndex(c => c.id == id); if (i < 0) return; const w = s.contracts[i].who; s.rep[w] = Math.max(0, s.rep[w] - 1); if (s.contracts[i].rush) { s.contracts.splice(i, 1); return; } s.contracts[i] = newContract(s, w, 12); },
  sellMeat(s, part) {
    const kg = Math.floor(s.meat * +part); if (kg < 100) return 'На складі майже порожньо';
    const g = press(s, kg); s.meat -= kg; const got = income(s, 'Гуртовий ринок', kg * s.price.meat * (1 - g) * boost(s), haul(s, kg)); if (!hand) note('sold', { id: 'store', sum: got }); s.stats.kg += kg; gainXp(s, kg / 110); note('sell');
  },
  sellEggs(s) { const n = Math.floor(s.eggs / 2); if (n < 200) return 'Замало яєць на продаж'; s.eggs -= n; income(s, 'Продаж яєць', n * s.price.egg); note('sell'); },
  buyEggs(s, n) { n = +n; if (!s.b.hatch) return 'Спершу побудуйте інкубатор'; const e = pay(s, 'Інкубаційне яйце', n * s.price.egg * 2.2); if (e) return e; s.eggs += n; note('grain'); },
  buyGrain(s, t) {
    if (!s.b.elev) return 'Спершу побудуйте елеватор'; const n = Math.min(+t, Math.floor(capGrain(s.b.elev) - s.grain)); if (n < 1) return 'Силоси повні';
    const e = pay(s, 'Купівля зерна', n * s.price.grain); if (e) return e; s.grain += n; note('grain');
  },
  sellGrain(s, t) { const n = Math.min(+t, Math.floor(s.grain)); if (n < 1) return 'Зерна немає'; s.grain -= n; income(s, 'Продаж зерна', n * s.price.grain * .88); note('sell'); },
  care(s, id) {
    const h = s.houses[id]; if (!s.care || s.care.h !== id || !h.n) return 'Усе вже зроблено';
    h.p = Math.min(1, h.p + .03); s.care = null; s.careIn = s.lvl < 4 ? rnd(11, 17) : rnd(30, 50); s.stats.care++; gainXp(s, 12); note('care', id);
  },
  choose(s, i) {
    const c = s.choice; if (!c) return 'Подія вже минула';
    const o = EVENTS[c.id].opts(s, c.d)[+i]; if (!o) return 'Такого варіанта немає';
    if (o.cost) { const e = pay(s, o.cat || 'Події', o.cost); if (e) return e; }
    s.choice = null; s.stats.choices++; gainXp(s, 15); const [k, text] = o.run(s); event(s, k, EVENTS[c.id].name, text); note('outcome', { k, text });
  },
  recipe(s, r) { s.recipe = r; },
  perk(s, k) { if (PERKS[k].max && perk(s, k) >= PERKS[k].max) return 'Це найвищий рівень'; const e = pay(s, 'Розвиток', perkCost(s, k)); if (e) return e; s.perks[k] = perk(s, k) + 1; s.stats.ups++; gainXp(s, 40); event(s, 'build', PERKS[k].name, `Рівень ${s.perks[k]}`); },
  /* нова ферма: усе спочатку, але зірки назавжди множать ціни */
  rebirth(s) {
    const n = starsFor(s); if (n < 1) return 'Потрібно більше виручки'; const f = fresh(), stars = s.stars + n, { gold, login, day } = s, had = day ? day.list.map(q => taskVal(s, q)) : [];
    for (const k in s) delete s[k]; Object.assign(s, f, { stars, gold: gold + 20, login, day, money: f.money * (1 + stars * .5) }); had.forEach((v, i) => { const q = day.list[i]; q.from = TASKS[q.id].val(s) - v; }); event(s, 'star', 'Нова ферма', `Усі ціни +${stars * 25}%`);
  },
  auto(s, k) { s.auto[k] = !s.auto[k]; },
  /* подарунок дня: календар на 7 кроків, пропущений день нічого не забирає */
  gift(s) { const g = giftNow(s); if (!g) return 'Наступний подарунок завтра'; s.login = { n: s.login.n + 1, key: s.login.now, now: s.login.now }; award(s, g); note('gift', g); },
  task(s, id) { const q = s.day && s.day.list.find(q => q.id === id); if (!q || q.ok) return 'Нагороду вже отримано'; if (taskVal(s, q) < q.n) return 'Завдання ще не виконано'; q.ok = true; award(s, { gold: q.gold }); note('gift', { gold: q.gold, task: 1 }); },
  chest(s) { const d = s.day; if (!d || d.open) return 'Скриню вже відкрито'; if (d.list.some(q => !q.ok)) return 'Спершу заберіть нагороди за всі завдання'; d.open = true; const g = { gold: 12, cash: bonus(s) * 3 }; award(s, g); note('gift', { ...g, chest: 1 }); },
  boost(s, k) {
    const b = BOOSTS[k]; if (s.gold < b.gold) return `Бракує золотих яєць: ${b.gold - s.gold}`;
    if (k === 'ripe') { const ids = HOUSES.filter(id => { const h = s.houses[id]; return h.n && !h.sick && h.p < .97; }); if (!ids.length) return 'Немає птиці, яку можна підростити'; const all = flockFeed(s); for (const id of ids) { const h = s.houses[id]; h.debt = (h.debt || 0) + all * feedPrice(s) * (h.n * (1 - h.p)) / ids.reduce((a, i) => a + s.houses[i].n * (1 - s.houses[i].p), 0); h.p = 1; } }
    else { const m = s.mods.find(m => m.boost === k && m.until > s.t); if (m) m.until += b.days * DAY; else s.mods.push({ k: b.k, f: b.f, until: s.t + b.days * DAY, name: b.name, boost: k }); }
    s.gold -= b.gold; note('boost', k);
  },
  study(s, id) {
    const r = RESEARCH[id]; if (!s.b.lab) return 'Спершу побудуйте лабораторію'; if (s.research.cur) return 'Лабораторія вже зайнята'; if (has(s, id)) return 'Вже досліджено'; if (s.lvl < (r.need || 1)) return `Потрібен рівень ${r.need}`;
    const e = pay(s, 'Дослідження', r.cost); if (e) return e; s.research.cur = id; s.research.p = 0;
  },
  loan(s) { if (s.loan) return 'Спершу поверніть попередній кредит'; const n = 150e3 + 100e3 * s.lvl; cash(s, 'Кредит', n); s.loan = Math.round(n * 1.15); },
  repay(s) { if (!s.loan) return 'Кредиту немає'; const e = pay(s, 'Кредит', s.loan); if (e) return e; s.loan = 0; },
};

/* ---------- Золоті яйця: подарунки дня, завдання дня, прискорення. Купити їх за гроші не можна, лише заробити грою. ---------- */
const BOOSTS = {
  turbo: { name: 'Турборіст', note: 'Птиця росте вдвічі швидше', k: 'grow', f: 2, days: 3, gold: 8 },
  sale: { name: 'Святковий попит', note: 'Усі продажі дають +50%', k: 'price', f: 1.5, days: 3, gold: 10 },
  ripe: { name: 'Миттєва вага', note: 'Уся здорова птиця одразу набирає повну вагу', gold: 12 }
};
/* грошова нагорода росте разом із фермою */
const bonus = s => Math.round(clamp(daily(s) * .4, 20e3, 5e6) / 5e3) * 5e3;
const award = (s, g) => { if (g.gold) s.gold += g.gold; if (g.cash) cash(s, 'Нагороди', g.cash); };
const GIFTS = [{ cash: 1 }, { gold: 4 }, { cash: 2 }, { gold: 6 }, { cash: 3 }, { gold: 8 }, { gold: 20, cash: 5 }];
const gifts = s => GIFTS.map(g => ({ ...g, cash: g.cash ? g.cash * bonus(s) : 0 }));
const giftNow = s => s.login.now && s.login.now !== s.login.key ? gifts(s)[s.login.n % 7] : null;
const TASKS = {
  ships: { icon: 'bird', name: n => `Виростити й продати партій: ${n}`, val: s => s.stats.ships, n: s => 2 + HOUSES.filter(h => s.b[h]).length, gold: 4 },
  own:   { icon: 'coin', name: n => `Продати особисто: ${n}`, val: s => s.stats.own, n: () => 2, gold: 4 },
  deals: { icon: 'truck', name: n => `Виконати контрактів: ${n}`, val: s => s.stats.deals, n: () => 3, gold: 5, when: s => s.b.store && s.b.kill },
  ups:   { icon: 'build', name: n => `Зробити покращень: ${n}`, val: s => s.stats.ups, n: s => s.lvl < 4 ? 1 : 2, gold: 5 },
  care:  { icon: 'chick', name: n => `Доглянути птицю разів: ${n}`, val: s => s.stats.care, n: () => 3, gold: 4, when: s => !has(s, 'auto') && s.lvl < 4 },
  till:  { icon: 'bag', name: n => `Забрати касу разів: ${n}`, val: s => s.stats.tills, n: () => 3, gold: 4, when: s => s.b.shop || s.b.cafe },
  event: { icon: 'star', name: () => 'Вирішити подію', val: s => s.stats.choices, n: () => 1, gold: 3 },
  earn:  { icon: 'fin', name: n => `Отримати виручки ₴ ${n >= 1e6 ? dec(n / 1e6) + '\u00a0млн' : fmt(n)}`, val: s => s.stats.earned, n: s => Math.round(Math.max(1.2e6 * s.b.h1, daily(s) * 9) / 1e5) * 1e5, gold: 4 }
};
const taskVal = (s, q) => clamp(TASKS[q.id].val(s) - q.from, 0, q.n);
/* key — календарна дата гравця. Повертає true, якщо настав новий день. */
function today(s, key) {
  s.login.now = key; if (s.day && s.day.key === key) return false;
  if (s.day) for (const q of s.day.list) if (!q.ok && taskVal(s, q) >= q.n) { q.ok = true; award(s, { gold: q.gold }); }   // виконане, але не забране, не згорає
  const ids = Object.keys(TASKS).filter(k => !TASKS[k].when || TASKS[k].when(s)), list = []; while (list.length < 3) { const id = ids.splice(Math.floor(Math.random() * ids.length), 1)[0], q = TASKS[id]; list.push({ id, n: q.n(s), from: q.val(s), gold: q.gold, ok: false }); }
  s.day = { key, list, open: false }; return true;
}

/* ---------- Події з вибором. Останній варіант безкоштовний: він настає сам, якщо не відповісти за добу. ---------- */
const CARES = ['Підстелити', 'Долити води', 'Провітрити'];
const addMod = (s, k, f, days, name) => s.mods.push({ k, f, until: s.t + days * DAY, name });
const grand = n => Math.round(n / 500) * 500, chance = p => Math.random() < p;
const weatherEv = (name, text, act, bad) => ({
  name, make: s => ({ c: grand((3000 + birds(s) * 1.3) * (has(s, 'vent') ? .5 : 1)) }), text: () => text,
  opts: (s, d) => [{ label: act, cost: d.c, note: 'Птиця росте як завжди', run: () => ['ok', 'Птиця почувається добре'] },
    { label: 'Перечекати', note: 'Ріст −40% на 2 дні', run: () => { addMod(s, 'grow', .6, 2, bad); return ['bad', 'Птиця росте повільніше']; } }]
});
const EVENTS = {
  heat: { when: s => season(s) === 1 && birds(s) > 0, ...weatherEv('Спека', 'Надворі понад +35°C. Птиця їсть менше й важко дихає.', 'Вентилятори на повну', 'Спека') },
  frost: { when: s => season(s) === 3 && birds(s) > 0, ...weatherEv('Сильний мороз', 'Уночі буде −22°C, у пташниках швидко холоднішає.', 'Додаткове опалення', 'Мороз') },
  feed: {
    name: 'Сусід продає корм', when: s => feedCap(s) - s.feed >= 5, make: s => { const n = Math.min(Math.max(5, Math.round(allCap(s) / 1000)), Math.floor(feedCap(s) - s.feed)); return { n, c: grand(n * feedPrice(s) * .7) }; },
    text: (s, d) => `Господарство поруч закривається й віддає ${d.n} т корму на 30% дешевше.`,
    opts: (s, d) => [{ label: `Забрати ${d.n} т`, cost: d.c, cat: 'Купівля корму', note: `У постачальника ₴ ${fmt(d.n * feedPrice(s))}`, run: () => { s.feed = Math.min(feedCap(s), s.feed + d.n); return ['ok', `+${d.n} т корму`]; } }, { label: 'Відмовитися', note: 'Без наслідків', run: () => ['ok', 'Корм забрав інший покупець'] }]
  },
  tour: {
    name: 'Екскурсія', when: () => true, make: s => ({ c: 2000 + 1000 * s.lvl, xp: 60 + 30 * s.lvl }), text: () => 'Місцева школа хоче показати дітям, як працює птахофабрика.',
    opts: (s, d) => [{ label: 'Запросити дітей', cost: d.c, note: `+${d.xp} XP`, run: () => { gainXp(s, d.xp); return ['star', `Діти в захваті, +${d.xp} XP`]; } }, { label: 'Не зараз', note: 'Без наслідків', run: () => ['ok', 'Екскурсію скасовано'] }]
  },
  feeder: {
    name: 'Зламалася годівниця', when: s => birds(s) > 0, make: s => ({ c: grand(4000 + allCap(s) * .9) }), text: () => 'Стрічка подачі корму зупинилася. Птиця голодна й галаслива.',
    opts: (s, d) => [{ label: 'Викликати майстра', cost: d.c, note: 'Полагодить одразу', run: () => ['ok', 'Стрічка знову працює'] },
      { label: 'Полагодити самим', note: 'Удача 50%. Інакше ріст −60% на добу', run: () => { if (chance(.5)) return ['ok', 'Вийшло! Стрічка працює']; addMod(s, 'grow', .4, 1, 'Годівниця зламана'); return ['bad', 'Не вийшло, майстер буде за добу']; } }]
  },
  crew: {
    name: 'Працівники просять премію', when: s => s.lvl >= 2 && birds(s) > 0, make: s => ({ c: grand(6000 + allCap(s) * 1.4) }), text: () => 'Команда працювала без вихідних і чекає на подяку.',
    opts: (s, d) => [{ label: 'Виплатити премію', cost: d.c, note: 'Ріст птиці +12% на 5 днів', run: () => { addMod(s, 'grow', 1.12, 5, 'Команда старається'); return ['star', 'Команда старається']; } }, { label: 'Відмовити', note: 'Ріст −10% на 3 дні', run: () => { addMod(s, 'grow', .9, 3, 'Команда ображена'); return ['bad', 'Команда ображена']; } }]
  },
  check: {
    name: 'Перевірка', when: s => s.lvl >= 2, make: s => ({ c: grand(5000 + allCap(s) * .8), p: .5 - .07 * s.b.vet }), text: () => 'Завтра приїде інспекція з безпеки харчових продуктів.',
    opts: (s, d) => [{ label: 'Навести лад', cost: d.c, note: `Без штрафу, +${40 + 10 * s.lvl} XP`, run: () => { gainXp(s, 40 + 10 * s.lvl); return ['ok', 'Перевірку пройдено бездоганно']; } },
      { label: 'Хай приїздять', note: `Штраф ₴ ${fmt(d.c * 2.5)} з імовірністю ${Math.round(d.p * 100)}%`, run: () => { if (!chance(d.p)) return ['ok', 'Порушень не знайшли']; s.tab += d.c * 2.5; return ['bad', `Штраф ₴ ${fmt(d.c * 2.5)}`]; } }]
  },
  grain: {
    name: 'Зерно дорожчає', when: s => s.lvl >= 3 && s.price.grain < 8600 && feedCap(s) - s.feed >= 10, make: s => { const n = Math.min(Math.round(allCap(s) / 500), Math.floor(feedCap(s) - s.feed)); return { n, c: grand(n * feedPrice(s)) }; },
    text: () => 'Біржа попереджає: завтра зерно й корм подорожчають приблизно на 15%.',
    opts: (s, d) => { const up = () => s.price.grain = Math.min(9375, s.price.grain * 1.15); return [{ label: `Купити ${d.n} т корму зараз`, cost: d.c, cat: 'Купівля корму', note: 'За сьогоднішньою ціною', run: () => { s.feed = Math.min(feedCap(s), s.feed + d.n); up(); return ['ok', `Запас +${d.n} т до подорожчання`]; } }, { label: 'Не купувати', note: 'Ціна зросте, згодом спаде', run: () => { up(); return ['bad', 'Зерно подорожчало']; } }]; }
  },
  flu: {
    name: 'Пташиний грип поруч', when: s => s.lvl >= 3 && birds(s) > 0, make: s => ({ c: grand(4000 + birds(s) * 1.6) }), text: () => 'У сусідньому районі спалах. Вірус можуть занести машини й дикі птахи.',
    opts: (s, d) => [{ label: 'Карантин і дезінфекція', cost: d.c, note: 'Нинішня птиця захищена 6 днів', run: () => { for (const h of HOUSES) if (s.houses[h].n) s.houses[h].safe = 6 * DAY; return ['ok', 'Господарство захищене']; } }, { label: 'Ризикнути', note: 'Ризик хвороб утричі вищий 4 дні', run: () => { addMod(s, 'risk', 3, 4, 'Грип поруч'); return ['bad', 'Ризик хвороб зріс']; } }]
  },
  rival: {
    name: 'Конкурент збиває ціни', when: s => s.lvl >= 4, make: s => ({ c: grand(10000 + allCap(s) * 1.8) }), text: () => 'Птахофабрика «Дзьобик і Ко» розпродує м’ясо майже за собівартістю.',
    opts: (s, d) => [{ label: 'Запустити рекламу', cost: d.c, note: 'Ціна м’яса +4%', run: () => { s.price.meat = Math.min(107, s.price.meat * 1.04); return ['star', 'Покупці обирають «Чубатку»']; } }, { label: 'Перечекати', note: 'Ціна м’яса −10%, за тиждень відновиться', run: () => { s.price.meat = Math.max(67, s.price.meat * .9); return ['bad', 'Ціна м’яса впала']; } }]
  },
  rush: {
    name: 'Термінове замовлення', when: s => s.b.kill && s.contracts.length && !s.contracts.some(c => c.rush) && nearMeat(s) > 1500,
    make: s => { const who = pick(buyers(s)); return { who, kg: Math.max(500, Math.floor(Math.min(nearMeat(s) * .7, storeCap(s) * .6) / 100) * 100), price: Math.round(s.price.meat * boost(s) / mod(s, 'price') * BUYERS[who].mul * 1.25) }; },
    text: (s, d) => `«${BUYERS[d.who].name}» терміново просить ${fmt(d.kg)} кг по ₴ ${d.price} за кг. На виконання 3 дні.`,
    opts: (s, d) => [{ label: 'Взяти замовлення', note: 'Не встигнете: довіра −2', run: () => { s.contracts.unshift({ id: s.cid++, who: d.who, kg: d.kg, price: d.price, left: 3 * DAY, wait: 0, rush: true }); return ['truck', 'Замовлення чекає в контрактах']; } }, { label: 'Відмовитися', note: 'Без наслідків', run: () => ['ok', 'Замовлення віддали іншим'] }]
  }
};
/* м'ясо, яке реально отримати за найближчі дні */
const dealPay = (s, c) => c.kg * c.price * mod(s, 'price');
const nearMeat = s => s.meat + s.kill.kg + HOUSES.reduce((a, id) => { const h = s.houses[id]; return a + (h.p > .7 && !h.sick ? h.n * weight(s, h.p) * .76 : 0); }, 0);
const choiceView = s => { const c = s.choice, e = c && EVENTS[c.id]; return e && { id: c.id, name: e.name, text: e.text(s, c.d), left: c.left, opts: e.opts(s, c.d).map(({ label, note, cost }) => ({ label, note, cost })) }; };
function dilemma(s, dt) {
  if (s.choice) {
    if ((s.choice.left -= dt) <= 0) ACT.choose(s, EVENTS[s.choice.id].opts(s, s.choice.d).length - 1);
    return;
  }
  if ((s.evIn -= dt) > 0) return;
  const ids = Object.keys(EVENTS).filter(k => !s.evLog.includes(k) && EVENTS[k].when(s)); s.evIn = s.lvl < 4 ? rnd(3.5, 6) * DAY : rnd(5, 9) * DAY; if (!ids.length) return;
  const id = !s.evLog.length && ids.includes('tour') ? 'tour' : pick(ids); s.evLog.unshift(id); s.evLog.length = Math.min(4, s.evLog.length);
  s.choice = { id, d: EVENTS[id].make(s), left: DAY }; note('choice', id);
}
/* дрібний догляд за птицею; з «Автоматизацією» його виконують машини */
function tend(s, dt) {
  const c = s.care;
  if (c) { if ((c.left -= dt) <= 0 || !s.houses[c.h].n || s.houses[c.h].sick || s.houses[c.h].p >= .95) { s.care = null; s.careIn = 10; } return; }
  if (has(s, 'auto') || (s.careIn -= dt) > 0) return;
  const ids = HOUSES.filter(id => { const h = s.houses[id]; return h.n && !h.sick && h.p < .9; }); if (ids.length) s.care = { h: pick(ids), k: Math.floor(Math.random() * CARES.length), left: 30 };
}
function empty(s, id) { s.houses[id] = { n: 0, p: 0, sick: false, rest: 10 }; s.stats.ships++; }
/* усе, що робить сам гравець: за це бонус */
function act(s, name, arg) { hand = true; let e; try { e = ACT[name](s, arg); } finally { hand = false; } check(s); return e; }

/* Найважливіша дія, доступна зараз на будівлі */
function hint(s, id) {
  if (!s.b[id]) return null;
  if (HOUSES.includes(id)) {
    const h = s.houses[id];
    if (h.sick) return { act: 'treat', arg: id, label: 'Лікувати', bad: true };
    if (!h.n) return h.rest > 0 ? null : { act: 'fill', arg: id, label: 'Заселити' };
    if (h.p >= .97) return s.b.kill ? { act: 'ship', arg: id, label: 'На забій' } : { act: 'live', arg: id, label: 'Продати' };
    if (s.care && s.care.h === id) return { act: 'care', arg: id, label: CARES[s.care.k], soft: true };
    return null;
  }
  if (id === 'field') return s.field.cut ? null : !s.field.sown ? { act: 'sow', label: 'Засіяти' } : s.field.g >= 1 ? { act: 'harvest', label: 'Зібрати' } : null;
  if (RETAIL[id]) return s.tills[id].h >= TILL ? { act: 'till', arg: id, label: 'Забрати касу' } : null;
  if (id === 'hatch' && !s.hatch.n && s.eggs >= Math.min(2000, hatchCap(s.b.hatch) * .4)) return { act: 'hatch', label: 'Запустити' };
  return null;
}

function check(s) {
  for (const q of QUESTS) if (!s.quests.includes(q.id) && q.val(s) >= q.goal) { s.quests.push(q.id); if (q.pay) cash(s, 'Нагороди', q.pay); gainXp(s, q.xp); note('quest', q); }
  for (const a of ACHIEVEMENTS) if (!s.ach.includes(a.id) && a.val(s) >= a.goal) { s.ach.push(a.id); s.gold += 10; gainXp(s, 300); event(s, 'star', 'Досягнення', a.name); note('quest', a); }
  if (s.b.store) for (const k of buyers(s)) if (!s.contracts.some(c => c.who === k && !c.rush)) { s.contracts.push(newContract(s, k)); event(s, 'truck', 'Новий партнер', BUYERS[k].name); }
}

const NEWS = [
  s => { s.price.meat *= 1.07; return 'Попит на курятину зростає: ринкова ціна +7%'; }, s => { s.price.meat *= .94; return 'На ринку надлишок курятини: ціна −6%'; },
  s => { s.price.grain *= .92; return 'Рекордний урожай у регіоні: зерно дешевшає на 8%'; }, s => { s.price.grain *= 1.1; return 'Посуха на півдні: зерно й корм дорожчають'; },
  s => { s.price.chick *= 1.1; return 'Інкубаторії підняли ціни на курчат на 10%'; }, s => { s.price.egg *= 1.1; return 'Перед святами дорожчають яйця: +10%'; },
  () => 'Мережа «Полумисок» відкрила сотий магазин', () => '«Гуртоград» розширює холодильні зали', () => '«Нордія Експорт» готує нові маршрути до північних портів', () => 'Фестиваль бульйону зібрав тисячі гостей'
];
const MEAN = { meat: 86, grain: 7500, egg: 4, chick: 21 }, SWING = { meat: 1.6, grain: 160, egg: .1, chick: .5 };

function newDay(s) {
  s.run.push(s.op); if (s.run.length > 6) s.run.shift(); s.op = 0;
  s.hist.push(s.today); if (s.hist.length > 14) s.hist.shift(); s.today = { inc: 0, exp: 0 };
  s.eggs *= .96;
  const p = s.price; s.old = { ...p };
  for (const k in MEAN) p[k] = clamp(p[k] + (MEAN[k] - p[k]) * .12 + rnd(-1, 1) * SWING[k], MEAN[k] * .78, MEAN[k] * 1.25);
  s.glut *= .72;
  if (s.t > 8 * DAY && Math.random() < .5) { s.news.unshift(pick(NEWS)(s)); s.news.length = Math.min(3, s.news.length); }
  if (Math.floor(s.t / DAY) % SEASON_DAYS === 0) event(s, 'star', SEASONS[season(s)], 'Почалася нова пора року');

}

function step(s, dt) {
  const d0 = Math.floor(s.t / DAY); s.t += dt; const w = s.weather, sea = season(s);
  if ((w.left -= dt) <= 0) { w.k = Math.random() < .5 ? 'sun' : Math.random() < .55 ? 'cloud' : sea === 3 ? 'snow' : 'rain'; w.left = rnd(12, 34); w.temp = Math.round([14, 25, 11, -4][sea] + rnd(-4, 4) - (w.k === 'sun' ? 0 : 3)); }
  // поле
  const f = s.field;
  if (f.cut) {
    const p = Math.min(1, f.cut + dt / 14), add = (p - f.cut) * yieldT(s), put = Math.min(Math.max(0, capGrain(s.b.elev) - s.grain), add);
    s.grain += put; f.got += add; if (put < add) income(s, 'Продаж зерна', (add - put) * s.price.grain * .8); f.cut = p;
    if (p >= 1) { s.field = { g: 0, cut: 0, sown: false }; event(s, 'ok', 'Жнива завершено', `${fmt(f.got)} т зерна`); gainXp(s, 80); }
  } else if (f.sown) f.g = Math.min(1, f.g + dt / (8 * DAY) * [1.1, 1.25, .8, .15][sea] * (w.k === 'rain' ? 1.35 : 1));
  // корм
  // завод бере своє зерно, а чого бракує, докуповує в рахунок майбутньої виручки
  const mk = Math.max(0, Math.min(millRate(s.b.mill) * dt, feedCap(s) - s.feed)); if (mk > 0) { const own = Math.min(mk, s.grain); s.grain -= own; s.feed += mk; s.tab += (mk - own) * s.price.grain + mk * recipe(s).cost; }
  const eat = n => { const own = Math.min(n, s.feed); s.feed -= own; return (n - own) * feedPrice(s); };   // свій корм, решту привозить постачальник
  // стадо та інкубатор
  const pf = parentFeed(s) * dt; if (s.b.parent) { s.tab += eat(pf); s.eggs = Math.min(s.eggs + eggRate(s) * dt, hens(s.b.parent) * 7 + 10000); }
  if (s.hatch.n && (s.hatch.p += dt / (2 * DAY)) >= 1) { const n = Math.round(s.hatch.n * .87); s.chicks += n; s.stats.chicks += n; s.hatch = { n: 0, p: 0 }; event(s, 'egg', 'Вивід курчат', `+${fmt(n)} голів`); gainXp(s, 40); }
  // пташники
  s.calm -= dt;
  for (const id of HOUSES) {
    const h = s.houses[id]; if (h.rest > 0) h.rest -= dt; if (!h.n) continue;
    h.debt = (h.debt || 0) + eat(feedUse(s, h) * dt); h.p = Math.min(1, h.p + growRate(s) * dt * (h.sick ? .3 : 1));
    if (h.safe > 0) h.safe -= dt; h.n -= h.n * .0002 * dt;   // природний відхід ≈2,5% за цикл
    if (h.sick) { h.ill = (h.ill || 0) + dt; if (s.b.vet >= 4) ACT.treat(s, id); else if (h.ill > 2 * DAY) { h.sick = false; h.ill = 0; h.safe = 48; event(s, 'ok', 'Птиця одужала сама', BUILD[id].name); } }
    else if (!quiet && s.calm <= 0 && !(h.safe > 0) && Math.random() < dt / (16 * DAY) * risk(s)) { h.sick = true; h.ill = 0; s.calm = 48; event(s, 'bad', 'Спалах хвороби', BUILD[id].name); note('bad', `Спалах хвороби: ${BUILD[id].name.toLowerCase()}`); }
    if (s.houses[id].n < 50) s.houses[id] = { n: 0, p: 0, sick: false, rest: 10 };
  }
  // забій
  if (s.kill.n > 0) {
    const kgE = s.kill.kg / s.kill.n, n = Math.max(0, Math.min(s.kill.n, killRate(s.b.kill) * dt, (storeCap(s) - s.meat) / kgE));
    s.kill.n -= n; s.kill.kg -= n * kgE; s.meat += n * kgE; s.tab += n * 6; if (s.kill.n < .5) s.kill = { n: 0, kg: 0 };
    const full = n < .01 && s.kill.n > 0; if (full && !s.full) { event(s, 'bad', 'Склад переповнений', 'Забій зупинено'); note('bad', 'Склад переповнений, забій зупинено'); } s.full = full;
  } else s.full = false;
  // переробка: цех бере м'ясо понад запас для контрактів, кафе й магазин продають готове
  if (s.b.proc) {
    const g = GOODS[s.product], o = s.goods, n = Math.max(0, Math.min(procRate(s.b.proc) * g.speed * dt, s.meat - reserve(s), procCap(s.b.proc) - o.kg)); s.working = n > 0;
    if (n > 0) { s.meat -= n; o.mul = (o.kg * o.mul + n * g.mul) / (o.kg + n); o.kg += n; s.tab += n * 6; }
    for (const id in RETAIL) if (s.b[id] && o.kg > 0) {
      const r = RETAIL[id], k = Math.min(o.kg, r.rate(s.b[id]) * guests(s, id) * dt), t = s.tills[id]; o.kg -= k; s.stats.kg += k; s.stats.goods += k; t.sum += k * goodsPrice(s, r.k); t.h += dt;
    }
  }
  // дослідження
  const r = s.research;
  if (r.cur && (r.p += dt / DAY / RESEARCH[r.cur].days * (1 + (s.b.lab - 1) * .25)) >= 1) { r.done.push(r.cur); event(s, 'lab', 'Дослідження завершено', RESEARCH[r.cur].name); note('quest'); r.cur = null; r.p = 0; gainXp(s, 250); }
  // контракти
  s.contracts.forEach((c, i) => {
    if (c.wait > 0) { c.wait -= dt; return; }
    if ((c.left -= dt) <= 0) { if (c.rush) s.rep[c.who] = Math.max(0, s.rep[c.who] - 2); if (c.rush) event(s, 'bad', 'Замовлення зірвано', BUYERS[c.who].name); else s.contracts[i] = newContract(s, c.who, 8); }
  });
  s.contracts = s.contracts.filter(c => !(c.rush && c.left <= 0));
  if (s.mods.length) s.mods = s.mods.filter(m => m.until > s.t);
  if (!quiet) { tend(s, dt); dilemma(s, dt); }
  // бригада: робить усе сама, якщо гравець не встиг раніше й не вимкнув
  const a = s.auto, due = (k, ready) => { if (!ready) { s.idle[k] = 0; return false; } return (s.idle[k] = (s.idle[k] || 0) + dt) >= (quiet ? 0 : lag(s)); };
  if (s.stats.fills) {
    if (a.harvest && s.b.field && !s.field.cut) { if (!s.field.sown) { if (due('sow', true)) ACT.sow(s); } else if (due('sow', s.field.g >= 1)) ACT.harvest(s); }
    if (a.hatch && s.b.hatch && due('hatch', !s.hatch.n && s.chicks < allCap(s) * .35 && s.eggs >= hatchCap(s.b.hatch) * .5)) ACT.hatch(s);
    if (a.trade) {
      if (due('trade', s.contracts.some(c => !(c.wait > 0) && s.meat >= c.kg))) { for (const c of [...s.contracts]) if (!(c.wait > 0) && s.meat >= c.kg) ACT.deal(s, c.id); }
      if (due('bulk', s.meat > storeCap(s) * .8)) ACT.sellMeat(s, .5);
      if (due('goods', s.b.proc && s.goods.kg > procCap(s.b.proc) * .8)) ACT.sellGoods(s, .6);
      for (const id in RETAIL) if (due('till' + id, s.b[id] && s.tills[id].h >= TILL)) ACT.till(s, id);
    }
    for (const id of HOUSES) if (s.b[id]) {
      const h = s.houses[id];
      if (a.ship && due('out' + id, h.n && h.p >= .999 && !h.sick)) ACT[s.b.kill && s.kill.n < killRate(s.b.kill) * 60 && !s.full ? 'ship' : 'live'](s, id);
      else if (a.fill && due('in' + id, !h.n && !(h.rest > 0))) ACT.fill(s, id);
    }
  }
  if (Math.floor(s.t / DAY) > d0) newDay(s);
  check(s);
}
/* ферма працює без гравця: справжня симуляція без хвороб і подій. Біднішим гравець не повертається. */
function away(s, hours) {
  const m = s.money, b = s.stats.ships, k = s.stats.deals, l = s.lvl; quiet = true;
  try { advance(s, hours); } finally { quiet = false; }
  if (s.money < m) s.money = m; return { sum: s.money - m, flocks: s.stats.ships - b, deals: s.stats.deals - k, lvls: s.lvl - l };
}
/* старі збереження: борги списуємо, бригаду вмикаємо */
function adopt(s) {
  if (s.eco === 2) return; s.eco = 2; Object.assign(s.auto, { trade: true, harvest: true, hatch: true, fill: true, ship: true });
  if (s.money < 150e3) { s.money = 150e3; s.loan = 0; event(s, 'ok', 'Борги списано', 'Тепер ферма сама не йде в мінус'); }
}
/* ---------- Збереження: доповнення старих і перевірка чужих ---------- */
const MERGED = ['b', 'perks', 'houses', 'auto', 'rep', 'stats', 'research', 'price', 'old', 'tills', 'goods'];
function merge(d) {
  const f = fresh(); if (!d || d.v !== 2) return f;
  f.eco = 1; for (const k of MERGED) d[k] = { ...f[k], ...d[k] }; return { ...f, ...d };
}
/* Код перенесення могла надіслати будь-яка людина, тож віримо лише даним очікуваної форми: жодної розмітки в рядках, відомі назви, скінченні числа. Повертає збереження або null. */
function vet(raw) {
  const own = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
  try {
    if (!raw || raw.v !== 2 || typeof raw !== 'object') return null;
    const clean = (o, n) => { if (n > 7) return false; if (o === null || typeof o === 'boolean') return true; if (typeof o === 'number') return Number.isFinite(o) && Math.abs(o) < 1e18; if (typeof o === 'string') return o.length < 300 && !/[<>"&`\\]/.test(o); if (typeof o !== 'object') return false; const e = Object.entries(o); return e.length < 200 && e.every(([k, v]) => /^[\p{L}\p{N} ’'_-]{1,40}$/u.test(k) && k !== '__proto__' && clean(v, n + 1)); };
    if (!clean(raw, 0) || MERGED.some(k => k in raw && (!raw[k] || typeof raw[k] !== 'object' || Array.isArray(raw[k])))) return null;
    const s = merge(JSON.parse(JSON.stringify(raw))), f = fresh(), same = (a, b) => b === null || Object.keys(b).every(k => b[k] === null || Array.isArray(b[k]) ? Array.isArray(b[k]) ? Array.isArray(a[k]) : true : typeof b[k] === 'object' ? a[k] && typeof a[k] === 'object' && !Array.isArray(a[k]) && same(a[k], b[k]) : k === 'product' || k === 'recipe' ? true : typeof a[k] === typeof b[k]);
    if (!same(s, f)) return null;
    for (const k in s.b) if (!own(BUILD, k) || !Number.isInteger(s.b[k]) || s.b[k] < 0 || s.b[k] > MAXLVL) return null;
    for (const k in s.perks) if (!own(PERKS, k) || !Number.isInteger(s.perks[k]) || s.perks[k] < 0) return null;
    if (!Number.isInteger(s.lvl) || s.lvl < 1 || s.lvl > 500 || s.t < 0 || s.xp < 0 || s.gold < 0 || s.stars < 0 || s.meat < 0 || s.goods.kg < 0 || s.feed < 0 || s.grain < 0 || s.eggs < 0) return null;
    if (!own(GOODS, s.product) || !own(RECIPES, s.recipe) || !['sun', 'cloud', 'rain', 'snow'].includes(s.weather.k)) return null;
    for (const h of HOUSES) { const q = s.houses[h]; if (q.n < 0 || q.n > 40000 || q.p < 0 || q.p > 1) return null; }
    if (s.research.cur !== null && !own(RESEARCH, s.research.cur) || s.research.done.some(k => !own(RESEARCH, k))) return null;
    if (s.contracts.length > 9 || s.contracts.some(c => !c || !own(BUYERS, c.who) || ![c.id, c.kg, c.price, c.left, c.wait].every(Number.isFinite))) return null;
    if (s.events.some(e => !e || !['bad', 'ok', 'truck', 'lab', 'star', 'egg', 'build'].includes(e.k)) || s.news.some(n => typeof n !== 'string') || !s.news.length) return null;
    if (s.hist.some(d => !d || !Number.isFinite(d.inc) || !Number.isFinite(d.exp)) || s.run.some(n => !Number.isFinite(n)) || Object.values(s.cats).some(n => !Number.isFinite(n))) return null;
    if (s.mods.some(m => !m || !['grow', 'price', 'risk'].includes(m.k) || !(m.f > 0 && m.f < 10) || !Number.isFinite(m.until) || typeof m.name !== 'string')) return null;
    if (s.quests.some(k => !QUESTS.some(q => q.id === k)) || s.ach.some(k => !ACHIEVEMENTS.some(a => a.id === k)) || s.evLog.some(k => !own(EVENTS, k))) return null;
    if (s.day && (typeof s.day.key !== 'string' || !Array.isArray(s.day.list) || s.day.list.length !== 3 || s.day.list.some(q => !q || !own(TASKS, q.id) || ![q.n, q.from, q.gold].every(Number.isFinite)))) return null;
    if (s.care && (!HOUSES.includes(s.care.h) || !CARES[s.care.k])) s.care = null; if (s.choice && (!own(EVENTS, s.choice.id) || !s.choice.d || !Number.isFinite(s.choice.left))) s.choice = null;
    /* пробний запуск: зламане збереження має впасти тут, а не в грі */
    const c = JSON.parse(JSON.stringify(s)), q = quiet; quiet = true; try { choiceView(c); advance(c, 30); } finally { quiet = q; }
    if (!Number.isFinite(c.money + c.meat + c.feed + c.goods.kg + c.tab)) return null; return s;
  } catch (e) { return null; }
}
function advance(s, dt) { while (dt > 0) { const d = Math.min(dt, .5); step(s, d); dt -= d; } }

root.Sim = { DAY, SEASONS, HOLDING, BUYERS, BUILD, MAXLVL, HOUSES, RECIPES, RESEARCH, QUESTS, ACHIEVEMENTS,
  LAND, GOODS, RETAIL, TILL, goodsPrice, guests, reserve, procRate, procCap, merge, vet, EVENTS, BOOSTS, TASKS, taskVal, today, gifts, giftNow, bonus, mod, dealPay, choiceView, fresh, advance, act, hint, has, birds, allCap, season, storeCap, feedCap, weight, growRate, feedNeed, eggRate, PERKS, perk, perkCost, boost, fee, daily, starsFor, away, adopt, upCost, upNeed, lock, haul, xpNeed,
  yieldT, sowCost, treatCost, feedPrice, flockFeed, spot, livePrice, liveWorth, liveNet, fillPlan, risk, capGrain, millRate, hectares, hens, hatchCap, houseCap, killRate, storeBase, fmt, dec, clamp,
  onNote: f => { sink = f; } };
})(typeof window === 'undefined' ? module.exports : window);
