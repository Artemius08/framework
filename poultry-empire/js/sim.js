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

/* cost — ціна будівництва, up — утримання за день на рівень, need — рівень гравця */
const BUILD = {
  h1:     { name: 'Пташник №1', cost: 380e3, up: 2500, eff: l => `${fmt(houseCap(l))} голів`, why: 'Тут росте птиця на м’ясо' },
  h2:     { name: 'Пташник №2', cost: 290e3, up: 2500, need: 2, eff: l => `${fmt(houseCap(l))} голів`, why: 'Друга партія птиці паралельно з першою' },
  store:  { name: 'Склад готової продукції', cost: 190e3, up: 2000, need: 3, eff: l => `місткість ${fmt(storeBase(l))} кг`, why: 'Відкриває контракти з торговими мережами' },
  kill:   { name: 'Забійний комплекс', cost: 320e3, up: 3500, need: 3, after: 'store', eff: l => `${fmt(killRate(l))} голів на годину`, why: 'М’ясо коштує дорожче за живу птицю' },
  elev:   { name: 'Елеватор і силоси', cost: 340e3, up: 2500, need: 4, eff: l => `місткість ${fmt(capGrain(l))} т`, why: 'Зберігає зерно для власного корму' },
  mill:   { name: 'Комбікормовий завод', cost: 560e3, up: 3500, need: 4, after: 'elev', eff: l => `${dec(millRate(l) * DAY)} т корму на день`, why: 'Власний корм на третину дешевший' },
  vet:    { name: 'Ветеринарний центр', cost: 380e3, up: 2500, need: 4, eff: l => `ризик хвороб −${l * 15}%`, why: 'Менше спалахів хвороб' },
  lab:    { name: 'Лабораторія', cost: 480e3, up: 3000, need: 5, eff: l => l > 1 ? `дослідження швидші на ${(l - 1) * 25}%` : 'відкриває дослідження', why: 'Технології для всього господарства' },
  field:  { name: 'Поля', cost: 450e3, up: 2000, need: 5, after: 'elev', eff: l => `${hectares(l)} га посівів`, why: 'Своє зерно замість купленого' },
  hatch:  { name: 'Інкубатор', cost: 520e3, up: 2500, need: 6, eff: l => `${fmt(hatchCap(l))} яєць у партії`, why: 'Курчата вдвічі дешевші за куплені' },
  parent: { name: 'Батьківське стадо', cost: 640e3, up: 3000, need: 6, after: 'hatch', eff: l => `${fmt(hens(l))} несучок`, why: 'Власне інкубаційне яйце' },
  pump:   { name: 'Насосна станція', cost: 420e3, up: 2000, need: 6, eff: l => `ріст птиці +${l * 4}%`, why: 'Чиста вода пришвидшує ріст птиці' },
  h3:     { name: 'Пташник №3', cost: 850e3, up: 2500, need: 7, eff: l => `${fmt(houseCap(l))} голів`, why: 'Більше птиці для великих контрактів' },
  fuel:   { name: 'Паливна станція', cost: 520e3, up: 2000, need: 7, eff: l => `доставка дешевша на ${l * 12}%`, why: 'Дешевша логістика' },
  h4:     { name: 'Пташник №4', cost: 1500e3, up: 2500, need: 9, eff: l => `${fmt(houseCap(l))} голів`, why: 'Повна потужність птахофабрики' }
};
const MAXLVL = 5, HOUSES = ['h1', 'h2', 'h3', 'h4'];

const RECIPES = {
  start:  { name: 'Старт', note: 'Менше хвороб, повільніший ріст', grow: .92, risk: .5, cost: 2900 },
  grower: { name: 'Гровер', note: 'Збалансований раціон', grow: 1, risk: 1, cost: 2500 },
  finish: { name: 'Фінішер', note: 'Швидкий ріст, вищий ризик хвороб', grow: 1.15, risk: 1.5, cost: 3400 }
};
const RESEARCH = {
  auto:   { name: 'Автоматизація', cost: 450e3, days: 3, note: 'Вмикачі автоматичної роботи для всього ланцюга' },
  vent:   { name: 'Мікроклімат', cost: 500e3, days: 3, note: 'Хвороби трапляються вдвічі рідше' },
  agro:   { name: 'Агрономія', cost: 550e3, days: 3, need: 6, note: 'Урожай з поля +25%' },
  feed:   { name: 'Точна годівля', cost: 900e3, days: 4, need: 7, note: 'Витрата корму −10%' },
  export: { name: 'Експортний сертифікат', cost: 1200e3, days: 5, need: 8, note: 'Відкриває контракти з «Нордія Експорт»' },
  cold:   { name: 'Шокове охолодження', cost: 1300e3, days: 4, need: 8, note: 'Місткість складу +50%, продукція псується втричі повільніше' },
  gene:   { name: 'Генетика', cost: 2200e3, days: 6, need: 9, note: 'Вага птиці +10%' },
  solar:  { name: 'Сонячна енергія', cost: 2600e3, days: 5, need: 10, note: 'Утримання будівель −30%' }
};

const built = id => s => s.b[id] ? 1 : 0;
const QUESTS = [
  { id: 'fill', name: 'Заселити пташник №1', goal: 1, val: s => s.stats.fills, xp: 60, pay: 0, tip: 'Натисніть «Заселити» над пташником. Курчат привезуть із ринку.' },
  { id: 'feed', name: 'Купити 15 т корму', goal: 15, val: s => s.stats.feedBought, xp: 60, pay: 0, open: 'market', tip: 'Без корму птиця не росте. Відкрийте «Ринок» і купіть корм.' },
  { id: 'live', name: 'Продати першу партію птиці', goal: 1, val: s => s.stats.ships, xp: 170, pay: 60e3, tip: 'Чекайте, поки птиця набере вагу. Час можна пришвидшити.' },
  { id: 'h2', name: 'Побудувати пташник №2', goal: 1, val: built('h2'), xp: 120, pay: 40e3, open: 'build', tip: 'Дві партії дають дохід частіше.' },
  { id: 'store', name: 'Побудувати склад', goal: 1, val: built('store'), xp: 120, pay: 40e3, open: 'build', tip: 'Склад відкриє контракти з торговими мережами.' },
  { id: 'kill', name: 'Побудувати забійний комплекс', goal: 1, val: built('kill'), xp: 150, pay: 60e3, open: 'build', tip: 'М’ясо коштує дорожче за живу птицю.' },
  { id: 'deal', name: 'Виконати перший контракт', goal: 1, val: s => s.stats.deals, xp: 200, pay: 50e3, open: 'market', tip: 'Відправте птицю на забій, а продукцію віддайте мережі.' },
  { id: 'elev', name: 'Побудувати елеватор', goal: 1, val: built('elev'), xp: 150, pay: 50e3, open: 'build', tip: 'Перший крок до власного корму.' },
  { id: 'mill', name: 'Побудувати комбікормовий завод', goal: 1, val: built('mill'), xp: 200, pay: 80e3, open: 'build', tip: 'Власний корм на третину дешевший за куплений.' },
  { id: 'lab', name: 'Відкрити лабораторію', goal: 1, val: built('lab'), xp: 200, pay: 80e3, open: 'build', tip: 'Почніть з «Автоматизації»: вона зніме рутину.' },
  { id: 'aut', name: 'Дослідити «Автоматизацію»', goal: 1, val: s => has(s, 'auto') ? 1 : 0, xp: 250, pay: 80e3, open: 'lab' },
  { id: 'field', name: 'Освоїти поля', goal: 1, val: built('field'), xp: 200, pay: 80e3, open: 'build' },
  { id: 'harv', name: 'Зібрати врожай', goal: 1, val: s => s.stats.harvests, xp: 200, pay: 60e3 },
  { id: 'hat', name: 'Вивести перших курчат', goal: 1, val: s => s.stats.chicks ? 1 : 0, xp: 250, pay: 80e3 },
  { id: 'd10', name: 'Виконати 10 контрактів', goal: 10, val: s => s.stats.deals, xp: 300, pay: 120e3, open: 'market' },
  { id: 'par', name: 'Завести батьківське стадо', goal: 1, val: built('parent'), xp: 300, pay: 100e3, open: 'build' },
  { id: 'b30', name: 'Тримати 30\u00a0000 голів птиці', goal: 30000, val: s => birds(s), xp: 500, pay: 200e3 },
  { id: 'exp', name: 'Виконати контракт на експорт', goal: 1, val: s => s.stats.exports, xp: 600, pay: 250e3 },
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
  { id: 'a9', name: 'Без боргів', goal: 10e6, val: s => s.loan ? 0 : s.money, unit: '₴ на рахунку' }
];

function fresh() {
  const s = {
    v: 2, t: 8, money: 560e3, grain: 0, feed: 0, eggs: 0, chicks: 0, meat: 0, xp: 0, lvl: 1,
    b: Object.fromEntries(Object.keys(BUILD).map(k => [k, k === 'h1' ? 1 : 0])),
    houses: Object.fromEntries(HOUSES.map(h => [h, { n: 0, p: 0, sick: false, rest: 0 }])),
    field: { g: 0, cut: 0, sown: false }, hatch: { n: 0, p: 0 }, kill: { n: 0, kg: 0 },
    recipe: 'grower', auto: { feed: false, grain: false, harvest: true, hatch: true, fill: true, ship: true },
    research: { done: [], cur: null, p: 0 },
    contracts: [], rep: { torb: 0, poly: 0, gurt: 0, nord: 0 }, cid: 1,
    price: { meat: 86, grain: 7500, egg: 4, chick: 21 }, old: { meat: 86, grain: 7500, egg: 4, chick: 21 }, glut: 0, weather: { k: 'sun', left: 20, temp: 14 },
    loan: 0, today: { inc: 0, exp: 0 }, hist: [], cats: {}, aid: 0, base: 0,
    stats: { fills: 0, deals: 0, harvests: 0, ships: 0, hatches: 0, exports: 0, kg: 0, cures: 0, chicks: 0, feedBought: 0 },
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
const recipe = s => RECIPES[s.b.mill ? s.recipe : 'grower'];
const growRate = s => recipe(s).grow * (1 + s.b.pump * .04) / (CYCLE * DAY);
const feedUse = (s, h) => h.n * 4.1 / (CYCLE * DAY) * (.4 + 1.2 * h.p) * (has(s, 'feed') ? .9 : 1) / 1000;
const parentFeed = s => hens(s.b.parent) * .13 / DAY / 1000;
const feedNeed = s => parentFeed(s) + HOUSES.reduce((a, h) => a + feedUse(s, s.houses[h]), 0);
const eggRate = s => hens(s.b.parent) * .85 / DAY;
const upkeep = s => 2500 + Object.keys(BUILD).reduce((a, k) => a + BUILD[k].up * (s.b[k] ? Math.pow(1.6, s.b[k] - 1) : 0), 0) * (has(s, 'solar') ? .7 : 1) + birds(s) * .4;
const upCost = (s, id) => Math.round(BUILD[id].cost * (s.b[id] ? 1.15 * Math.pow(1.85, s.b[id] - 1) : 1) / 1e3) * 1e3;
const upNeed = (s, id) => s.b[id] ? s.b[id] * 2 + 1 : (BUILD[id].need || 1);
/* чого бракує для будівництва, крім грошей */
const lock = (s, id) => s.lvl < upNeed(s, id) ? `Потрібен рівень ${upNeed(s, id)}` : !s.b[id] && BUILD[id].after && !s.b[BUILD[id].after] ? `Спершу: ${BUILD[BUILD[id].after].name.toLowerCase()}` : '';
const haul = (s, kg) => Math.round((3000 + kg * 1.6) * (1 - .12 * s.b.fuel));
const xpNeed = l => Math.round(200 * Math.pow(l, 1.55) / 10) * 10;
const yieldT = s => hectares(s.b.field) * 5.5 * (has(s, 'agro') ? 1.25 : 1);
const sowCost = s => hectares(s.b.field) * 12000;
const treatCost = h => Math.round(6000 + h.n * 4);
const feedPrice = s => s.price.grain + 8000;
const spot = s => s.price.meat * .9 * (1 - s.glut);
const livePrice = s => s.price.meat * .6 * (1 - s.glut * .6);
const liveWorth = (s, h) => h.n * weight(s, h.p) * livePrice(s);
const risk = s => clamp((1 - .15 * s.b.vet) * (has(s, 'vent') ? .5 : 1) * recipe(s).risk * (season(s) === 3 ? 1.5 : 1), 0, 3);
const fillPlan = (s, id) => { const cap = houseCap(s.b[id]), own = Math.min(cap, Math.floor(s.chicks)), can = Math.floor(Math.max(0, s.money) / s.price.chick), buy = Math.min(cap - own, can); return { n: own + buy, own, buy, cost: Math.round(buy * s.price.chick) }; };
/* корм відпускають у борг під заставу птиці, тож партію завжди можна догодувати */
const feedCredit = s => birds(s) * 65;
/* скільки корму ще з'їсть нинішня птиця до повної ваги */
const flockFeed = s => HOUSES.reduce((a, id) => { const h = s.houses[id]; return a + h.n * 4.2 / 1000 * (.4 * (1 - h.p) + .6 * (1 - h.p * h.p)); }, 0) / recipe(s).grow * (has(s, 'feed') ? .9 : 1);
/* у борг — лише те, чого бракує птиці, без запасу наперед */
const canFeed = (s, n) => { const c = n * feedPrice(s); return s.money >= c || (s.feed + n <= flockFeed(s) + 1 && s.money + feedCredit(s) >= c); };
const buyers = s => Object.keys(BUYERS).filter(k => BUYERS[k].research ? has(s, BUYERS[k].research) : s.lvl >= BUYERS[k].lvl);
const canAid = s => s.money < 60e3 && !birds(s) && s.meat < 500 && !s.kill.n && s.t > (s.aid || 0);

let sink = () => {};
const note = (type, data) => sink(type, data);
function event(s, k, title, text) { s.events.unshift({ k, title, text, t: s.t }); s.events.length = Math.min(s.events.length, 12); note('event', s.events[0]); }
function cash(s, cat, v) {
  s.money += v; s.cats[cat] = (s.cats[cat] || 0) + v;
  if (cat === 'Кредит') return; if (cat !== 'Дотація' && cat !== 'Нагороди') s.base += v; if (v > 0) s.today.inc += v; else s.today.exp -= v;
}
function gainXp(s, n) {
  s.xp += Math.round(n);
  while (s.xp >= xpNeed(s.lvl)) {
    s.xp -= xpNeed(s.lvl); s.lvl++;
    const open = Object.keys(BUILD).filter(k => !s.b[k] && BUILD[k].need === s.lvl).map(k => BUILD[k].name);
    event(s, 'star', `Рівень ${s.lvl}`, open.length ? `Доступно: ${open.join(', ')}` : 'Нові покращення'); note('level', { lvl: s.lvl, open });
  }
}
function newContract(s, who, wait = 0) {
  const b = BUYERS[who], base = Math.max(allCap(s), 8000) * 1.83;
  const kg = clamp(Math.round(base * rnd(...b.size) / 100) * 100, 500, Math.floor(storeCap(s) * .8 / 100) * 100);
  return { id: s.cid++, who, kg, price: Math.round(s.price.meat * b.mul * rnd(.97, 1.05) * (1 + Math.min(s.rep[who], 10) * .008)), left: rnd(5, 9) * DAY, wait };
}
/* великий обсяг за раз збиває ринкову ціну, за кілька днів вона відновлюється */
function press(s, kg) { const add = kg / (6000 + allCap(s) * .9) * .1, g = s.glut; s.glut = Math.min(.4, g + add); return (g + s.glut) / 2; }

const pay = (s, cat, c) => { if (s.money < c) return `Бракує ₴ ${fmt(c - s.money)}`; cash(s, cat, -c); };
/* Дії гравця. Повертають текст помилки або undefined. */
const ACT = {
  build(s, id) {
    if (s.b[id] >= MAXLVL) return 'Це найвищий рівень';
    const e = lock(s, id) || pay(s, 'Будівництво', upCost(s, id)); if (e) return e;
    s.b[id]++; gainXp(s, 50 + 40 * s.b[id]); note('built', id);
    event(s, 'build', BUILD[id].name, s.b[id] === 1 ? 'Збудовано' : `Покращено до рівня ${s.b[id]}`);
  },
  sow(s) {
    if (!s.b.field) return 'Поля ще не освоєні'; if (s.field.sown) return 'Поле вже засіяне';
    const e = pay(s, 'Посів', sowCost(s)); if (e) return e; s.field = { g: 0, cut: 0, sown: true };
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
    const p = fillPlan(s, id); if (p.n < 500) return 'Бракує грошей на курчат';
    if (p.cost) cash(s, 'Курчата', -p.cost); s.chicks -= p.own;
    s.houses[id] = { n: p.n, p: 0, sick: false, rest: 0 }; s.stats.fills++; note('fill', id);
  },
  ship(s, id) {
    const h = s.houses[id];
    if (!s.b.kill) return 'Спершу побудуйте забійний комплекс'; if (!h.n) return 'Пташник порожній'; if (h.sick) return 'Спершу вилікуйте птицю'; if (h.p < .6) return 'Птиця ще замала';
    s.kill.n += h.n; s.kill.kg += h.n * weight(s, h.p) * .76; empty(s, id); note('ship', id);
  },
  live(s, id) {
    const h = s.houses[id];
    if (!h.n) return 'Пташник порожній'; if (h.sick) return 'Хвору птицю продавати не можна'; if (h.p < .6) return 'Птиця ще замала';
    const kg = h.n * weight(s, h.p), was = s.glut; press(s, kg * .5); const now = s.glut; s.glut = (was + now) / 2; const sum = liveWorth(s, h); s.glut = now;
    cash(s, 'Жива птиця', sum); cash(s, 'Доставка', -haul(s, kg)); s.stats.kg += kg; gainXp(s, 20 + kg / 90); empty(s, id); event(s, 'truck', 'Птицю продано', `+₴ ${fmt(sum)}`); note('live', id);
  },
  treat(s, id) {
    const h = s.houses[id]; if (!h.sick) return 'Птиця здорова';
    const e = pay(s, 'Ветеринарія', treatCost(h)); if (e) return e;
    h.sick = false; h.safe = 48; s.stats.cures++; gainXp(s, 25); event(s, 'ok', 'Хворобу подолано', BUILD[id].name);
  },
  deal(s, id) {
    const i = s.contracts.findIndex(c => c.id == id), c = s.contracts[i];
    if (!c || c.wait > 0) return 'Пропозиції ще немає'; if (s.meat < c.kg) return `Бракує ${fmt(c.kg - s.meat)} кг продукції`;
    s.meat -= c.kg; cash(s, 'Контракти', c.kg * c.price); cash(s, 'Доставка', -haul(s, c.kg));
    s.rep[c.who]++; s.stats.deals++; s.stats.kg += c.kg; if (c.who === 'nord') s.stats.exports++;
    s.contracts[i] = newContract(s, c.who, rnd(10, 30)); gainXp(s, 40 + c.kg / 40);
    event(s, 'truck', 'Відвантаження', `${BUYERS[c.who].name}: ${fmt(c.kg)} кг`); note('deal', c);
  },
  skip(s, id) { const i = s.contracts.findIndex(c => c.id == id); if (i < 0) return; const w = s.contracts[i].who; s.rep[w] = Math.max(0, s.rep[w] - 1); s.contracts[i] = newContract(s, w, 12); },
  sellMeat(s, part) {
    const kg = Math.floor(s.meat * +part); if (kg < 100) return 'На складі майже порожньо';
    const g = press(s, kg); s.meat -= kg; cash(s, 'Гуртовий ринок', kg * s.price.meat * .9 * (1 - g)); cash(s, 'Доставка', -haul(s, kg)); s.stats.kg += kg; gainXp(s, kg / 110); note('sell');
  },
  sellEggs(s) { const n = Math.floor(s.eggs / 2); if (n < 200) return 'Замало яєць на продаж'; s.eggs -= n; cash(s, 'Продаж яєць', n * s.price.egg); note('sell'); },
  buyEggs(s, n) { n = +n; if (!s.b.hatch) return 'Спершу побудуйте інкубатор'; const e = pay(s, 'Інкубаційне яйце', n * s.price.egg * 2.2); if (e) return e; s.eggs += n; note('grain'); },
  buyFeed(s, t) {
    const n = Math.min(+t, Math.floor(feedCap(s) - s.feed)); if (n < 1) return 'Бункери повні';
    const c = n * feedPrice(s); if (!canFeed(s, n)) return s.money + feedCredit(s) >= c ? 'У борг можна взяти лише корм для нинішньої птиці' : `Бракує ₴ ${fmt(c - s.money)}`; cash(s, 'Купівля корму', -c); s.feed += n; s.stats.feedBought += n; note('feed');
  },
  buyGrain(s, t) {
    if (!s.b.elev) return 'Спершу побудуйте елеватор'; const n = Math.min(+t, Math.floor(capGrain(s.b.elev) - s.grain)); if (n < 1) return 'Силоси повні';
    const e = pay(s, 'Купівля зерна', n * s.price.grain); if (e) return e; s.grain += n; note('grain');
  },
  sellGrain(s, t) { const n = Math.min(+t, Math.floor(s.grain)); if (n < 1) return 'Зерна немає'; s.grain -= n; cash(s, 'Продаж зерна', n * s.price.grain * .88); note('sell'); },
  recipe(s, r) { s.recipe = r; },
  auto(s, k) { s.auto[k] = !s.auto[k]; },
  study(s, id) {
    const r = RESEARCH[id]; if (!s.b.lab) return 'Спершу побудуйте лабораторію'; if (s.research.cur) return 'Лабораторія вже зайнята'; if (has(s, id)) return 'Вже досліджено'; if (s.lvl < (r.need || 1)) return `Потрібен рівень ${r.need}`;
    const e = pay(s, 'Дослідження', r.cost); if (e) return e; s.research.cur = id; s.research.p = 0;
  },
  loan(s) { if (s.loan) return 'Спершу поверніть попередній кредит'; const n = 150e3 + 100e3 * s.lvl; cash(s, 'Кредит', n); s.loan = n; },
  repay(s) { if (!s.loan) return 'Кредиту немає'; const e = pay(s, 'Кредит', s.loan); if (e) return e; s.loan = 0; },
  aid(s) { if (!canAid(s)) return 'Дотація зараз недоступна'; cash(s, 'Дотація', 300e3 - s.money); s.aid = s.t + 15 * DAY; event(s, 'ok', 'Державна дотація', 'Кошти на нову партію птиці'); }
};
function empty(s, id) { s.houses[id] = { n: 0, p: 0, sick: false, rest: 10 }; s.stats.ships++; }
function act(s, name, arg) { const e = ACT[name](s, arg); check(s); return e; }

/* Найважливіша дія, доступна зараз на будівлі */
function hint(s, id) {
  if (!s.b[id]) return null;
  if (HOUSES.includes(id)) {
    const h = s.houses[id];
    if (h.sick) return { act: 'treat', arg: id, label: 'Лікувати', bad: true };
    if (!h.n) return h.rest > 0 || fillPlan(s, id).n < 500 ? null : { act: 'fill', arg: id, label: 'Заселити' };
    if (h.p >= .97) return s.b.kill ? { act: 'ship', arg: id, label: 'На забій' } : { act: 'live', arg: id, label: 'Продати' };
    return null;
  }
  if (id === 'field') return s.field.cut ? null : !s.field.sown ? { act: 'sow', label: 'Засіяти' } : s.field.g >= 1 ? { act: 'harvest', label: 'Зібрати' } : null;
  if (id === 'hatch' && !s.hatch.n && s.eggs >= Math.min(2000, hatchCap(s.b.hatch) * .4)) return { act: 'hatch', label: 'Запустити' };
  return null;
}

function check(s) {
  for (const q of QUESTS) if (!s.quests.includes(q.id) && q.val(s) >= q.goal) { s.quests.push(q.id); if (q.pay) cash(s, 'Нагороди', q.pay); gainXp(s, q.xp); note('quest', q); }
  for (const a of ACHIEVEMENTS) if (!s.ach.includes(a.id) && a.val(s) >= a.goal) { s.ach.push(a.id); gainXp(s, 300); event(s, 'star', 'Досягнення', a.name); note('quest', a); }
  if (s.b.store) for (const k of buyers(s)) if (!s.contracts.some(c => c.who === k)) { s.contracts.push(newContract(s, k)); event(s, 'truck', 'Новий партнер', BUYERS[k].name); }
}

const NEWS = [
  s => { s.price.meat *= 1.07; return 'Попит на курятину зростає: ринкова ціна +7%'; }, s => { s.price.meat *= .94; return 'На ринку надлишок курятини: ціна −6%'; },
  s => { s.price.grain *= .92; return 'Рекордний урожай у регіоні: зерно дешевшає на 8%'; }, s => { s.price.grain *= 1.1; return 'Посуха на півдні: зерно й корм дорожчають'; },
  s => { s.price.chick *= 1.1; return 'Інкубаторії підняли ціни на курчат на 10%'; }, s => { s.price.egg *= 1.1; return 'Перед святами дорожчають яйця: +10%'; },
  () => 'Мережа «Полумисок» відкрила сотий магазин', () => '«Гуртоград» розширює холодильні зали', () => '«Нордія Експорт» готує нові маршрути до північних портів', () => 'Фестиваль бульйону зібрав тисячі гостей'
];
const MEAN = { meat: 86, grain: 7500, egg: 4, chick: 21 }, SWING = { meat: 1.6, grain: 160, egg: .1, chick: .5 };

function newDay(s) {
  const debt = s.loan + Math.max(0, -s.money); if (debt) cash(s, 'Відсотки за боргом', -debt * .008);
  if (s.base > 0) { cash(s, 'Податок на прибуток', -s.base * .18); s.base = 0; }   // збиток переноситься на наступні дні
  s.hist.push(s.today); if (s.hist.length > 14) s.hist.shift(); s.today = { inc: 0, exp: 0 };
  // псування запасів
  const lost = s.meat * (has(s, 'cold') ? .01 : .03); s.meat -= lost;
  s.eggs *= .96; const over = s.chicks * .15; s.chicks -= over; if (over > 300) event(s, 'bad', 'Курчатам бракує місця', `Втрачено ${fmt(over)}`);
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
    s.grain += put; f.got += add; if (put < add) cash(s, 'Продаж зерна', (add - put) * s.price.grain * .8); f.cut = p;
    if (p >= 1) { s.field = { g: 0, cut: 0, sown: false }; event(s, 'ok', 'Жнива завершено', `${fmt(f.got)} т зерна`); gainXp(s, 80); }
  } else if (f.sown) f.g = Math.min(1, f.g + dt / (8 * DAY) * [1.1, 1.25, .8, .15][sea] * (w.k === 'rain' ? 1.35 : 1));
  // корм
  const mk = Math.max(0, Math.min(millRate(s.b.mill) * dt, s.grain, feedCap(s) - s.feed)); s.grain -= mk; s.feed += mk; if (mk > 0) cash(s, 'Виробництво корму', -mk * recipe(s).cost);
  if (s.auto.feed && !(s.b.mill && s.grain > 5) && s.feed < feedNeed(s) * 14 && birds(s)) { const n = Math.ceil(feedNeed(s) * 30) + 1, own = Math.floor(s.money / feedPrice(s)); ACT.buyFeed(s, Math.min(n, Math.max(own, Math.min(Math.floor(flockFeed(s) + 1 - s.feed), Math.floor((s.money + feedCredit(s)) / feedPrice(s)))))); }
  if (s.auto.grain && s.b.mill && s.grain < millRate(s.b.mill) * 14 && s.feed < feedCap(s) * .8) ACT.buyGrain(s, Math.min(Math.ceil(millRate(s.b.mill) * 36), Math.floor(s.money / s.price.grain)));
  // стадо та інкубатор
  const pf = parentFeed(s) * dt; if (s.b.parent && s.feed >= pf) { s.feed -= pf; s.eggs = Math.min(s.eggs + eggRate(s) * dt, hens(s.b.parent) * 7 + 10000); }
  if (s.hatch.n && (s.hatch.p += dt / (2 * DAY)) >= 1) { const n = Math.round(s.hatch.n * .87); s.chicks += n; s.stats.chicks += n; s.hatch = { n: 0, p: 0 }; event(s, 'egg', 'Вивід курчат', `+${fmt(n)} голів`); gainXp(s, 40); }
  // пташники
  s.calm -= dt; let hungry = false;
  for (const id of HOUSES) {
    const h = s.houses[id]; if (h.rest > 0) h.rest -= dt; if (!h.n) continue;
    const need = feedUse(s, h) * dt;
    if (s.feed >= need) { s.feed -= need; h.p = Math.min(1, h.p + growRate(s) * dt * (h.sick ? .3 : 1)); } else { s.feed = 0; hungry = true; h.n -= h.n * .0012 * dt; }
    if (h.safe > 0) h.safe -= dt; h.n -= h.n * .0002 * dt;   // природний відхід ≈2,5% за цикл
    if (h.sick) { h.n -= h.n * .007 * dt; if (s.b.vet >= 4 && s.money >= treatCost(h)) ACT.treat(s, id); }
    else if (s.calm <= 0 && !(h.safe > 0) && Math.random() < dt / (16 * DAY) * risk(s)) { h.sick = true; s.calm = 48; event(s, 'bad', 'Спалах хвороби', BUILD[id].name); note('bad', `Спалах хвороби: ${BUILD[id].name.toLowerCase()}`); }
    if (s.houses[id].n < 50) s.houses[id] = { n: 0, p: 0, sick: false, rest: 10 };
  }
  if (hungry && !s.hungry) { event(s, 'bad', 'Корм закінчився', 'Птиця не росте'); note('bad', 'Корм закінчився, птиця не росте'); } s.hungry = hungry;
  // забій
  if (s.kill.n > 0) {
    const kgE = s.kill.kg / s.kill.n, n = Math.max(0, Math.min(s.kill.n, killRate(s.b.kill) * dt, (storeCap(s) - s.meat) / kgE));
    s.kill.n -= n; s.kill.kg -= n * kgE; s.meat += n * kgE; cash(s, 'Переробка', -n * 6); if (s.kill.n < .5) s.kill = { n: 0, kg: 0 };
    const full = n < .01 && s.kill.n > 0; if (full && !s.full) { event(s, 'bad', 'Склад переповнений', 'Забій зупинено'); note('bad', 'Склад переповнений, забій зупинено'); } s.full = full;
  } else s.full = false;
  // дослідження
  const r = s.research;
  if (r.cur && (r.p += dt / DAY / RESEARCH[r.cur].days * (1 + (s.b.lab - 1) * .25)) >= 1) { r.done.push(r.cur); event(s, 'lab', 'Дослідження завершено', RESEARCH[r.cur].name); note('quest'); r.cur = null; r.p = 0; gainXp(s, 250); }
  // контракти
  s.contracts.forEach((c, i) => {
    if (c.wait > 0) { c.wait -= dt; return; }
    if ((c.left -= dt) <= 0) { s.rep[c.who] = Math.max(0, s.rep[c.who] - 1); s.contracts[i] = newContract(s, c.who, 8); }
  });
  // автоматика
  if (has(s, 'auto')) {
    const a = s.auto;
    if (a.harvest && s.b.field && !s.field.cut) { if (!s.field.sown) { if (s.money > sowCost(s) * 1.5) ACT.sow(s); } else if (s.field.g >= 1) ACT.harvest(s); }
    if (a.hatch && s.b.hatch && !s.hatch.n && s.chicks < allCap(s) * .35 && s.eggs >= hatchCap(s.b.hatch) * .5) ACT.hatch(s);
    for (const id of HOUSES) if (s.b[id]) { const h = s.houses[id]; if (h.p >= .999 && a.ship && !h.sick) ACT[s.b.kill && s.kill.n < killRate(s.b.kill) * 60 && !s.full ? 'ship' : 'live'](s, id); if (a.fill && !s.houses[id].n && !(s.houses[id].rest > 0) && s.money > houseCap(s.b[id]) * 60) ACT.fill(s, id); }
  }
  cash(s, 'Утримання й зарплати', -upkeep(s) * dt / DAY);
  if (Math.floor(s.t / DAY) > d0) newDay(s);
  check(s);
}
function advance(s, dt) { while (dt > 0) { const d = Math.min(dt, .5); step(s, d); dt -= d; } }

root.Sim = { DAY, SEASONS, HOLDING, BUYERS, BUILD, MAXLVL, HOUSES, RECIPES, RESEARCH, QUESTS, ACHIEVEMENTS,
  fresh, advance, act, hint, has, birds, allCap, season, storeCap, feedCap, weight, growRate, feedNeed, eggRate, upkeep, upCost, upNeed, lock, haul, xpNeed,
  yieldT, sowCost, treatCost, feedPrice, feedCredit, flockFeed, canFeed, spot, livePrice, liveWorth, fillPlan, canAid, risk, capGrain, millRate, hectares, hens, hatchCap, houseCap, killRate, storeBase, fmt, dec, clamp,
  onNote: f => { sink = f; } };
})(typeof window === 'undefined' ? module.exports : window);
