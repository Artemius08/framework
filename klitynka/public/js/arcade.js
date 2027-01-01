// Ігрові способи відповідати: замість карток варіанти тримають кульки, рибки, хмаринки, звірята або скриньки.
// Кожен варіант лишається звичайною кнопкою, тож клавіатура, екранний диктор і перевірка працюють так само.
import { $ } from './i18n.js';
import { h } from './ui.js';
import { isMine, FIELDS } from './looks.js';
import { pilot } from './game.js';
import { chase } from './chase.js';
import { road } from './road.js';
import { rain } from './rain.js';
import { unbroken } from './stage.js';

const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
const TONES = [['#2368dd', '#1a4fae'], ['#c25a00', '#8a3f00'], ['#157f42', '#0d5c2f'], ['#c92f7d', '#8f1d57'], ['#7040dd', '#4c26a3'], ['#0b7f8e', '#075a66']];
const FRIENDS = ['bunny', 'penguin', 'cat', 'owl', 'unicorn', 'lion', 'turtle', 'frog', 'koala', 'fox', 'panda', 'hedgehog', 'dino', 'monkey', 'bear', 'elephant', 'robot', 'dragon', 'bee', 'alien', 'kozak', 'kozachka'];
const HOLES = { winter: 'winter', space: 'space', sea: 'sea', autumn: 'autumn', rainbow: 'rainbow', desert: 'desert', candy: 'candy', city: 'city' };
/** Розміри малюнків біля варіантів: місце для них готове ще до завантаження, тож на повільному інтернеті кнопки не тікають з-під пальця. */
const SIZE = { balloon: [200, 240], fish: [260, 200], hole: [308, 140], chest: [231, 210], cloud: [340, 200], target: [190, 190], egg: [180, 200], rock: [209, 190], potion: [176, 220], porch: [181, 210], caps: [190, 190], food: [170, 170], hoop: [231, 210], lily: [278, 150], pin: [85, 170], circus: [190, 190], wagon: [196, 112], chute: [190, 190], duck: [190, 190] };
const img = (n, cls = '') => { const [width, height] = SIZE[n.split('-')[0]] ?? []; return h('img', { src: `/game/${n}.webp`, alt: '', class: cls, width, height, draggable: 'false', fetchpriority: 'high' }); };
const bits = (n = 9) => Array.from({ length: n }, (_, k) => h('u', { style: `--a:${k * 360 / n + (k % 2) * 14}deg;--l:${70 + (k % 3) * 26}px` }));

/** Що намальовано біля варіанта k. shift змінює звірят від запитання до запитання. */
const PROPS = {
  balloons: (k) => [img(`balloon-${k}`), bits()],
  fish: (k) => [img(`fish-${k}`), bits(7)],
  moles: (k, { bg, shift }) => { const hole = HOLES[bg] ?? 'meadow'; return [img(`hole-${hole}-0`, 'back'), h('s', null, img(`h-${FRIENDS[(k + shift * 3) % FRIENDS.length]}`, 'who')), img(`hole-${hole}-1`, 'front')]; },
  chest: () => [img('chest-0', 'shut'), img('chest-1', 'gold'), img('chest-2', 'bare'), bits()],
  plane: () => [img('cloud-0', 'day'), img('cloud-1', 'storm')],
  goal: (k) => [img(`target-${k}`), bits()],
  eggs: (k) => [img(`egg-${k}`, 'shut'), img(`hatch-${k}`, 'gold'), img('shell', 'bare'), bits()],
  rocks: (k) => [img(`rock-${k}`, 'rock'), img('gem', 'gem'), bits(12)],
  potion: (k) => [img(`potion-${k}`)],
  doors: (k, { shift }) => [img('porch-0', 'gold'), img('porch-1', 'bare'), h('s', null, img(`h-${FRIENDS[(k * 3 + shift * 5 + 2) % FRIENDS.length]}`, 'who')), img(`door-${k}`, 'leaf'), bits()],
  claw: (k) => [img(`caps-${k}`), bits()],
  feed: (k, { shift }) => [img(`food-${(k + shift) % 6}`)],
  chase: () => [],
  hoops: (k) => [img(`hoop-${k}`), bits()],
  pads: (k) => [h('i', { class: 'rip' }), img(`lily-${k}`), bits(11)],
  bowling: (k) => [0, 1, 2].map((n) => img(`pin-${k}`, `p${n}`)),
  circus: (k) => [img(`circus-${k}`), bits(12)],
  wagons: (k) => [img(`wagon-${k}`), bits(7)],
  road: () => [],
  catch: (k) => [img(`chute-${k}`)],
  shoot: (k) => [img(`duck-${k}`)],
  collect: () => [],
  slice: () => [],
  snake: () => [],
};

/** Хто діє внизу: воротар і м’яч, ракета, казан. box — клас поля з варіантами, wait — скільки триває дія до відповіді. */
const ACTORS = {
  goal: { box: 'a-goalbox', wait: 500, low: (look, shift) => h('div', { class: 'pitch' }, h('div', { class: 'kicker' }, pilot(look)), h('div', { class: 'keeper' }, img(`h-${FRIENDS[(shift * 5 + 5) % FRIENDS.length]}`)), h('div', { class: 'a-ball' }, img('ball')), h('b', { class: 'shout' }, $('Гол!'))) },
  rocks: { box: 'sky', wait: 420, low: (look) => h('div', { class: 'a-pad' }, h('i', { class: 'beam' }), h('div', { class: 'a-ship' }, img('ship'), h('span', { class: 'a-port' }, pilot(look)))) },
  potion: { box: 'a-shelf', wait: 680, low: () => h('div', { class: 'brew' }, img('cauldron-0', 'boil'), img('cauldron-1', 'ok'), img('cauldron-2', 'bad')) },
  claw: { box: 'sky', wait: 900, top: () => h('div', { class: 'a-crane' }, h('i'), h('div', { class: 'a-arm' }, h('i'), img('claw-0', 'open'), img('claw-1', 'shut'))), low: () => h('div', { class: 'a-panel' }, img('panel')) },
  hoops: { box: 'a-gym', wait: 760, low: (look) => h('div', { class: 'a-court' }, h('div', { class: 'a-thrower' }, pilot(look)), h('div', { class: 'a-shot' }, h('i', null, img('basket')))) },
  pads: { box: 'a-pond', wait: 620, low: (look) => h('div', { class: 'a-shore' }, h('i'), h('div', { class: 'a-hopper' }, h('i', null, pilot(look)))) },
  bowling: { box: 'a-deck', wait: 640, low: (look) => h('div', { class: 'a-lane' }, h('div', { class: 'a-thrower' }, pilot(look)), h('div', { class: 'a-roll' }, img('bowl')), h('b', { class: 'shout' }, $('Страйк!'))) },
  circus: { box: 'a-tent', wait: 700, low: (look) => h('div', { class: 'a-ring' }, h('div', { class: 'a-fly' }, h('i', null, pilot(look))), h('div', { class: 'a-gun' }, img('barrel')), img('mount', 'a-wheel'), h('i', { class: 'a-puff' })) },
  wagons: { box: 'a-yard', wait: 700, low: (look) => h('div', { class: 'a-rails' }, h('div', { class: 'a-loco' }, pilot(look), img('loco', 'body'), h('i'), h('i'), h('i'))) },
  feed: { box: 'a-shelf', wait: 640, low: () => h('div', { class: 'a-yum' }, img('yum-0', 'boil'), img('yum-1', 'ok'), img('yum-2', 'bad')) },
};
/** Режими, де щось летить від дійової особи до варіанта або навпаки. */
function staged(mode, cls, { look, buttons, shift }) {
  const A = ACTORS[mode], low = A.low(look, shift), top = A.top?.(), el = h('div', { class: cls }, top, h('div', { class: A.box }, buttons), low); [low, top].forEach((x) => x?.setAttribute('aria-hidden', 'true'));
  // Відстань між серединами в пікселях самої вправи: сцена може бути зменшена.
  const way = (a, b, up = 0.5) => { const p = a.getBoundingClientRect(), q = b.getBoundingClientRect(), z = p.width / a.offsetWidth || 1; return [(q.left + q.width / 2 - p.left - p.width / 2) / z, (q.top + q.height * up - p.top - p.height / 2) / z]; };
  const vars = (e, o) => { for (const [k, v] of Object.entries(o)) e.style.setProperty(k, v); };
  return {
    el,
    go: async (k) => {
      const b = buttons[k], prop = b.querySelector('.prop'), px = (n) => `${Math.round(n)}px`; b.classList.add('hit'); if (calm()) return;
      if (mode === 'goal') { const [x, y] = way(low.querySelector('.a-ball'), prop), [kx, ky] = way(low.querySelector('.keeper'), prop); vars(low, { '--x': px(x), '--y': px(y), '--kx': px(kx), '--ky': px(ky), '--side': x > 0 ? -1 : 1 }); }
      if (mode === 'rocks') { const [x, y] = way(low.querySelector('.a-ship'), prop); vars(low, { '--ang': `${Math.round(Math.atan2(x, -y) * 57.3)}deg`, '--len': px(Math.hypot(x, y) - 30) }); }
      if (mode === 'hoops') { const [x, y] = way(low.querySelector('.a-shot'), prop, 0.56); vars(low, { '--x': px(x), '--y': px(y) }); }
      if (mode === 'pads') { const [x, y] = way(low.querySelector('.a-hopper'), prop, 0.05); vars(low, { '--x': px(x), '--y': px(y), '--side': x < -20 ? -1 : 1 }); }
      if (mode === 'bowling') { const [x, y] = way(low.querySelector('.a-roll'), prop, 0.86); vars(low, { '--x': px(x), '--y': px(y), '--side': x > 0 ? 1 : -1 }); }
      if (mode === 'circus') { const [x, y] = way(low.querySelector('.a-gun'), prop); vars(low, { '--x': px(x), '--y': px(y), '--ang': `${Math.round(Math.atan2(x, -y) * 57.3)}deg` }); }
      if (mode === 'wagons') { const [x, y] = way(prop, low.querySelector('.a-loco'), 1); vars(b, { '--x': px(x - low.querySelector('.a-loco').offsetWidth * 0.5 - prop.offsetWidth * 0.46), '--y': px(y - prop.offsetHeight * 0.5) }); }
      if (mode === 'potion') { const [x, y] = way(prop, low, 0.02); vars(b, { '--x': px(x), '--y': px(y), '--tilt': x > 0 ? '118deg' : '-118deg' }); }
      if (mode === 'claw') { const [x, y] = way(top.querySelector('.open'), prop, 0.02); vars(el, { '--x': px(x), '--y': px(y) }); }
      if (mode === 'feed') { const [x, y] = way(prop, low, 0.56); vars(b, { '--x': px(x), '--y': px(y) }); }
      el.classList.add('act'); await new Promise((ok) => { setTimeout(ok, A.wait); });
    },
    back: (k) => { buttons[k].classList.remove('hit'); el.classList.remove('act'); },
  };
}

/** Колір і малюнок кожного варіанта. */
export function dress(mode, look, buttons, shift = 0) {
  const bg = isMine(look.bg) ? 'my' : look.bg;
  buttons.forEach((b, k) => {
    const [tone, dk] = TONES[k % TONES.length];
    b.setAttribute('style', `--i:${k};--tone:${tone};--dk:${dk}`);
    b.prepend(h('i', { class: 'prop', 'aria-hidden': 'true' }, PROPS[mode](k % 6, { bg, shift })));
  });
}

/**
 * buttons — готові кнопки з підписами .lab; short — підписи короткі, тож уміщаються просто на кульці.
 * Повертає {el, go}: go(k) показує, як гравець дістається до варіанта, і завершується, коли можна показати відповідь.
 */
export function arcade(mode, opts) { const game = make(mode, opts); unbroken(game.el, '.aop .lab'); return game; }
function make(mode, { look, buttons, kid = false, short = false, wordy = false, long = false, bulky = false, broad = false, shift = 0 }) {
  dress(mode, look, buttons, shift);
  const bg = isMine(look.bg) ? 'my' : look.bg;
  const cls = `arc a-${mode} n${buttons.length} ${short ? 'short' : ''} ${long ? 'long' : wordy ? 'wordy' : ''} ${bulky ? 'bulky' : broad && buttons.length > 2 ? 'broad' : ''}`;
  if (mode === 'chase') return chase({ look, buttons, kid, cls });
  if (mode === 'road') return road({ look, buttons, cls });
  if (FIELDS.includes(mode)) return rain(mode, { look, buttons, kid, cls, shift, wordy: wordy || long });
  if (ACTORS[mode]) return staged(mode, cls, { look, buttons, shift });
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
