// «Мій герой»: учень обирає героя, відкриває нових і речі за монети, зароблені завданнями.
import { $ } from './i18n.js';
import { h, btn, get, post, toast, pl } from './ui.js';
import { CHARS, ITEMS } from './heroes.js';
import { heroPic, live, has3d, setMine, graphics, setGraphics } from './game.js';
import { sfx } from './audio.js';

const SLOTS = { head: $('На голову'), face: $('На обличчя'), neck: $('На шию'), back: $('За спину') };
export const coins = (n, cls = '') => h('span', { class: `coins ${cls}`, role: 'img', 'aria-label': pl(n, $('монета'), $('монети'), $('монет')) }, h('img', { src: '/game/coin.webp', alt: '' }), h('b', { class: 'num' }, String(n)));

export async function heroPage(user, onchange) {
  Object.assign(user, await get('/me'));
  const show = h('div', { class: 'hero-show' }), shop = h('div', { class: 'stack' }), purse = h('div'), look = { bg: 'rainbow', game: 'show', hero: 'none', motion: 'on' };
  const has = (id, price) => !price || user.owned.includes(id);
  const stand = () => {
    setMine(user.hero);
    if (has3d(look)) live(show, { look, total: 1, fall: flat }); else flat();
  };
  const flat = () => { show.classList.remove('w3', 'w3-soon'); show.replaceChildren(heroPic(user.hero)); };
  const wear = async (hero) => { user.hero = (await post('/my/hero', hero)).hero; onchange(); draw(); stand(); };
  const put = (id) => { const w = user.hero.wear, slot = ITEMS[id][2]; return wear({ ...user.hero, wear: w.includes(id) ? w.filter((x) => x !== id) : [...w.filter((x) => ITEMS[x][2] !== slot), id] }); };
  const buy = async (id, use) => { Object.assign(user, await post('/my/hero/buy', { id })); sfx('boost'); await use(); toast($`Відкрито: ${(CHARS[id] ?? ITEMS[id])[0]}`); };
  const card = (id, name, price, art, on, use) => {
    const mine = has(id, price), poor = !mine && user.coins < price;
    return h('li', { class: on ? 'on' : mine ? '' : 'shut' }, art, h('b', null, name),
      btn(on ? (CHARS[id] ? $('Обрано') : $('Зняти')) : mine ? (CHARS[id] ? $('Обрати') : $('Вдягти')) : poor ? $`Ще ${price - user.coins}` : $('Відкрити'), () => (mine ? use() : buy(id, use)), on || poor ? 'quiet' : mine ? '' : 'main', { disabled: poor || (on && !!CHARS[id]), 'aria-label': `${name}: ${on ? (CHARS[id] ? $('обрано') : $('зняти')) : mine ? $('обрати') : poor ? $`бракує ${pl(price - user.coins, $('монети'), $('монет'), $('монет'))}` : $`відкрити за ${pl(price, $('монету'), $('монети'), $('монет'))}`}` }),
      !mine && coins(price, 'price'));
  };
  const draw = () => {
    purse.replaceChildren(coins(user.coins, 'big'));
    shop.replaceChildren(h('section', { class: 'sheet' }, h('h2', null, $('Герої')), h('ul', { class: 'shop' }, Object.entries(CHARS).map(([id, [n, p]]) => card(id, n, p, heroPic({ kind: id, wear: [] }), user.hero.kind === id, () => wear({ ...user.hero, kind: id }))))),
      ...Object.entries(SLOTS).map(([slot, title]) => h('section', { class: 'sheet' }, h('h2', null, title), h('ul', { class: 'shop' }, Object.entries(ITEMS).filter(([, x]) => x[2] === slot).map(([id, [n, p]]) => card(id, n, p, heroPic({ kind: user.hero.kind, wear: [id] }), user.hero.wear.includes(id), () => put(id)))))));
  };
  const quality = h('select', { onchange: (e) => { setGraphics(e.target.value); stand(); } }, [['auto', $('Сама обирається під пристрій')], ['high', $('Гарна')], ['low', $('Проста')], ['off', $('Без тривимірного світу')]].map(([v, t]) => h('option', { value: v, selected: graphics() === v }, t)));
  draw(); requestAnimationFrame(stand);
  return h('div', { class: 'page wide hero-page' }, h('div', { class: 'hero-side' }, h('div', { class: 'hero-top' }, h('h1', null, $('Мій герой')), purse), show,
    h('p', { class: 'small' }, $('Монети дають за виконані завдання: 5 за правильну відповідь і ще 10 за першу здачу. Краща спроба приносить різницю. За ціль тижня — ще 30.')), h('label', { class: 'f' }, $('Графіка в іграх'), quality)), shop);
}
