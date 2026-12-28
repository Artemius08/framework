// node test/sim.test.js — бот грає 120 днів; перевіряємо, що економіка жива й ніщо не ламається.
const assert = require('assert');
const { Sim } = require('../js/sim.js');

function play(days, log) {
  const s = Sim.fresh(), marks = {};
  Sim.act(s, 'fill', 'h2');
  for (let h = 0; h < days * 24; h++) {
    Sim.advance(s, 1);
    if (h % 3) continue;
    for (const id in Sim.BUILD) { const a = Sim.hint(s, id); if (a && a.act !== 'build') Sim.act(s, a.act, a.arg); }
    for (const c of [...s.contracts]) if (s.meat >= c.kg) Sim.act(s, 'deal', c.id);
    if (s.meat > Sim.storeCap(s) * .9) Sim.act(s, 'sellMeat', .5);
    if (s.grain < 50) Sim.act(s, 'buyGrain', 50);
    if (s.money > 300e3) {
      const r = Object.keys(Sim.RESEARCH).find(k => !Sim.has(s, k) && s.lvl >= (Sim.RESEARCH[k].need || 1));
      if (r && !s.research.cur && s.money > Sim.RESEARCH[r].cost + 200e3) Sim.act(s, 'study', r);
      const c = Object.keys(Sim.BUILD).filter(k => s.b[k] < 5 && s.lvl >= Sim.upNeed(s, k)).sort((a, b) => Sim.upCost(s, a) - Sim.upCost(s, b))[0];
      if (c && s.money > Sim.upCost(s, c) + 200e3) Sim.act(s, 'build', c);
    }
    for (const k of ['money', 'grain', 'feed', 'eggs', 'chicks', 'meat', 'xp']) assert(Number.isFinite(s[k]), k);
    for (const k of ['grain', 'feed', 'eggs', 'chicks', 'meat']) assert(s[k] >= -1e-6, `${k} < 0`);
    assert(s.meat <= Sim.storeCap(s) + 1);
    s.quests.forEach(q => marks[q] ??= Math.round(h / 24));
    if (log && h % 240 === 0) console.log(`д${h / 24} ₴${Sim.fmt(s.money)} рів${s.lvl} птиці ${Sim.birds(s)} зерно ${s.grain | 0} корм ${s.feed | 0} м'ясо ${s.meat | 0} яйця ${s.eggs | 0} курчата ${s.chicks | 0}`, Object.values(s.b).join(''));
  }
  if (log) console.log(marks);
  return s;
}
play(120, true);
for (let i = 0; i < 15; i++) {
  const s = play(60);
  assert(s.lvl >= 4, 'гравець має рости'); assert(s.stats.deals >= 10); assert(s.money > 0, 'розумний гравець не банкрутує');
}
// бездіяльність не роняє гру
const idle = Sim.fresh(); Sim.advance(idle, 24 * 60); assert(Number.isFinite(idle.money));
assert(Sim.act(Sim.fresh(), 'ship', 'h2')); assert(Sim.act(Sim.fresh(), 'build', 'h4'));
console.log('OK');
