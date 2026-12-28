(function () {
'use strict';
const { BUILD, BUYERS, HOUSES, RECIPES, RESEARCH, QUESTS, ACHIEVEMENTS, SEASONS, MAXLVL, DAY, fmt, dec } = Sim;
const $ = id => document.getElementById(id), KEY = 'chubatka-save-1', HPS = .6; // ігрових годин за секунду на швидкості 1×
const phone = matchMedia('(max-width: 900px)');
let S, speed = 1, open = null, sound = true, showLabels = true, down = false;

/* ---------- Іконки ---------- */
const ic = (d, c = '') => `<svg class="i ${c}" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const P = {
  map: '<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14"/>', prod: '<path d="M3 21V11l5 3v-3l5 3V4h3v10h5v7zM7 17h2M12 17h2M17 17h1"/>', house: '<path d="M3 11l9-7 9 7M5 10v10h14V10M10 20v-6h4v6"/>',
  egg: '<path d="M12 3c4 0 7 6 7 10.5a7 7 0 0 1-14 0C5 9 8 3 12 3z"/>', feed: '<path d="M12 21V8M12 12c-4 0-6-2-6-5 4 0 6 2 6 5zM12 12c4 0 6-2 6-5-4 0-6 2-6 5zM12 18c-4 0-6-2-6-5 4 0 6 2 6 5zM12 18c4 0 6-2 6-5-4 0-6 2-6 5zM12 7c-2-2-2-3 0-5 2 2 2 3 0 5z"/>',
  box: '<path d="M12 3l8 4v10l-8 4-8-4V7zM4 7l8 4 8-4M12 11v10M8 5l8 4"/>', doc: '<path d="M6 3h9l4 4v14H6zM15 3v4h4M9 12h7M9 16h7"/>', lab: '<path d="M9 3h6M10 3v6l-5 9c-1 2 0 3 2 3h10c2 0 3-1 2-3l-5-9V3M8 14h8"/>', fin: '<path d="M4 20v-5M9 20v-9M14 20V9M19 20V4"/>',
  cup: '<path d="M7 4h10v6a5 5 0 0 1-10 0zM7 6H3c0 4 2 5 4 5M17 6h4c0 4-2 5-4 5M12 15v4M8 20h8"/>', gear: '<circle cx="12" cy="12" r="3.5"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4M5 5l2.8 2.8M16.2 16.2L19 19M19 5l-2.8 2.8M7.8 16.2L5 19"/>', pause: '<path d="M8 5v14M16 5v14"/>'
};
const pic = d => `<svg viewBox="0 0 32 32" aria-hidden="true">${d}</svg>`;
const RI = {
  money: pic('<rect x="3" y="9" width="24" height="14" rx="2" fill="#2f9e5b"/><rect x="6" y="6" width="24" height="14" rx="2" fill="#55cd84"/><circle cx="18" cy="13" r="4" fill="#d9f7e4"/>'),
  grain: pic('<g fill="#f0b63f"><ellipse cx="16" cy="6" rx="3" ry="5"/><ellipse cx="10" cy="13" rx="3" ry="5" transform="rotate(-30 10 13)"/><ellipse cx="22" cy="13" rx="3" ry="5" transform="rotate(30 22 13)"/><ellipse cx="10" cy="21" rx="3" ry="5" transform="rotate(-30 10 21)"/><ellipse cx="22" cy="21" rx="3" ry="5" transform="rotate(30 22 21)"/></g><path d="M16 10v20" stroke="#c98a1c" stroke-width="2"/>'),
  feed: pic('<path d="M3 25c3-9 8-15 13-15s10 6 13 15z" fill="#c99455"/><path d="M8 25c2-6 5-10 8-10s4 4 4 10z" fill="#e3b87c"/>'), egg: pic('<path d="M16 3c6 0 10 9 10 15a10 10 0 0 1-20 0C6 12 10 3 16 3z" fill="#f6e3cb"/><path d="M10 18c0-5 2-9 5-11" stroke="#fff" stroke-width="2.5" fill="none" stroke-linecap="round"/>'),
  bird: pic('<path d="M4 12c4 4 8 4 11 3 2-5 3-9 7-9s5 3 5 6c0 9-4 14-12 14S4 20 4 12z" fill="#fff"/><path d="M20 6c0-4 5-4 6 0" fill="#e23b2e"/><path d="M27 10l4 2-4 2z" fill="#f5a623"/><circle cx="23.5" cy="10" r="1.3" fill="#14222e"/><path d="M13 26v4M18 26v4" stroke="#f5a623" stroke-width="2"/>'),
  meat: pic('<path d="M5 17C4 9 11 4 18 5s11 7 9 13-9 9-14 8-7-4-8-9z" fill="#e0685f"/><path d="M8 17c0-6 5-9 10-8s7 5 6 9-6 6-10 5-6-3-6-6z" fill="#f29a90"/><circle cx="19" cy="14" r="2.5" fill="#fff"/>')
};
const WX = { sun: '<circle cx="16" cy="16" r="6.5" fill="#ffd23f"/><path d="M16 3v4M16 25v4M3 16h4M25 16h4M7 7l3 3M22 22l3 3M25 7l-3 3M10 22l-3 3" stroke="#ffd23f" stroke-width="2.5" stroke-linecap="round"/>', moon: '<path d="M21 4a12 12 0 1 0 7 17A11 11 0 0 1 21 4z" fill="#cfdcff"/>', cloud: '<path d="M8 24a6 6 0 0 1 0-12 8 8 0 0 1 15 1 5.5 5.5 0 0 1 1 11z" fill="#c8dbe8"/>' };
WX.rain = WX.cloud + '<path d="M10 26l-1 4M16 26l-1 4M22 26l-1 4" stroke="#48aef7" stroke-width="2" stroke-linecap="round"/>'; WX.snow = WX.cloud + '<g fill="#fff"><circle cx="10" cy="28" r="1.5"/><circle cx="16" cy="29" r="1.5"/><circle cx="22" cy="28" r="1.5"/></g>';
const WNAME = { sun: 'Ясно', cloud: 'Хмарно', rain: 'Дощ', snow: 'Сніг' };
const dot = (c, d) => pic(`<circle cx="16" cy="16" r="15" fill="${c}"/><g fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${d}</g>`);
const EV = { bad: dot('#e8483b', '<path d="M16 8v9M16 23v.1"/>'), ok: dot('#23a55f', '<path d="M9 16l5 5 9-10"/>'), truck: dot('#d98a10', '<path d="M6 11h11v9H6zM17 14h5l3 3v3h-8"/>'), lab: dot('#7a63d8', '<path d="M13 8h6M14 8v6l-4 9h12l-4-9V8"/>'), star: dot('#c79a10', '<path d="M16 8l2.5 5.5 6 .5-4.5 4 1.5 6-5.5-3-5.5 3 1.5-6-4.5-4 6-.5z"/>'), egg: dot('#c98a4a', '<path d="M16 8c4 0 6 5 6 9a6 6 0 0 1-12 0c0-4 2-9 6-9z"/>'), build: dot('#2d84c9', '<path d="M9 23V13l7-5 7 5v10z"/>') };
const EM = { torb: '<path d="M6 8h12l1 12H5zM9 10V7a3 3 0 0 1 6 0v3"/>', poly: '<path d="M3 11h18a9 9 0 0 1-18 0zM8 20h8M9 7c0-2 2-2 2-4M14 7c0-2 2-2 2-4"/>', gurt: '<path d="M3 20V9l9-5 9 5v11M7 20v-7h10v7M7 16h10"/>', nord: '<path d="M12 3v18M3 12h18M6 6l12 12M18 6L6 18"/>' };
const emb = w => `<span class="em" style="background:${BUYERS[w].color}">${ic(EM[w])}</span>`;

/* ---------- Звук: короткі синтезовані тони ---------- */
let ac; function beep(...n) { if (!sound) return; try { ac ??= new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); n.forEach((f, i) => { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + i * .08; o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(.09, t); g.gain.exponentialRampToValueAtTime(.001, t + .18); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + .2); }); } catch (e) { /* без звуку теж можна грати */ } }
function toast(t, c = '') { const d = document.createElement('div'); d.textContent = t; d.className = c; $('toasts').append(d); while ($('toasts').children.length > 3) $('toasts').firstChild.remove(); setTimeout(() => d.remove(), 2800); }

const set = (el, h) => { if (el._h !== h) { const k = el.contains(document.activeElement) && document.activeElement.dataset.k; el._h = h; el.innerHTML = h; if (k) el.querySelector(`[data-k="${CSS.escape(k)}"]`)?.focus({ preventScroll: true }); } };
const btn = (act, arg, label, o = {}) => `<button class="${o.alt ? 'alt' : 'go'}${o.off ? ' off' : ''}${o.bad ? ' bad' : ''} ${o.c || ''}" data-act="${act}" data-arg="${arg ?? ''}" data-k="${act}-${arg ?? ''}">${label}</button>`;
const bar = (v, c = '') => `<div class="bar ${c}"><i style="width:${Math.round(Sim.clamp(v, 0, 1) * 1000) / 10}%"></i></div>`;
const kv = (a, b, c = '') => `<div class="kv"><span>${a}</span><b class="${c}">${b}</b></div>`;
const left = h => h >= DAY ? `${dec(h / DAY)} дн` : `${Math.ceil(h)} год`;
const signed = n => (n < 0 ? '−' : '+') + fmt(Math.abs(n));
const short = n => Math.abs(n) >= 1e6 ? (n / 1e6).toFixed(2).replace('.', ',') + ' млн' : fmt(n);

/* ---------- Картка будівлі ---------- */
const DETAIL = {
  field: () => { const f = S.field; return kv('Стан', f.cut ? `Жнива, ${Math.round(f.cut * 100)}%` : f.g >= 1 ? 'Урожай достиг' : `Росте, ${Math.round(f.g * 100)}%`) + bar(f.cut || f.g, 'gold') + kv('Очікуваний урожай', `${fmt(Sim.yieldT(S))} т`) + (Sim.season(S) === 3 ? '<p>Узимку посіви майже не ростуть.</p>' : '') + (f.cut ? '' : `<div class="row">${btn('harvest', '', 'Зібрати врожай', { off: f.g < 1 })}</div>`); },
  elev: () => kv('Зерно', `${fmt(S.grain)} / ${fmt(Sim.capGrain(S.b.elev))} т`) + bar(S.grain / Sim.capGrain(S.b.elev), 'gold') + kv('Ринкова ціна', `₴ ${fmt(S.price.grain)} за т`) + `<div class="row">${btn('buyGrain', 50, `Купити 50 т`)}${btn('buyGrain', 200, 'Купити 200 т')}${btn('sellGrain', 50, 'Продати 50 т', { alt: 1 })}</div>`,
  mill: () => kv('Корм на складі', `${dec(S.feed)} / ${60 + 60 * S.b.mill} т`) + bar(S.feed / (60 + 60 * S.b.mill)) + kv('Споживання', `${dec(Sim.feedNeed(S) * DAY)} т на день`) + `<div class="seg">${Object.entries(RECIPES).map(([k, r]) => `<button class="${S.recipe === k ? 'on' : ''}" data-act="recipe" data-arg="${k}" data-k="rc-${k}">${r.name}</button>`).join('')}</div><p>${RECIPES[S.recipe].note}. Добавки: ₴ ${fmt(RECIPES[S.recipe].cost)} за т.</p>`,
  parent: () => kv('Яйця на складі', fmt(S.eggs)) + kv('Несучість', `+${fmt(Sim.eggRate(S))} за год`) + kv('Ціна яйця', `₴ ${dec(S.price.egg)}`) + `<div class="row">${btn('sellEggs', '', 'Продати половину яєць', { alt: 1, off: S.eggs < 1000 })}</div>`,
  hatch: () => { const h = S.hatch; return (h.n ? kv('Інкубація', `${fmt(h.n)} яєць`) + bar(h.p) + kv('До виводу', left((1 - h.p) * 48)) : kv('Стан', 'Вільний')) + kv('Яйця', fmt(S.eggs)) + kv('Курчата, готові до заселення', fmt(S.chicks)) + `<div class="row">${h.n ? '' : btn('hatch', '', 'Запустити партію', { off: S.eggs < 1000 })}${btn('buyChicks', 5000, 'Купити 5 000 курчат за ₴ 120 000', { alt: 1, off: S.money < 120e3 })}</div>`; },
  house: id => { const h = S.houses[id], w = Sim.weight(S, h.p); return h.n ? kv('Поголів’я', `${fmt(h.n)} / ${fmt(Sim.houseCap(S.b[id]))}`) + kv('Середня вага', `${w.toFixed(2).replace('.', ',')} кг`) + bar(h.p, h.sick ? 'bad' : h.p >= .95 ? '' : 'blue') + kv(h.sick ? 'Стан' : h.p < 1 ? 'До повної ваги' : 'Стан', h.sick ? 'Хвороба: птиця гине' : S.hungry ? 'Немає корму' : h.p < 1 ? left((1 - h.p) / Sim.growRate(S)) : 'Час на забій', h.sick || S.hungry ? 'neg' : '') + kv('Вихід продукції', `${fmt(h.n * w * .73)} кг`) + `<div class="row">${h.sick ? btn('treat', id, `Лікувати за ₴ ${fmt(Sim.treatCost(h))}`, { bad: 1 }) : btn('ship', id, 'Відправити на забій', { off: h.p < .6 })}</div>` : kv('Стан', 'Порожній') + kv('Готові курчата', fmt(S.chicks)) + `<div class="row">${btn('fill', id, `Заселити ${fmt(Math.min(S.chicks, Sim.houseCap(S.b[id])))}`, { off: S.chicks < 1000 })}</div>`; },
  kill: () => kv('У черзі', S.kill.n ? `${fmt(S.kill.n)} голів` : 'Порожньо') + kv('Стан', S.full ? 'Зупинено: склад повний' : S.kill.n ? `Працює, ще ${left(S.kill.n / Sim.killRate(S.b.kill))}` : 'Чекає на птицю', S.full ? 'neg' : ''),
  store: () => kv('Продукція', `${fmt(S.meat)} / ${fmt(Sim.storeCap(S))} кг`) + bar(S.meat / Sim.storeCap(S)) + kv('Гуртова ціна', `₴ ${dec(Sim.spot(S))} за кг`) + `<div class="row">${btn('sellMeat', .5, 'Продати половину гуртом', { alt: 1, off: S.meat < 200 })}${btn('sellMeat', 1, 'Продати все', { alt: 1, off: S.meat < 100 })}</div><p>За контрактами платять більше, ніж на гуртовому ринку.</p>`,
  vet: () => kv('Поточний ризик хвороб', ['Низький', 'Помірний', 'Високий'][Sim.risk(S) < .6 ? 0 : Sim.risk(S) < 1.2 ? 1 : 2]) + '<p>З рівня 4 центр лікує птицю сам.</p>',
  fuel: () => kv('Доставка 10 т продукції', `₴ ${fmt(Sim.haul(S, 1e4))}`), pump: () => '<p>Чиста вода пришвидшує ріст птиці в усіх пташниках.</p>',
  lab: () => kv('Зараз', S.research.cur ? RESEARCH[S.research.cur].name : 'Вільна') + (S.research.cur ? bar(S.research.p, 'blue') : '') + `<div class="row"><button class="alt" data-open="lab">Відкрити дослідження</button></div>`
};
function upBtn(id) {
  const l = S.b[id]; if (l >= MAXLVL) return '<p>Найвищий рівень.</p>';
  const c = Sim.upCost(S, id), need = Sim.upNeed(S, id), lock = S.lvl < need;
  return btn('build', id, `<div>${l ? `Покращити до рівня ${l + 1}` : 'Збудувати'}<span>${lock ? `Потрібен рівень гравця ${need}` : 'Далі: ' + BUILD[id].eff(l + 1)}</span></div><b>₴ ${short(c)}</b>`, { off: lock || S.money < c, c: 'up' });
}
function card(id) {
  const l = S.b[id], b = BUILD[id];
  return `<div class="c"><h3>${b.name}<span class="pips" aria-label="Рівень ${l} з 5">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= l ? 'on' : ''}"></i>`).join('')}</span></h3><p>${l ? 'Зараз: ' + b.eff(l) : 'Вільна ділянка під будівництво'}</p>${l ? DETAIL[HOUSES.includes(id) ? 'house' : id](id) : ''}${upBtn(id)}</div>`;
}
const autoBox = (k, t) => Sim.has(S, 'auto') ? `<button class="tg ${S.auto[k] ? 'on' : ''}" role="switch" aria-checked="${S.auto[k]}" data-act="auto" data-arg="${k}" data-k="au-${k}"><span>${t}</span><i></i></button>` : '';

const dealRow = c => { const ok = S.meat >= c.kg; return `<div class="d">${emb(c.who)}<b>${BUYERS[c.who].name}</b><small>${fmt(c.kg)} кг по ₴ ${c.price}, ще ${left(c.left)}</small>${btn('deal', c.id, 'Виконати', { off: !ok })}</div>`; };
const PANELS = {
  prod: ['Виробництво', () => {
    const cap = Sim.capGrain(S.b.elev), F = [['field', 'Поле', S.field.cut ? 'жнива' : `${Math.round(S.field.g * 100)}%`, S.field.cut || S.field.g], ['elev', 'Зерно', `${fmt(S.grain)} т`, S.grain / cap], ['mill', 'Корм', `${dec(Sim.millRate(S.b.mill) * DAY)} т/день, треба ${dec(Sim.feedNeed(S) * DAY)}`, S.feed / (60 + 60 * S.b.mill)], ['parent', 'Яйця', `+${fmt(Sim.eggRate(S) * DAY)} на день`, S.eggs / (Sim.hens(S.b.parent) * 8)], ['hatch', 'Інкубатор', S.hatch.n ? `${fmt(S.hatch.n)} яєць` : 'вільний', S.hatch.p], ...HOUSES.filter(h => S.b[h]).map(h => [h, BUILD[h].name, S.houses[h].n ? `${fmt(S.houses[h].n)} голів` : 'порожній', S.houses[h].p]), ['kill', 'Забійний комплекс', S.kill.n ? `${fmt(S.kill.n)} у черзі` : 'чекає', S.kill.n / 20000], ['store', 'Склад', `${fmt(S.meat)} кг`, S.meat / Sim.storeCap(S)]];
    return `<div class="c">${F.map(([id, n, v, p]) => `<button class="flow" data-b="${id}" data-k="fl-${id}"><b>${n}</b><span>${v}</span>${bar(p, id === 'field' || id === 'elev' ? 'gold' : HOUSES.includes(id) ? 'blue' : '')}</button>`).join('')}</div><div class="c"><h3>Автоматизація</h3>${Sim.has(S, 'auto') ? autoBox('harvest', 'Збирати врожай') + autoBox('hatch', 'Запускати інкубатор') + autoBox('fill', 'Заселяти пташники') + autoBox('ship', 'Відправляти птицю на забій') + autoBox('grain', 'Докуповувати зерно') : '<p>Дослідіть «Автоматизацію» в лабораторії, щоб ланцюг працював сам.</p>'}</div>${card('field')}${card('pump')}${card('kill')}`;
  }],
  house: ['Пташники', () => HOUSES.map(card).join('') + card('vet')], hatch: ['Інкубатор', () => card('hatch') + card('parent')], feed: ['Комбікорм', () => card('mill') + card('elev') + card('field')], store: ['Склад', () => card('store') + card('kill') + card('fuel')],
  deals: ['Контракти', () => `<div class="c">${kv('На складі', `${fmt(S.meat)} кг`)}</div>` + S.contracts.map(c => `<div class="c">${dealRow(c)}${kv('Виручка', '₴ ' + fmt(c.kg * c.price))}${kv('Доставка', '−₴ ' + fmt(Sim.haul(S, c.kg)))}${kv('Довіра партнера', `${Math.min(S.rep[c.who], 10)} з 10`)}${bar(S.rep[c.who] / 10, 'gold')}<div class="row">${btn('skip', c.id, 'Відмовитися (−1 довіра)', { alt: 1 })}</div></div>`).join('') + (Sim.has(S, 'export') ? '' : '<div class="c"><h3>Експорт</h3><p>Отримайте експортний сертифікат у лабораторії, щоб торгувати з «Нордія Експорт».</p></div>')],
  lab: ['Дослідження', () => Object.entries(RESEARCH).map(([id, r]) => { const done = Sim.has(S, id), cur = S.research.cur === id, lock = S.lvl < (r.need || 1); return `<div class="c"><h3>${r.name}${done ? '<span class="pos">Готово</span>' : ''}</h3><p>${r.note}</p>${cur ? bar(S.research.p, 'blue') + kv('Залишилось', left((1 - S.research.p) * r.days * DAY / (1 + (S.b.lab - 1) * .25))) : done ? '' : btn('study', id, `<div>Дослідити<span>${lock ? `Потрібен рівень гравця ${r.need}` : left(r.days * DAY / (1 + (S.b.lab - 1) * .25))}</span></div><b>₴ ${short(r.cost)}</b>`, { off: lock || S.research.cur || S.money < r.cost, c: 'up' })}</div>`; }).join('') + card('lab')],
  fin: ['Фінанси', () => {
    const h = [...S.hist, S.today], m = Math.max(1, ...h.flatMap(d => [d.inc, d.exp])), cats = Object.entries(S.cats).sort((a, b) => b[1] - a[1]);
    return `<div class="c">${kv('На рахунку', '₴ ' + fmt(S.money), S.money < 0 ? 'neg' : '')}${kv('Сьогодні', '₴ ' + signed(S.today.inc - S.today.exp), S.today.inc < S.today.exp ? 'neg' : 'pos')}${kv('Утримання', `₴ ${fmt(Sim.upkeep(S))} на день`)}<div class="cols" role="img" aria-label="Доходи й витрати за останні дні">${h.map(d => `<div><i style="height:${d.inc / m * 100}%"></i><i style="height:${d.exp / m * 100}%"></i></div>`).join('')}</div><div class="key"><span><i></i>Доходи</span><span><i></i>Витрати</span><span style="margin-left:auto">по днях, останній сьогодні</span></div></div>
    <div class="c"><h3>Кредит</h3>${S.loan ? kv('До повернення', '₴ ' + fmt(S.loan)) + `<div class="row">${btn('repay', '', 'Повернути кредит', { off: S.money < S.loan })}</div>` : `<p>Разова комісія 12%, без строку повернення.</p><div class="row">${btn('loan', '', `Взяти ₴ ${fmt(300e3 + 100e3 * S.lvl)}`, { alt: 1 })}</div>`}</div>
    <div class="c"><h3>За весь час</h3>${cats.map(([k, v]) => kv(k, '₴ ' + signed(v), v < 0 ? 'neg' : 'pos')).join('') || '<p>Операцій ще не було.</p>'}</div>`;
  }],
  ach: ['Досягнення', () => `<div class="c">${kv('Рівень', S.lvl)}${bar(S.xp / Sim.xpNeed(S.lvl), 'gold')}${kv('Досвід', `${fmt(S.xp)} / ${fmt(Sim.xpNeed(S.lvl))}`)}</div><div class="c"><h3>Завдання</h3>${questList(7)}</div>` + ACHIEVEMENTS.map(a => { const v = Math.min(a.goal, a.val(S)); return `<div class="c"><h3>${a.name}${S.ach.includes(a.id) ? '<span class="pos">Отримано</span>' : ''}</h3><p>${short(v)} / ${short(a.goal)} ${a.unit}</p>${bar(v / a.goal, 'gold')}</div>`; }).join('')],
  set: ['Налаштування', () => `<div class="c"><button class="tg ${sound ? 'on' : ''}" role="switch" aria-checked="${sound}" data-set="sound" data-k="s1"><span>Звук</span><i></i></button><button class="tg ${showLabels ? 'on' : ''}" role="switch" aria-checked="${showLabels}" data-set="labels" data-k="s2"><span>Підписи на карті</span><i></i></button></div><div class="c"><h3>Як грати</h3><p>Поле дає зерно, завод робить із нього корм. Стадо несе яйця, інкубатор виводить курчат, пташники їх вирощують. Птиця з повною вагою їде на забійний комплекс, а продукція зі складу йде за контрактами.</p><p>Карту можна тягнути, наближати колесом або двома пальцями. Пробіл ставить паузу, клавіші 1, 2, 3 змінюють швидкість.</p><p>Гра зберігається в цьому браузері. Усі компанії та мережі вигадані.</p></div><div class="c"><h3>Нова гра</h3><p>Поточний прогрес буде стерто.</p><div class="row">${wipe ? '<button class="go bad" data-set="wipe2" data-k="w2">Так, стерти й почати</button><button class="alt" data-set="keep" data-k="w3">Залишити</button>' : '<button class="alt" data-set="wipe" data-k="w1">Почати спочатку</button>'}</div></div>`]
};
let wipe = false;
function questList(n) { const todo = QUESTS.filter(q => !S.quests.includes(q.id)), last = QUESTS.filter(q => S.quests.includes(q.id)).slice(-1); return [...last, ...todo.slice(0, n - last.length)].map(q => { const ok = S.quests.includes(q.id), v = Math.min(q.goal, q.val(S)); return `<div class="q ${ok ? 'ok' : ''}"><i></i><div>${q.name}${!ok && q.goal > 1 ? ` <small>${short(v)} / ${short(q.goal)}</small>` : ''}</div></div>`; }).join(''); }
const NAV = [['map', 'Карта', 'map'], ['prod', 'Виробництво', 'prod'], ['house', 'Пташники', 'house'], ['hatch', 'Інкубатор', 'egg'], ['feed', 'Комбікорм', 'feed'], ['store', 'Склад', 'box'], ['deals', 'Контракти', 'doc'], ['lab', 'Дослідження', 'lab'], ['fin', 'Фінанси', 'fin'], ['ach', 'Досягнення', 'cup']];

const TIPS = { fill: 'Пташник №2 порожній. Натисніть «Заселити» над ним.', deal: () => S.meat >= Math.min(...S.contracts.map(c => c.kg)) ? 'На складі є продукція. Виконайте контракт із «Торбинкою».' : 'Продукції замало: відправте дорослу птицю на забій.', harv: () => S.field.cut ? '' : S.field.g >= 1 ? 'Пшениця достигла. Зберіть урожай на полі.' : 'Пшениця ось-ось достигне. Можна пришвидшити час.', ship: () => HOUSES.some(h => S.houses[h].p >= .95) ? 'Птиця набрала вагу. Відправте її на забій.' : 'Чекаємо, поки птиця набере вагу. Можна пришвидшити час.', hat: () => S.eggs >= 4000 ? 'Яєць достатньо. Запустіть інкубатор.' : '' };
function tip() { const q = QUESTS.slice(0, 5).find(q => !S.quests.includes(q.id)); const t = q && TIPS[q.id]; return t ? typeof t === 'function' ? t() : t : ''; }

/* ---------- Малювання HUD ---------- */
const LV = {
  field: () => [`${20 + 20 * S.b.field} га`, S.field.cut ? 'Жнива' : `Достигло: ${Math.round(S.field.g * 100)}%`, S.field.cut || S.field.g, 'gold'], elev: () => [`${fmt(S.grain)} / ${fmt(Sim.capGrain(S.b.elev))} т`, '', S.grain / Sim.capGrain(S.b.elev), 'gold'], mill: () => [`${fmt(S.feed)} т`, RECIPES[S.recipe].name, null, '', S.feed < 5],
  parent: () => [`${fmt(Sim.hens(S.b.parent))} голів`, `Яйця: +${fmt(Sim.eggRate(S))}/год`], hatch: () => S.hatch.n ? [`${fmt(S.hatch.n)} яєць`, `Вивід: ${left((1 - S.hatch.p) * 48)}`, S.hatch.p] : ['Вільний', S.chicks ? `Курчата: ${fmt(S.chicks)}` : ''],
  house: id => { const h = S.houses[id]; return h.n ? [`${fmt(h.n)} / ${fmt(Sim.houseCap(S.b[id]))}`, h.sick ? 'Хвороба' : `Вага: ${Sim.weight(S, h.p).toFixed(1).replace('.', ',')} кг`, h.p, h.sick ? 'bad' : 'blue', h.sick || S.hungry] : ['Порожній', '']; },
  kill: () => [S.full ? 'Зупинено' : S.kill.n ? `${fmt(S.kill.n)} у черзі` : 'Чекає на птицю', `${fmt(Sim.killRate(S.b.kill))} голів/год`, null, '', S.full], store: () => [`${fmt(S.meat)} / ${fmt(Sim.storeCap(S))} кг`, 'Температура: 2°C', S.meat / Sim.storeCap(S), '', S.full],
  vet: () => ['Ризик: ' + ['низький', 'помірний', 'високий'][Sim.risk(S) < .6 ? 0 : Sim.risk(S) < 1.2 ? 1 : 2], ''], fuel: () => [`Доставка −${S.b.fuel * 15}%`, ''], pump: () => [`Ріст +${(S.b.pump - 1) * 5}%`, ''], lab: () => [S.research.cur ? RESEARCH[S.research.cur].name : 'Вільна', '', S.research.cur ? S.research.p : null, 'blue'], gate: () => ['Логістика активна', '']
};
const SHORT = { store: 'Склад', kill: 'Забійний цех', mill: 'Комбікорм', parent: 'Стадо', elev: 'Елеватор', vet: 'Ветцентр', fuel: 'Пальне', pump: 'Насосна' };
const lbs = {};
function makeLabels() { for (const id in World.POS) { const d = document.createElement('div'); d.className = 'lb'; $('labels').append(d); lbs[id] = d; } }
function drawLabels() {
  for (const id in lbs) {
    const lot = id !== 'gate' && !S.b[id], a = id === 'gate' ? null : Sim.hint(S, id), n = id === 'gate' ? 'КПП' : phone.matches && SHORT[id] || BUILD[id].name;
    const v = lot ? [S.lvl < Sim.upNeed(S, id) ? `З рівня ${Sim.upNeed(S, id)}` : `₴ ${short(Sim.upCost(S, id))}`, 'Вільна ділянка'] : LV[HOUSES.includes(id) ? 'house' : id](id);
    lbs[id].classList.toggle('lot', lot);
    set(lbs[id], (showLabels ? `<button class="n" data-b="${id}" data-k="lb-${id}"><b>${n}</b><span class="v ${v[4] ? 'warn' : ''}">${v[0]}</span>${v[1] ? `<span class="s">${v[1]}</span>` : ''}${v[2] != null ? bar(v[2], v[3]) : ''}</button>` : '') + (a ? btn(a.act, a.arg, a.label, { bad: a.bad, c: 'act' }) : ''));
  }
}
function placeLabels() { for (const id in lbs) { const [x, y] = World.labelAt(id); lbs[id].style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%)`; } }
function hud() {
  const net = S.today.inc - S.today.exp, use = Sim.feedNeed(S), make = S.grain > 1 && S.feed < 60 + 60 * S.b.mill - .1 ? Sim.millRate(S.b.mill) : 0, fd = make - use;
  const R = [['money', 'fin', 'Рахунок', '₴ ' + fmt(S.money), signed(net) + ' сьогодні', net < 0], ['grain', 'feed', 'Зерно', fmt(S.grain) + ' т', `−${dec(make * DAY)} т/день`, make > 0], ['feed', 'feed', 'Корм', fmt(S.feed) + ' т', `${fd < 0 ? '−' : '+'}${dec(Math.abs(fd * DAY))} т/день`, fd < 0], ['egg', 'hatch', 'Яйця', fmt(S.eggs), `+${fmt(Sim.eggRate(S))}/год`], ['bird', 'house', 'Птиця', fmt(Sim.birds(S)), `${fmt(S.chicks)} курчат`], ['meat', 'store', 'Продукція', fmt(S.meat) + ' кг', `з ${fmt(Sim.storeCap(S))}`]];
  set($('res'), R.map(r => `<button class="r" data-open="${r[1]}" data-k="r-${r[0]}" aria-label="${r[2]}">${RI[r[0]]}<div><span>${r[2]}</span><b>${r[3]}</b><i class="${r[5] ? 'neg' : ''}">${r[4]}</i></div></button>`).join(''));
  set($('lvl'), `<p><b>Рів<span class="x">ень</span>. ${S.lvl}</b></p>${bar(S.xp / Sim.xpNeed(S.lvl), 'gold')}<p>${fmt(S.xp)} / ${fmt(Sim.xpNeed(S.lvl))} XP</p>`.replace('ень</span>.', 'ень</span>'));
  const h = S.t % DAY, night = h < 5 || h > 20, w = S.weather;
  set($('clock'), `<div class="w">${pic(night && w.k === 'sun' ? WX.moon : WX[w.k])}<b>${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor(h % 1 * 6) * 10).padStart(2, '0')}</b><span>День ${Math.floor(S.t / DAY) + 1}, ${SEASONS[Sim.season(S)].toLowerCase()}</span></div><span>${WNAME[w.k]}, ${w.temp > 0 ? '+' : ''}${w.temp}°C</span><div class="spd">${[0, 1, 3, 8].map(v => `<button class="${speed === v ? 'on' : ''}" data-spd="${v}" data-k="sp-${v}" aria-label="${v ? `Швидкість ${v}` : 'Пауза'}">${v ? v + '×' : ic(P.pause)}</button>`).join('')}</div>`);
  set($('evl'), S.events.slice(0, 4).map(e => `<div class="ev">${EV[e.k]}<div>${e.title}<span>${e.text}</span></div></div>`).join(''));
  set($('dl'), S.contracts.map(dealRow).join('')); set($('ql'), questList(4)); set($('tip'), open ? '' : tip());
  set($('news'), `<p>${S.news[Math.floor(performance.now() / 7000) % S.news.length]}</p>`);
  set($('nav'), NAV.map(([k, n, i]) => `<button class="${(open || 'map') === k ? 'on' : ''}" data-open="${k}" data-k="n-${k}">${ic(P[i])}${n}</button>`).join(''));
  drawLabels(); if (open) panel();
}
function panel() { const b = open.startsWith('b:') ? open.slice(2) : null; $('pt').textContent = b ? 'Будівля' : PANELS[open][0]; set($('pb'), b ? card(b) : PANELS[open][1]()); }
function show(k) { open = k === 'map' ? null : k; wipe = false; $('panel').hidden = !open; $('pb').scrollTop = 0; World.mark(open && open.startsWith('b:') ? open.slice(2) : null); if (k === 'map') World.home(); hud(); }
function openB(id) { if (id === 'gate') return show('deals'); if (id === 'lab' && S.b.lab) return show('lab'); show('b:' + id); }
function floatPay(id, t) { const d = document.createElement('div'); d.className = 'pay'; d.textContent = t; const [x, y] = World.labelAt(id); $('labels').append(d); d.animate([{ transform: `translate(${x}px,${y - 40}px) translateX(-50%)`, opacity: 1 }, { transform: `translate(${x}px,${y - 130}px) translateX(-50%)`, opacity: 0 }], { duration: 1900, easing: 'ease-out' }).onfinish = () => d.remove(); }

/* ---------- Події вводу ---------- */
document.addEventListener('pointerdown', e => { if (e.target.closest('button')) down = true; }); for (const n of ['pointerup', 'pointercancel']) document.addEventListener(n, () => setTimeout(() => down = false));
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || (dragged && b.closest('#labels'))) return; const d = b.dataset;
  if (d.act) { const m0 = S.money, er = Sim.act(S, d.act, d.arg); if (er) { toast(er, 'bad'); beep(180, 140); } else { World.sync(); beep(520, 660); if (S.money > m0 + 1000 && (d.act === 'deal' || d.act.startsWith('sell'))) floatPay('store', '+₴ ' + fmt(S.money - m0)); } hud(); save(); }
  else if (d.open) show(open === d.open ? 'map' : d.open); else if (d.b) openB(d.b); else if (d.spd) { speed = +d.spd; hud(); } else if (d.z) World.zoom(+d.z); else if (b.id === 'px') show('map0');
  else if (d.set) { if (d.set === 'sound') sound = !sound; if (d.set === 'labels') showLabels = !showLabels; if (d.set === 'wipe') wipe = true; if (d.set === 'keep') wipe = false; if (d.set === 'wipe2') { S = Sim.fresh(); World.setState(S); save(); return show('map'); } hud(); }
});
const _show = show; show = k => { if (k === 'map0') { open = null; $('panel').hidden = true; World.mark(null); hud(); } else _show(k); };
document.addEventListener('keydown', e => { if (e.key === 'Escape') show('map0'); else if (e.code === 'Space' && !e.target.closest('button')) { speed = speed ? 0 : 1; hud(); } else if ('123'.includes(e.key)) { speed = [1, 3, 8][e.key - 1]; hud(); } });
/* Тягнути карту можна з будь-якої точки, також із підпису будівлі. */
const map = $('map'), pts = new Map(); let moved = 0, pinch = 0, onMap = false, dragged = false;
document.addEventListener('pointerdown', e => {
  dragged = false; onMap = e.target === map; if (!onMap && !e.target.closest('#labels')) return;
  pts.set(e.pointerId, [e.clientX, e.clientY]); moved = pts.size === 1 ? 0 : 99; pinch = 0;
});
document.addEventListener('pointermove', e => {
  const p = pts.get(e.pointerId); if (!p) { if (e.pointerType === 'mouse' && e.target === map) { const id = World.pickAt(e.clientX, e.clientY); map.style.cursor = id ? 'pointer' : ''; if (!open || !open.startsWith('b:')) World.mark(id); } return; }
  const dx = e.clientX - p[0], dy = e.clientY - p[1]; moved += Math.abs(dx) + Math.abs(dy); pts.set(e.pointerId, [e.clientX, e.clientY]);
  if (moved > 6 && !dragged) { dragged = true; map.classList.add('drag'); try { map.setPointerCapture(e.pointerId); } catch (x) { /* вказівник уже відпущено */ } }
  if (pts.size === 1) { if (dragged) World.pan(dx, dy); } else { const [a, b] = [...pts.values()], L = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) World.zoom(L / pinch, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); pinch = L; World.pan(dx / 2, dy / 2); }
});
const lift = e => { if (!pts.delete(e.pointerId)) return; map.classList.remove('drag'); pinch = 0; if (e.type === 'pointerup' && onMap && moved <= 6) { const id = World.pickAt(e.clientX, e.clientY); id ? openB(id) : show('map0'); } }; document.addEventListener('pointerup', lift); document.addEventListener('pointercancel', lift);
map.addEventListener('wheel', e => { e.preventDefault(); World.zoom(Math.exp(-e.deltaY * .0014), e.clientX, e.clientY); }, { passive: false });

/* ---------- Збереження ---------- */
let saved = 0; function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* сховище недоступне */ } }
function load(hot) {
  let d = hot && hot.v ? hot : null; if (!d) try { d = JSON.parse(localStorage.getItem(KEY)); } catch (e) { /* почнемо нову */ }
  const f = Sim.fresh(); if (!d || d.v !== 1) return f;
  for (const k of ['b', 'houses', 'auto', 'rep', 'stats', 'research', 'price']) d[k] = { ...f[k], ...d[k] }; return { ...f, ...d };
}

/* ---------- Запуск ---------- */
const fit = () => { World.resize(innerWidth, innerHeight); document.body.classList.toggle('far', phone.matches); };
function start(hot) {
  if (S) return; S = load(hot);
  Sim.onNote((k, d) => { if (k === 'bad') { beep(300, 220, 160); } if (k === 'quest' && d) { toast(`${d.name}: виконано${d.pay ? `, +₴ ${fmt(d.pay)}` : ''}`, 'ok'); beep(523, 659, 784, 1046); } if (k === 'level') { toast(`Новий рівень: ${d}`, 'ok'); beep(440, 554, 659, 880); } World.send[k] && World.send[k](d); });
  $('gear').innerHTML = ic(P.gear);
  try { World.init(map, S); } catch (e) { console.error(e); $('load').textContent = 'Для гри потрібен WebGL. Увімкніть апаратне прискорення або відкрийте гру в іншому браузері.'; return; }
  makeLabels(); fit(); World.home(); addEventListener('resize', fit); hud(); placeLabels(); $('load').remove();
  document.fonts?.load('900 40px "Exo 2"', 'Чубатка').then(() => World.relabel()).catch(() => {});
  let last = performance.now(), next = 0;
  const loop = now => { const dt = Math.min(.1, (now - last) / 1000); last = now; if (speed) Sim.advance(S, dt * HPS * speed); World.frame(now / 1000, dt, speed); placeLabels(); if (now > next && !down) { next = now + 250; World.sync(); hud(); if (now - saved > 5000) { saved = now; save(); } } requestAnimationFrame(loop); };
  requestAnimationFrame(loop); addEventListener('pagehide', save);
  window.claude?.hot?.snapshot?.(() => S); window.__game = { get S() { return S; }, World };
}
const hot = window.claude?.hot; if (hot?.ready) hot.ready(start); else start(hot?.data ?? {});
})();
