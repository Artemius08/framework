(function () {
'use strict';
const { BUILD, GOODS: MENU, BUYERS, HOUSES, RECIPES, RESEARCH, QUESTS, ACHIEVEMENTS, SEASONS, MAXLVL, DAY, fmt, dec } = Sim;
const $ = id => document.getElementById(id), KEY = 'chubatka-save-2', HPS = .6; // ігрових годин за секунду на швидкості 1×
let S, speed = 1, ff = null, held = null, open = null, down = false, tab = 'deals', prefs = { sound: true, music: true, labels: 'pins' };
try { prefs = { ...prefs, ...JSON.parse(localStorage.getItem('chubatka-prefs')) }; } catch (e) { /* типові налаштування */ }

/* ---------- Іконки: об'ємні картинки з Blender і кілька лінійних знаків ---------- */
/* картинки лежать у скриптах (assets/icons.js, assets/faces.js), тож працюють і з диска, і з будь-якого хостингу */
const PICS = {}, unpack = () => { for (const o of window.UI_PICS.splice(0)) for (const k in o) PICS[k] = URL.createObjectURL(new Blob([Uint8Array.from(atob(o[k]), c => c.charCodeAt(0))], { type: 'image/webp' })); };
unpack(); for (const k of ['coin', 'heart']) document.documentElement.style.setProperty('--' + k, `url(${PICS[k]})`);
const ic = (d, c = '') => `<svg class="i ${c}" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const P = { plus: '<path d="M12 5v14M5 12h14"/>', pause: '<path d="M9 5v14M15 5v14"/>', next: '<path d="M4 5l7 7-7 7zM13 5l7 7-7 7z"/>', ok: '<path d="M5 13l5 5L20 7"/>' };
const img = (n, c = '') => `<img class="im ${c}" src="${PICS[n] || PICS.farm}" alt="" draggable="false" decoding="sync">`;
/* портрет будівлі на потрібному рівні */
const face = (id, l = S.b[id]) => id === 'field' ? img('grain', 'sm') : id === 'gate' ? img('truck', 'sm') : img(`b-${HOUSES.includes(id) ? 'house' : id}-${Sim.clamp(l, 1, MAXLVL)}`);
const pic = d => `<svg viewBox="0 0 32 32" aria-hidden="true">${d}</svg>`;
const RI = { money: 'coin', bird: 'bird', feed: 'feed', grain: 'grain', egg: 'egg', meat: 'meat' };
const WX = { sun: '<circle cx="16" cy="16" r="6.5" fill="#ffd23f"/><path d="M16 3v4M16 25v4M3 16h4M25 16h4M7 7l3 3M22 22l3 3M25 7l-3 3M10 22l-3 3" stroke="#ffd23f" stroke-width="2.5" stroke-linecap="round"/>', moon: '<path d="M21 4a12 12 0 1 0 7 17A11 11 0 0 1 21 4z" fill="#cfdcff"/>', cloud: '<path d="M8 24a6 6 0 0 1 0-12 8 8 0 0 1 15 1 5.5 5.5 0 0 1 1 11z" fill="#c8dbe8"/>' };
WX.rain = WX.cloud + '<path d="M10 26l-1 4M16 26l-1 4M22 26l-1 4" stroke="#48aef7" stroke-width="2" stroke-linecap="round"/>'; WX.snow = WX.cloud + '<g fill="#fff"><circle cx="10" cy="28" r="1.5"/><circle cx="16" cy="29" r="1.5"/><circle cx="22" cy="28" r="1.5"/></g>';
const WNAME = { sun: 'Ясно', cloud: 'Хмарно', rain: 'Дощ', snow: 'Сніг' };
const dot = (c, d) => pic(`<circle cx="16" cy="16" r="15" fill="${c}"/><g fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${d}</g>`);
const EV = { bad: dot('#e8483b', '<path d="M16 8v9M16 23v.1"/>'), ok: dot('#23a55f', '<path d="M9 16l5 5 9-10"/>'), truck: dot('#d98a10', '<path d="M6 11h11v9H6zM17 14h5l3 3v3h-8"/>'), lab: dot('#7a63d8', '<path d="M13 8h6M14 8v6l-4 9h12l-4-9V8"/>'), star: dot('#c79a10', '<path d="M16 8l2.5 5.5 6 .5-4.5 4 1.5 6-5.5-3-5.5 3 1.5-6-4.5-4 6-.5z"/>'), egg: dot('#c98a4a', '<path d="M16 8c4 0 6 5 6 9a6 6 0 0 1-12 0c0-4 2-9 6-9z"/>'), build: dot('#2d84c9', '<path d="M9 23V13l7-5 7 5v10z"/>') };
const EM = { torb: '<path d="M6 8h12l1 12H5zM9 10V7a3 3 0 0 1 6 0v3"/>', poly: '<path d="M3 11h18a9 9 0 0 1-18 0zM8 20h8M9 7c0-2 2-2 2-4M14 7c0-2 2-2 2-4"/>', gurt: '<path d="M3 20V9l9-5 9 5v11M7 20v-7h10v7M7 16h10"/>', nord: '<path d="M12 3v18M3 12h18M6 6l12 12M18 6L6 18"/>' };
const emb = w => `<span class="em" style="background:${BUYERS[w].color}">${ic(EM[w])}</span>`;

/* ---------- Звук: короткі синтезовані тони ---------- */
const beep = (...n) => Music.beep(...n);
function toast(t, c = '', i = '') { const d = document.createElement('div'); if (i) d.innerHTML = img(i); d.append(t); d.className = c; $('toasts').append(d); while ($('toasts').children.length > 3) $('toasts').firstChild.remove(); setTimeout(() => { d.classList.add('bye'); setTimeout(() => d.remove(), 220); }, 2900); }

/* Оновлюємо лише те, що змінилося: картинки не миготять, смуги рухаються плавно, фокус не губиться. */
function morph(a, b) {
  for (let i = 0; i < b.childNodes.length; i++) {
    const n = b.childNodes[i], o = a.childNodes[i];
    if (!o) { a.append(...[...b.childNodes].slice(i).map(x => x.cloneNode(true))); break; }
    if (o.nodeName !== n.nodeName || (o.dataset && o.dataset.k !== n.dataset.k)) { o.replaceWith(n.cloneNode(true)); continue; }
    if (n.nodeType === 3) { if (o.data !== n.data) o.data = n.data; continue; }
    for (const x of [...o.attributes]) if (!n.hasAttribute(x.name)) o.removeAttribute(x.name); for (const x of n.attributes) if (o.getAttribute(x.name) !== x.value) o.setAttribute(x.name, x.value);
    morph(o, n);
  }
  while (a.childNodes.length > b.childNodes.length) a.lastChild.remove();
}
const tpl = document.createElement('template');
const set = (el, h) => { if (el._h === h) return; const k = el.contains(document.activeElement) && document.activeElement.dataset.k; el._h = h; tpl.innerHTML = h; morph(el, tpl.content); if (k && document.activeElement.dataset.k !== k) el.querySelector(`[data-k="${CSS.escape(k)}"]`)?.focus({ preventScroll: true }); };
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
  proc: () => { const o = S.goods, c = Sim.procCap(S.b.proc), g = MENU[S.product]; return kv('Готова продукція', `${fmt(o.kg)} / ${fmt(c)} кг`) + bar(o.kg / c) + kv('Стан', o.kg >= c - 1 ? 'Зупинено: комори повні' : S.working ? `Працює, ${dec(Sim.procRate(S.b.proc) * g.speed * DAY / 1000)} т на день` : 'Чекає на м’ясо', o.kg >= c - 1 ? 'neg' : '') + `<div class="seg pick">${Object.entries(MENU).map(([k, r]) => `<button class="${S.product === k ? 'on' : ''}" data-act="product" data-arg="${k}" data-k="pd-${k}">${img(k)}${r.name}<small>ціна ×${(r.mul + '').replace('.', ',')}</small></button>`).join('')}</div><p>${g.note}.</p>${autoBox('first', 'Спершу м’ясо для контрактів')}<div class="row">${btn('sellGoods', .5, 'Продати половину гуртом', { alt: 1, off: o.kg < 200 })}</div>`; },
  shop: () => till('shop'), cafe: () => till('cafe'),
  lab: () => `<div class="row"><button class="go" data-open="lab" data-k="golab">${S.research.cur ? 'Триває: ' + RESEARCH[S.research.cur].name : 'Обрати дослідження'}</button></div>`
};
/* каса магазину й кафе */
function till(id) {
  const t = S.tills[id], r = Sim.RETAIL[id], g = Sim.guests(S, id), v = t.sum * 1.1 * (1 - Sim.fee(S));
  return kv('У касі', `₴ ${fmt(t.sum)}`) + bar(t.h / Sim.TILL, 'gold') + kv('Стан', S.goods.kg < 1 ? 'Чекає на продукцію цеху' : `Продає ${dec(r.rate(S.b[id]) * g * DAY / 1000)} т на день`) + kv('Ціна за кг', `₴ ${dec(Sim.goodsPrice(S, r.k))}`) + (id === 'cafe' ? kv('Відвідувачі', g > 1 ? 'Сонячно, повна тераса' : g < 1 ? 'Негода, гостей менше' : 'Звичайний день', g > 1 ? 'pos' : g < 1 ? 'neg' : '') : '') + `<div class="row">${btn('till', id, `<span>Забрати касу</span>${price(v, true)}`, { off: t.sum < 1, c: 'up' })}</div><p>Бригада забирає касу й сама. Особисто ви отримаєте на 10% більше.</p>`;
}
/* ділянка за річкою */
function landCard(big) {
  const L = Sim.LAND, lk = S.lvl < L.need, b = btn('land', '', lk ? `<span class="lk">${img('lock')}Потрібен рівень ${L.need}</span>` : `<span>${big ? "Купити ділянку" : "Купити"}</span>${price(L.cost, S.money >= L.cost)}`, { off: lk || S.money < L.cost, c: 'up' });
  return big ? `<div class="hero land">${['cafe', 'proc', 'shop'].map(k => face(k, 3)).join('')}</div><div class="c"><h3>${L.name}</h3><p>${L.why}. М’ясо перетвориться на нагетси, ковбаски й паштет, а продавати їх будете самі.</p>${b}</div>` : `<div class="bc${lk ? ' lock' : ''}"><button class="pic" data-open="land" data-k="pc-land" aria-label="${L.name}">${img('land', 'sm')}</button><div class="tx"><h3>${L.name}</h3><p>${L.why}</p>${b}</div></div>`;
}
const pc = v => Math.round(v * 100) + '%';
/* «місткість 14 000 кг» і «місткість 26 000 кг» -> місткість 14 000 → 26 000 кг */
function step(a, b) {
  const A = a.split(' '), B = b.split(' '), m = Math.min(A.length, B.length); let i = 0, j = 0; while (i < m && A[i] === B[i]) i++; while (j < m - i && A[A.length - 1 - j] === B[B.length - 1 - j]) j++;
  const x = A.slice(i, A.length - j), y = B.slice(i, B.length - j); return x.length !== 1 || y.length !== 1 ? `<b>${b}</b>` : `${A.slice(0, i).join(' ')} ${x[0]} <em>→</em> <b>${y[0]}</b> ${A.slice(A.length - j).join(' ')}`;
}
const price = (c, can) => `<b class="pr${can ? '' : ' no'}">${img('coin')}${short(c)}</b>`;
function upBtn(id) {
  const l = S.b[id]; if (l >= MAXLVL) return `<div class="max">${img('star')}Найвищий рівень</div>`;
  const c = Sim.upCost(S, id), lk = Sim.lock(S, id);
  return btn('build', id, lk ? `<span class="lk">${img('lock')}${lk}</span>` : `<span>${l ? 'Покращити' : 'Збудувати'}</span>${price(c, S.money >= c)}`, { off: lk || S.money < c, c: 'up', alt: !lk && l && open && open.startsWith('b:') && DETAIL[HOUSES.includes(id) ? 'house' : id](id).includes('class="go') });
}
const pips = l => `<span class="pips" role="img" aria-label="Рівень ${l} з 5">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= l ? 'on' : ''}"></i>`).join('')}</span>`;
/* у списку будівництва */
function card(id) {
  const l = S.b[id], b = BUILD[id], lk = Sim.lock(S, id);
  return `<div class="bc${lk ? ' lock' : ''}"><button class="pic" data-b="${id}" data-k="pc-${id}" aria-label="${b.name}">${face(id, l + 1)}${l ? `<i class="lv">Рів ${l}</i>` : ''}</button><div class="tx"><h3>${b.name}</h3>${l ? `<p class="st">${step(b.eff(l), b.eff(l + 1))}</p>` : `<p>${b.why}</p><p class="st"><b>${b.eff(1)}</b></p>`}${upBtn(id)}</div></div>`;
}
/* окреме вікно будівлі */
function sheet(id) {
  const l = S.b[id], b = BUILD[id], in_ = l ? DETAIL[HOUSES.includes(id) ? 'house' : id](id) : '';
  return `<div class="hero">${face(id, l || 1)}${l ? pips(l) : ''}</div>${in_ ? `<div class="c">${in_}</div>` : ''}<div class="c"><h3>${l >= MAXLVL ? 'Максимум' : l ? `Рівень ${l + 1}` : 'Нова будівля'}</h3>${l ? '' : `<p>${b.why}</p>`}<p class="st">${l && l < MAXLVL ? step(b.eff(l), b.eff(l + 1)) : `<b>${b.eff(Math.max(1, l))}</b>`}</p>${upBtn(id)}</div>`;
}
const autoBox = (k, t) => `<button class="tg ${S.auto[k] ? 'on' : ''}" role="switch" aria-checked="${S.auto[k]}" data-act="auto" data-arg="${k}" data-k="au-${k}"><span>${t}</span><i></i></button>`;

/* ---------- Стан будівлі одним рядком: [текст, прогрес, колір, тривога] ---------- */
const BI = { field: 'grain', elev: 'grain', mill: 'feed', parent: 'egg', hatch: 'chick', kill: 'meat', store: 'truck', vet: 'cross', fuel: 'fuel', pump: 'drop', lab: 'lab', gate: 'truck', proc: 'nug', shop: 'bag', cafe: 'cup', land: 'land' };
const icon = id => img(BI[id] || 'bird');
const ST = {
  field: () => S.field.cut ? ['Жнива', S.field.cut, 'gold'] : !S.field.sown ? ['Не засіяно', 0] : [`Достигло ${pc(S.field.g)}`, S.field.g, 'gold'], elev: () => [`${fmt(S.grain)} / ${fmt(Sim.capGrain(S.b.elev))} т`, S.grain / Sim.capGrain(S.b.elev), 'gold'],
  mill: () => [`Корм ${fmt(S.feed)} т`, S.feed / Sim.feedCap(S)], parent: () => [`${fmt(Sim.eggRate(S) * DAY)} яєць/день`, 1], hatch: () => S.hatch.n ? [`Вивід через ${left((1 - S.hatch.p) * 48)}`, S.hatch.p] : ['Вільний', 0],
  house: id => { const h = S.houses[id]; return h.n ? [h.sick ? 'Хвороба' : `${fmt(h.n)} гол., ${Sim.weight(S, h.p).toFixed(1).replace('.', ',')} кг`, h.p, h.p >= .97 ? '' : 'blue', h.sick] : [h.rest > 0 ? 'Прибирання' : 'Порожній', 0]; },
  kill: () => [S.full ? 'Зупинено: склад повний' : S.kill.n ? `${fmt(S.kill.n)} у черзі` : 'Чекає на птицю', S.kill.n ? 1 : 0, '', S.full], store: () => [`${fmt(S.meat)} / ${fmt(Sim.storeCap(S))} кг`, S.meat / Sim.storeCap(S), '', S.full],
  vet: () => ['Ризик ' + riskWord(), 1], fuel: () => [`Доставка −${S.b.fuel * 12}%`, 1], pump: () => [`Ріст +${S.b.pump * 4}%`, 1], lab: () => S.research.cur ? [RESEARCH[S.research.cur].name, S.research.p, 'blue'] : ['Вільна', 0],
  proc: () => S.goods.kg >= Sim.procCap(S.b.proc) - 1 ? ['Комори повні', 1, '', true] : S.working ? [`${MENU[S.product].name}, ${fmt(S.goods.kg)} кг`, S.goods.kg / Sim.procCap(S.b.proc)] : ['Чекає на м’ясо', 0], shop: () => tillSt('shop'), cafe: () => tillSt('cafe'), land: () => ['Ділянка продається', 0], gate: () => ['Доставка й контракти', 0]
};
const tillSt = id => S.tills[id].sum < 1 && S.goods.kg < 1 ? ['Чекає на продукцію', 0] : [`У касі ₴ ${short(S.tills[id].sum)}`, S.tills[id].h / Sim.TILL, 'gold'];
const state = id => ST[HOUSES.includes(id) ? 'house' : id](id), COL = { gold: 'var(--gold)', blue: 'var(--blue)' };
const pin = (id, s, tag = 'span', at = '') => `<${tag} class="pin${s[3] ? ' warn' : ''}${s[1] ? '' : ' idle'}" style="--p:${Sim.clamp(s[1], 0, 1).toFixed(3)};--c:${s[3] ? 'var(--bad)' : COL[s[2]] || 'var(--go)'}" ${at}>${icon(id)}</${tag}>`;
const AI = { fill: 'chick', live: 'coin', ship: 'meat', treat: 'cross', sow: 'grain', harvest: 'grain', hatch: 'egg', care: 'heart', till: 'coin' };
const actBtn = a => `<button class="act${a.bad ? ' bad' : a.soft ? ' soft' : ''}" data-act="${a.act}" data-arg="${a.arg ?? ''}" data-k="${a.act}-${a.arg ?? ''}">${img(AI[a.act])}${a.label}</button>`;

/* ---------- Ринок ---------- */
const trend = k => { const d = S.price[k] / S.old[k] - 1; return Math.abs(d) < .004 ? '' : `<span class="${d > 0 ? 'pos' : 'neg'}"> ${d > 0 ? '▲' : '▼'}</span>`; };
const GOODS = {
  feed: () => ['Корм', fmt(Sim.feedPrice(S)) + ' за т', S.b.mill ? `Свого ${dec(S.feed)} з ${Sim.feedCap(S)} т, на день треба ${dec(Sim.feedNeed(S) * DAY)} т` : `Привозить постачальник, на день треба ${dec(Sim.feedNeed(S) * DAY)} т. Вартість вираховують з продажу партії`, '', 'grain'],
  grain: () => ['Зерно', fmt(S.price.grain) + ' за т', `У силосах ${fmt(S.grain)} з ${fmt(Sim.capGrain(S.b.elev))} т`, btn('buyGrain', 50, 'Купити 50 т', { off: S.money < 50 * S.price.grain }) + btn('sellGrain', 50, 'Продати 50 т', { alt: 1, off: S.grain < 1 }), 'grain'],
  meat: () => ['М’ясо гуртом', `${dec(Sim.spot(S))} за кг`, `На складі ${fmt(S.meat)} кг.${S.glut > .05 ? ` Ринок насичений: ціна −${pc(S.glut)}` : ' Великі обсяги збивають ціну'}`, btn('sellMeat', .25, 'Чверть', { alt: 1, off: S.meat < 400 }) + btn('sellMeat', .5, 'Половину', { alt: 1, off: S.meat < 200 }) + btn('sellMeat', 1, 'Усе', { alt: 1, off: S.meat < 100 }), 'meat'],
  goods: () => [MENU[S.product].name, `${dec(Sim.goodsPrice(S))} за кг`, `Готової продукції ${fmt(S.goods.kg)} кг. Магазин і кафе продають дорожче`, btn('sellGoods', .5, 'Продати половину', { alt: 1, off: S.goods.kg < 200 }), 'meat', S.product],
  egg: () => ['Яйця', `${dec(S.price.egg)} за шт.`, `Є ${fmt(S.eggs)}`, btn('sellEggs', '', 'Продати половину', { alt: 1, off: S.eggs < 400 }), 'egg'],
  bird: () => ['Жива птиця', `${dec(Sim.livePrice(S))} за кг`, 'Продається з картки пташника, від 1,3 кг', '', 'meat'],
  chick: () => ['Курчата', `${dec(S.price.chick)} за голову`, 'Привозять під час заселення, оплата з продажу партії', '', 'chick']
};
function goods(k, bare) { const g = GOODS[k](); return bare ? `<div class="row">${g[3]}</div>` : `<div class="c g"><div class="gi">${img(g[5] || k)}</div><b>${g[0]}</b><span class="pr">₴ ${g[1]}${trend(g[4])}</span><small>${g[2]}</small>${g[3] ? `<div class="row">${g[3]}</div>` : ''}</div>`; }
const dealRow = c => c.wait > 0 ? `<div class="d">${emb(c.who)}<b>${BUYERS[c.who].name}</b><small>Нова пропозиція через ${left(c.wait)}</small></div>` : `<div class="d">${emb(c.who)}<b>${BUYERS[c.who].name}${c.rush ? ' <mark>терміново</mark>' : ''}</b><small>${fmt(c.kg)} кг по ₴ ${c.price}, ще ${left(c.left)}</small>${btn('deal', c.id, 'Виконати', { off: S.meat < c.kg })}</div>`;
const tabs = l => `<div class="tabs">${l.map(([k, n]) => `<button class="${tab === k ? 'on' : ''}" data-tab="${k}" data-k="tb-${k}">${n}</button>`).join('')}</div>`;
/* контракт як накладна: кому, скільки, що на складі, скільки заплатять */
const hearts = n => `<span class="hearts" role="img" aria-label="Довіра ${Math.min(n, 10)} з 10">${[1, 2, 3, 4, 5].map(i => `<i style="--f:${Sim.clamp(n / 2 - i + 1, 0, 1) * 100}%"></i>`).join('')}</span>`;
function order(c) {
  const b = BUYERS[c.who], ok = S.meat >= c.kg, head = `<header style="background:${b.color}">${emb(c.who)}<h3>${b.name}</h3>${hearts(S.rep[c.who])}</header>`;
  if (c.wait > 0) return `<div class="ord off">${head}<p>Нова пропозиція через ${left(c.wait)}</p></div>`;
  return `<div class="ord">${head}<div class="in"><div class="gi">${img('meat')}</div><div><b>${fmt(Math.min(S.meat, c.kg))} / ${fmt(c.kg)} кг</b>${bar(S.meat / c.kg, ok ? '' : 'gold')}<small>₴ ${c.price} за кг, ще ${left(c.left)}${c.rush ? ' <mark>терміново</mark>' : ''}</small></div></div><div class="row">${btn('deal', c.id, `<span>Виконати</span>${price(Sim.dealPay(S, c) * 1.1 * (1 - Sim.fee(S)) - Sim.haul(S, c.kg), ok)}`, { off: !ok, c: 'up' })}${btn('skip', c.id, 'Відмовити', { alt: 1, c: 'sk' })}</div></div>`;
}
function dealsTab() {
  if (!S.b.store) return `<div class="c mid">${img('truck', 'xl')}<h3>Контракти ще закриті</h3><p>Торгові мережі купують м’ясо значно дорожче за гуртовий ринок. Потрібні склад і забійний комплекс.</p><div class="row"><button class="go" data-open="build" data-k="gob">До будівництва</button></div></div>`;
  const next = Object.values(BUYERS).filter(b => b.research ? !Sim.has(S, b.research) : S.lvl < b.lvl);
  return S.contracts.map(order).join('') + `<div class="c">${kv('На складі', `${fmt(S.meat)} кг`)}${kv('Гуртова ціна для порівняння', `₴ ${dec(Sim.spot(S))} за кг`)}${autoBox('trade', 'Бригада продає сама')}<p>Особисто виконаний контракт дає на 10% більше. Відмова коштує одиницю довіри.</p></div>` + next.map(b => `<div class="c lockd">${img('lock')}<div><h3>${b.name}</h3><p>${b.research ? 'Потрібен експортний сертифікат' : `Відкриється на рівні ${b.lvl}`}</p></div></div>`).join('');
}
const questTip = q => q.id === 'live' && HOUSES.some(h => S.houses[h].p >= .97) ? 'Птиця набрала вагу. Натисніть «Продати» над пташником.' : q.tip || '';
const goalNow = () => QUESTS.find(q => !S.quests.includes(q.id));
/* наслідки подій, що діють зараз */
const effects = () => S.mods.length ? `<div class="c"><h3>Діє зараз</h3>${S.mods.map(m => kv(m.name, `${m.k === 'risk' ? `ризик хвороб ×${m.f}` : `${m.k === 'grow' ? 'ріст' : 'ціни'} ${m.f < 1 ? '−' : '+'}${Math.round(Math.abs(m.f - 1) * 100)}%`}, ще ${left(m.until - S.t)}`, (m.k === 'risk') === m.f > 1 ? 'neg' : 'pos')).join('')}</div>` : '';
/* нескінченні покращення й перезапуск ферми */
const PI = { brand: 'star', breed: 'ripe', diet: 'feed', night: 'moon' };
const biz = () => Object.entries(Sim.PERKS).map(([k, b]) => { const l = Sim.perk(S, k), c = Sim.perkCost(S, k), end = b.max && l >= b.max; return `<div class="bc"><div class="pic">${img(PI[k], 'sm')}${l ? `<i class="lv">Рів ${l}</i>` : ''}</div><div class="tx"><h3>${b.name}</h3><p class="st">${end ? `<b>${b.eff(l)}</b>` : l ? step(b.eff(l), b.eff(l + 1)) : `<b>${b.eff(1)}</b>`}</p>${end ? `<div class="max">${img('star')}Найвищий рівень</div>` : btn('perk', k, `<span>Покращити</span>${price(c, S.money >= c)}`, { off: S.money < c, c: 'up' })}</div></div>`; }).join('') + star();
function star() {
  const n = Sim.starsFor(S), next = (n + 1) ** 2 * 30e6;
  return `<div class="c"><h3>Нова ферма${S.stars ? `<span class="pos">★ ${S.stars}, ціни +${S.stars * 25}%</span>` : ''}</h3><p>Продайте господарство й почніть спочатку. Кожна зірка назавжди підвищує всі ціни на 25%.</p>${kv('Зірок за продаж зараз', n)}${kv('Виручка до наступної зірки', `₴ ${short(S.stats.earned)} / ${short(next)}`)}${bar(S.stats.earned / next, 'gold')}${n ? `<div class="row">${sure ? btn('rebirth', '', `Так, продати за ${n} ★`, { bad: 1 }) + '<button class="alt" data-set="keep" data-k="rb2">Залишити</button>' : '<button class="alt" data-set="sure" data-k="rb1">Продати ферму</button>'}</div>` : ''}</div>`;
}
/* ---------- Сьогодні: календар подарунків, три завдання, скриня ---------- */
const prize = g => `${g.gold ? `<span class="pz">${img('gold')}${g.gold}</span>` : ''}${g.cash ? `<span class="pz">${img('coin')}${short(g.cash)}</span>` : ''}`;
const ready = () => { const d = S.day; return d ? (Sim.giftNow(S) ? 1 : 0) + d.list.filter(q => !q.ok && Sim.taskVal(S, q) >= q.n).length + (!d.open && d.list.every(q => q.ok) ? 1 : 0) : 0; };
function calendar() {
  const now = Sim.giftNow(S), n = S.login.n, at = now ? n % 7 : n % 7 || (n ? 7 : 0);
  return `<div class="cal">${Sim.gifts(S).map((g, i) => `<div class="${i < at ? 'done' : i === at && now ? 'now' : ''}"><small>День ${i + 1}</small>${img(i === 6 ? 'chest' : g.gold ? 'gold' : 'coin')}<b>${i === 6 ? `${g.gold} яєць` : g.gold ? g.gold : short(g.cash)}</b>${i < at ? `<u>${ic(P.ok)}</u>` : ''}</div>`).join('')}</div>${now ? `<div class="row">${btn('gift', '', 'Забрати подарунок')}</div>` : '<p class="ctr">Наступний подарунок завтра. Пропущений день нічого не забирає.</p>'}`;
}
function dayTab() {
  const d = S.day, done = d.list.filter(q => q.ok).length, all = done === 3;
  return `<div class="c"><h3>Подарунок дня</h3>${calendar()}</div><div class="c"><h3>Завдання дня</h3>${d.list.map(q => { const t = Sim.TASKS[q.id], v = Sim.taskVal(S, q), ok = v >= q.n; return `<div class="tk${q.ok ? ' done' : ''}"><div class="gi">${img(t.icon)}</div><div><b>${t.name(q.n)}</b>${bar(v / q.n, ok ? '' : 'gold')}<small>${q.ok ? 'Нагороду отримано' : `${short(v)} / ${short(q.n)}`}</small></div>${q.ok ? `<u>${ic(P.ok)}</u>` : ok ? btn('task', q.id, `Забрати ${img('gold')}${q.gold}`) : `<span class="pz">${img('gold')}${q.gold}</span>`}</div>`; }).join('')}
    <div class="chest${all && !d.open ? ' hot' : ''}">${img(d.open ? 'chest2' : 'chest')}<div><b>${d.open ? 'Скриню відкрито' : 'Скриня дня'}</b>${bar(done / 3, 'gold')}<small>${d.open ? 'Завтра буде нова' : all ? 'Можна відкривати!' : `Виконайте всі три завдання, готово ${done}`}</small></div>${all && !d.open ? btn('chest', '', 'Відкрити') : ''}</div></div>`;
}
const RE = { auto: 'gear', vent: 'fan', agro: 'grain', feed: 'feed', export: 'truck', cold: 'snow', gene: 'dna', solar: 'sun' }, BO = { turbo: 'bolt', sale: 'tag', ripe: 'ripe' };
function boostPanel() {
  return `<div class="bal eggs">${img('gold')}<div><small>Золоті яйця</small><div class="big">${S.gold}</div></div></div>` + Object.entries(Sim.BOOSTS).map(([k, b]) => { const m = S.mods.find(m => m.boost === k && m.until > S.t); return `<div class="bc"><div class="pic${m ? ' on' : ''}">${img(BO[k], 'sm')}</div><div class="tx"><h3>${b.name}</h3><p>${b.note}${b.days ? `, ${b.days} дні гри` : ''}</p>${m ? `<p class="st"><b>Діє ще ${left(m.until - S.t)}</b></p>` : ''}${btn('boost', k, `<span>${m ? 'Продовжити' : 'Увімкнути'}</span><b class="pr${S.gold >= b.gold ? '' : ' no'}">${img('gold')}${b.gold}</b>`, { off: S.gold < b.gold, c: 'up' })}</div></div>`; }).join('') +
    `<div class="c"><h3>Звідки беруться яйця</h3><p>Подарунок дня, завдання дня та скриня, новий рівень (+3) і досягнення (+10). За гроші вони не продаються.</p><div class="row"><button class="alt" data-open="day" data-k="gday">До завдань дня</button></div></div>`;
}
const quest = (q, top) => { const v = Math.min(q.goal, q.val(S)); return `<div class="tk${top ? ' top' : ''}"><div class="gi">${img(top ? 'goals' : 'star')}</div><div><b>${q.name}</b>${q.goal > 1 ? bar(v / q.goal, 'gold') : ''}<small>${q.goal > 1 ? `${short(v)} / ${short(q.goal)}` : top && questTip(q) || `+${q.xp} XP`}</small></div>${q.pay ? `<span class="pz">${img('coin')}${short(q.pay)}</span>` : ''}</div>`; };
const PANELS = {
  farm: ['Моя ферма', () => {
    const on = ['h1', 'h2', 'h3', 'h4', 'kill', 'store', 'hatch', 'parent', 'mill', 'elev', 'field', 'lab', 'proc', 'shop', 'cafe'].filter(k => S.b[k]);
    return effects() + `<div class="c list">${on.map(id => { const s = state(id), a = Sim.hint(S, id); return `<div class="f"><button class="t" data-b="${id}" data-k="f-${id}"><span class="pc">${face(id)}</span><span><b>${BUILD[id].name}</b><small class="${s[3] ? 'warn' : ''}">${s[0]}</small>${bar(s[1], s[3] ? 'bad' : s[2] || '')}</span></button>${a ? actBtn(a) : ''}</div>`; }).join('')}</div>` +
      `<div class="c"><h3>Бригада працює сама</h3>${autoBox('fill', 'Заселяти пташники')}${autoBox('ship', 'Продавати дорослу птицю')}${S.b.store ? autoBox('trade', 'Виконувати контракти') : ''}${S.b.hatch ? autoBox('hatch', 'Запускати інкубатор') : ''}${S.b.field ? autoBox('harvest', 'Сіяти й збирати врожай') : ''}<p>Бригада чекає ${Sim.has(S, 'auto') ? 'коротку мить' : 'кілька секунд'}. Якщо встигнете раніше, продаж дасть +10%.</p></div>`;
  }, 'farm'],
  build: ['Будівництво', () => {
    const t = ['up', 'biz'].includes(tab) ? tab : 'new'; const ids = Object.keys(BUILD).filter(k => S.land || !BUILD[k].land), fresh = ids.filter(k => !S.b[k]).sort((a, b) => !!Sim.lock(S, a) - !!Sim.lock(S, b) || (BUILD[a].need || 1) - (BUILD[b].need || 1)), up = ids.filter(k => S.b[k] && S.b[k] < MAXLVL).sort((a, b) => !!Sim.lock(S, a) - !!Sim.lock(S, b) || Sim.upCost(S, a) - Sim.upCost(S, b));
    tab = t; return tabs([['new', `Нове (${fresh.length + !S.land})`], ['up', `Рівні (${up.length})`], ['biz', 'Розвиток']]) + (t === 'biz' ? biz() : (t === 'new' ? [...fresh.map(k => [Sim.lock(S, k) ? 1e3 + (BUILD[k].need || 1) : BUILD[k].need || 1, card(k)]), ...S.land ? [] : [[S.lvl < Sim.LAND.need ? 1e3 + Sim.LAND.need : -1, landCard()]]].sort((a, b) => a[0] - b[0]).map(a => a[1]) : up.map(card)).join('') || `<div class="c mid">${img('goals', 'xl')}<h3>Тут усе зроблено</h3></div>`);
  }, 'build'],
  market: ['Ринок', () => { if (tab !== 'goods') tab = 'deals'; return tabs([['deals', 'Контракти'], ['goods', 'Товари']]) + (tab === 'deals' ? dealsTab() : ['feed', S.b.elev && 'grain', 'chick', 'bird', S.b.store && 'meat', S.b.proc && 'goods', (S.b.parent || S.b.hatch) && 'egg'].filter(Boolean).map(k => goods(k)).join('')); }, 'market'],
  lab: ['Дослідження', () => !S.b.lab ? card('lab') : Object.entries(RESEARCH).sort((a, b) => (S.research.cur === b[0]) - (S.research.cur === a[0]) || Sim.has(S, a[0]) - Sim.has(S, b[0]) || (S.lvl < (a[1].need || 1)) - (S.lvl < (b[1].need || 1))).map(([id, r]) => { const done = Sim.has(S, id), cur = S.research.cur === id, lk = S.lvl < (r.need || 1), t = r.days * DAY / (1 + (S.b.lab - 1) * .25); return `<div class="bc${done ? ' done' : lk ? ' lock' : ''}"><div class="pic${cur ? ' on' : ''}">${img(RE[id], 'sm')}${done ? `<u>${ic(P.ok)}</u>` : ''}</div><div class="tx"><h3>${r.name}</h3><p>${r.note}</p>${cur ? bar(S.research.p, 'blue') + `<small>Залишилось ${left((1 - S.research.p) * t)}</small>` : done ? '' : btn('study', id, lk ? `<span class="lk">${img('lock')}Потрібен рівень ${r.need}</span>` : `<span>Дослідити<small>${left(t)}</small></span>${price(r.cost, S.money >= r.cost)}`, { off: lk || S.research.cur || S.money < r.cost, c: 'up' })}</div></div>`; }).join(''), 'lab'],
  fin: ['Фінанси', () => {
    const h = [...S.hist, S.today], m = Math.max(1, ...h.flatMap(d => [d.inc, d.exp])), cats = Object.entries(S.cats).filter(c => c[0] !== 'Кредит' && Math.abs(c[1]) >= 1).sort((a, b) => b[1] - a[1]), own = S.b.mill ? S.price.grain + RECIPES[S.recipe].cost : Sim.feedPrice(S), ck = S.stats.chicks ? 10 : S.price.chick, kg = Sim.weight(S, 1), feed = own * .0042 * (Sim.has(S, 'feed') ? .9 : 1) * .97 ** Sim.perk(S, 'diet'), inc = (S.b.kill ? kg * .76 * Sim.spot(S) - 6 : kg * Sim.livePrice(S)) * (1 - Sim.fee(S)), owe = S.tab + HOUSES.reduce((a, k) => a + (S.houses[k].debt || 0), 0);
    return `<div class="bal">${img('coin')}<div><small>На рахунку</small><div class="big">₴ ${fmt(S.money)}</div><small>${S.run.length ? `У середньому ₴ ${signed(Sim.daily(S))} за день` : 'Перший прибуток уже росте'}</small></div></div>
    <div class="c"><h3>Доходи й витрати за днями</h3><div class="cols" role="img" aria-label="Доходи й витрати за останні дні, найбільше значення ₴ ${short(m)}">${h.map(d => `<div><i style="height:${d.inc / m * 100}%"></i><i style="height:${d.exp / m * 100}%"></i></div>`).join('')}</div><div class="key"><span><i></i>Доходи</span><span><i></i>Витрати</span><span style="margin-left:auto">останній: сьогодні</span></div>${kv('Множник цін продажу', '×' + Sim.boost(S).toFixed(2).replace('.', ','))}${kv('Курчата й корм у роботі', '₴ ' + fmt(owe))}<p>Самі собою гроші не зменшуються. Курчат, корм, зарплати й доставку вираховують лише з виручки.</p></div>
    <div class="c"><h3>Прибуток з однієї птиці</h3>${kv(S.b.kill ? 'М’ясо гуртом після податків' : 'Продаж живою після податків', '₴ ' + dec(inc))}${kv(S.stats.chicks ? 'Курча зі свого інкубатора, приблизно' : 'Курча від постачальника', '₴ ' + dec(ck))}${kv(S.b.mill ? 'Корм власного заводу' : 'Корм постачальника', '₴ ' + dec(feed))}${kv('Залишається вам', '₴ ' + dec(inc - ck - feed), 'pos')}</div>
    <div class="c"><h3>Кредит</h3>${S.loan ? kv('Ще повернути', '₴ ' + fmt(S.loan)) + `<p>Сплачується сам: чверть виручки з кожного продажу.</p><div class="row">${btn('repay', '', 'Повернути все одразу', { alt: 1, off: S.money < S.loan })}</div>` : `<p>Переплата 15%. Повертається сам, чвертю виручки з продажів.</p><div class="row">${btn('loan', '', `Взяти ₴ ${fmt(150e3 + 100e3 * S.lvl)}`, { alt: 1 })}</div>`}</div>
    <div class="c"><h3>За весь час</h3>${cats.map(([k, v]) => kv(k, '₴ ' + signed(v), v < 0 ? 'neg' : 'pos')).join('')}</div>`;
  }, 'fin'],
  goals: ['Цілі', () => { if (!['cups', 'day'].includes(tab)) tab = 'todo'; const todo = QUESTS.filter(q => !S.quests.includes(q.id)), n = ready();
    return tabs([['todo', 'Завдання'], ['day', `Сьогодні${n ? ` <em>${n}</em>` : ''}`], ['cups', 'Медалі']]) + (tab === 'day' ? dayTab() : tab === 'cups' ? `<div class="medals">${ACHIEVEMENTS.map(a => { const v = Math.min(a.goal, Math.max(0, a.val(S))), ok = S.ach.includes(a.id); return `<div class="${ok ? 'ok' : ''}">${img('goals')}<b>${a.name}</b>${bar(v / a.goal, 'gold')}<small>${ok ? 'Отримано' : `${short(v)} / ${short(a.goal)} ${a.unit}`}</small></div>`; }).join('')}</div>` :
      `<div class="c lvb"><div class="lvs">${img('star')}<b>${S.lvl}</b></div><div><b>Рівень ${S.lvl}</b>${bar(S.xp / Sim.xpNeed(S.lvl), 'gold')}<small>${fmt(S.xp)} / ${fmt(Sim.xpNeed(S.lvl))} XP</small></div></div><div class="c">${todo.slice(0, 4).map((q, i) => quest(q, !i)).join('') || '<p>Усі завдання виконано!</p>'}</div>${S.quests.length ? `<div class="c"><h3>Виконано ${S.quests.length} з ${QUESTS.length}</h3>${bar(S.quests.length / QUESTS.length)}<ul>${QUESTS.filter(q => S.quests.includes(q.id)).map(q => `<li>${ic(P.ok)}${q.name}</li>`).join('')}</ul></div>` : ''}`); }, 'goals'],
  boost: ['Прискорення', boostPanel, 'bolt'],
  land: ['За річкою', () => landCard(true), 'land'],
  set: ['Налаштування', () => `<div class="c"><button class="tg ${prefs.sound ? 'on' : ''}" role="switch" aria-checked="${prefs.sound}" data-set="sound" data-k="s1"><span>Звуки</span><i></i></button><button class="tg ${prefs.music ? 'on' : ''}" role="switch" aria-checked="${prefs.music}" data-set="music" data-k="s2"><span>Музика</span><i></i></button></div><div class="c"><h3>Позначки на карті</h3><div class="seg">${[['pins', 'Значки'], ['all', 'З назвами'], ['off', 'Лише дії']].map(([k, n]) => `<button class="${prefs.labels === k ? 'on' : ''}" data-set="lb-${k}" data-k="lb-${k}">${n}</button>`).join('')}</div></div>${moveCard()}<div class="c"><h3>Як грати</h3><p>Заселіть перший пташник, далі бригада працює сама: заселяє, годує й продає. Гроші самі не зменшуються, витрати беруть лише з виручки.</p><p>Ваша справа: вкладати прибуток у будівлі, рівні й розвиток, вирішувати події та продавати особисто, за це +10%.</p><p>Щодня чекають подарунок, три завдання й скриня. Золоті яйця з них вмикають прискорення.</p><p>Поки гра закрита, ферма заробляє далі, до ${8 + Sim.perk(S, 'night')} годин.</p><p>Карту можна тягнути, наближати колесом або двома пальцями. Поблизу з’являються назви будівель. Кнопка «До події» перемотує час, доки не з’явиться робота. Пробіл ставить паузу, клавіші 1, 2, 3 змінюють швидкість, 4 перемотує.</p><p>На рівні 8 можна купити ділянку за річкою: там цех переробки, магазин і кафе. Кнопка з рамкою перемикає мапу між фермою й ділянкою.</p><p>Гра зберігається в цьому браузері. Усі компанії та мережі вигадані.</p></div><div class="c"><h3>Нова гра</h3><p>Поточний прогрес буде стерто.</p><div class="row">${wipe ? '<button class="go bad" data-set="wipe2" data-k="w2">Так, стерти й почати</button><button class="alt" data-set="keep" data-k="w3">Залишити</button>' : '<button class="alt" data-set="wipe" data-k="w1">Почати спочатку</button>'}</div></div>`, 'gear']
};
let wipe = false, sure = false;
const NAV = [['farm', 'Ферма', 'farm'], ['build', 'Будівлі', 'build'], ['market', 'Ринок', 'market'], ['lab', 'Наука', 'lab'], ['fin', 'Фінанси', 'fin'], ['goals', 'Цілі', 'goals']];
/* лічильники в меню: де є що робити просто зараз */
const BADGE = {
  farm: () => { const h = Object.keys(BUILD).map(k => Sim.hint(S, k)).filter(Boolean); return [h.length, h.some(a => a.bad)]; }, build: () => [(!S.land && S.lvl >= Sim.LAND.need && S.money >= Sim.LAND.cost ? 1 : 0) + Object.keys(BUILD).filter(k => S.b[k] < MAXLVL && !Sim.lock(S, k) && S.money >= Sim.upCost(S, k)).length + Object.keys(Sim.PERKS).filter(k => S.money >= Sim.perkCost(S, k) && !(Sim.PERKS[k].max <= Sim.perk(S, k))).length],
  market: () => [S.contracts.filter(c => !(c.wait > 0) && S.meat >= c.kg).length], lab: () => [S.b.lab && !S.research.cur ? Object.keys(RESEARCH).filter(k => !Sim.has(S, k) && S.lvl >= (RESEARCH[k].need || 1) && S.money >= RESEARCH[k].cost).length : 0]
};

/* ---------- Малювання HUD ---------- */
const lbs = {}, CH = { heat: 'sun', frost: 'snow', feed: 'feed', tour: 'star', feeder: 'gear', crew: 'heart', check: 'doc', grain: 'grain', flu: 'cross', rival: 'tag', rush: 'truck' };
function makeLabels() { for (const id in World.POS) { const d = document.createElement('div'); d.className = 'lb'; $('labels').append(d); lbs[id] = d; } }
function drawLabels() {
  const cur = open && open.startsWith('b:') ? open.slice(2) : null;
  for (const id in lbs) {
    if (id === 'land' || BUILD[id]?.land && !S.land) { set(lbs[id], id !== 'land' || S.land || S.lvl < Sim.LAND.need ? '' : `<button class="pin plus${S.money < Sim.LAND.cost ? ' off' : ''}" data-open="land" data-k="lb-land" aria-label="Купити: ${Sim.LAND.name}">${ic(P.plus)}</button><div class="tag"><b>${Sim.LAND.name}</b><span>₴ ${short(Sim.LAND.cost)}</span></div>`); lbs[id]._w = 0; continue; }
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
const phone = matchMedia('(max-width:900px),(max-height:500px)'), mid = matchMedia('(max-width:1420px)');
const tiny = n => Math.abs(n) >= 1e6 ? dec2(n / 1e6) + ' млн' : Math.abs(n) >= 1e5 ? Math.round(n / 1e3) + ' тис' : fmt(n), dec2 = n => (Math.abs(n) < 100 ? n.toFixed(Math.abs(n) < 10 ? 2 : 1) : Math.round(n) + '').replace('.', ',');
/* число на рахунку біжить до нового значення */
let shown = null; const cashText = () => '₴ ' + (mid.matches ? tiny(shown) : fmt(shown));
function count(dt) { const d = S.money - shown; if (shown === null || Math.abs(d) < 1) { shown = S.money; return; } shown += Math.abs(d) < 40 ? d : d * Math.min(1, dt * 7); const b = $('res').querySelector('b'); if (b) b.textContent = cashText(); }
function hud() {
  shown ??= S.money;
  const sm = phone.matches, md = mid.matches;
  const day = Math.max(0, Sim.daily(S)), days = S.feed / Math.max(.01, Sim.feedNeed(S) * DAY);
  const R = [['money', 'fin', 'Рахунок', cashText(), S.run.length ? `+${tiny(day)}/день` : 'перша партія'], ['bird', 'farm', 'Птиця', md ? tiny(Sim.birds(S)) : fmt(Sim.birds(S)), md ? `з ${tiny(Sim.allCap(S))}` : S.chicks >= 1 ? `+${fmt(S.chicks)} курчат` : `місць ${fmt(Sim.allCap(S))}`], S.b.mill && ['feed', 'b:mill', 'Корм', dec(S.feed) + ' т', days > 99 ? 'досить' : `${sm ? '' : 'на '}${left(days * DAY)}`],
    !sm && S.b.elev && ['grain', 'goods', 'Зерно', fmt(S.grain) + ' т', `з ${fmt(Sim.capGrain(S.b.elev))}`], !sm && (S.b.hatch || S.b.parent) && ['egg', 'b:hatch', 'Яйця', fmt(S.eggs), `+${fmt(Sim.eggRate(S) * DAY)}/день`], S.b.store && ['meat', 'market', 'Продукція', md ? dec(S.meat / 1e3) + ' т' : fmt(S.meat) + ' кг', md ? `з ${dec(Sim.storeCap(S) / 1e3)} т` : `з ${fmt(Sim.storeCap(S))}`, S.full]].filter(Boolean);
  set($('res'), R.map(r => `<button class="r" data-open="${r[1]}" data-k="r-${r[0]}" aria-label="${r[2]}: ${r[3]}, ${r[4]}">${img(RI[r[0]])}<div><span>${r[2]}</span><b>${r[3]}</b><i class="${r[5] ? 'neg' : ''}">${r[4]}</i></div></button>`).join(''));
  set($('lvl'), `<div class="lvs">${img('star')}<b>${S.lvl}</b></div><div class="lx"><span>Рівень ${S.lvl}</span>${bar(S.xp / Sim.xpNeed(S.lvl), 'gold')}</div>`);
  const nd = new Date(); Sim.today(S, `${nd.getFullYear()}-${nd.getMonth() + 1}-${nd.getDate()}`); const n = ready(), bo = S.mods.find(m => m.boost);
  $('gift').hidden = $('gold').hidden = !S.stats.fills; $('gift').className = n ? 'hot' : ''; set($('gift'), img('gift') + (n ? `<em>${n}</em>` : '')); $('gold').className = bo ? 'on' : ''; $('gold').ariaLabel = `Прискорення, золотих яєць: ${S.gold}`; set($('gold'), `${img('gold')}<b>${S.gold}</b>`);
  const h = S.t % DAY, night = h < 5 || h > 20, w = S.weather;
  set($('ck'), `<div class="w">${pic(night && w.k === 'sun' ? WX.moon : WX[w.k])}<b>${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor(h % 1 * 6) * 10).padStart(2, '0')}</b><span>День ${Math.floor(S.t / DAY) + 1}${sm ? '' : ', ' + SEASONS[Sim.season(S)].toLowerCase()}</span></div><span class="wt">${WNAME[w.k]}, ${w.temp > 0 ? '+' : ''}${w.temp}°C</span>`);
  set($('spd'), `${[0, 1, 3, 8].map(v => `<button class="${speed === v && !ff ? 'on' : ''}" data-spd="${v}" data-k="sp-${v}" aria-label="${v ? `Швидкість ${v}` : 'Пауза'}">${v ? v + '×' : ic(P.pause)}</button>`).join('')}<button class="ff${ff ? ' on' : ''}" data-ff data-k="sp-ff" aria-label="Перемотати до події">${ic(P.next)}<span>${ff ? 'Зупинити' : 'До події'}</span></button>`);
  set($('evl'), S.events.slice(0, 3).map(e => `<div class="ev">${EV[e.k]}<div>${e.title}<span>${e.text}</span></div></div>`).join(''));
  const ch = Sim.choiceView(S); $('choice').hidden = !ch;
  if (ch) set($('choice'), `${img(CH[ch.id] || 'star', 'hd')}<h2>${ch.name}</h2><p>${ch.text}</p>${ch.opts.map((o, i) => `<button class="${i ? 'alt' : 'go'} up${o.cost > S.money ? ' off' : ''}" data-act="choose" data-arg="${i}" data-k="ch-${i}"><span>${o.label}<small>${o.note}</small></span>${o.cost ? price(o.cost, o.cost <= S.money) : ''}</button>`).join('')}`);
  $('deals').hidden = !S.b.store || !!open; set($('dl'), S.contracts.map(dealRow).join(''));
  const q = goalNow(); $('goal').hidden = !q || !!open || !!ch; if (q) { $('goal').dataset.open = q.open || 'goals'; set($('goal'), `${img('goals')}<b>${q.name}</b><span>${q.goal > 1 ? `${short(Math.min(q.goal, q.val(S)))} / ${short(q.goal)}` : questTip(q) || `+${q.xp} XP`}</span>${q.pay ? `<i class="pz">${img('coin')}${short(q.pay)}</i>` : ''}`); }
  set($('news'), `<p>${S.news[Math.floor(performance.now() / 9000) % S.news.length]}</p>`);
  set($('nav'), NAV.map(([k, n, i]) => { const [c, bad] = BADGE[k] ? BADGE[k]() : [0]; return `<button class="${open === k ? 'on' : ''}" data-open="${k}" data-k="n-${k}">${img(i)}${n}${c ? `<em class="${bad ? 'bad' : ''}">${c}</em>` : ''}</button>`; }).join(''));
  drawLabels(); if (open) try { panel(); } catch (e) { console.error(e); set($('pb'), '<p>Це вікно не відкрилося. Закрийте його, гра триває.</p>'); }
}
function panel() {
  const b = open.startsWith('b:') ? open.slice(2) : null, p = PANELS[open]; $('panel').dataset.s = b ? 'b' : open; set($('pt'), (b ? icon(b) : img(p[2])) + `<span>${b ? BUILD[b].name : p[0]}</span>`);
  set($('pb'), b ? sheet(b) : p[1]());
}
/* вміст вікна з'являється наново: картки в'їжджають по черзі */
function turn() { $('pb').replaceChildren(); $('pb')._h = null; $('pb').scrollTop = 0; }
function show(k) { if (k === 'goods') { tab = 'goods'; k = 'market'; } else if (k === 'day') { tab = 'day'; k = 'goals'; } else if ((k === 'market' || k === 'goals') && open !== k) tab = ''; open = k; wipe = sure = false; mv = k === 'set' ? { old: kept() } : {}; $('panel').hidden = !open; turn(); World.mark(open && open.startsWith('b:') ? open.slice(2) : null); hud(); }
/* ---------- Святкові вікна: новий рівень, подарунок, скриня. По одному за раз. ---------- */
const pops = []; let lvq = null;
function confetti() { if (still) return; const C = ['#ffca2e', '#ef4a35', '#3fb64b', '#35a7f5', '#9a62ee', '#fff']; for (let i = 0; i < 44; i++) { const c = document.createElement('s'), a = Math.random() * 6.3, v = 120 + Math.random() * 260; c.style.background = C[i % 6]; $('pop').append(c); c.animate([{ transform: 'translate(0,0) rotate(0) scale(.4)', opacity: 1 }, { transform: `translate(${Math.cos(a) * v}px,${Math.sin(a) * v - 120}px) rotate(${a * 200}deg)`, opacity: 1, offset: .45, easing: 'ease-in' }, { transform: `translate(${Math.cos(a) * v * 1.25}px,${innerHeight * .6}px) rotate(${a * 500}deg)`, opacity: 0 }], { duration: 1700 + Math.random() * 1200, easing: 'cubic-bezier(.1,.8,.4,1)' }).onfinish = () => c.remove(); } }
function nextPop() { const f = pops[0]; $('pop').hidden = !f; if (!f) return; $('pop').innerHTML = `<div class="rays"></div><div class="box">${f()}</div>`; confetti(); $('pop').querySelector('.go')?.focus({ preventScroll: true }); }
function pop(f) { pops.push(f); if (pops.length === 1) nextPop(); }
const okBtn = t => `<div class="row"><button class="go" data-pop data-k="pp">${t}</button></div>`;
function levelPop(d) {
  const ids = d.open.map(n => Object.keys(BUILD).find(k => BUILD[k].name === n)); if (lvq) { lvq.lvl = d.lvl; lvq.ids.push(...ids); lvq.land ||= d.land; lvq.gold += 3; if (pops[0] === lvq.f) nextPop(); return; }
  lvq = { lvl: d.lvl, ids, gold: 3, land: d.land }; const q = lvq; q.f = () => `<div class="lvs">${img('star')}<b>${q.lvl}</b></div><h2>Рівень ${q.lvl}!</h2>${q.ids.length ? `<p>Відкрито нові будівлі</p><div class="new">${q.ids.map(k => `<div>${face(k, 1)}<small>${BUILD[k].name}</small></div>`).join('')}</div>` : `<p>${q.land ? 'Можна купити ділянку за річкою' : 'Доступні нові рівні будівель'}</p>`}${q.land ? `<div class="new"><div>${img('land')}<small>${Sim.LAND.name}</small></div></div>` : ''}<div class="pzs">${prize({ gold: q.gold })}</div>${okBtn('Чудово!')}`; pop(q.f);
}
function openB(id) { if (id === 'land') return show('land'); if (id === 'gate') return show('market'); if (id === 'lab' && S.b.lab) return show('lab'); show('b:' + id); }
/* монети летять від будівлі до рахунку */
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
function coins(id) {
  if (still || ff || document.querySelectorAll('.coin').length > 24) return; const [x, y] = World.labelAt(id), q = $('res').firstElementChild?.getBoundingClientRect(); if (!q) return; const X = q.left + 26, Y = q.top + q.height / 2;
  for (let i = 0; i < 8; i++) { const c = document.createElement('i'); c.className = 'coin'; document.body.append(c); const a = Math.random() * 6.3, r = 24 + Math.random() * 40, p = (u, v, s) => `translate(${u}px,${v}px) scale(${s})`; c.animate([{ transform: p(x, y, .3), opacity: 0 }, { transform: p(x + Math.cos(a) * r, y - 20 + Math.sin(a) * r, 1), opacity: 1, offset: .3, easing: 'cubic-bezier(.5,0,.8,.4)' }, { transform: p(X, Y, .6), opacity: 1 }], { duration: 750 + i * 55, delay: i * 25, fill: 'both' }).onfinish = () => { c.remove(); if (i === 7) $('res').firstElementChild?.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.06)' }, { transform: 'scale(1)' }], 220); }; }
  Music.coin(); World.bounce(id);
}
function floatPay(id, t) { const d = document.createElement('div'); d.className = 'pay'; d.textContent = t; const [x, y] = World.labelAt(id); $('labels').append(d); d.animate([{ transform: `translate(${x}px,${y - 40}px) translateX(-50%)`, opacity: 1 }, { transform: `translate(${x}px,${y - 130}px) translateX(-50%)`, opacity: 0 }], { duration: 1900, easing: 'ease-out' }).onfinish = () => d.remove(); }
/* ---------- Перемотка до події: зупиняється, щойно з'являється нова робота чи новина ---------- */
const signs = () => new Set([...Object.keys(BUILD).flatMap(k => { const a = Sim.hint(S, k), n = !S.b[k] && !Sim.lock(S, k) && S.money >= Sim.upCost(S, k); const own = { ship: 'ship', live: 'ship', fill: 'fill', hatch: 'hatch', sow: 'harvest', harvest: 'harvest', till: 'trade' }; return [a && !a.soft && !(S.stats.fills && S.auto[own[a.act]]) && a.act + k, n && 'new' + k]; }), ...S.contracts.map(c => !S.auto.trade && !(c.wait > 0) && S.meat >= c.kg && 'deal' + c.id), ...Object.keys(Sim.PERKS).map(k => S.money >= Sim.perkCost(S, k) && 'perk' + k), !S.land && S.lvl >= Sim.LAND.need && S.money >= Sim.LAND.cost && 'land', S.choice && 'choice', S.full && 'full', 'lvl' + S.lvl, 'lab' + S.research.done.length, 'q' + S.quests.length].filter(Boolean));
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
  const b = e.target.closest('button'); if (b && 'pop' in b.dataset) { const f = pops.shift(); if (lvq && f === lvq.f) lvq = null; beep(659, 880); nextPop(); return; } if (!b || (dragged && b.closest('#labels'))) return; const d = b.dataset;
  if (d.act) { if (ff) ff = null; const m0 = S.money, er = Sim.act(S, d.act, d.arg); if (er) { toast(er, 'bad'); beep(180, 140); } else { World.sync(); if (d.act === 'fill' || d.act === 'treat') World.bounce(d.arg); if (d.act === 'care') floatPay(d.arg, 'Ріст +3%'); if (d.act === 'rebirth') { ff = held = null; speed = 1; World.setState(S); World.home(); show(null); toast(`Нова ферма: усі ціни +${S.stars * 25}%`, 'ok'); } if (d.act === 'choose' && held !== null) { speed = speed || held; held = null; } beep(520, 660); if (S.money > m0 + 1000 && (d.act === 'deal' || d.act === 'live' || d.act === 'till' || d.act.startsWith('sell'))) { const at = d.act === 'live' || d.act === 'till' ? d.arg : d.act === 'sellGoods' ? 'proc' : 'store'; coins(at); floatPay(at, '+₴ ' + fmt(S.money - m0)); } } hud(); save(); }
  else if (d.mv) move(d.mv).catch(x => { console.error(x); toast('Не вдалося, спробуйте ще раз', 'bad'); });
  else if (d.open) show(open === d.open || d.open === 'day' && open === 'goals' && tab === 'day' ? null : d.open); else if (d.tab) { tab = d.tab; turn(); hud(); } else if (d.b) openB(d.b); else if (d.spd) { speed = +d.spd; ff = null; held = null; hud(); } else if ('ff' in d) forward(!ff); else if (d.z) World.zoom(+d.z); else if ('home' in d) World.tour(); else if (b.id === 'px') show(null); else if ('back' in d) { $('back').hidden = true; beep(523, 659, 784); greet(); }
  else if (d.set) { if (d.set === 'sound') prefs.sound = !prefs.sound; if (d.set === 'music') prefs.music = !prefs.music; Music.set(prefs); if (d.set.startsWith('lb-')) prefs.labels = d.set.slice(3); savePrefs(); if (d.set === 'wipe') wipe = true; if (d.set === 'keep') wipe = sure = false; if (d.set === 'sure') sure = true; if (d.set === 'wipe2') { S = Sim.fresh(); ff = held = null; speed = 1; World.setState(S); save(); World.home(); return show(null); } hud(); }
});
document.addEventListener('keydown', e => { if (e.target.closest?.('textarea') && e.key !== 'Escape') return; if (!$('pop').hidden) { if (e.key === 'Escape') $('pop').querySelector('[data-pop],[data-act]')?.click(); return; } if (e.key === 'Escape') show(null); else if (e.code === 'Space' && !e.target.closest('button')) { speed = speed ? 0 : 1; ff = held = null; hud(); } else if (e.key === '4') forward(!ff); else if ('123'.includes(e.key)) { speed = [1, 3, 8][e.key - 1]; ff = held = null; hud(); } });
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
/* ---------- Код перенесення: збереження, стиснене в рядок. Формат CHUB1.<z|j><дані base64url>.<контрольна сума> ---------- */
const OLD = 'chubatka-save-before', b64 = a => { let s = ''; for (let i = 0; i < a.length; i += 8192) s += String.fromCharCode(...a.subarray(i, i + 8192)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }, crc = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0).toString(36); };
const squeeze = async (a, S_) => new Uint8Array(await new Response(new Blob([a]).stream().pipeThrough(S_)).arrayBuffer());
async function encode(s) {
  const raw = new TextEncoder().encode(JSON.stringify({ ...s, seen: Date.now() })); let d = 'j' + b64(raw);
  if (window.CompressionStream) try { d = 'z' + b64(await squeeze(raw, new CompressionStream('deflate'))); } catch (e) { /* лишаємо без стиснення */ }
  return `CHUB1.${d}.${crc(d)}`;
}
/* повертає [збереження] або [null, що не так] */
async function decode(text) {
  const m = text.replace(/[\s\u200b-\u200f\ufeff]/g, '').match(/CHUB1\.([zj][\w-]+)\.([a-z0-9]+)/); if (!m) return [null, /CHUB1/.test(text) ? 'Код неповний або змінений. Скопіюйте його ще раз повністю' : 'Це не схоже на код гри. Він починається з CHUB1']; if (m[1].length > 2e5 || crc(m[1]) !== m[2]) return [null, 'Код неповний або змінений. Скопіюйте його ще раз повністю'];
  try {
    let a = Uint8Array.from(atob(m[1].slice(1).replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)); if (m[1][0] === 'z') { if (!window.DecompressionStream) return [null, 'Цей браузер застарий для коду. Оновіть його']; a = await squeeze(a, new DecompressionStream('deflate')); }
    const s = Sim.vet(JSON.parse(new TextDecoder().decode(a))); return s ? [s] : [null, 'У коді пошкоджене збереження'];
  } catch (e) { return [null, 'Код не читається. Скопіюйте його ще раз']; }
}
let mv = {};   // стан вікна перенесення: {code, paste, got, err}
const info = s => `Рівень ${s.lvl}, день ${Math.floor(s.t / DAY) + 1}, ₴ ${short(s.money)}`, kept = () => { try { const s = JSON.parse(localStorage.getItem(OLD)); return s && s.v === 2 ? s : null; } catch (e) { return null; } };
function moveCard() {
  const o = mv.old; return `<div class="c move"><h3>Перенести гру на інший пристрій</h3>${mv.code ? `<p>Скопіюйте код і вставте його на іншому пристрої в цих самих налаштуваннях.</p><textarea id="mvc" readonly rows="3" aria-label="Код перенесення" data-k="mvc">${mv.code}</textarea><div class="row">${navigator.share ? '<button class="go" data-mv="share" data-k="mv-s">Надіслати</button>' : ''}<button class="${navigator.share ? 'alt' : 'go'}" data-mv="copy" data-k="mv-c">Скопіювати</button></div>` : mv.got ? `<p>У коді інша ферма:</p>${kv('З коду', info(mv.got))}${kv('Зараз тут', info(mv.now))}<p>Ферму з коду буде завантажено замість нинішньої. Нинішню можна буде повернути.</p><div class="row"><button class="go" data-mv="yes" data-k="mv-y">Завантажити</button><button class="alt" data-mv="no" data-k="mv-n">Скасувати</button></div>` : mv.paste ? `<p>Вставте код з іншого пристрою.</p><textarea id="mvp" rows="3" placeholder="CHUB1…" aria-label="Вставте код" autocapitalize="off" autocomplete="off" spellcheck="false" data-k="mvp"></textarea>${mv.err ? `<p class="neg">${mv.err}</p>` : ''}<div class="row"><button class="go" data-mv="check" data-k="mv-k">Перевірити код</button><button class="alt" data-mv="no" data-k="mv-n">Скасувати</button></div>` : `<p>Код містить усю ферму. Нікуди не надсилається, доки ви самі його не передасте.</p><div class="row"><button class="go" data-mv="make" data-k="mv-m">Отримати код</button><button class="alt" data-mv="paste" data-k="mv-p">Ввести код</button></div>${o ? `<div class="row"><button class="alt" data-mv="undo" data-k="mv-u">Повернути попередню: ${info(o)}</button></div>` : ''}`}</div>`;
}
/* замінити ферму; нинішня лишається в запасі */
function swap(s) { const cur = JSON.stringify(S); try { localStorage.setItem(OLD, cur); } catch (e) { /* сховище недоступне */ } S = s; Sim.adopt(S); ff = held = null; shown = null; speed = 1; if (S.choice) { held = 1; speed = 0; } pops.length = 0; lvq = null; $('pop').hidden = true; World.setState(S); mv = {}; const gone = S.seen ? (Date.now() - S.seen) / 1000 : 0; save(); show(null); World.home(); welcome(gone); greet(); hud(); }
async function move(k) {
  if (k === 'make') { mv = { code: await encode(S) }; } else if (k === 'paste') { mv = { paste: 1 }; } else if (k === 'no') mv = { old: kept() };
  else if (k === 'copy' || k === 'share') {
    const t = $('mvc'); if (k === 'share') { try { await navigator.share({ text: mv.code }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    let ok = false; try { await navigator.clipboard.writeText(mv.code); ok = true; } catch (e) { t.focus(); t.select(); t.setSelectionRange(0, 1e6); try { ok = document.execCommand('copy'); } catch (x) { /* лишається виділеним */ } }
    toast(ok ? 'Код скопійовано' : 'Код виділено, скопіюйте його вручну', ok ? 'ok' : ''); return;
  } else if (k === 'check') { const v = $('mvp').value, [s, err] = v.trim() ? await decode(v) : [null, 'Спершу вставте код']; if (s) mv = { got: s, now: { lvl: S.lvl, t: S.t, money: S.money } }; else { mv = { paste: 1, err }; beep(180, 140); } }
  else if (k === 'yes' && mv.got) { swap(mv.got); toast('Ферму перенесено', 'ok'); beep(523, 659, 784, 1046); return; } else if (k === 'undo') { const s = Sim.vet(kept()); if (!s) { toast('Попередньої ферми немає', 'bad'); return; } s.seen = Date.now(); swap(s); toast('Попередню ферму повернуто', 'ok'); return; }
  hud(); if (k === 'paste') $('mvp')?.focus();
}
function load(hot) {
  let d = hot && hot.v ? hot : null; if (!d) try { d = JSON.parse(localStorage.getItem(KEY)); } catch (e) { /* почнемо нову */ }
  return Sim.merge(d);
}

/* ---------- Дохід, поки гравця не було: година гри за 40 с, до 8 годин (більше з «Нічною зміною») ---------- */
function welcome(sec) {
  if (sec < 90 || !S.stats.fills) return; const top = 8 + Sim.perk(S, 'night'), h = Math.min(sec / 3600, top), a = Sim.away(S, h * 90); save();
  if (a.sum < 1000) return; const m = Math.round(h * 60);
  $('back').innerHTML = `${img('coin', 'hd')}<h2>З поверненням!</h2><p>Вас не було ${sec / 3600 > top ? `понад ${top} год` : m < 60 ? `${m} хв` : `${Math.floor(m / 60)} год ${m % 60} хв`}. Ферма працювала сама.</p><div class="big pos">+₴ ${short(a.sum)}</div>${a.flocks ? kv('Вирощено партій', a.flocks) : ''}${a.deals ? kv('Виконано контрактів', a.deals) : ''}${a.lvls ? kv('Нових рівнів', a.lvls) : ''}<div class="row"><button class="go" data-back data-k="bk">Забрати</button></div>`; $('back').hidden = false;
}
/* подарунок дня показуємо сам один раз, коли перша партія вже заселена */
let greeted = ''; function greet() { if (!S.stats.fills || !Sim.giftNow(S) || greeted === S.login.now || !$('back').hidden || S.choice) return; greeted = S.login.now; show('day'); }
/* ---------- Запуск ---------- */
const fit = () => { World.resize(innerWidth, innerHeight); };
function start(hot) {
  if (S) return; S = load(hot);
  Sim.onNote((k, d) => { if (k === 'bad') { beep(300, 220, 160); toast(d, 'bad'); } if (k === 'quest' && d) { toast(`${d.name}${d.pay ? `: +₴ ${short(d.pay)}` : ''}`, 'ok', 'goals'); beep(523, 659, 784, 1046); } if (k === 'level') { levelPop(d); beep(440, 554, 659, 880); for (const id in BUILD) if (S.b[id]) { const p = World.POS[id]; FX.burst(p.x, 7, p.z, undefined, 14); } }
    if (k === 'gift') { if (d.task) { toast(`Золоті яйця: +${d.gold}`, 'ok', 'gold'); $('gold').animate([{ transform: 'scale(1)' }, { transform: 'scale(1.3)' }, { transform: 'scale(1)' }], 380); Music.coin(); return; } beep(523, 659, 784, 1046); return pop(() => `${img(d.chest ? 'chest2' : 'gift', 'hd')}<h2>${d.chest ? 'Скриня відкрита!' : 'Подарунок дня'}</h2><div class="pzs">${prize(d)}</div>${okBtn('Забрати')}`); }
    if (k === 'boost') { toast(`${Sim.BOOSTS[d].name}: увімкнено`, 'ok', BO[d]); beep(440, 660, 880, 1100); return; }
    if (k === 'sold') { coins(d.id); return floatPay(d.id, '+₴ ' + short(d.sum)); } if (k === 'choice') { ff = null; held = speed; speed = 0; beep(587, 784); show(null); } if (k === 'outcome') toast(d.text, d.k === 'bad' ? 'bad' : 'ok');
    if (k === 'land') { World.sync(); show(null); World.tour(); beep(392, 523, 659, 784); return pop(() => `${img('land', 'hd')}<h2>Ділянка ваша!</h2><p>За мостом з’явилися вулиці та ярмаркова площа. Почніть із цеху переробки.</p>${okBtn('Будуємо!')}`); }
    World.send[k] && World.send[k](d); });
  $('gear').innerHTML = img('gear');
  try { World.init(map, S); } catch (e) { console.error(e); $('lt').textContent = 'Для гри потрібен WebGL. Увімкніть апаратне прискорення або відкрийте гру в іншому браузері.'; return; }
  const gone = S.seen ? (Date.now() - S.seen) / 1000 : 0; Sim.adopt(S);
  if (S.choice) { held = 1; speed = 0; }
  makeLabels(); fit(); World.home(); addEventListener('resize', fit); hud(); placeLabels(); $('load').classList.add('bye'); setTimeout(() => $('load')?.remove(), 500); Music.set(prefs);
  document.fonts?.load('900 40px "Exo 2"', 'Чубатка').then(() => World.relabel()).catch(() => {});
  let last = performance.now(), next = 0;
  const loop = now => { requestAnimationFrame(loop); const dt = Math.min(.1, (now - last) / 1000); last = now; run(dt); count(dt); World.frame(now / 1000, dt, ff ? 8 : speed); placeLabels(); if (now > next && !down) { next = now + 250; World.sync(); hud(); const hr = S.t % DAY; Music.mood(hr < 5 || hr > 20, S.weather.k === 'rain'); if (now - saved > 5000) { saved = now; save(); } } };
  welcome(gone); greet(); requestAnimationFrame(loop);
  /* портрети будівель вантажимо тлом, коли гра вже йде; доти на картках стоїть іконка ферми */
  const fc = document.createElement('script'); fc.src = 'assets/faces.js'; fc.onload = () => { unpack(); hud(); }; document.head.append(fc); addEventListener('pagehide', save); let hid = 0;
  document.addEventListener('visibilitychange', () => { if (document.hidden) { hid = Date.now(); save(); } else if (hid) { const s = (Date.now() - hid) / 1000; hid = 0; welcome(s); World.sync(); hud(); greet(); } });
  window.claude?.hot?.snapshot?.(() => S); window.__game = { get S() { return S; }, World };
}
const hot = window.claude?.hot; if (hot?.ready) hot.ready(start); else start(hot?.data ?? {});
})();
