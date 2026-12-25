// Ігрові способи відповідати: замість карток варіанти тримають кульки, рибки, хмаринки, звірята або скриньки.
// Кожен варіант лишається звичайною кнопкою, тож клавіатура, екранний диктор і перевірка працюють так само.
import { h } from './ui.js';
import { isMine } from './looks.js';
import { pilot } from './game.js';

const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
const TONES = [['#2368dd', '#1a4fae'], ['#c25a00', '#8a3f00'], ['#157f42', '#0d5c2f'], ['#c92f7d', '#8f1d57'], ['#7040dd', '#4c26a3'], ['#0b7f8e', '#075a66']];
const FRIENDS = ['bunny', 'penguin', 'cat', 'owl', 'unicorn', 'lion', 'turtle', 'frog', 'koala', 'fox', 'panda', 'hedgehog', 'dino', 'monkey', 'bear', 'elephant', 'robot', 'dragon', 'bee', 'alien', 'kozak', 'kozachka'];
const HOLES = { winter: 'winter', space: 'space', sea: 'sea', autumn: 'autumn', rainbow: 'rainbow' };
const img = (n, cls = '') => h('img', { src: `/game/${n}.webp`, alt: '', class: cls, draggable: 'false' });
const bits = (n = 9) => Array.from({ length: n }, (_, k) => h('u', { style: `--a:${k * 360 / n + (k % 2) * 14}deg;--l:${70 + (k % 3) * 26}px` }));

/** Що намальовано біля варіанта k. shift змінює звірят від запитання до запитання. */
const PROPS = {
  balloons: (k) => [img(`balloon-${k}`), bits()],
  fish: (k) => [img(`fish-${k}`), bits(7)],
  moles: (k, { bg, shift }) => { const hole = HOLES[bg] ?? 'meadow'; return [img(`hole-${hole}-0`, 'back'), h('s', null, img(`h-${FRIENDS[(k + shift * 3) % FRIENDS.length]}`, 'who')), img(`hole-${hole}-1`, 'front')]; },
  chest: () => [img('chest-0', 'shut'), img('chest-1', 'gold'), img('chest-2', 'bare'), bits()],
  plane: () => [img('cloud-0', 'day'), img('cloud-1', 'storm')],
};

/**
 * buttons — готові кнопки з підписами .lab; short — підписи короткі, тож уміщаються просто на кульці.
 * Повертає {el, go}: go(k) показує, як гравець дістається до варіанта, і завершується, коли можна показати відповідь.
 */
export function arcade(mode, { look, buttons, short = false, wordy = false, long = false, bulky = false, shift = 0 }) {
  const bg = isMine(look.bg) ? 'my' : look.bg;
  buttons.forEach((b, k) => {
    const [tone, dk] = TONES[k % TONES.length];
    b.setAttribute('style', `--i:${k};--tone:${tone};--dk:${dk}`);
    b.prepend(h('i', { class: 'prop', 'aria-hidden': 'true' }, PROPS[mode](k % 6, { bg, shift })));
  });
  const cls = `arc a-${mode} n${buttons.length} ${short ? 'short' : ''} ${long ? 'long' : wordy ? 'wordy' : ''} ${bulky ? 'bulky' : ''}`;
  if (mode !== 'plane') return { el: h('div', { class: cls }, buttons), go: async (k) => { buttons[k].classList.add('hit'); }, back: (k) => buttons[k].classList.remove('hit') };

  // Політ: літак тримається висоти хмаринки, на яку показують, а після вибору влітає в неї.
  const flyer = h('div', { class: 'flyer', 'aria-hidden': 'true' }, h('div', null, pilot(look), img(bg === 'space' ? 'saucer' : 'plane', 'ship'))), sky = h('div', { class: 'sky' }, buttons), el = h('div', { class: cls }, flyer, sky);
  let flown = false;
  const spot = (k) => { const a = flyer.getBoundingClientRect(), b = buttons[k].getBoundingClientRect(), z = a.width / flyer.offsetWidth || 1; return { x: (b.left - a.right + b.width * 0.12) / z, y: (b.top + b.height / 2 - a.top - a.height / 2) / z }; };
  const put = (x, y) => flyer.setAttribute('style', `--x:${Math.round(x)}px;--y:${Math.round(y)}px`);
  const aim = (k) => { if (!flown && !calm() && !buttons[k].disabled) put(0, spot(k).y); };
  buttons.forEach((b, k) => { b.addEventListener('pointerenter', () => aim(k)); b.addEventListener('focus', () => aim(k)); });
  return {
    el,
    go: async (k) => {
      buttons[k].classList.add('hit'); if (calm()) return;
      // Місце хмаринки рахуємо від літака, що стоїть на старті.
      flown = true; const now = flyer.getAttribute('style'); flyer.classList.add('still'); put(0, 0); const { x, y } = spot(k); if (now) flyer.setAttribute('style', now); void flyer.offsetWidth; flyer.classList.remove('still'); flyer.classList.add('off'); put(x, y);
      await new Promise((ok) => { setTimeout(ok, 520); });
    },
    back: (k) => { buttons[k].classList.remove('hit'); flown = false; flyer.classList.remove('off'); put(0, 0); },
  };
}
