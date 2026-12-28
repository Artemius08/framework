/* Симуляція гри: жодного DOM, тому її можна ганяти в Node (див. test/sim.test.js).
   Одиниця часу — ігрова година. */
(function (root) {
'use strict';

const DAY = 24, SEASON_DAYS = 10;
const SEASONS = ['Весна', 'Літо', 'Осінь', 'Зима'];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];

/* Усі бренди вигадані. */
const HOLDING = 'Чубатка';
const BUYERS = {
  torb: { name: 'Торбинка', color: '#e2543d', size: [.12, .3], mul: 1.12 },
  poly: { name: 'Полумисок', color: '#e9a21f', size: [.2, .42], mul: 1.06 },
  gurt: { name: 'Гуртоград', color: '#3f73e6', size: [.35, .6], mul: 1.0 },
  nord: { name: 'Нордія Експорт', color: '#1d9f98', size: [.5, .85], mul: 1.3, need: 'export' }
};

/* cost — ціна першого рівня або бази для покращення; need — рівень гравця для будівництва */
const BUILD = {
  field:  { name: 'Поля', cost: 260e3, up: 9e3, eff: l => `${20 + 20 * l} га посівів` },
  elev:   { name: 'Елеватор і силоси', cost: 180e3, up: 6e3, eff: l => `місткість ${fmt(capGrain(l))} т` },
  mill:   { name: 'Комбікормовий завод', cost: 320e3, up: 12e3, eff: l => `${dec(millRate(l) * DAY)} т корму на день` },
  parent: { name: 'Батьківське стадо', cost: 280e3, up: 9e3, eff: l => `${fmt(hens(l))} несучок` },
  hatch:  { name: 'Інкубатор', cost: 300e3, up: 9e3, eff: l => `${fmt(hatchCap(l))} яєць у партії` },
  h1:     { name: 'Пташник №1', cost: 420e3, up: 10e3, eff: l => `${fmt(houseCap(l))} голів` },
  h2:     { name: 'Пташник №2', cost: 420e3, up: 10e3, eff: l => `${fmt(houseCap(l))} голів` },
  h3:     { name: 'Пташник №3', cost: 650e3, up: 10e3, need: 2, eff: l => `${fmt(houseCap(l))} голів` },
  h4:     { name: 'Пташник №4', cost: 1400e3, up: 10e3, need: 5, eff: l => `${fmt(houseCap(l))} голів` },
  kill:   { name: 'Забійний комплекс', cost: 380e3, up: 14e3, eff: l => `${fmt(killRate(l))} голів на годину` },
  store:  { name: 'Склад готової продукції', cost: 300e3, up: 9e3, eff: l => `місткість ${fmt(storeBase(l))} кг` },
  vet:    { name: 'Ветеринарний центр', cost: 480e3, up: 8e3, need: 2, eff: l => `ризик хвороб −${l * 15}%` },
  fuel:   { name: 'Паливна станція', cost: 540e3, up: 5e3, need: 3, eff: l => `доставка дешевша на ${l * 15}%` },
  pump:   { name: 'Насосна станція', cost: 240e3, up: 5e3, eff: l => `ріст птиці +${(l - 1) * 5}%` },
  lab:    { name: 'Лабораторія', cost: 350e3, up: 8e3, eff: l => `дослідження швидші на ${(l - 1) * 25}%` }
};
const MAXLVL = 5;
const HOUSES = ['h1', 'h2', 'h3', 'h4'];

const capGrain = l => 300 + 250 * l;
const millRate = l => l ? .6 + .7 * l : 0;             // т/год
const hens = l => [0, 6000, 9000, 13000, 18000, 24000][l];
const hatchCap = l => [0, 12000, 17000, 23000, 30000, 38000][l];
const houseCap = l => [0, 10000, 14000, 19000, 25000, 32000][l];
const killRate = l => [0, 600, 950, 1400, 2000, 2800][l];
const storeBase = l => [0, 26000, 40000, 60000, 90000, 130000][l];

const RECIPES = {
  start:  { name: 'Старт', note: 'Менше хвороб, повільніший ріст', grow: .92, risk: .5, cost: 1500 },
  grower: { name: 'Гровер', note: 'Збалансований раціон', grow: 1, risk: 1, cost: 1100 },
  finish: { name: 'Фінішер', note: 'Швидкий ріст, вищий ризик хвороб', grow: 1.15, risk: 1.5, cost: 1900 }
};

const RESEARCH = {
  auto:   { name: 'Автоматизація', cost: 350e3, days: 2, note: 'Вмикачі автоматичної роботи для всього ланцюга' },
  agro:   { name: 'Агрономія', cost: 280e3, days: 2, note: 'Урожай з поля +30%' },
  vent:   { name: 'Мікроклімат', cost: 420e3, days: 2.5, note: 'Хвороби трапляються вдвічі рідше' },
  export: { name: 'Експортний сертифікат', cost: 700e3, days: 3, need: 3, note: 'Відкриває контракти з «Нордія Експорт»' },
  feed:   { name: 'Точна годівля', cost: 600e3, days: 3, need: 3, note: 'Витрата корму −15%' },
  gene:   { name: 'Генетика', cost: 900e3, days: 4, need: 4, note: 'Вага птиці +15%' },
  cold:   { name: 'Шокове охолодження', cost: 800e3, days: 3, need: 5, note: 'Місткість складу +50%' },
  solar:  { name: 'Сонячна енергія', cost: 1200e3, days: 4, need: 6, note: 'Утримання будівель −30%' }
};

const fmt = n => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0');
const dec = n => (Math.round(n * 10) / 10).toString().replace('.', ',');

const QUESTS = [
  { id: 'fill', name: 'Заселити порожній пташник', goal: 1, val: s => s.stats.fills, xp: 80, pay: 40e3 },
  { id: 'deal', name: 'Виконати перший контракт', goal: 1, val: s => s.stats.deals, xp: 120, pay: 60e3 },
  { id: 'harv', name: 'Зібрати врожай', goal: 1, val: s => s.stats.harvests, xp: 100, pay: 50e3 },
  { id: 'ship', name: 'Відправити птицю на забій', goal: 1, val: s => s.stats.ships, xp: 100, pay: 50e3 },
  { id: 'hat', name: 'Запустити інкубатор', goal: 1, val: s => s.stats.hatches, xp: 80, pay: 40e3 },
  { id: 'h3', name: 'Побудувати пташник №3', goal: 1, val: s => s.b.h3 ? 1 : 0, xp: 300, pay: 100e3 },
  { id: 'aut', name: 'Дослідити «Автоматизацію»', goal: 1, val: s => s.research.done.includes('auto') ? 1 : 0, xp: 300, pay: 100e3 },
  { id: 'd10', name: 'Виконати 10 контрактів', goal: 10, val: s => s.stats.deals, xp: 400, pay: 200e3 },
  { id: 'vet', name: 'Відкрити ветеринарний центр', goal: 1, val: s => s.b.vet ? 1 : 0, xp: 250, pay: 100e3 },
  { id: 'b30', name: 'Тримати 30 000 голів птиці', goal: 30000, val: s => birds(s), xp: 500, pay: 250e3 },
  { id: 'exp', name: 'Виконати контракт на експорт', goal: 1, val: s => s.stats.exports, xp: 600, pay: 300e3 },
  { id: 'h4', name: 'Побудувати пташник №4', goal: 1, val: s => s.b.h4 ? 1 : 0, xp: 600, pay: 300e3 },
  { id: 'b50', name: 'Досягти 50 000 голів птиці', goal: 50000, val: s => birds(s), xp: 900, pay: 500e3 },
  { id: 'm10', name: 'Накопичити ₴ 10 млн', goal: 10e6, val: s => s.money, xp: 1000, pay: 500e3 },
  { id: 'max', name: 'Довести будь-яку будівлю до рівня 5', goal: 5, val: s => Math.max(...Object.values(s.b)), xp: 1200, pay: 800e3 },
  { id: 'b100', name: 'Досягти 100 000 голів птиці', goal: 100000, val: s => birds(s), xp: 2500, pay: 2e6 }
];
const ACHIEVEMENTS = [
  { id: 'a1', name: 'Перший мільйон кілограмів', goal: 1e6, val: s => s.stats.kg, unit: 'кг' },
  { id: 'a2', name: 'Сто тонн за раз', goal: 1e5, val: s => s.stats.bigDeal, unit: 'кг' },
  { id: 'a3', name: 'Надійний партнер', goal: 50, val: s => s.stats.deals, unit: 'контрактів' },
  { id: 'a4', name: 'Хлібороб', goal: 10, val: s => s.stats.harvests, unit: 'жнив' },
  { id: 'a5', name: 'Айболит', goal: 10, val: s => s.stats.cures, unit: 'лікувань' },
  { id: 'a6', name: 'Квочка року', goal: 5e5, val: s => s.stats.chicks, unit: 'курчат' },
  { id: 'a7', name: 'Академік', goal: 8, val: s => s.research.done.length, unit: 'досліджень' },
  { id: 'a8', name: 'Чотири пори року', goal: 40, val: s => Math.floor(s.t / DAY), unit: 'днів' },
  { id: 'a9', name: 'Мультимільйонер', goal: 50e6, val: s => s.stats.earned, unit: '₴' }
];

function fresh() {
  const s = {
    v: 1, t: 8 + DAY * 6, money: 620e3, grain: 260, feed: 42, eggs: 9800, chicks: 9400, meat: 7200,
    xp: 0, lvl: 1,
    b: { field: 1, elev: 1, mill: 1, parent: 1, hatch: 1, h1: 1, h2: 1, h3: 0, h4: 0, kill: 1, store: 1, vet: 0, fuel: 0, pump: 1, lab: 1 },
    houses: { h1: { n: 9600, p: .86, sick: false }, h2: { n: 0, p: 0, sick: false }, h3: { n: 0, p: 0, sick: false }, h4: { n: 0, p: 0, sick: false } },
    field: { g: .93, cut: 0 }, hatch: { n: 0, p: 0 }, kill: { n: 0, kg: 0 },
    recipe: 'grower', auto: { harvest: true, hatch: true, fill: true, ship: true, grain: true },
    research: { done: [], cur: null, p: 0 },
    contracts: [], rep: { torb: 0, poly: 0, gurt: 0, nord: 0 }, cid: 1,
    price: { meat: 88, grain: 7000, egg: 3.6 }, weather: { k: 'sun', left: 14, temp: 18 },
    loan: 0, today: { inc: 0, exp: 0 }, hist: [], cats: {},
    stats: { fills: 0, deals: 0, harvests: 0, ships: 0, hatches: 0, exports: 0, kg: 0, bigDeal: 0, cures: 0, chicks: 0, earned: 0 },
    quests: [], ach: [], events: [], news: ['Мережа «Торбинка» шукає постачальників свіжої курятини'], calm: 60
  };
  for (const k of ['torb', 'poly', 'gurt']) s.contracts.push(newContract(s, k));
  Object.assign(s.contracts[0], { kg: 5000, price: 98, left: 5 * DAY });
  event(s, 'truck', 'Курчата готові', 'Заселіть пташник №2');
  return s;
}

const has = (s, r) => s.research.done.includes(r);
const birds = s => HOUSES.reduce((a, h) => a + s.houses[h].n, 0);
const season = s => Math.floor(s.t / DAY / SEASON_DAYS) % 4;
const storeCap = s => storeBase(s.b.store) * (has(s, 'cold') ? 1.5 : 1);
const weight = (s, p) => (.04 + 2.5 * Math.pow(p, 1.35)) * (has(s, 'gene') ? 1.15 : 1);
const growRate = s => RECIPES[s.recipe].grow * (1 + (s.b.pump - 1) * .05) / (5 * DAY);
const feedUse = (s, h) => h.n * 4.1 / (5 * DAY) * (.4 + 1.2 * h.p) * (has(s, 'feed') ? .85 : 1) / 1000;
const parentFeed = s => hens(s.b.parent) * .00001;
const feedNeed = s => parentFeed(s) + HOUSES.reduce((a, h) => a + feedUse(s, s.houses[h]), 0);
const eggRate = s => hens(s.b.parent) * .9 / DAY;
const upkeep = s => Object.keys(BUILD).reduce((a, k) => a + BUILD[k].up * s.b[k], 0) * (has(s, 'solar') ? .7 : 1);
const upCost = (s, id) => BUILD[id].cost * (s.b[id] ? Math.pow(1.9, s.b[id] - 1) : 1);
const upNeed = (s, id) => s.b[id] ? s.b[id] * 2 - 1 : (BUILD[id].need || 1);
const haul = (s, kg) => Math.round((6000 + kg * 1.5) * (1 - .15 * s.b.fuel));
const xpNeed = l => Math.round(250 * Math.pow(l, 1.5) / 10) * 10;
const yieldT = s => (20 + 20 * s.b.field) * 5.5 * (has(s, 'agro') ? 1.3 : 1);
const treatCost = h => Math.round(8000 + h.n * 3.5);
const spot = s => s.price.meat * .8;
const risk = (s) => clamp((1 - .15 * s.b.vet) * (has(s, 'vent') ? .5 : 1) * RECIPES[s.recipe].risk * (season(s) === 3 ? 1.5 : 1), 0, 3);

let sink = () => {};
const note = (type, data) => sink(type, data);
function event(s, k, title, text) {
  s.events.unshift({ k, title, text, t: s.t });
  s.events.length = Math.min(s.events.length, 12);
  note('event', s.events[0]);
}
function cash(s, cat, v) {
  s.money += v;
  s.cats[cat] = (s.cats[cat] || 0) + v;
  if (v > 0) { s.today.inc += v; if (cat !== 'Кредит') s.stats.earned += v; } else s.today.exp -= v;
}
function gainXp(s, n) {
  s.xp += Math.round(n);
  while (s.xp >= xpNeed(s.lvl)) {
    s.xp -= xpNeed(s.lvl); s.lvl++;
    const bonus = 30e3 * s.lvl; cash(s, 'Нагороди', bonus);
    event(s, 'star', `Рівень ${s.lvl}`, `Премія ₴ ${fmt(bonus)}`); note('level', s.lvl);
  }
}
function newContract(s, who) {
  const b = BUYERS[who];
  const base = HOUSES.reduce((a, h) => a + houseCap(s.b[h]), 0) * 1.05;
  const kg = clamp(Math.round(base * rnd(...b.size) / 500) * 500, 2000, Math.floor(storeCap(s) * .95 / 500) * 500);
  return { id: s.cid++, who, kg, price: Math.round(s.price.meat * b.mul * rnd(.97, 1.08) * (1 + Math.min(s.rep[who], 10) * .01)), left: rnd(4, 8) * DAY };
}

/* Дії гравця. Повертають текст помилки або undefined. */
const pay = (s, cat, c) => { if (s.money < c) return `Бракує ₴ ${fmt(c - s.money)}`; cash(s, cat, -c); };
const ACT = {
  build(s, id) {
    if (s.b[id] >= MAXLVL) return 'Це найвищий рівень';
    if (s.lvl < upNeed(s, id)) return `Потрібен рівень ${upNeed(s, id)}`;
    const e = pay(s, 'Будівництво', upCost(s, id)); if (e) return e;
    s.b[id]++; gainXp(s, 60 * s.b[id]); note('built', id);
    event(s, 'build', BUILD[id].name, s.b[id] === 1 ? 'Збудовано' : `Покращено до рівня ${s.b[id]}`);
  },
  harvest(s) {
    if (s.field.cut) return 'Комбайн уже працює';
    if (s.field.g < 1) return 'Урожай ще не достиг';
    s.field.cut = .001; s.field.got = 0; s.stats.harvests++;
  },
  hatch(s) {
    if (s.hatch.n) return 'Інкубатор зайнятий';
    const n = Math.floor(Math.min(s.eggs, hatchCap(s.b.hatch)));
    if (n < 1000) return 'Потрібно щонайменше 1 000 яєць';
    s.eggs -= n; s.hatch = { n, p: 0 }; s.stats.hatches++;
  },
  fill(s, id) {
    const h = s.houses[id];
    if (!s.b[id]) return 'Пташник ще не збудовано';
    if (h.n) return 'Пташник зайнятий';
    const n = Math.floor(Math.min(s.chicks, houseCap(s.b[id])));
    if (n < 1000) return 'Потрібно щонайменше 1 000 курчат';
    s.chicks -= n; s.houses[id] = { n, p: 0, sick: false }; s.stats.fills++; note('fill', id);
  },
  ship(s, id) {
    const h = s.houses[id];
    if (!h.n) return 'Пташник порожній';
    if (h.sick) return 'Спершу вилікуйте птицю';
    if (h.p < .6) return 'Птиця ще замала';
    s.kill.n += h.n; s.kill.kg += h.n * weight(s, h.p) * .73;
    s.houses[id] = { n: 0, p: 0, sick: false }; s.stats.ships++; note('ship', id);
  },
  treat(s, id) {
    const h = s.houses[id]; if (!h.sick) return 'Птиця здорова';
    const e = pay(s, 'Ветеринарія', treatCost(h)); if (e) return e;
    h.sick = false; h.safe = 48; s.stats.cures++; gainXp(s, 25);
    event(s, 'ok', 'Хворобу подолано', BUILD[id].name);
  },
  deal(s, id) {
    const i = s.contracts.findIndex(c => c.id == id), c = s.contracts[i];
    if (!c) return 'Контракт уже неактуальний';
    if (s.meat < c.kg) return `Бракує ${fmt(c.kg - s.meat)} кг продукції`;
    s.meat -= c.kg; cash(s, 'Контракти', c.kg * c.price); cash(s, 'Доставка', -haul(s, c.kg));
    s.rep[c.who]++; s.stats.deals++; s.stats.kg += c.kg; s.stats.bigDeal = Math.max(s.stats.bigDeal, c.kg);
    if (c.who === 'nord') s.stats.exports++;
    s.contracts[i] = newContract(s, c.who); gainXp(s, 20 + c.kg / 60);
    event(s, 'truck', 'Відвантаження', `${BUYERS[c.who].name}: ${fmt(c.kg)} кг`); note('deal', c);
  },
  skip(s, id) {
    const i = s.contracts.findIndex(c => c.id == id); if (i < 0) return;
    const w = s.contracts[i].who; s.rep[w] = Math.max(0, s.rep[w] - 1); s.contracts[i] = newContract(s, w);
  },
  sellMeat(s, part) {
    const kg = Math.floor(s.meat * +part); if (kg < 100) return 'На складі майже порожньо';
    s.meat -= kg; cash(s, 'Гуртовий ринок', kg * spot(s)); cash(s, 'Доставка', -haul(s, kg)); s.stats.kg += kg; gainXp(s, kg / 150); note('sell');
  },
  sellEggs(s) {
    const n = Math.floor(s.eggs / 2); if (n < 500) return 'Замало яєць на продаж';
    s.eggs -= n; cash(s, 'Продаж яєць', n * s.price.egg); note('sell');
  },
  buyGrain(s, t) {
    const n = Math.min(+t, Math.floor(capGrain(s.b.elev) - s.grain)); if (n < 1) return 'Силоси повні';
    const e = pay(s, 'Зерно', n * s.price.grain); if (e) return e;
    s.grain += n; event(s, 'ok', 'Доставка зерна', `+${fmt(n)} т`); note('grain');
  },
  sellGrain(s, t) {
    const n = Math.min(+t, Math.floor(s.grain)); if (n < 1) return 'Зерна немає';
    s.grain -= n; cash(s, 'Продаж зерна', n * s.price.grain * .85); note('sell');
  },
  buyChicks(s, n) {
    n = +n; const e = pay(s, 'Курчата', n * 24); if (e) return e; s.chicks += n; note('grain');
  },
  recipe(s, r) { s.recipe = r; },
  auto(s, k) { s.auto[k] = !s.auto[k]; },
  study(s, id) {
    const r = RESEARCH[id];
    if (s.research.cur) return 'Лабораторія вже зайнята';
    if (has(s, id)) return 'Вже досліджено';
    if (s.lvl < (r.need || 1)) return `Потрібен рівень ${r.need}`;
    const e = pay(s, 'Дослідження', r.cost); if (e) return e;
    s.research.cur = id; s.research.p = 0;
  },
  loan(s) { if (s.loan) return 'Спершу поверніть попередній кредит'; const n = 300e3 + 100e3 * s.lvl; cash(s, 'Кредит', n); s.loan = Math.round(n * 1.12); },
  repay(s) { if (!s.loan) return 'Кредиту немає'; const e = pay(s, 'Кредит', s.loan); if (e) return e; s.loan = 0; }
};
function act(s, name, arg) { const e = ACT[name](s, arg); check(s); return e; }

/* Найважливіша дія, доступна зараз на будівлі */
function hint(s, id) {
  if (HOUSES.includes(id)) {
    if (!s.b[id]) return s.lvl >= upNeed(s, id) && s.money >= upCost(s, id) ? { act: 'build', arg: id, label: 'Збудувати' } : null;
    const h = s.houses[id];
    if (h.sick) return { act: 'treat', arg: id, label: 'Лікувати', bad: true };
    if (!h.n && s.chicks >= 1000) return { act: 'fill', arg: id, label: 'Заселити' };
    if (h.p >= .95) return { act: 'ship', arg: id, label: 'На забій' };
    return null;
  }
  if (!s.b[id]) return s.lvl >= upNeed(s, id) && s.money >= upCost(s, id) ? { act: 'build', arg: id, label: 'Збудувати' } : null;
  if (id === 'field' && s.field.g >= 1 && !s.field.cut) return { act: 'harvest', label: 'Зібрати' };
  if (id === 'hatch' && !s.hatch.n && s.eggs >= 4000) return { act: 'hatch', label: 'Запустити' };
  return null;
}

function check(s) {
  for (const q of QUESTS) if (!s.quests.includes(q.id) && q.val(s) >= q.goal) {
    s.quests.push(q.id); cash(s, 'Нагороди', q.pay); gainXp(s, q.xp);
    event(s, 'ok', 'Завдання виконано', q.name); note('quest', q);
  }
  for (const a of ACHIEVEMENTS) if (!s.ach.includes(a.id) && a.val(s) >= a.goal) {
    s.ach.push(a.id); gainXp(s, 300); event(s, 'star', 'Досягнення', a.name); note('quest', a);
  }
}

const NEWS = [
  s => { s.price.meat *= 1.07; return 'Попит на курятину зростає: ринкова ціна +7%'; },
  s => { s.price.meat *= .95; return 'На ринку надлишок курятини: ціна −5%'; },
  s => { s.price.grain *= .93; return 'Рекордний урожай у регіоні: зерно дешевшає на 7%'; },
  s => { s.price.grain *= 1.08; return 'Посуха на півдні: зерно дорожчає на 8%'; },
  s => { s.price.egg *= 1.1; return 'Перед святами дорожчають яйця: +10%'; },
  () => 'Мережа «Полумисок» відкрила сотий магазин',
  () => '«Гуртоград» розширює холодильні зали',
  () => `Агрохолдинг «${HOLDING}» увійшов до десятки найкращих роботодавців`,
  () => '«Нордія Експорт» готує нові маршрути до північних портів',
  () => 'Фестиваль бульйону зібрав тисячі гостей'
];

function step(s, dt) {
  const d0 = Math.floor(s.t / DAY); s.t += dt;
  // погода
  const w = s.weather, sea = season(s);
  if ((w.left -= dt) <= 0) {
    w.k = Math.random() < .5 ? 'sun' : Math.random() < .55 ? 'cloud' : sea === 3 ? 'snow' : 'rain';
    w.left = rnd(12, 34); w.temp = Math.round([14, 25, 11, -4][sea] + rnd(-4, 4) - (w.k === 'sun' ? 0 : 3));
  }
  // поле
  const f = s.field;
  if (f.cut) {
    const p = Math.min(1, f.cut + dt / 14), add = (p - f.cut) * yieldT(s);
    const room = capGrain(s.b.elev) - s.grain, put = Math.min(room, add);
    s.grain += put; f.got += put; if (put < add) cash(s, 'Продаж зерна', (add - put) * s.price.grain * .7);
    f.cut = p;
    if (p >= 1) { f.cut = 0; f.g = 0; event(s, 'ok', 'Жнива завершено', `+${fmt(f.got)} т зерна`); gainXp(s, 60); }
  } else f.g = Math.min(1, f.g + dt / (8 * DAY) * [1.1, 1.25, .8, .12][sea] * (w.k === 'rain' ? 1.35 : 1));
  // корм
  const cap = 60 + 60 * s.b.mill, R = RECIPES[s.recipe];
  const mk = Math.max(0, Math.min(millRate(s.b.mill) * dt, s.grain, cap - s.feed));
  s.grain -= mk; s.feed += mk; if (mk > 0) cash(s, 'Добавки до корму', -mk * R.cost);
  // стадо
  const pf = parentFeed(s) * dt, fedP = s.feed >= pf; s.feed = Math.max(0, s.feed - pf);
  if (fedP) s.eggs = Math.min(s.eggs + eggRate(s) * dt, hens(s.b.parent) * 8);
  // інкубатор
  if (s.hatch.n && (s.hatch.p += dt / (2 * DAY)) >= 1) {
    const n = Math.round(s.hatch.n * .9); s.chicks += n; s.stats.chicks += n; s.hatch = { n: 0, p: 0 };
    event(s, 'egg', 'Вивід курчат', `+${fmt(n)} голів`); gainXp(s, 30);
  }
  // пташники
  s.calm -= dt; let hungry = false;
  for (const id of HOUSES) {
    const h = s.houses[id]; if (!h.n) continue;
    const need = feedUse(s, h) * dt;
    if (s.feed >= need) { s.feed -= need; h.p = Math.min(1, h.p + growRate(s) * dt * (h.sick ? .3 : 1)); }
    else { s.feed = 0; hungry = true; h.n = Math.max(0, h.n - Math.ceil(h.n * .0015 * dt)); }
    if (h.safe > 0) h.safe -= dt;
    if (h.sick) {
      h.n = Math.max(0, h.n - h.n * .008 * dt); if (h.n < 50) s.houses[id] = { n: 0, p: 0, sick: false };
      if (s.b.vet >= 4 && s.money >= treatCost(h)) ACT.treat(s, id);
    } else if (s.calm <= 0 && !(h.safe > 0) && Math.random() < dt / (14 * DAY) * risk(s)) {
      h.sick = true; s.calm = 36; event(s, 'bad', 'Спалах хвороби', BUILD[id].name); note('bad');
    }
    h.n = Math.floor(h.n);
  }
  if (hungry && !s.hungry) { event(s, 'bad', 'Корм закінчився', 'Птиця не росте'); note('bad'); }
  s.hungry = hungry;
  // забій
  if (s.kill.n > 0) {
    const kgE = s.kill.kg / s.kill.n;
    const n = Math.max(0, Math.min(s.kill.n, killRate(s.b.kill) * dt, (storeCap(s) - s.meat) / kgE));
    s.kill.n -= n; s.kill.kg -= n * kgE; s.meat += n * kgE;
    if (s.kill.n < .5) s.kill = { n: 0, kg: 0 };
    const full = n < .01 && s.kill.n > 0;
    if (full && !s.full) event(s, 'bad', 'Склад переповнений', 'Забійний комплекс зупинено');
    s.full = full;
  } else s.full = false;
  // дослідження
  const r = s.research;
  if (r.cur && (r.p += dt / DAY / RESEARCH[r.cur].days * (1 + (s.b.lab - 1) * .25)) >= 1) {
    r.done.push(r.cur); event(s, 'lab', 'Дослідження завершено', RESEARCH[r.cur].name); note('quest');
    if (r.cur === 'export') s.contracts.push(newContract(s, 'nord'));
    r.cur = null; r.p = 0; gainXp(s, 150);
  }
  // контракти
  s.contracts.forEach((c, i) => {
    if ((c.left -= dt) <= 0) {
      s.rep[c.who] = Math.max(0, s.rep[c.who] - 1);
      event(s, 'bad', 'Контракт прострочено', BUYERS[c.who].name); s.contracts[i] = newContract(s, c.who);
    }
  });
  // автоматика
  if (has(s, 'auto')) {
    const a = s.auto;
    if (a.harvest && f.g >= 1 && !f.cut) ACT.harvest(s);
    if (a.hatch && !s.hatch.n && s.eggs >= hatchCap(s.b.hatch) * .7) ACT.hatch(s);
    for (const id of HOUSES) if (s.b[id]) {
      const h = s.houses[id];
      if (a.ship && h.p >= .999 && !h.sick) ACT.ship(s, id);
      if (a.fill && !s.houses[id].n && s.chicks >= houseCap(s.b[id]) * .6) ACT.fill(s, id);
    }
    if (a.grain && s.grain < 40 && s.money > 100 * s.price.grain) ACT.buyGrain(s, 80);
  }
  cash(s, 'Утримання', -upkeep(s) * dt / DAY);
  // новий день
  if (Math.floor(s.t / DAY) > d0) {
    s.hist.push(s.today); if (s.hist.length > 14) s.hist.shift(); s.today = { inc: 0, exp: 0 };
    const p = s.price;
    p.meat = clamp(p.meat + (88 - p.meat) * .12 + rnd(-2, 2), 70, 112);
    p.grain = clamp(p.grain + (7000 - p.grain) * .1 + rnd(-150, 150), 5200, 9200);
    p.egg = clamp(p.egg + (3.6 - p.egg) * .1 + rnd(-.1, .1), 2.8, 4.8);
    if (Math.random() < .6) { s.news.unshift(pick(NEWS)(s)); s.news.length = Math.min(3, s.news.length); }
    if (Math.floor(s.t / DAY) % SEASON_DAYS === 0) event(s, 'star', SEASONS[season(s)], 'Почалася нова пора року');
  }
  check(s);
}
function advance(s, dt) { while (dt > 0) { const d = Math.min(dt, .5); step(s, d); dt -= d; } }

root.Sim = { DAY, SEASONS, HOLDING, BUYERS, BUILD, MAXLVL, HOUSES, RECIPES, RESEARCH, QUESTS, ACHIEVEMENTS,
  fresh, advance, act, hint, has, birds, season, storeCap, weight, growRate, feedNeed, eggRate, upkeep, upCost, upNeed, haul, xpNeed,
  yieldT, treatCost, spot, risk, capGrain, millRate, hens, hatchCap, houseCap, killRate, fmt, dec, clamp,
  onNote: f => { sink = f; } };
})(typeof window === 'undefined' ? module.exports : window);
