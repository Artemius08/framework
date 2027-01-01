// «Мій герой»: учень обирає героя, відкриває нових і речі за монети, зароблені завданнями.
import { $ } from './i18n.js';
import { h, btn, get, post, toast, pl } from './ui.js';
import { CHARS, ITEMS, PETS, goods } from './heroes.js';
import { heroPic, petPic, live, has3d, setMine, graphics, setGraphics } from './game.js';
import { sfx } from './audio.js';

const SLOTS = { head: $('На голову'), face: $('На обличчя'), neck: $('На шию'), back: $('За спину') };
export const coins = (n, cls = '') => h('span', { class: `coins ${cls}`, role: 'img', 'aria-label': pl(n, $('монета'), $('монети'), $('монет')) }, h('img', { src: '/game/coin.webp', alt: '' }), h('b', { class: 'num' }, String(n)));

export async function heroPage(user, onchange) {
  Object.assign(user, await get('/me'));
  const show = h('div', { class: 'hero-show' }), shop = h('section', { class: 'sheet hero-shop' }), purse = h('div'), look = { bg: 'rainbow', game: 'show', hero: 'none', motion: 'on' };
  let tab = 'hero', last = null;
  const has = (id, price) => !price || user.owned.includes(id);
  const stand = () => {
    setMine(user.hero);
    if (has3d(look)) live(show, { look, total: 1, fall: flat }); else flat();
  };
  const flat = () => { show.classList.remove('w3', 'w3-soon'); show.replaceChildren(heroPic(user.hero), petPic(user.hero) ?? ''); };
  const wear = async (hero) => { user.hero = (await post('/my/hero', hero)).hero; onchange(); draw(); stand(); shop.querySelector(`[data-id="${last}"] .btn`)?.focus({ preventScroll: true }); };
  const put = (id) => { const w = user.hero.wear, slot = ITEMS[id][2]; return wear({ ...user.hero, wear: w.includes(id) ? w.filter((x) => x !== id) : [...w.filter((x) => ITEMS[x][2] !== slot), id] }); };
  const buy = async (id, use) => { Object.assign(user, await post('/my/hero/buy', { id })); sfx('boost'); await use(); toast($`Відкрито: ${goods(id)[0]}`); };
  // Покупка у два дотики: випадковий дотик не витрачає монет.
  const sure = (e, id, name, price, use) => {
    const b = e.currentTarget; if (b.classList.contains('sure')) return buy(id, use);
    const was = [...b.childNodes], label = b.getAttribute('aria-label'); b.classList.add('sure'); b.replaceChildren($('Відкрити?')); b.setAttribute('aria-label', $`${name}: натисни ще раз, щоб відкрити за ${pl(price, $('монету'), $('монети'), $('монет'))}`);
    setTimeout(() => { if (b.isConnected && !b.disabled) { b.classList.remove('sure'); b.replaceChildren(...was); b.setAttribute('aria-label', label); } }, 4000);
  };
  const card = (id, name, price, art, on, use) => {
    const mine = has(id, price), poor = !mine && user.coins < price;
    return h('li', { class: on ? 'on' : mine ? 'mine' : poor ? 'poor' : 'shut', 'data-id': id }, h('span', { class: 's-art' }, art), h('b', null, name),
      btn(on ? (CHARS[id] ? $('Обрано') : PETS[id] ? $('Відпустити') : $('Зняти')) : mine ? (CHARS[id] ? $('Обрати') : PETS[id] ? $('Покликати') : $('Вдягти')) : [h('img', { src: '/game/coin.webp', alt: '' }), String(price)], (e) => { last = id; return mine ? use() : sure(e, id, name, price, use); }, on ? 'quiet' : mine ? '' : 'buy', { disabled: poor || (on && !!CHARS[id]), 'aria-label': `${name}: ${on ? (CHARS[id] ? $('обрано') : PETS[id] ? $('відпустити') : $('зняти')) : mine ? $('обрати') : poor ? `${pl(price, $('монета'), $('монети'), $('монет'))}, ${$`бракує ${pl(price - user.coins, $('монети'), $('монет'), $('монет'))}`}` : $`відкрити за ${pl(price, $('монету'), $('монети'), $('монет'))}`}` }),
      poor && h('span', { class: 's-bar', 'aria-hidden': 'true' }, h('i', { style: `width:${(user.coins / price) * 100}%` })));
  };
  const draw = () => {
    purse.replaceChildren(coins(user.coins, 'big'));
    const of = (t) => (t === 'hero' ? Object.entries(CHARS) : t === 'pet' ? Object.entries(PETS) : Object.entries(ITEMS).filter(([, x]) => x[2] === t)), mine = (t) => of(t).filter(([id, [, p]]) => has(id, p)).length;
    shop.replaceChildren(h('div', { class: 'shop-tabs', role: 'group', 'aria-label': $('Що обираємо') }, Object.entries({ hero: $('Герої'), pet: $('Улюбленці'), ...SLOTS }).map(([t, title]) => h('button', { type: 'button', 'aria-pressed': String(tab === t), onclick: () => { tab = t; draw(); shop.querySelector('[aria-pressed=true]').focus(); } }, title, h('small', null, $`${mine(t)} з ${of(t).length}`)))),
      h('ul', { class: `shop ${{ hero: 'of-hero', pet: 'of-pet' }[tab] ?? 'of-wear'}` }, of(tab).map(([id, [n, p]]) => (tab === 'hero' ? card(id, n, p, h('img', { src: `/game/big-${id}.webp`, alt: '', loading: 'lazy' }), user.hero.kind === id, () => wear({ ...user.hero, kind: id })) : tab === 'pet' ? card(id, n, p, h('img', { src: `/game/pet-${id}.webp`, alt: '', loading: 'lazy' }), user.hero.pet === id, () => wear({ ...user.hero, pet: user.hero.pet === id ? null : id })) : card(id, n, p, heroPic({ kind: user.hero.kind, wear: [id] }), user.hero.wear.includes(id), () => put(id))))));
  };
  const quality = h('select', { onchange: (e) => { setGraphics(e.target.value); stand(); } }, [['auto', $('Сама обирається під пристрій')], ['high', $('Гарна')], ['low', $('Проста')], ['off', $('Без тривимірного світу')]].map(([v, t]) => h('option', { value: v, selected: graphics() === v }, t)));
  draw(); requestAnimationFrame(stand);
  return h('div', { class: 'page wide hero-page' }, h('div', { class: 'hero-side' }, h('div', { class: 'hero-top' }, h('h1', null, $('Мій герой')), purse), show,
    h('p', { class: 'small' }, $('Монети дають за виконані завдання: 5 за правильну відповідь і ще 10 за першу здачу. Краща спроба приносить різницю. За кожну правильну відповідь у розминці дня – 2, за ціль тижня – ще 30.')), h('label', { class: 'f' }, $('Графіка в іграх'), quality)), shop);
}
