// Сцена навколо вправи: рухомий фон, доріжка з героєм, святкові ефекти й повний екран.
import { $ } from './i18n.js';
import { h, picture } from './ui.js';
import { bgStyle, isMine } from './looks.js';

const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
const rnd = (a, b) => a + Math.random() * (b - a);
const many = (n, fn) => Array.from({ length: n }, (_, k) => fn(k));

// ── Рухомий фон: легкі картинки поверх малюнка. Рухаються лише transform та opacity, тож це не навантажує пристрій. ──
const drop = (cls, kids, { x = [0, 100], t = [9, 18], size = [18, 34] } = {}) => { const time = rnd(...t); return h('i', { class: cls, style: `left:${rnd(...x)}%;font-size:${rnd(...size)}px;--t:${time}s;--d:${-rnd(0, time)}s;--x:${rnd(-90, 90)}px` }, kids); };
const across = (p, { y = [8, 60], t = [22, 40], size = [38, 60], back = false } = {}) => { const time = rnd(...t); return h('i', { class: `cross-by ${back ? 'back' : ''}`, style: `top:${rnd(...y)}%;font-size:${rnd(...size)}px;--t:${time}s;--d:${-rnd(0, time)}s` }, h('b', { class: p === '🚀' ? 'as-is' : null }, picture(p, '', ''))); };
/** Птах чи звір із моделей гри: летить праворуч, а назад — віддзеркалений. */
const flyer = (n, { y = [10, 38], t = [22, 32], size = [44, 60], back = false } = {}) => { const time = rnd(...t); return h('i', { class: `cross-by ${back ? 'back' : ''}`, style: `top:${rnd(...y)}%;font-size:${rnd(...size)}px;--t:${time}s;--d:${-rnd(0, time)}s` }, h('b', null, h('img', { class: 'flyer', src: `/game/fly-${n}.webp`, alt: '' }))); };
const sweet = (n) => h('img', { class: 'flyer', src: `/game/fly-${n}.webp`, alt: '' });
const cloud = () => { const time = rnd(70, 130); return h('i', { class: 'cross-by', style: `top:${rnd(0, 13)}%;font-size:${rnd(44, 92)}px;--t:${time}s;--d:${-rnd(0, time)}s` }, h('img', { class: 'cloud', src: '/bg/cloud.webp', alt: '' })); };
const spark = (y = 100) => h('i', { class: 'spark', style: `left:${rnd(0, 100)}%;top:${rnd(0, y)}%;font-size:${rnd(4, 11)}px;--t:${rnd(1.8, 4.5)}s;--d:${-rnd(0, 4)}s` });
const AIR = {
  meadow: () => [many(3, cloud), across('🦋', { y: [20, 70] }), across('🐝', { y: [30, 75], back: true, t: [16, 24], size: [30, 40] }), across('🦋', { y: [45, 80], back: true, size: [26, 36] })],
  spring: () => [many(3, cloud), many(9, () => drop('fall', picture('🌸', '', ''), { t: [12, 22], size: [16, 26] })), across('🦋', { y: [20, 70] }), across('🐝', { y: [30, 75], back: true, t: [16, 24], size: [30, 40] })],
  school: () => [many(4, cloud), many(3, () => drop('rise', picture('🎈', '', ''), { t: [18, 30], size: [36, 60] }))],
  forest: () => [many(2, cloud), many(7, () => drop('fall', picture('🍃', '', ''), { t: [12, 22] })), many(12, () => spark()), across('🦋', { y: [40, 75] })],
  sea: () => [many(16, () => drop('rise', h('u', { class: 'bubble' }), { t: [8, 18], size: [10, 30] })), across('🐟', { y: [12, 40] }), across('🐠', { y: [45, 75], back: true }), across('🐬', { y: [10, 30], back: true, t: [30, 44], size: [66, 90] }), across('🐟', { y: [60, 85], size: [26, 34] })],
  space: () => [many(34, () => spark()), h('i', { class: 'comet' }, picture('☄', '', '')), h('i', { class: 'planet' }, picture('🪐', '', '')), across('🚀', { y: [55, 80], t: [34, 46] })],
  winter: () => many(34, () => drop('fall', h('u', { class: 'flake' }), { t: [9, 20], size: [6, 17] })),
  autumn: () => [many(2, cloud), many(14, (k) => drop('fall', picture(k % 3 ? '🍂' : '🍁', '', ''), { t: [10, 20] }))],
  rainbow: () => [many(4, cloud), many(20, () => spark(80)), drop('rise', picture('🎈', '', ''), { t: [20, 30], size: [40, 60] })],
  jungle: () => [many(8, () => drop('fall', picture('🍃', '', ''), { t: [12, 22] })), many(14, () => spark()), flyer('parrot'), flyer('parrot', { back: true, y: [30, 55], size: [34, 44] }), across('🦋', { y: [45, 75], back: true }), across('🦋', { y: [30, 60], size: [28, 38] })],
  desert: () => [many(2, cloud), many(16, () => spark(90)), flyer('jay', { size: [28, 36], y: [8, 26] })],
  candy: () => [many(3, cloud), many(9, (k) => drop('rise', sweet(['lolly', 'donut', 'cupcake'][k % 3]), { t: [16, 28], size: [32, 50] })), many(12, () => spark(80))],
  city: () => [many(30, () => spark(55)), h('i', { class: 'comet' }, picture('☄', '', '')), across('🦉', { y: [16, 40], t: [26, 38], size: [40, 54] })],
  farm: () => [many(3, cloud), across('🦋', { y: [35, 70] }), across('🐝', { y: [45, 80], back: true, t: [16, 24], size: [30, 40] }), flyer('jay', { back: true, size: [38, 50] })],
  castle: () => [many(3, cloud), many(10, () => drop('fall', picture('🌸', '', ''), { t: [12, 22], size: [16, 26] })), flyer('dove'), flyer('dove', { y: [18, 44], size: [32, 42], t: [28, 38] }), across('🦋', { y: [45, 75], back: true })],
  dino: () => [many(3, cloud), many(14, () => spark(60)), across('🦋', { y: [40, 72] }), across('🐝', { y: [48, 80], back: true, t: [18, 26], size: [30, 38] })],
  mountains: () => [many(4, cloud), flyer('jay', { t: [24, 34] }), across('🐝', { y: [50, 82], t: [16, 24], size: [28, 36] }), across('🦋', { y: [42, 76], back: true })],
  toys: () => [many(22, () => spark(80)), across('🦋', { y: [30, 66] }), across('🎈', { y: [20, 60], back: true, t: [26, 38], size: [38, 50] })],
  // Свій фон: повільні вогники, щоб не заважати малюнкові.
  my: () => many(22, () => spark()),
};
/** Шар рухомого фону. null, якщо рух вимкнено або сцени немає. */
export function airOf(bg, motion = 'on') {
  const make = AIR[isMine(bg) ? 'my' : bg];
  return make && motion === 'on' && !calm() ? h('div', { class: 'air', 'aria-hidden': 'true' }, make()) : null;
}

export const stageOf = (look, kid, ...kids) => {
  // Автопереклад браузера зіпсував би завдання: слова, які вчать, стали б однією мовою.
  const root = h('div', { translate: 'no', class: `stage ${look.bg === 'zoshyt' ? 'plain' : 'scenic'} ${kid ? 'for-kid' : ''}`, 'data-bg': look.bg === 'zoshyt' ? null : isMine(look.bg) ? 'my' : look.bg, style: isMine(look.bg) ? `${bgStyle(look.bg)};background-position:center` : bgStyle(look.bg) }, airOf(look.bg, look.motion), kids);
  fit(root);
  return root;
};

/** Ширина аркуша; 0 — звичайна, як у сторінки. */
const size = (paper, w) => { paper.style.width = w ? `${w}px` : ''; };

/**
 * Підганяє розмір картки під вільне місце: на дошці вона більша, на низькому ноутбуці трохи менша.
 * Протягом вправи масштаб лише зменшується, щоб картка не «дихала» між запитаннями.
 */
function fit(root) {
  let zoom = 9, was = '', since = 0;
  const apply = () => {
    const paper = root.querySelector(':scope > .play');
    if (!root.isConnected || !paper || !paper.offsetWidth) return;
    const zen = document.documentElement.classList.contains('zen'), live = !!root.closest('.live,.demo');
    // Сцена займає рівно те, що лишилося під шапкою: героя видно без гортання.
    // Телефон набік: сцена нижча за звичайну, зате вся на екрані.
    const flat = innerHeight < 500 && innerWidth > innerHeight, free = innerHeight - (root.getBoundingClientRect().top + scrollY) - (parseFloat(getComputedStyle(document.body).paddingBottom) || 0) - (flat ? 8 : 16);
    // Панель 4K у класі: екран удвічі більший за звичайний, тож більшими стають і завдання, і лічильник. Сцена при цьому не витягується в стовп.
    const huge = Math.max(1, Math.min(innerWidth / 1920, innerHeight / 1080)), room = Math.max(flat ? 280 : 440, huge > 1 ? Math.min(free, root.clientWidth * 0.72) : free), hud = root.querySelector(':scope > .hud');
    if (hud) hud.style.zoom = zen && huge > 1.1 ? String(Math.floor(huge * 100) / 100) : '';
    if (!live) root.style.minHeight = zen ? '' : `${Math.round(room)}px`;
    const key = `${zen}|${root.clientWidth}|${zen ? innerHeight : Math.round(room / 40)}`;
    if (key !== was) { was = key; zoom = 9; since = performance.now(); }
    // Перші миті картинки ще вантажаться, тож розмір можна й збільшити.
    if (performance.now() - since < 1500) zoom = 9;
    const st = getComputedStyle(root);
    const w = root.clientWidth - parseFloat(st.paddingLeft) - parseFloat(st.paddingRight), H = (zen ? innerHeight : room) - parseFloat(st.paddingTop) - parseFloat(st.paddingBottom);
    // Вузький аркуш не масштабуємо: там сторінку гортають. Телефон набік ширший, ніж високий, тож йому масштаб потрібен завжди.
    const slim = w < (flat ? 480 : 620);
    // Поле, де ловлять і збивають відповіді, саме росте на все вільне місце. Після відповіді воно вже не змінюється: лишаємо запас на «Далі».
    const field = !live && paper.querySelector('.a-field:not(.still) .f-field');
    if (field) {
      const z = slim ? 1 : Math.min(1.5 * huge, Math.max(flat ? 0.6 : 0.85, Math.min(H / 640, w / 900))), kin = [...(field.closest('.enter') ?? field).parentElement.parentElement.querySelectorAll('.fb')].reduce((a, x) => a + x.offsetHeight, 0);
      paper.style.zoom = String(Math.floor(z * 100) / 100); paper.style.setProperty('--z', paper.style.zoom); size(paper, slim ? 0 : Math.min(1240, Math.floor(w / z)));
      if (!field.closest('.done')) { const rest = paper.offsetHeight - field.offsetHeight - kin, tall = Math.round(Math.max(flat ? 200 : 280, Math.min(slim ? 560 : 900, H / z - rest - 56))); if (Math.abs(tall - field.offsetHeight) > 6) field.style.height = `${tall}px`; }
      return;
    }
    if (live || slim) { paper.style.zoom = ''; paper.style.removeProperty('--z'); size(paper, 0); return; }
    // Планшет сторчма: вужчий аркуш, зате більші літери й кнопки.
    const tall = innerHeight > innerWidth && innerWidth > 600, wide = paper.querySelector('.crossbox,.searchbox'), small = root.classList.contains('for-kid') && paper.querySelector('.memo,.maze,.dt-box,.df-box,.r-board,.sortbox,.linkbox,.trace');
    // Телефон, повернутий набік: екран низький, тож краще трохи дрібніше, ніж гортати. Довгий список пар тоді займає всю ширину.
    const low = flat || (zen && innerHeight < 500), list = low && paper.querySelectorAll('.slots>li').length > 4;
    let base = Math.min(wide ? (tall ? 820 : 1120) : tall ? 620 : root.classList.contains('for-kid') ? 860 : 900, w);
    // Невеликий телефон набік: якщо завдання однаково доводиться зменшувати, беремо ширший аркуш, і воно стає нижчим.
    if (flat && w < 784 && !list) { paper.style.width = `${w}px`; if (H / paper.offsetHeight < w / 784) base = 784; paper.style.width = `${base}px`; }
    if (list) for (const z of [1, 0.9, 0.8, 0.72, 0.64].filter((z) => z <= zoom)) { base = Math.min(960, Math.floor(w / z)); paper.style.width = `${base}px`; if (paper.offsetHeight * z <= H) break; }
    const natural = paper.offsetHeight;
    zoom = Math.min(zoom, Math.max(paper.querySelector('.review') ? 1 : small ? (low ? 0.46 : 0.56) : root.classList.contains('for-kid') ? (low ? 0.5 : 0.7) : low ? 0.64 : 0.8, Math.min(w / base, H / natural, (zen ? 1.75 : 1.4) * huge)));
    paper.style.zoom = String(Math.floor(zoom * 100) / 100); paper.style.setProperty('--z', paper.style.zoom); size(paper, base);
  };
  const watch = new ResizeObserver(() => requestAnimationFrame(apply));
  watch.observe(root); for (const k of root.children) if (k.classList.contains('play')) watch.observe(k);
  root.fit = (fresh) => { if (fresh === true) was = ''; apply(); };
}

/** Чи розірване десь слово: найдовше не вмістилося в рядок і перейшло на наступний посередині. */
const torn = (el) => {
  const range = document.createRange(), walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let t; (t = walk.nextNode());) for (const m of t.data.matchAll(/[\p{L}\p{M}’'ʼ]{5,}/gu)) {
    range.setStart(t, m.index); range.setEnd(t, m.index + m[0].length);
    const [a, ...rest] = range.getClientRects(); if (a && rest.some((b) => b.top > a.top + a.height / 2)) return true;
  }
  return false;
};
/** Довгий текст на картці: спершу меншають літери, а коли й дрібні не вміщаються, росте сама картка. */
export function snug(card) {
  let was = 0;
  const run = () => {
    if (!card.isConnected || !card.offsetWidth) return;
    was = card.offsetWidth; const room = parseFloat(getComputedStyle(card).minHeight);
    for (const f of card.children) {
      f.style.fontSize = ''; f.style.alignSelf = 'start';
      const full = parseFloat(getComputedStyle(f).fontSize);
      for (let size = full; size > 17 && (f.offsetHeight > room || torn(f));) { size = Math.max(17, size * 0.94); f.style.fontSize = `${size.toFixed(1)}px`; }
      f.style.alignSelf = '';
    }
  };
  new ResizeObserver(() => requestAnimationFrame(() => { if (card.offsetWidth !== was) run(); })).observe(card);
  document.fonts?.ready.then(run);
  return card;
}

/**
 * Слово на табличці має стояти цілим. Якщо найдовше не вміщається в рядок, літери всіх табличок трохи меншають:
 * однаково в усіх, щоб жодна відповідь не виділялася.
 */
export function unbroken(root, sel) {
  let was = 0;
  const run = () => {
    if (!root.isConnected || !root.offsetWidth) return;
    was = root.offsetWidth; const all = [...root.querySelectorAll(sel)]; all.forEach((x) => { x.style.fontSize = x.style.hyphens = ''; });
    let bad = all.filter(torn); if (!bad.length) return;
    const size = all.map((x) => parseFloat(getComputedStyle(x).fontSize)), least = Math.min(...size);
    for (let k = 0.95; k > 0.69 && least * k > 10.4 && bad.length; k -= 0.05) { all.forEach((x, i) => { x.style.fontSize = `${(size[i] * k).toFixed(1)}px`; }); bad = bad.filter(torn); }
    // Слово задовге навіть для дрібних літер: хай краще буде звичайний розмір і перенос.
    if (bad.length) all.forEach((x) => { x.style.fontSize = ''; x.style.hyphens = 'auto'; });
  };
  new ResizeObserver(() => { if (root.offsetWidth !== was) run(); }).observe(root);
  document.fonts?.ready.then(run);
}

// ── Повний екран. Працює і там, де браузер не має такого режиму (iPhone): тоді вправа просто займає все вікно. ──
const page = document.documentElement;
const changed = () => { for (const r of document.querySelectorAll('.stage')) r.fit?.(); };
export function leaveZen() {
  if (!page.classList.contains('zen')) return;
  page.classList.remove('zen');
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  changed();
}
export function toggleZen() {
  if (page.classList.contains('zen')) { leaveZen(); return; }
  page.classList.add('zen');
  page.requestFullscreen?.().catch(() => {});
  changed();
}
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) { page.classList.remove('zen'); } changed(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !document.querySelector('dialog[open]')) leaveZen(); });

/** Фото запитання крупно. Закривається дотиком, кнопкою або Escape. */
export function zoom(p) {
  const box = h('dialog', { class: 'zoomed', onclick: () => box.close(), onclose: () => box.remove() }, picture(p), h('button', { type: 'button', class: 'cross', 'aria-label': $('Закрити') }, '×'));
  document.body.append(box); box.showModal();
}

/** Доріжка, якою герой наближається до мети. null, якщо героя не обрано. */
export function track(look, total) {
  if (look.hero === 'none' || look.hero === 'local') return null;
  const who = h('span', { class: 'hero-pic' }, h('img', { src: `/game/h-${look.hero}.webp`, alt: '', class: 'pic' }));
  const line = h('i');
  const el = h('div', { class: 'track-way', 'aria-hidden': 'true' }, line, many(total - 1, (k) => h('s', { style: `left:${((k + 1) / total) * 100}%` })), who, h('span', { class: 'goal' }, picture('🎁', '', '')));
  el.move = (n) => {
    const p = `${(n / total) * 100}%`;
    if (who.style.left && who.style.left !== p) { who.classList.remove('hop'); void who.offsetWidth; who.classList.add('hop'); }
    who.style.left = p; line.style.width = p;
  };
  return el;
}

const COLORS = ['#ff5d73', '#ffd84a', '#2447d8', '#38b27a', '#b79cf2', '#ff9f43'];
export function effect(root, kind) {
  if (kind === 'none' || calm()) return;
  const box = h('div', { class: `fx ${kind}`, 'aria-hidden': 'true' }, many(kind === 'confetti' ? 70 : 22, (k) => {
    const style = `left:${rnd(0, 100)}%;--d:${rnd(0, 1.4)}s;--t:${rnd(2.4, 4.2)}s;--x:${rnd(-90, 90)}px;--r:${rnd(-700, 700)}deg;--s:${rnd(0.7, 1.4)};--c:${COLORS[k % COLORS.length]}`;
    return kind === 'confetti' ? h('i', { style }) : h('span', { style }, picture(kind === 'stars' ? '⭐' : '🎈', '', ''));
  }));
  root.append(box);
  setTimeout(() => box.remove(), 6500);
}
// Де востаннє торкнулися екрана: звідти й розлітаються зірочки.
let touch = null;
document.addEventListener('pointerdown', (e) => { touch = { x: e.clientX, y: e.clientY, t: performance.now() }; }, { capture: true, passive: true });
/** Короткий спалах зірочок і кольорових крапель після правильної відповіді. */
export function burst(root) {
  if (calm()) return;
  const b = root.getBoundingClientRect(), z = b.width / root.offsetWidth || 1, near = touch && performance.now() - touch.t < 2500;
  const at = near ? `left:${(touch.x - b.left) / z}px;top:${(touch.y - b.top) / z}px` : '';
  const box = h('div', { class: 'burst', 'aria-hidden': 'true', style: at }, h('b'), many(18, (k) => h('span', { style: `--a:${k * 20 + rnd(-9, 9)}deg;--l:${rnd(80, 210)}px;--t:${rnd(0.6, 0.95)}s;--c:${COLORS[k % COLORS.length]}` }, k % 3 ? h('i') : picture('⭐', '', ''))));
  root.append(box);
  setTimeout(() => box.remove(), 1000);
}
