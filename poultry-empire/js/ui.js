(function () {
'use strict';
const { BUILD, BUYERS, HOUSES, RECIPES, RESEARCH, QUESTS, ACHIEVEMENTS, SEASONS, MAXLVL, DAY, fmt, dec } = Sim;
const $ = id => document.getElementById(id), KEY = 'chubatka-save-2', HPS = .6; // ігрових годин за секунду на швидкості 1×
let S, speed = 1, ff = null, held = null, open = null, down = false, tab = 'deals', prefs = { sound: true, music: true, labels: 'pins' };
try { prefs = { ...prefs, ...JSON.parse(localStorage.getItem('chubatka-prefs')) }; } catch (e) { /* типові налаштування */ }

/* ---------- Іконки ---------- */
const ic = (d, c = '') => `<svg class="i ${c}" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const P = {
  map: '<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14"/>', prod: '<path d="M3 21V11l5 3v-3l5 3V4h3v10h5v7zM7 17h2M12 17h2M17 17h1"/>', house: '<path d="M3 11l9-7 9 7M5 10v10h14V10M10 20v-6h4v6"/>',
  egg: '<path d="M12 3c4 0 7 6 7 10.5a7 7 0 0 1-14 0C5 9 8 3 12 3z"/>', feed: '<path d="M12 21V8M12 12c-4 0-6-2-6-5 4 0 6 2 6 5zM12 12c4 0 6-2 6-5-4 0-6 2-6 5zM12 18c-4 0-6-2-6-5 4 0 6 2 6 5zM12 18c4 0 6-2 6-5-4 0-6 2-6 5zM12 7c-2-2-2-3 0-5 2 2 2 3 0 5z"/>',
  box: '<path d="M12 3l8 4v10l-8 4-8-4V7zM4 7l8 4 8-4M12 11v10M8 5l8 4"/>', doc: '<path d="M6 3h9l4 4v14H6zM15 3v4h4M9 12h7M9 16h7"/>', lab: '<path d="M9 3h6M10 3v6l-5 9c-1 2 0 3 2 3h10c2 0 3-1 2-3l-5-9V3M8 14h8"/>', fin: '<path d="M4 20v-5M9 20v-9M14 20V9M19 20V4"/>',
  cup: '<path d="M7 4h10v6a5 5 0 0 1-10 0zM7 6H3c0 4 2 5 4 5M17 6h4c0 4-2 5-4 5M12 15v4M8 20h8"/>', gear: '<circle cx="12" cy="12" r="3.5"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4M5 5l2.8 2.8M16.2 16.2L19 19M19 5l-2.8 2.8M7.8 16.2L5 19"/>', farm: '<path d="M3 21V10l6-5 6 5v11M3 21h18M15 12h6v9M7 21v-6h4v6M18 15v2"/>', build: '<path d="M14 6l4-3 4 4-3 4M16 8L5 19l-2-2L14 6M4 9l5-5 3 2-6 6z"/>', market: '<path d="M4 9l2-5h12l2 5M4 9v11h16V9M4 9c0 3 4 3 4 0 0 3 4 3 4 0 0 3 4 3 4 0 0 3 4 3 4 0M9 20v-5h6v5"/>', goal: '<path d="M5 21V4M5 5c5-3 8 3 14 0v9c-6 3-9-3-14 0"/>', plus: '<path d="M12 5v14M5 12h14"/>', silo: '<path d="M6 21V9l6-5 6 5v12zM6 12h12M6 16h12"/>', bird: '<path d="M4 10c4 3 6 2 8 0 1-3 2-5 5-5 2 0 3 2 3 4 0 6-3 9-8 9s-8-3-8-8zM20 8l2 1-2 1M10 18v3M14 18v3"/>', kill: '<path d="M4 21V9h9v12M13 13h7v8M4 21h16M7 13h3M7 17h3M7 9V5h3v4"/>', vet: '<path d="M9 4h6v5h5v6h-5v5H9v-5H4V9h5z"/>', fuel: '<path d="M5 21V4h9v17M4 21h11M7 8h5M14 11h3v6c0 2 3 2 3 0V9l-3-3"/>', pump: '<path d="M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z"/>', next: '<path d="M4 5l7 7-7 7zM12 5l7 7-7 7zM21 5v14"/>', pause: '<path d="M8 5v14M16 5v14"/>'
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
const beep = (...n) => Music.beep(...n);
function toast(t, c = '') { const d = document.createElement('div'); d.textContent = t; d.className = c; $('toasts').append(d); while ($('toasts').children.length > 3) $('toasts').firstChild.remove(); setTimeout(() => { d.classList.add('bye'); setTimeout(() => d.remove(), 220); }, 2700); }

const set = (el, h) => { if (el._h !== h) { const k = el.contains(document.activeElement) && document.activeElement.dataset.k; el._h = h; el.innerHTML = h; if (k) el.querySelector(`[data-k="${CSS.escape(k)}"]`)?.focus({ preventScroll: true }); } };
const btn = (act, arg, label, o = {}) => `<button class="${o.alt ? 'alt' : 'go'}${o.off ? ' off' : ''}${o.bad ? ' bad' : ''} ${o.c || ''}" data-act="${act}" data-arg="${arg ?? ''}" data-k="${act}-${arg ?? ''}">${label}</button>`;
const bar = (v, c = '') => `<div class="bar ${c}"><i style="width:${Math.round(Sim.clamp(v, 0, 1) * 1000) / 10}%"></i></div>`;
const kv = (a, b, c = '') => `<div class="kv"><span>${a}</span><b class="${c}">${b}</b></div>`;
const left = h => h >= DAY ? `${dec(h / DAY)} дн` : `${Math.ceil(h)} год`;
const signed = n => (n < 0 ? '−' : '+') + fmt(Math.abs(n));
const short = n => Math.abs(n) >= 1e6 ? (n / 1e6).toFixed(2).replace('.', ',') + ' млн' : fmt(n);

/* ---------- Картка будівлі ---------- */
const riskWord = () => ['низький', 'помірний', 'високий'][Sim.risk(S) < .6 ? 0 : Sim.risk(S) < 1.2 ? 1 : 2];
const DETAIL = {
  field: () => { const f = S.field; return kv('Стан', f.cut ? `Жнива, ${pc(f.cut)}` : !f.sown ? 'Поле під парою' : f.g >= 1 ? 'Урожай достиг' : `Росте, ${pc(f.g)}`) + bar(f.cut || f.g, 'gold') + kv('Очікуваний урожай', `${fmt(Sim.yieldT(S))} т`) + kv('Насіння й техніка, з виручки', `₴ ${fmt(Sim.sowCost(S))}`) + (f.cut ? '' : `<div class="row">${f.sown ? btn('harvest', '', 'Зібрати врожай', { off: f.g < 1 }) : btn('sow', '', 'Засіяти')}</div>`) + (Sim.season(S) === 3 ? '<p>Узимку посіви майже не ростуть.</p>' : ''); },
  elev: () => kv('Зерно', `${fmt(S.grain)} / ${fmt(Sim.capGrain(S.b.elev))} т`) + bar(S.grain / Sim.capGrain(S.b.elev), 'gold') + goods('grain', true),
  mill: () => kv('Корм у бункерах', `${dec(S.feed)} / ${Sim.feedCap(S)} т`) + bar(S.feed / Sim.feedCap(S)) + kv('Потреба', `${dec(Sim.feedNeed(S) * DAY)} т на день`) + kv('Собівартість', `₴ ${fmt(S.price.grain + RECIPES[S.recipe].cost)} за т`) + kv('Корм постачальника', `₴ ${fmt(Sim.feedPrice(S))} за т`) + `<div class="seg">${Object.entries(RECIPES).map(([k, r]) => `<button class="${S.recipe === k ? 'on' : ''}" data-act="recipe" data-arg="${k}" data-k="rc-${k}">${r.name}</button>`).join('')}</div><p>${RECIPES[S.recipe].note}. Свого зерна бракує? Завод докупить сам, вартість піде з виручки.</p>`,
  parent: () => kv('Яйця', fmt(S.eggs)) + kv('Несучість', `+${fmt(Sim.eggRate(S) * DAY)} на день`) + `<div class="row">${btn('sellEggs', '', `Продати половину по ₴ ${dec(S.price.egg)}`, { alt: 1, off: S.eggs < 400 })}</div>`,
  hatch: () => { const h = S.hatch; return (h.n ? kv('Інкубація', `${fmt(h.n)} яєць`) + bar(h.p) + kv('До виводу', left((1 - h.p) * 48)) : kv('Стан', 'Вільний')) + kv('Яйця', fmt(S.eggs)) + kv('Свої курчата', fmt(S.chicks)) + `<div class="row">${h.n ? '' : btn('hatch', '', 'Запустити партію', { off: S.eggs < 500 })}${btn('buyEggs', 5000, `Купити 5 000 яєць за ₴ ${fmt(5000 * S.price.egg * 2.2)}`, { alt: 1 })}</div>`; },
  house: id => {
    const h = S.houses[id], w = Sim.weight(S, h.p), ok = h.p >= .6 && !h.sick, f = Sim.fillPlan(S, id);
    if (!h.n) return h.rest > 0 ? kv('Стан', `Прибирання, ще ${left(h.rest)}`) : kv('Стан', 'Порожній') + kv('Свої курчата', fmt(f.own)) + kv('Від постачальника', `${fmt(f.buy)} за ₴ ${fmt(f.cost)}`) + '<p>Наперед платити не треба: курчат і корм вирахують із продажу партії.</p>' + `<div class="row">${btn('fill', id, `Заселити ${fmt(f.n)}`)}</div>`;
    return kv('Поголів’я', `${fmt(h.n)} / ${fmt(Sim.houseCap(S.b[id]))}`) + kv('Середня вага', `${w.toFixed(2).replace('.', ',')} кг`) + bar(h.p, h.sick ? 'bad' : h.p >= .97 ? '' : 'blue') + kv(h.sick || h.p >= 1 ? 'Стан' : 'До повної ваги', h.sick ? `Хвороба, одужає за ${left(48 - (h.ill || 0))}` : h.p < 1 ? left((1 - h.p) / Sim.growRate(S)) : 'Повна вага', h.sick ? 'neg' : '') + kv('Курчата й корм, вирахуємо з виручки', `₴ ${fmt(h.debt || 0)}`) + `<div class="row">${h.sick ? btn('treat', id, `Лікувати за ₴ ${fmt(Sim.treatCost(h))}`, { bad: 1, off: S.money < Sim.treatCost(h) }) : (S.b.kill ? btn('ship', id, 'На забій', { off: !ok }) : '') + btn('live', id, `Продати, на руки ₴ ${short(Sim.liveNet(S, h, 1.1))}`, { off: !ok, alt: S.b.kill })}</div>` + (h.p < .6 ? '<p>Продати птицю можна від 1,3 кг.</p>' : h.sick ? '<p>Під час хвороби птиця росте втричі повільніше.</p>' : '<p>Бригада продасть птицю й сама. Ваш особистий продаж дає +10%.</p>');
  },
  kill: () => kv('У черзі', S.kill.n ? `${fmt(S.kill.n)} голів` : 'Порожньо') + kv('Стан', S.full ? 'Зупинено: склад повний' : S.kill.n ? `Працює, ще ${left(S.kill.n / Sim.killRate(S.b.kill))}` : 'Чекає на птицю', S.full ? 'neg' : ''),
  store: () => kv('Продукція', `${fmt(S.meat)} / ${fmt(Sim.storeCap(S))} кг`) + bar(S.meat / Sim.storeCap(S), S.full ? 'bad' : '') + `<div class="row"><button class="go" data-open="market" data-k="gomk">До контрактів</button></div>`,
  vet: () => kv('Поточний ризик хвороб', riskWord()) + '<p>З рівня 4 центр лікує птицю сам.</p>', fuel: () => kv('Доставка 5 т продукції', `₴ ${fmt(Sim.haul(S, 5e3))}`), pump: () => '',
  lab: () => `<div class="row"><button class="go" data-open="lab" data-k="golab">${S.research.cur ? 'Триває: ' + RESEARCH[S.research.cur].name : 'Обрати дослідження'}</button></div>`
};
const pc = v => Math.round(v * 100) + '%';
function upBtn(id) {
  const l = S.b[id]; if (l >= MAXLVL) return '<p>Найвищий рівень.</p>';
  const c = Sim.upCost(S, id), lk = Sim.lock(S, id);
  return btn('build', id, `<div>${l ? `Покращити до рівня ${l + 1}` : 'Збудувати'}<span>${lk || (l ? 'Далі: ' : '') + BUILD[id].eff(l + 1)}</span></div><b>₴ ${short(c)}</b>`, { off: lk || S.money < c, c: 'up', alt: l && DETAIL[HOUSES.includes(id) ? 'house' : id](id).includes('class="go') });
}
const pips = l => `<span class="pips" aria-label="Рівень ${l} з 5">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= l ? 'on' : ''}"></i>`).join('')}</span>`;
function card(id, brief) {
  const l = S.b[id], b = BUILD[id];
  return `<div class="c"><h3>${b.name}${l ? pips(l) : ''}</h3><p>${l ? 'Зараз: ' + b.eff(l) : b.why}</p>${l && !brief ? DETAIL[HOUSES.includes(id) ? 'house' : id](id) : ''}${upBtn(id)}</div>`;
}
const autoBox = (k, t) => `<button class="tg ${S.auto[k] ? 'on' : ''}" role="switch" aria-checked="${S.auto[k]}" data-act="auto" data-arg="${k}" data-k="au-${k}"><span>${t}</span><i></i></button>`;

/* ---------- Стан будівлі одним рядком: [текст, прогрес, колір, тривога] ---------- */
const BI = { field: 'feed', elev: 'silo', mill: 'prod', parent: 'bird', hatch: 'egg', kill: 'kill', store: 'box', vet: 'vet', fuel: 'fuel', pump: 'pump', lab: 'lab', gate: 'doc' };
const icon = id => ic(P[BI[id] || 'house']);
const ST = {
  field: () => S.field.cut ? ['Жнива', S.field.cut, 'gold'] : !S.field.sown ? ['Не засіяно', 0] : [`Достигло ${pc(S.field.g)}`, S.field.g, 'gold'], elev: () => [`${fmt(S.grain)} / ${fmt(Sim.capGrain(S.b.elev))} т`, S.grain / Sim.capGrain(S.b.elev), 'gold'],
  mill: () => [`Корм ${fmt(S.feed)} т`, S.feed / Sim.feedCap(S)], parent: () => [`${fmt(Sim.eggRate(S) * DAY)} яєць/день`, 1], hatch: () => S.hatch.n ? [`Вивід через ${left((1 - S.hatch.p) * 48)}`, S.hatch.p] : ['Вільний', 0],
  house: id => { const h = S.houses[id]; return h.n ? [h.sick ? 'Хвороба' : `${fmt(h.n)} гол., ${Sim.weight(S, h.p).toFixed(1).replace('.', ',')} кг`, h.p, h.p >= .97 ? '' : 'blue', h.sick] : [h.rest > 0 ? 'Прибирання' : 'Порожній', 0]; },
  kill: () => [S.full ? 'Зупинено: склад повний' : S.kill.n ? `${fmt(S.kill.n)} у черзі` : 'Чекає на птицю', S.kill.n ? 1 : 0, '', S.full], store: () => [`${fmt(S.meat)} / ${fmt(Sim.storeCap(S))} кг`, S.meat / Sim.storeCap(S), '', S.full],
  vet: () => ['Ризик ' + riskWord(), 1], fuel: () => [`Доставка −${S.b.fuel * 12}%`, 1], pump: () => [`Ріст +${S.b.pump * 4}%`, 1], lab: () => S.research.cur ? [RESEARCH[S.research.cur].name, S.research.p, 'blue'] : ['Вільна', 0], gate: () => ['Доставка й контракти', 0]
};
const state = id => ST[HOUSES.includes(id) ? 'house' : id](id), COL = { gold: 'var(--gold)', blue: 'var(--blue)' };
const pin = (id, s, tag = 'span', at = '') => `<${tag} class="pin${s[3] ? ' warn' : ''}${s[1] ? '' : ' idle'}" style="--p:${Sim.clamp(s[1], 0, 1).toFixed(3)};--c:${s[3] ? 'var(--bad)' : COL[s[2]] || 'var(--go)'}" ${at}>${icon(id)}</${tag}>`;
const AI = { fill: 'bird', live: 'market', ship: 'kill', treat: 'vet', sow: 'feed', harvest: 'feed', hatch: 'egg', care: 'bird' };
const actBtn = a => `<button class="act${a.bad ? ' bad' : a.soft ? ' soft' : ''}" data-act="${a.act}" data-arg="${a.arg ?? ''}" data-k="${a.act}-${a.arg ?? ''}">${ic(P[AI[a.act]])}${a.label}</button>`;

/* ---------- Ринок ---------- */
const trend = k => { const d = S.price[k] / S.old[k] - 1; return Math.abs(d) < .004 ? '' : `<span class="${d > 0 ? 'pos' : 'neg'}"> ${d > 0 ? '▲' : '▼'}</span>`; };
const GOODS = {
  feed: () => ['Корм', fmt(Sim.feedPrice(S)) + ' за т', S.b.mill ? `Свого ${dec(S.feed)} з ${Sim.feedCap(S)} т, на день треба ${dec(Sim.feedNeed(S) * DAY)} т` : `Привозить постачальник, на день треба ${dec(Sim.feedNeed(S) * DAY)} т. Вартість вираховують з продажу партії`, '', 'grain'],
  grain: () => ['Зерно', fmt(S.price.grain) + ' за т', `У силосах ${fmt(S.grain)} з ${fmt(Sim.capGrain(S.b.elev))} т`, btn('buyGrain', 50, 'Купити 50 т', { off: S.money < 50 * S.price.grain }) + btn('sellGrain', 50, 'Продати 50 т', { alt: 1, off: S.grain < 1 }), 'grain'],
  meat: () => ['М’ясо гуртом', `${dec(Sim.spot(S))} за кг`, `На складі ${fmt(S.meat)} кг.${S.glut > .05 ? ` Ринок насичений: ціна −${pc(S.glut)}` : ' Великі обсяги збивають ціну'}`, btn('sellMeat', .25, 'Чверть', { alt: 1, off: S.meat < 400 }) + btn('sellMeat', .5, 'Половину', { alt: 1, off: S.meat < 200 }) + btn('sellMeat', 1, 'Усе', { alt: 1, off: S.meat < 100 }), 'meat'],
  egg: () => ['Яйця', `${dec(S.price.egg)} за шт.`, `Є ${fmt(S.eggs)}`, btn('sellEggs', '', 'Продати половину', { alt: 1, off: S.eggs < 400 }), 'egg'],
  bird: () => ['Жива птиця', `${dec(Sim.livePrice(S))} за кг`, 'Продається з картки пташника, від 1,3 кг', '', 'meat'],
  chick: () => ['Курчата', `${dec(S.price.chick)} за голову`, 'Привозять під час заселення, оплата з продажу партії', '', 'chick']
};
function goods(k, bare) { const g = GOODS[k](); return bare ? `<div class="row">${g[3]}</div>${g[5] || ''}` : `<div class="g">${RI[k === 'chick' ? 'bird' : k]}<b>${g[0]}</b><span class="pr">₴ ${g[1]}${trend(g[4])}</span><small>${g[2]}</small>${g[3] ? `<div class="row">${g[3]}</div>` : ''}</div>${g[5] || ''}`; }
const dealRow = c => c.wait > 0 ? `<div class="d">${emb(c.who)}<b>${BUYERS[c.who].name}</b><small>Нова пропозиція через ${left(c.wait)}</small></div>` : `<div class="d">${emb(c.who)}<b>${BUYERS[c.who].name}${c.rush ? ' <mark>терміново</mark>' : ''}</b><small>${fmt(c.kg)} кг по ₴ ${c.price}, ще ${left(c.left)}</small>${btn('deal', c.id, 'Виконати', { off: S.meat < c.kg })}</div>`;
const tabs = l => `<div class="tabs">${l.map(([k, n]) => `<button class="${tab === k ? 'on' : ''}" data-tab="${k}" data-k="tb-${k}">${n}</button>`).join('')}</div>`;
function dealsTab() {
  if (!S.b.store) return `<div class="c"><h3>Контракти</h3><p>Торгові мережі купують м’ясо значно дорожче за гуртовий ринок. Щоб працювати з ними, потрібні склад і забійний комплекс.</p><div class="row"><button class="go" data-open="build" data-k="gob">До будівництва</button></div></div>`;
  const next = Object.values(BUYERS).filter(b => b.research ? !Sim.has(S, b.research) : S.lvl < b.lvl);
  return `<div class="c">${kv('На складі', `${fmt(S.meat)} кг`)}${kv('Гуртова ціна для порівняння', `₴ ${dec(Sim.spot(S))} за кг`)}${autoBox('trade', 'Бригада продає сама')}<p>Якщо виконати контракт особисто, виручка на 10% більша.</p></div>` + S.contracts.map(c => `<div class="c">${dealRow(c)}${c.wait > 0 ? '' : kv('Після доставки й податків, з бонусом', '₴ ' + fmt(c.kg * c.price * 1.1 * (1 - Sim.fee(S)) - Sim.haul(S, c.kg)))}${kv('Довіра партнера', `${Math.min(S.rep[c.who], 10)} з 10`)}${bar(S.rep[c.who] / 10, 'gold')}${c.wait > 0 ? '' : `<div class="row">${btn('skip', c.id, 'Відмовитися, довіра −1', { alt: 1 })}</div>`}</div>`).join('') + next.map(b => `<div class="c"><h3>${b.name}</h3><p>${b.research ? 'Потрібен експортний сертифікат' : `З рівня ${b.lvl}`}</p></div>`).join('');
}
const questTip = q => q.id === 'live' && HOUSES.some(h => S.houses[h].p >= .97) ? 'Птиця набрала вагу. Натисніть «Продати» над пташником.' : q.tip || '';
const goalNow = () => QUESTS.find(q => !S.quests.includes(q.id));
/* наслідки подій, що діють зараз */
const effects = () => S.mods.length ? `<div class="c"><h3>Діє зараз</h3>${S.mods.map(m => kv(m.name, `${m.k === 'grow' ? `ріст ${m.f < 1 ? '−' : '+'}${Math.round(Math.abs(m.f - 1) * 100)}%` : `ризик хвороб ×${m.f}`}, ще ${left(m.until - S.t)}`, (m.k === 'grow') === m.f < 1 ? 'neg' : 'pos')).join('')}</div>` : '';
/* нескінченні покращення й перезапуск ферми */
const biz = () => Object.entries(Sim.PERKS).map(([k, b]) => { const l = Sim.perk(S, k), c = Sim.perkCost(S, k), end = b.max && l >= b.max; return `<div class="c"><h3>${b.name}<span class="pos">${l ? 'рівень ' + l : ''}</span></h3><p>${l ? 'Зараз: ' + b.eff(l) : 'Ще не розвивали'}</p>${end ? '<p>Найвищий рівень.</p>' : btn('perk', k, `<div>Покращити<span>Далі: ${b.eff(l + 1)}</span></div><b>₴ ${short(c)}</b>`, { off: S.money < c, c: 'up' })}</div>`; }).join('') + star();
function star() {
  const n = Sim.starsFor(S), next = (n + 1) ** 2 * 30e6;
  return `<div class="c"><h3>Нова ферма${S.stars ? `<span class="pos">★ ${S.stars}, ціни +${S.stars * 25}%</span>` : ''}</h3><p>Продайте господарство й почніть спочатку. Кожна зірка назавжди підвищує всі ціни на 25%.</p>${kv('Зірок за продаж зараз', n)}${kv('Виручка до наступної зірки', `₴ ${short(S.stats.earned)} / ${short(next)}`)}${bar(S.stats.earned / next, 'gold')}${n ? `<div class="row">${sure ? btn('rebirth', '', `Так, продати за ${n} ★`, { bad: 1 }) + '<button class="alt" data-set="keep" data-k="rb2">Залишити</button>' : '<button class="alt" data-set="sure" data-k="rb1">Продати ферму</button>'}</div>` : ''}</div>`;
}
const PANELS = {
  farm: ['Ферма', () => {
    const on = ['h1', 'h2', 'h3', 'h4', 'kill', 'store', 'hatch', 'parent', 'mill', 'elev', 'field', 'lab'].filter(k => S.b[k]);
    return effects() + on.map(id => { const s = state(id), a = Sim.hint(S, id); return `<div class="f">${pin(id, s)}<button class="t" data-b="${id}" data-k="f-${id}"><b>${BUILD[id].name}</b><span class="${s[3] ? 'warn' : ''}">${s[0]}</span></button>${a ? actBtn(a) : ''}</div>`; }).join('') +
      `<div class="c"><h3>Бригада працює сама</h3>${autoBox('fill', 'Заселяти пташники')}${autoBox('ship', 'Продавати дорослу птицю')}${S.b.store ? autoBox('trade', 'Виконувати контракти') : ''}${S.b.hatch ? autoBox('hatch', 'Запускати інкубатор') : ''}${S.b.field ? autoBox('harvest', 'Сіяти й збирати врожай') : ''}<p>Бригада чекає ${Sim.has(S, 'auto') ? 'коротку мить' : 'кілька секунд'}. Якщо встигнете раніше, продаж дасть +10%.</p></div>`;
  }],
  build: ['Будівництво', () => {
    const t = ['up', 'biz'].includes(tab) ? tab : 'new'; const ids = Object.keys(BUILD), fresh = ids.filter(k => !S.b[k]).sort((a, b) => !!Sim.lock(S, a) - !!Sim.lock(S, b) || BUILD[a].need - BUILD[b].need), up = ids.filter(k => S.b[k] && S.b[k] < MAXLVL).sort((a, b) => !!Sim.lock(S, a) - !!Sim.lock(S, b) || Sim.upCost(S, a) - Sim.upCost(S, b));
    tab = t; return tabs([['new', `Нове (${fresh.length})`], ['up', `Рівні (${up.length})`], ['biz', 'Розвиток']]) + (t === 'biz' ? biz() : (t === 'new' ? fresh : up).map(k => card(k, true)).join('') || '<div class="c"><p>Тут усе зроблено.</p></div>');
  }],
  market: ['Ринок', () => { if (tab !== 'goods') tab = 'deals'; return tabs([['deals', 'Контракти'], ['goods', 'Товари']]) + (tab === 'deals' ? dealsTab() : ['feed', S.b.elev && 'grain', 'chick', 'bird', S.b.store && 'meat', (S.b.parent || S.b.hatch) && 'egg'].filter(Boolean).map(k => goods(k)).join('')); }],
  lab: ['Дослідження', () => !S.b.lab ? card('lab') : Object.entries(RESEARCH).sort((a, b) => Sim.has(S, a[0]) - Sim.has(S, b[0])).map(([id, r]) => { const done = Sim.has(S, id), cur = S.research.cur === id, lk = S.lvl < (r.need || 1), t = r.days * DAY / (1 + (S.b.lab - 1) * .25); return `<div class="c"><h3>${r.name}${done ? '<span class="pos">Готово</span>' : ''}</h3><p>${r.note}</p>${cur ? bar(S.research.p, 'blue') + kv('Залишилось', left((1 - S.research.p) * t)) : done ? '' : btn('study', id, `<div>Дослідити<span>${lk ? `Потрібен рівень ${r.need}` : left(t)}</span></div><b>₴ ${short(r.cost)}</b>`, { off: lk || S.research.cur || S.money < r.cost, c: 'up' })}</div>`; }).join('')],
  fin: ['Фінанси', () => {
    const h = [...S.hist, S.today], m = Math.max(1, ...h.flatMap(d => [d.inc, d.exp])), cats = Object.entries(S.cats).filter(c => c[0] !== 'Кредит' && Math.abs(c[1]) >= 1).sort((a, b) => b[1] - a[1]), own = S.b.mill ? S.price.grain + RECIPES[S.recipe].cost : Sim.feedPrice(S), ck = S.stats.chicks ? 10 : S.price.chick, kg = Sim.weight(S, 1), feed = own * .0042 * (Sim.has(S, 'feed') ? .9 : 1) * .97 ** Sim.perk(S, 'diet'), inc = (S.b.kill ? kg * .76 * Sim.spot(S) - 6 : kg * Sim.livePrice(S)) * (1 - Sim.fee(S)), owe = S.tab + HOUSES.reduce((a, k) => a + (S.houses[k].debt || 0), 0);
    return `<div class="c"><p>На рахунку</p><div class="big">₴ ${fmt(S.money)}</div>${kv('Прибуток за день у середньому', S.run.length ? '₴ ' + signed(Sim.daily(S)) : 'ще немає даних', 'pos')}${kv('Множник цін продажу', '×' + Sim.boost(S).toFixed(2).replace('.', ','))}${kv('Курчата й корм у роботі', '₴ ' + fmt(owe))}<p>Самі собою гроші не зменшуються. Курчат, корм, зарплати й доставку вираховують лише з виручки.</p><div class="cols" role="img" aria-label="Доходи й витрати за останні дні">${h.map(d => `<div><i style="height:${d.inc / m * 100}%"></i><i style="height:${d.exp / m * 100}%"></i></div>`).join('')}</div><div class="key"><span><i></i>Доходи</span><span><i></i>Витрати</span><span style="margin-left:auto">останній стовпець: сьогодні</span></div></div>
    <div class="c"><h3>Прибуток з однієї птиці</h3>${kv(S.b.kill ? 'М’ясо гуртом після податків' : 'Продаж живою після податків', '₴ ' + dec(inc))}${kv(S.stats.chicks ? 'Курча зі свого інкубатора, приблизно' : 'Курча від постачальника', '₴ ' + dec(ck))}${kv(S.b.mill ? 'Корм власного заводу' : 'Корм постачальника', '₴ ' + dec(feed))}${kv('Залишається вам', '₴ ' + dec(inc - ck - feed), 'pos')}</div>
    <div class="c"><h3>Кредит</h3>${S.loan ? kv('Ще повернути', '₴ ' + fmt(S.loan)) + `<p>Сплачується сам: чверть виручки з кожного продажу.</p><div class="row">${btn('repay', '', 'Повернути все одразу', { alt: 1, off: S.money < S.loan })}</div>` : `<p>Переплата 15%. Повертається сам, чвертю виручки з продажів.</p><div class="row">${btn('loan', '', `Взяти ₴ ${fmt(150e3 + 100e3 * S.lvl)}`, { alt: 1 })}</div>`}</div>
    <div class="c"><h3>За весь час</h3>${cats.map(([k, v]) => kv(k, '₴ ' + signed(v), v < 0 ? 'neg' : 'pos')).join('')}</div>`;
  }],
  goals: ['Завдання', () => { if (tab !== 'cups') tab = 'todo'; const todo = QUESTS.filter(q => !S.quests.includes(q.id)), row = (q, ok) => `<div class="q ${ok ? 'ok' : ''}"><i></i><div>${q.name}${ok ? '' : `<small>${q.goal > 1 ? `${short(Math.min(q.goal, q.val(S)))} / ${short(q.goal)}. ` : ''}${q.pay ? `Нагорода ₴ ${fmt(q.pay)}` : `+${q.xp} XP`}</small>`}</div></div>`;
    return `<div class="c">${kv('Рівень ' + S.lvl, `${fmt(S.xp)} / ${fmt(Sim.xpNeed(S.lvl))} XP`)}${bar(S.xp / Sim.xpNeed(S.lvl), 'gold')}</div>` + tabs([['todo', 'Завдання'], ['cups', 'Досягнення']]) + (tab === 'todo' ? `<div class="c">${todo.slice(0, 6).map(q => row(q)).join('') || '<p>Усі завдання виконано!</p>'}</div><div class="c"><h3>Виконано ${S.quests.length} з ${QUESTS.length}</h3>${QUESTS.filter(q => S.quests.includes(q.id)).map(q => row(q, true)).join('')}</div>` : ACHIEVEMENTS.map(a => { const v = Math.min(a.goal, Math.max(0, a.val(S))); return `<div class="c"><h3>${a.name}${S.ach.includes(a.id) ? '<span class="pos">Отримано</span>' : ''}</h3><p>${short(v)} / ${short(a.goal)} ${a.unit}</p>${bar(v / a.goal, 'gold')}</div>`; }).join('')); }],
  set: ['Налаштування', () => `<div class="c"><button class="tg ${prefs.sound ? 'on' : ''}" role="switch" aria-checked="${prefs.sound}" data-set="sound" data-k="s1"><span>Звуки</span><i></i></button><button class="tg ${prefs.music ? 'on' : ''}" role="switch" aria-checked="${prefs.music}" data-set="music" data-k="s2"><span>Музика</span><i></i></button><h3 style="margin-top:8px">Позначки на карті</h3><div class="seg">${[['pins', 'Значки'], ['all', 'З назвами'], ['off', 'Лише дії']].map(([k, n]) => `<button class="${prefs.labels === k ? 'on' : ''}" data-set="lb-${k}" data-k="lb-${k}">${n}</button>`).join('')}</div></div><div class="c"><h3>Як грати</h3><p>Заселіть перший пташник, далі бригада працює сама: заселяє, годує й продає. Гроші самі не зменшуються, витрати беруть лише з виручки.</p><p>Ваша справа: вкладати прибуток у будівлі, рівні й розвиток, вирішувати події та продавати особисто, за це +10%.</p><p>Поки гра закрита, ферма заробляє далі, до ${8 + Sim.perk(S, 'night')} годин.</p><p>Карту можна тягнути, наближати колесом або двома пальцями. Поблизу з’являються назви будівель. Кнопка «До події» перемотує час, доки не з’явиться робота. Пробіл ставить паузу, клавіші 1, 2, 3 змінюють швидкість, 4 перемотує.</p><p>Гра зберігається в цьому браузері. Усі компанії та мережі вигадані.</p></div><div class="c"><h3>Нова гра</h3><p>Поточний прогрес буде стерто.</p><div class="row">${wipe ? '<button class="go bad" data-set="wipe2" data-k="w2">Так, стерти й почати</button><button class="alt" data-set="keep" data-k="w3">Залишити</button>' : '<button class="alt" data-set="wipe" data-k="w1">Почати спочатку</button>'}</div></div>`]
};
let wipe = false, sure = false;
const NAV = [['farm', 'Ферма', 'farm'], ['build', 'Будівлі', 'build'], ['market', 'Ринок', 'market'], ['lab', 'Наука', 'lab'], ['fin', 'Фінанси', 'fin'], ['goals', 'Цілі', 'goal']];
/* лічильники в меню: де є що робити просто зараз */
const BADGE = {
  farm: () => { const h = Object.keys(BUILD).map(k => Sim.hint(S, k)).filter(Boolean); return [h.length, h.some(a => a.bad)]; }, build: () => [Object.keys(BUILD).filter(k => S.b[k] < MAXLVL && !Sim.lock(S, k) && S.money >= Sim.upCost(S, k)).length + Object.keys(Sim.PERKS).filter(k => S.money >= Sim.perkCost(S, k) && !(Sim.PERKS[k].max <= Sim.perk(S, k))).length],
  market: () => [S.contracts.filter(c => !(c.wait > 0) && S.meat >= c.kg).length], lab: () => [S.b.lab && !S.research.cur ? Object.keys(RESEARCH).filter(k => !Sim.has(S, k) && S.lvl >= (RESEARCH[k].need || 1) && S.money >= RESEARCH[k].cost).length : 0]
};

/* ---------- Малювання HUD ---------- */
const lbs = {};
function makeLabels() { for (const id in World.POS) { const d = document.createElement('div'); d.className = 'lb'; $('labels').append(d); lbs[id] = d; } }
function drawLabels() {
  const cur = open && open.startsWith('b:') ? open.slice(2) : null;
  for (const id in lbs) {
    const gate = id === 'gate', lot = !gate && !S.b[id], lk = lot && Sim.lock(S, id), a = gate ? null : Sim.hint(S, id), name = gate ? 'КПП' : BUILD[id].name; let h = '';
    if (lot) { if (!lk) h = `<button class="pin plus${S.money < Sim.upCost(S, id) ? ' off' : ''}" data-b="${id}" data-k="lb-${id}" aria-label="Збудувати: ${name}">${ic(P.plus)}</button><div class="tag"><b>${name}</b><span>₴ ${short(Sim.upCost(S, id))}</span></div>`; }
    else { const s = state(id); if (a) h = actBtn(a); else if (prefs.labels !== 'off' && !(gate && !S.b.store)) h = pin(id, s, 'button', `data-b="${id}" data-k="lb-${id}" aria-label="${name}: ${s[0]}"`); h += `<div class="tag"><b>${name}</b><span class="${s[3] ? 'warn' : ''}">${s[0]}</span></div>`; }
    const el = lbs[id], was = el._h; el.classList.toggle('top', cur === id); set(el, h); if (was !== h) el._w = el.querySelector('.act')?.offsetWidth || 0;
  }
}
function placeLabels() {
  $('labels').className = prefs.labels === 'all' ? 'all' : World.view.zoom > 1.75 ? 'near' : ''; const put = [];
  for (const id in lbs) {
    let [x, y] = World.labelAt(id); const el = lbs[id], w = el._w;
    // кнопки дій не ховаються під верхньою смугою й не накладаються: нижня опускається, верхня піднімається
    if (w) {
      const min = phone.matches ? innerHeight <= 500 ? 106 : 158 : 0; if (y > 20 && y < min) y = min;
      for (let k = 0; k < 4; k++) { const o = put.find(p => Math.abs(p[0] - x) < (p[2] + w) / 2 + 4 && Math.abs(p[1] - y) < 52); if (!o) break; y = o[1] + (y >= o[1] || o[1] - 52 < min ? 52 : -52); }
      put.push([x, y, w]);
    }
    el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
  }
}
/* вузький екран: чотири головні показники з короткими числами */
const phone = matchMedia('(max-width:900px),(max-height:500px)');
const tiny = n => Math.abs(n) >= 1e6 ? dec2(n / 1e6) + ' млн' : Math.abs(n) >= 1e5 ? Math.round(n / 1e3) + ' тис' : fmt(n), dec2 = n => (Math.abs(n) < 100 ? n.toFixed(Math.abs(n) < 10 ? 2 : 1) : Math.round(n) + '').replace('.', ',');
/* число на рахунку біжить до нового значення */
let shown = null; const cashText = () => '₴ ' + (phone.matches ? tiny(shown) : fmt(shown));
function count(dt) { const d = S.money - shown; if (shown === null || Math.abs(d) < 1) { shown = S.money; return; } shown += Math.abs(d) < 40 ? d : d * Math.min(1, dt * 7); const b = $('res').querySelector('b'); if (b) b.textContent = cashText(); }
function hud() {
  shown ??= S.money;
  const sm = phone.matches;
  const day = Math.max(0, Sim.daily(S)), days = S.feed / Math.max(.01, Sim.feedNeed(S) * DAY);
  const R = [['money', 'fin', 'Рахунок', cashText(), S.run.length ? `+${tiny(day)}/день` : 'перша партія'], ['bird', 'farm', 'Птиця', sm ? tiny(Sim.birds(S)) : fmt(Sim.birds(S)), sm ? `з ${tiny(Sim.allCap(S))}` : S.chicks >= 1 ? `+${fmt(S.chicks)} курчат` : `місць ${fmt(Sim.allCap(S))}`], S.b.mill && ['feed', 'b:mill', 'Корм', dec(S.feed) + ' т', days > 99 ? 'досить' : `${sm ? '' : 'на '}${left(days * DAY)}`],
    !sm && S.b.elev && ['grain', 'goods', 'Зерно', fmt(S.grain) + ' т', `з ${fmt(Sim.capGrain(S.b.elev))}`], !sm && (S.b.hatch || S.b.parent) && ['egg', 'b:hatch', 'Яйця', fmt(S.eggs), `+${fmt(Sim.eggRate(S) * DAY)}/день`], S.b.store && ['meat', 'market', 'Продукція', sm ? dec(S.meat / 1e3) + ' т' : fmt(S.meat) + ' кг', sm ? `з ${dec(Sim.storeCap(S) / 1e3)} т` : `з ${fmt(Sim.storeCap(S))}`, S.full]].filter(Boolean);
  set($('res'), R.map(r => `<button class="r" data-open="${r[1]}" data-k="r-${r[0]}" aria-label="${r[2]}: ${r[3]}, ${r[4]}">${RI[r[0]]}<div><span>${r[2]}</span><b>${r[3]}</b><i class="${r[5] ? 'neg' : ''}">${r[4]}</i></div></button>`).join(''));
  set($('lvl'), `<p><b>Рів<span class="x">ень</span> ${S.lvl}</b></p>${bar(S.xp / Sim.xpNeed(S.lvl), 'gold')}<p>${fmt(S.xp)} / ${fmt(Sim.xpNeed(S.lvl))} XP</p>`);
  const h = S.t % DAY, night = h < 5 || h > 20, w = S.weather;
  set($('ck'), `<div class="w">${pic(night && w.k === 'sun' ? WX.moon : WX[w.k])}<b>${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor(h % 1 * 6) * 10).padStart(2, '0')}</b><span>День ${Math.floor(S.t / DAY) + 1}${sm ? '' : ', ' + SEASONS[Sim.season(S)].toLowerCase()}</span></div><span class="wt">${WNAME[w.k]}, ${w.temp > 0 ? '+' : ''}${w.temp}°C</span>`);
  set($('spd'), `${[0, 1, 3, 8].map(v => `<button class="${speed === v && !ff ? 'on' : ''}" data-spd="${v}" data-k="sp-${v}" aria-label="${v ? `Швидкість ${v}` : 'Пауза'}">${v ? v + '×' : ic(P.pause)}</button>`).join('')}<button class="ff${ff ? ' on' : ''}" data-ff data-k="sp-ff" aria-label="Перемотати до події">${ic(P.next)}<span>${ff ? 'Зупинити' : 'До події'}</span></button>`);
  set($('evl'), S.events.slice(0, 3).map(e => `<div class="ev">${EV[e.k]}<div>${e.title}<span>${e.text}</span></div></div>`).join(''));
  const ch = Sim.choiceView(S); $('choice').hidden = !ch;
  if (ch) set($('choice'), `<h2>${ch.name}</h2><p>${ch.text}</p>${ch.opts.map((o, i) => `<button class="${i ? 'alt' : 'go'} up${o.cost > S.money ? ' off' : ''}" data-act="choose" data-arg="${i}" data-k="ch-${i}"><div>${o.label}<span>${o.note}</span></div>${o.cost ? `<b>₴ ${short(o.cost)}</b>` : ''}</button>`).join('')}`);
  $('deals').hidden = !S.b.store || !!open; set($('dl'), S.contracts.map(dealRow).join(''));
  const q = goalNow(); $('goal').hidden = !q || !!open || !!ch; if (q) { $('goal').dataset.open = q.open || 'goals'; set($('goal'), `${ic(P.goal)}<b>${q.name}${q.goal > 1 ? `, ${short(Math.min(q.goal, q.val(S)))} / ${short(q.goal)}` : ''}</b><span>${questTip(q) || (q.pay ? `Нагорода ₴ ${fmt(q.pay)}` : '')}</span>`); }
  set($('news'), `<p>${S.news[Math.floor(performance.now() / 9000) % S.news.length]}</p>`);
  set($('nav'), NAV.map(([k, n, i]) => { const [c, bad] = BADGE[k] ? BADGE[k]() : [0]; return `<button class="${open === k ? 'on' : ''}" data-open="${k}" data-k="n-${k}">${ic(P[i])}${n}${c ? `<em class="${bad ? 'bad' : ''}">${c}</em>` : ''}</button>`; }).join(''));
  drawLabels(); if (open) try { panel(); } catch (e) { console.error(e); set($('pb'), '<p>Це вікно не відкрилося. Закрийте його, гра триває.</p>'); }
}
function panel() { const b = open.startsWith('b:') ? open.slice(2) : null; $('pt').textContent = b ? S.b[b] ? 'Будівля' : 'Ділянка' : PANELS[open][0]; set($('pb'), b ? card(b) : PANELS[open][1]()); }
function show(k) { if (k === 'goods') { tab = 'goods'; k = 'market'; } else if (k === 'market' && open !== k) tab = 'deals'; open = k; wipe = sure = false; $('panel').hidden = !open; $('pb').scrollTop = 0; World.mark(open && open.startsWith('b:') ? open.slice(2) : null); hud(); }
function openB(id) { if (id === 'gate') return show('market'); if (id === 'lab' && S.b.lab) return show('lab'); show('b:' + id); }
/* монети летять від будівлі до рахунку */
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
function coins(id) {
  if (still || ff || document.querySelectorAll('.coin').length > 24) return; const [x, y] = World.labelAt(id), q = $('res').firstElementChild?.getBoundingClientRect(); if (!q) return; const X = q.left + 26, Y = q.top + q.height / 2;
  for (let i = 0; i < 8; i++) { const c = document.createElement('i'); c.className = 'coin'; document.body.append(c); const a = Math.random() * 6.3, r = 24 + Math.random() * 40, p = (u, v, s) => `translate(${u}px,${v}px) scale(${s})`; c.animate([{ transform: p(x, y, .3), opacity: 0 }, { transform: p(x + Math.cos(a) * r, y - 20 + Math.sin(a) * r, 1), opacity: 1, offset: .3, easing: 'cubic-bezier(.5,0,.8,.4)' }, { transform: p(X, Y, .6), opacity: 1 }], { duration: 750 + i * 55, delay: i * 25, fill: 'both' }).onfinish = () => { c.remove(); if (i === 7) $('res').firstElementChild?.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.06)' }, { transform: 'scale(1)' }], 220); }; }
  Music.coin(); World.bounce(id);
}
function floatPay(id, t) { const d = document.createElement('div'); d.className = 'pay'; d.textContent = t; const [x, y] = World.labelAt(id); $('labels').append(d); d.animate([{ transform: `translate(${x}px,${y - 40}px) translateX(-50%)`, opacity: 1 }, { transform: `translate(${x}px,${y - 130}px) translateX(-50%)`, opacity: 0 }], { duration: 1900, easing: 'ease-out' }).onfinish = () => d.remove(); }
/* ---------- Перемотка до події: зупиняється, щойно з'являється нова робота чи новина ---------- */
const signs = () => new Set([...Object.keys(BUILD).flatMap(k => { const a = Sim.hint(S, k), n = !S.b[k] && !Sim.lock(S, k) && S.money >= Sim.upCost(S, k); const own = { ship: 'ship', live: 'ship', fill: 'fill', hatch: 'hatch', sow: 'harvest', harvest: 'harvest' }; return [a && !a.soft && !(S.stats.fills && S.auto[own[a.act]]) && a.act + k, n && 'new' + k]; }), ...S.contracts.map(c => !S.auto.trade && !(c.wait > 0) && S.meat >= c.kg && 'deal' + c.id), ...Object.keys(Sim.PERKS).map(k => S.money >= Sim.perkCost(S, k) && 'perk' + k), S.choice && 'choice', S.full && 'full', 'lvl' + S.lvl, 'lab' + S.research.done.length, 'q' + S.quests.length].filter(Boolean));
function forward(on) { ff = on && !S.choice ? { seen: signs(), end: S.t + 10 * DAY } : null; if (ff) { show(null); if (!speed) speed = 1; } hud(); }
function run(dt) {
  if (!ff) { if (speed) Sim.advance(S, dt * HPS * speed); return; }
  for (let left = dt * 26; left > 0 && ff; left -= .5) {
    Sim.advance(S, Math.min(.5, left)); if (!ff) break; const now = signs();
    if (S.t > ff.end || [...now].some(k => !ff.seen.has(k))) { ff = null; hud(); } else ff.seen = now;
  }
}
const savePrefs = () => { try { localStorage.setItem('chubatka-prefs', JSON.stringify(prefs)); } catch (e) { /* сховище недоступне */ } };

/* ---------- Події вводу ---------- */
document.addEventListener('pointerdown', e => { if (e.target.closest('button')) down = true; }); for (const n of ['pointerup', 'pointercancel']) document.addEventListener(n, () => setTimeout(() => down = false));
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || (dragged && b.closest('#labels'))) return; const d = b.dataset;
  if (d.act) { if (ff) ff = null; const m0 = S.money, er = Sim.act(S, d.act, d.arg); if (er) { toast(er, 'bad'); beep(180, 140); } else { World.sync(); if (d.act === 'fill' || d.act === 'treat') World.bounce(d.arg); if (d.act === 'care') floatPay(d.arg, 'Ріст +3%'); if (d.act === 'rebirth') { ff = held = null; speed = 1; World.setState(S); World.home(); show(null); toast(`Нова ферма: усі ціни +${S.stars * 25}%`, 'ok'); } if (d.act === 'choose' && held !== null) { speed = speed || held; held = null; } beep(520, 660); if (S.money > m0 + 1000 && (d.act === 'deal' || d.act === 'live' || d.act.startsWith('sell'))) { const at = d.act === 'live' ? d.arg : 'store'; coins(at); floatPay(at, '+₴ ' + fmt(S.money - m0)); } } hud(); save(); }
  else if (d.open) show(open === d.open ? null : d.open); else if (d.tab) { tab = d.tab; $('pb').scrollTop = 0; hud(); } else if (d.b) openB(d.b); else if (d.spd) { speed = +d.spd; ff = null; held = null; hud(); } else if ('ff' in d) forward(!ff); else if (d.z) World.zoom(+d.z); else if ('home' in d) World.home(); else if (b.id === 'px') show(null); else if ('back' in d) { $('back').hidden = true; beep(523, 659, 784); }
  else if (d.set) { if (d.set === 'sound') prefs.sound = !prefs.sound; if (d.set === 'music') prefs.music = !prefs.music; Music.set(prefs); if (d.set.startsWith('lb-')) prefs.labels = d.set.slice(3); savePrefs(); if (d.set === 'wipe') wipe = true; if (d.set === 'keep') wipe = sure = false; if (d.set === 'sure') sure = true; if (d.set === 'wipe2') { S = Sim.fresh(); ff = held = null; speed = 1; World.setState(S); save(); World.home(); return show(null); } hud(); }
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') show(null); else if (e.code === 'Space' && !e.target.closest('button')) { speed = speed ? 0 : 1; ff = held = null; hud(); } else if (e.key === '4') forward(!ff); else if ('123'.includes(e.key)) { speed = [1, 3, 8][e.key - 1]; ff = held = null; hud(); } });
/* Тягнути карту можна з будь-якої точки, також із підпису будівлі. */
addEventListener('pointerup', () => { if (dragged && pts.size <= 1) World.release(); }, true);
const map = $('map'), pts = new Map(); let moved = 0, pinch = 0, onMap = false, dragged = false;
document.addEventListener('pointerdown', e => {
  dragged = false; onMap = e.target === map; if (!onMap && !e.target.closest('#labels')) return;
  pts.set(e.pointerId, [e.clientX, e.clientY]); moved = pts.size === 1 ? 0 : 99; pinch = 0;
});
document.addEventListener('pointermove', e => {
  const p = pts.get(e.pointerId); if (!p) { if (e.pointerType === 'mouse' && e.target === map) { const id = World.pickAt(e.clientX, e.clientY); map.style.cursor = id ? 'pointer' : ''; if (!open || !open.startsWith('b:')) World.mark(id); } return; }
  const dx = e.clientX - p[0], dy = e.clientY - p[1]; moved += Math.abs(dx) + Math.abs(dy); pts.set(e.pointerId, [e.clientX, e.clientY]);
  if (moved > 6 && !dragged) { dragged = true; map.classList.add('drag'); try { map.setPointerCapture(e.pointerId); } catch (x) { /* вказівник уже відпущено */ } }
  if (pts.size === 1) { if (dragged) World.drag(dx, dy); } else { const [a, b] = [...pts.values()], L = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) World.zoom(L / pinch, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); pinch = L; World.pan(dx / 2, dy / 2); }
});
const lift = e => { if (!pts.delete(e.pointerId)) return; map.classList.remove('drag'); pinch = 0; if (e.type === 'pointerup' && onMap && moved <= 6) { const id = World.pickAt(e.clientX, e.clientY); id ? openB(id) : show(null); } }; document.addEventListener('pointerup', lift); document.addEventListener('pointercancel', lift);
map.addEventListener('wheel', e => { e.preventDefault(); World.zoom(Math.exp(-e.deltaY * .0014), e.clientX, e.clientY); }, { passive: false });

/* ---------- Збереження ---------- */
let saved = 0; function save() { S.seen = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* сховище недоступне */ } }
function load(hot) {
  let d = hot && hot.v ? hot : null; if (!d) try { d = JSON.parse(localStorage.getItem(KEY)); } catch (e) { /* почнемо нову */ }
  const f = Sim.fresh(); if (!d || d.v !== 2) return f;
  f.eco = 1; for (const k of ['b', 'perks', 'houses', 'auto', 'rep', 'stats', 'research', 'price', 'old']) d[k] = { ...f[k], ...d[k] }; return { ...f, ...d };
}

/* ---------- Дохід, поки гравця не було: година гри за 40 с, до 8 годин (більше з «Нічною зміною») ---------- */
function welcome(sec) {
  if (sec < 90 || !S.stats.fills) return; const top = 8 + Sim.perk(S, 'night'), h = Math.min(sec / 3600, top), a = Sim.away(S, h * 90); save();
  if (a.sum < 1000) return; const m = Math.round(h * 60);
  $('back').innerHTML = `<h2>З поверненням!</h2><p>Вас не було ${sec / 3600 > top ? `понад ${top} год` : m < 60 ? `${m} хв` : `${Math.floor(m / 60)} год ${m % 60} хв`}. Ферма працювала сама.</p><div class="big pos">+₴ ${short(a.sum)}</div>${a.flocks ? kv('Вирощено партій', a.flocks) : ''}${a.deals ? kv('Виконано контрактів', a.deals) : ''}${a.lvls ? kv('Нових рівнів', a.lvls) : ''}<div class="row"><button class="go" data-back data-k="bk">Забрати</button></div>`; $('back').hidden = false;
}
/* ---------- Запуск ---------- */
const fit = () => { World.resize(innerWidth, innerHeight); };
function start(hot) {
  if (S) return; S = load(hot);
  Sim.onNote((k, d) => { if (k === 'bad') { beep(300, 220, 160); toast(d, 'bad'); } if (k === 'quest' && d) { toast(`${d.name}: виконано${d.pay ? `, +₴ ${fmt(d.pay)}` : ''}`, 'ok'); beep(523, 659, 784, 1046); } if (k === 'level') { toast(`Рівень ${d.lvl}${d.open.length ? '. Доступно: ' + d.open.join(', ') : ''}`, 'ok'); beep(440, 554, 659, 880); for (const id in BUILD) if (S.b[id]) { const p = World.POS[id]; FX.burst(p.x, 7, p.z, undefined, 14); } }
    if (k === 'sold') { coins(d.id); return floatPay(d.id, '+₴ ' + short(d.sum)); } if (k === 'choice') { ff = null; held = speed; speed = 0; beep(587, 784); show(null); } if (k === 'outcome') toast(d.text, d.k === 'bad' ? 'bad' : 'ok');
    World.send[k] && World.send[k](d); });
  $('gear').innerHTML = ic(P.gear);
  try { World.init(map, S); } catch (e) { console.error(e); $('lt').textContent = 'Для гри потрібен WebGL. Увімкніть апаратне прискорення або відкрийте гру в іншому браузері.'; return; }
  const gone = S.seen ? (Date.now() - S.seen) / 1000 : 0; Sim.adopt(S);
  if (S.choice) { held = 1; speed = 0; }
  makeLabels(); fit(); World.home(); addEventListener('resize', fit); hud(); placeLabels(); $('load').classList.add('bye'); setTimeout(() => $('load')?.remove(), 500); Music.set(prefs);
  document.fonts?.load('900 40px "Exo 2"', 'Чубатка').then(() => World.relabel()).catch(() => {});
  let last = performance.now(), next = 0;
  const loop = now => { requestAnimationFrame(loop); const dt = Math.min(.1, (now - last) / 1000); last = now; run(dt); count(dt); World.frame(now / 1000, dt, ff ? 8 : speed); placeLabels(); if (now > next && !down) { next = now + 250; World.sync(); hud(); const hr = S.t % DAY; Music.mood(hr < 5 || hr > 20, S.weather.k === 'rain'); if (now - saved > 5000) { saved = now; save(); } } };
  welcome(gone); requestAnimationFrame(loop); addEventListener('pagehide', save); let hid = 0;
  document.addEventListener('visibilitychange', () => { if (document.hidden) { hid = Date.now(); save(); } else if (hid) { const s = (Date.now() - hid) / 1000; hid = 0; welcome(s); World.sync(); hud(); } });
  window.claude?.hot?.snapshot?.(() => S); window.__game = { get S() { return S; }, World };
}
const hot = window.claude?.hot; if (hot?.ready) hot.ready(start); else start(hot?.data ?? {});
})();
