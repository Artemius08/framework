// node test/sim.test.js — бот проходить гру з порожнього старту; перевіряємо темп і відсутність глухих кутів.
const assert = require('assert');
// сталі випадкові числа: той самий результат щоразу; інше насіння: node test/sim.test.js 7
let seed = +process.argv[2] || 1;
Math.random = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const { Sim } = require('../js/sim.js');

const ORDER = ['h2', 'store', 'kill', 'elev', 'mill', 'lab', 'field', 'hatch', 'parent', 'vet', 'h3', 'pump', 'fuel', 'h4', 'proc', 'shop', 'cafe'];
function play(days, log, noLand) {
  const s = Sim.fresh(), first = {}; let low = 1e9;
  for (let h = 0; h < days * 24; h++) {
    const had = s.money; Sim.advance(s, 1); assert(s.money >= had - 1e-6, 'гроші не можуть зменшуватися самі'); low = Math.min(low, s.money);
    if (s.choice) { const o = Sim.choiceView(s).opts, i = Math.floor(Math.random() * o.length); Sim.act(s, 'choose', o[i].cost > s.money ? o.length - 1 : i); }
    if (h % 3) continue;
    for (const id in Sim.BUILD) { const a = Sim.hint(s, id); if (a) Sim.act(s, a.act, a.arg); }
    for (const c of [...s.contracts]) if (!(c.wait > 0) && s.meat >= c.kg) Sim.act(s, 'deal', c.id);
    if (s.meat > Sim.storeCap(s) * .7) Sim.act(s, 'sellMeat', .4);
    if (s.b.hatch && !s.b.parent && !s.hatch.n && s.eggs < 500) Sim.act(s, 'buyEggs', 5000);
    if (!noLand && !s.land && s.lvl >= Sim.LAND.need && s.money > Sim.LAND.cost) { assert(!Sim.act(s, 'land')); first.land = Math.floor(h / 24); }
    const spare = s.money;
    const r = Object.keys(Sim.RESEARCH).find(k => !Sim.has(s, k) && s.lvl >= (Sim.RESEARCH[k].need || 1));
    if (s.b.lab && r && !s.research.cur && spare > Sim.RESEARCH[r].cost) Sim.act(s, 'study', r);
    // спершу ланцюг у порядку завдань (копить на наступну ланку), потім найдешевші покращення
    const next = ORDER.find(k => !s.b[k]);
    const c = next && !Sim.lock(s, next) ? next : Object.keys(Sim.BUILD).filter(k => s.b[k] && s.b[k] < 5 && !Sim.lock(s, k)).sort((a, b) => Sim.upCost(s, a) - Sim.upCost(s, b))[0];
    if (c && spare > Sim.upCost(s, c)) Sim.act(s, 'build', c);
    for (const k of ['money', 'grain', 'feed', 'eggs', 'chicks', 'meat', 'xp']) assert(Number.isFinite(s[k]), k);
    for (const k of ['grain', 'feed', 'eggs', 'chicks', 'meat']) assert(s[k] >= -1e-6, `${k} < 0`);
    assert(s.meat <= Sim.storeCap(s) + 1); assert(s.goods.kg >= -1e-6 && s.goods.kg <= Sim.procCap(s.b.proc) + 1);
    for (const k in s.b) if (s.b[k]) first[k] ??= Math.floor(h / 24);
    if (log && h % (24 * 20) === 0) console.log(`д${h / 24} ₴${Sim.fmt(s.money)} рів${s.lvl} птиці ${Sim.birds(s) | 0} контрактів ${s.stats.deals}`, Object.values(s.b).join(''));
  }
  if (log) { console.log('збудовано на день', first); console.log(Object.entries(s.cats).map(([k, v]) => `${k} ${Math.round(v / 1e3)}к`).join(', ')); }
  return { s, first, low };
}
const long = play(320, true); assert(Object.values(long.s.b).reduce((a, b) => a + b) > 55, 'за 320 днів розвиток майже завершено');
const lows = [];
for (let i = 0; i < 12; i++) {
  const { s, first, low } = play(70); lows.push(Math.round(low / 1e3) + '/д' + first.h2 + '/' + first.kill);
  assert(s.lvl >= 4, 'за 70 днів гравець має дійти щонайменше до рівня 4, а не ' + s.lvl); assert(first.store >= 2, 'склад не з першого дня'); assert(first.kill < 90); assert(low >= 0, 'рахунок не йде в мінус');
}
console.log('найнижчий баланс, тис. ₴:', lows.join(' '));
// перша партія прибуткова за будь-яких цін, але прибуток скромний
{
  const ps = [];
  for (let i = 0; i < 300; i++) { const s = Sim.fresh(), m = s.money; s.auto.ship = false; Sim.act(s, 'fill', 'h1'); let d = 0; while (s.houses.h1.p < .97 && d++ < 300) Sim.advance(s, 1); Sim.act(s, 'live', 'h1'); ps.push(s.money - m - 60e3 - (s.cats['Події'] || 0) - (s.quests.includes('care') ? 10e3 : 0)); }
  ps.sort((a, b) => a - b); console.log('перша партія, прибуток ₴: найгірший', Sim.fmt(ps[0]), 'типовий', Sim.fmt(ps[150]), 'найкращий', Sim.fmt(ps[299]));
  assert(ps[0] > 0 && ps[150] > 40e3 && ps[299] < 450e3);
}
// гравець лише заселив перший пташник: рахунок росте сам і ніколи не зменшується
for (let i = 0; i < 20; i++) { const s = Sim.fresh(); Sim.act(s, 'fill', 'h1'); let m = s.money; for (let h = 0; h < 24 * 60; h++) { Sim.advance(s, .5); Sim.advance(s, .5); assert(s.money >= m - 1e-6, 'самі гроші не йдуть'); m = s.money; } assert(m > 900e3, 'пасивний дохід ' + m); }
// навіть без заселення грошей не меншає
{ const s = Sim.fresh(); Sim.advance(s, 24 * 120); assert(s.money >= 300e3); }
// відсутність: дохід є, хвороб і подій немає, рівень ферми впливає
{ const s = Sim.fresh(); Sim.act(s, 'fill', 'h1'); const a = Sim.away(s, 720), c = JSON.parse(JSON.stringify(long.s)), t0 = Date.now(), b = Sim.away(c, 24 * 90); console.log('за 8 год відсутності:', Sim.fmt(a.sum), 'розвинена за 24 год:', Sim.fmt(b.sum), 'обрахунок мс', Date.now() - t0); assert(a.sum > 100e3 && b.sum > a.sum && !s.choice && !s.houses.h1.sick); }
// старе збереження з боргом
{ const s = Sim.fresh(); s.eco = 1; s.money = -178e3; s.loan = 2e5; Sim.adopt(s); assert(s.money === 150e3 && !s.loan); s.money = 5; Sim.adopt(s); assert(s.money === 5); }
// розвиток і нова ферма
{ const s = Sim.fresh(); s.money = 1e9; const b = Sim.boost(s); assert(!Sim.act(s, 'perk', 'brand') && Sim.boost(s) > b && Sim.perkCost(s, 'brand') > 120e3); assert(Sim.act(s, 'rebirth')); s.stats.earned = 12e7; assert(!Sim.act(s, 'rebirth')); assert(s.stars === 2 && s.b.h1 === 1 && !s.b.h2 && !s.perks.brand && Sim.boost(s) === 1.5); Sim.act(s, 'fill', 'h1'); Sim.advance(s, 200); }
// кредит повертається з виручки
{ const s = Sim.fresh(); Sim.act(s, 'loan'); const l = s.loan; Sim.act(s, 'fill', 'h1'); Sim.away(s, 2000); assert(l > 0 && s.loan === 0); }
assert(Sim.act(Sim.fresh(), 'build', 'h4')); assert(Sim.act(Sim.fresh(), 'build', 'kill'));
// хвора птиця без грошей одужує сама
{ const s = Sim.fresh(); Sim.act(s, 'fill', 'h1'); s.houses.h1.sick = true; s.money = 0; assert(Sim.act(s, 'treat', 'h1')); Sim.advance(s, 60); assert(!s.houses.h1.sick); }
// кожна подія: обидва варіанти працюють, безкоштовний завжди останній, без відповіді настає сам
for (const id in Sim.EVENTS) for (const pick of [0, 1, 'wait']) {
  const s = long.s, c = JSON.parse(JSON.stringify(s)); c.t = 24 * (id === 'heat' ? 15 : id === 'frost' ? 35 : 25) + 8; c.money = 5e7; c.feed = 0; c.price.grain = 7500; c.meat = 20000; c.contracts = c.contracts.filter(x => !x.rush); c.mods = [];
  for (const h of Sim.HOUSES) c.houses[h] = { n: 9000, p: .8, sick: false, rest: 0 };
  assert(Sim.EVENTS[id].when(c), id + ' не настає'); c.choice = { id, d: Sim.EVENTS[id].make(c), left: 24 }; const v = Sim.choiceView(c);
  assert(v.opts.length === 2 && !v.opts[1].cost && v.text && !/NaN|undefined/.test(JSON.stringify(v)), id);
  if (pick === 'wait') Sim.advance(c, 25); else assert(!Sim.act(c, 'choose', pick)); assert(c.choice === null || c.choice.id !== id, id); assert(Number.isFinite(c.money) && Sim.growRate(c) > 0, id); Sim.advance(c, 24 * 6);
}
// збереження без нових полів має відкриватися: їх додає load() в ui.js
console.log('OK');
// друга ділянка: відкривається за рівнем, цех не забирає м'ясо контрактів, каса дає більше за гурт
{
  const s = Sim.fresh(); s.money = 1e9; assert(Sim.act(s, 'land')); s.lvl = 12; for (const k in s.b) if (!Sim.BUILD[k].land) s.b[k] = 3; assert(Sim.act(s, 'build', 'proc')); assert(!Sim.act(s, 'land') && Sim.act(s, 'land')); assert(Sim.act(s, 'build', 'shop')); s.auto.first = true; for (const k of ['proc', 'shop', 'cafe']) assert(!Sim.act(s, 'build', k), k);
  s.contracts = [{ id: 1, who: 'torb', kg: 5000, price: 90, left: 99, wait: 0 }]; s.auto.trade = s.auto.fill = false; s.meat = 5000; Sim.advance(s, 5); assert(s.goods.kg === 0 && s.meat === 5000);
  s.auto.first = false; for (const p in Sim.GOODS) { Sim.act(s, 'product', p); s.meat = 9000; Sim.advance(s, 10); } assert(s.goods.kg > 0 && s.goods.mul > 1.6 && s.goods.mul < 2.4 && s.tills.shop.sum > 0);
  s.goods.kg = 9000; Sim.advance(s, 31); assert(Sim.hint(s, 'cafe').act === 'till'); const m = s.money, t = s.tills.cafe.sum; assert(!Sim.act(s, 'till', 'cafe') && Math.abs(s.money - m - t * 1.1 * .9) < t * .7 && s.money > m); assert(Sim.act(s, 'till', 'cafe') && Sim.act(s, 'till', 'h1')); assert(!Sim.act(s, 'sellGoods', 1));
}
// той самий бот без другої ділянки заробляє менше
{ const a = play(200), b = play(200, false, true); console.log('за 200 днів із ділянкою:', Sim.fmt(a.s.stats.earned), 'без неї:', Sim.fmt(b.s.stats.earned), a.first); }
// код перенесення: справжнє збереження проходить, зіпсоване й підроблене ні
{
  const j = JSON.stringify(long.s), ok = Sim.vet(JSON.parse(j)); assert(ok && JSON.stringify(ok) === JSON.stringify(Sim.merge(JSON.parse(j)))); assert(Sim.vet(JSON.parse(JSON.stringify(Sim.fresh()))));
  const old = JSON.parse(JSON.stringify(Sim.fresh())); for (const k of ['land', 'goods', 'tills', 'product', 'gold', 'login', 'day']) delete old[k]; for (const k of ['proc', 'shop', 'cafe']) delete old.b[k]; const up = Sim.vet(old); assert(up && up.b.proc === 0 && up.tills.shop.h === 0 && up.gold === 10);
  const bad = f => { const s = JSON.parse(j); f(s); assert(Sim.vet(s) === null, f.toString()); };
  for (const f of [s => s.events[0].title = '<img src=x onerror=alert(1)>', s => s.news[0] = '<b>', s => s.money = '5', s => s.money = null, s => s.b.h1 = 9, s => s.b.zzz = 1, s => s.b.h1 = '<i>', s => s.contracts.push({ who: 'x' }), s => s.product = 'x', s => s.product = 'constructor', s => s.weather.temp = '<b>', s => s.cats['<b>'] = 1, s => s.mods.push({ k: 'grow', f: 1, until: 1e9, name: '<b>' }), s => s.lvl = 1e9, s => s.houses = 5, s => s.v = 3, s => s.quests.push('constructor'), s => s.day = { key: 'a', list: [] }, s => s.login = 1]) bad(f);
  for (const x of [null, 5, 'a', [], {}, { v: 2, b: 7 }]) assert(!x || x.v !== 2 || typeof x.b === 'number' ? Sim.vet(x) === null : true);
}
// подарунки й завдання дня: один раз на добу, виконане не згорає, контракти не запам'ятовують прискорення
{
  const s = Sim.fresh(); assert(Sim.act(s, 'gift')); assert(Sim.today(s, 'a')); assert(!Sim.today(s, 'a')); const m = s.money; assert(!Sim.act(s, 'gift') && s.money > m); assert(Sim.act(s, 'gift')); Sim.today(s, 'b'); const g = s.gold; assert(!Sim.act(s, 'gift') && s.gold === g + 4);
  assert(s.day.list.length === 3 && new Set(s.day.list.map(q => q.id)).size === 3); assert(Sim.act(s, 'chest')); for (const q of s.day.list) { assert(Sim.act(s, 'task', q.id)); q.from -= q.n; assert(!Sim.act(s, 'task', q.id)); assert(Sim.act(s, 'task', q.id)); } assert(!Sim.act(s, 'chest') && Sim.act(s, 'chest'));
  Sim.today(s, 'c'); const q = s.day.list[0], g2 = s.gold; q.from -= q.n; Sim.today(s, 'd'); assert(s.gold === g2 + q.gold);
  s.gold = 30; Sim.act(s, 'fill', 'h1'); const r = Sim.growRate(s), b = Sim.boost(s); assert(!Sim.act(s, 'boost', 'turbo') && Sim.growRate(s) === r * 2); assert(!Sim.act(s, 'boost', 'sale') && Sim.boost(s) === b * 1.5); const d = s.houses.h1.debt; assert(!Sim.act(s, 'boost', 'ripe') && s.houses.h1.p === 1 && s.houses.h1.debt > d && s.gold === 0); assert(Sim.act(s, 'boost', 'sale'));
  Sim.advance(s, 24 * 4); assert(Sim.boost(s) === b);
  s.stats.earned = 12e7; s.gold = 7; Sim.act(s, 'rebirth'); assert(s.gold === 27 && s.login.n === 2 && s.day.list.every(q => Sim.taskVal(s, q) >= 0)); for (const k of ['ups', 'own']) assert(s.stats[k] === 0);
}
console.log('подарунки й прискорення OK');
