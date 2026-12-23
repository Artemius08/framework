// Сцена навколо вправи: фон, доріжка з героєм і святкові ефекти.
import { h, picture } from './ui.js';
import { HEROES, bgStyle, isMine } from './looks.js';

const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;

export const stageOf = (look, kid, ...kids) => h('div', { class: `stage ${look.bg === 'zoshyt' ? 'plain' : 'scenic'} ${kid ? 'for-kid' : ''}`, style: isMine(look.bg) ? `${bgStyle(look.bg)};background-position:center` : bgStyle(look.bg) }, kids);

/** Доріжка, якою герой наближається до мети. null, якщо героя не обрано. */
export function track(look, total) {
  const [, hero, goal] = HEROES[look.hero];
  if (!hero) return null;
  const who = h('span', { class: `hero-pic ${['🚂', '🐢', '🐝'].includes(hero) ? 'flip' : ''}` }, picture(hero, '', ''));
  const line = h('i');
  const el = h('div', { class: 'track-way', 'aria-hidden': 'true' }, line, Array.from({ length: total - 1 }, (_, k) => h('s', { style: `left:${((k + 1) / total) * 100}%` })), who, h('span', { class: 'goal' }, picture(goal, '', '')));
  el.move = (n) => {
    const p = `${(n / total) * 100}%`;
    if (who.style.left && who.style.left !== p) { who.classList.remove('hop'); void who.offsetWidth; who.classList.add('hop'); }
    who.style.left = p; line.style.width = p;
  };
  return el;
}

const rnd = (a, b) => a + Math.random() * (b - a);
const COLORS = ['#ff5d73', '#ffd84a', '#2447d8', '#38b27a', '#b79cf2', '#ff9f43'];
export function effect(root, kind) {
  if (kind === 'none' || calm()) return;
  const n = kind === 'confetti' ? 70 : 22;
  const box = h('div', { class: `fx ${kind}`, 'aria-hidden': 'true' }, Array.from({ length: n }, (_, k) => {
    const style = `left:${rnd(0, 100)}%;--d:${rnd(0, 1.4)}s;--t:${rnd(2.4, 4.2)}s;--x:${rnd(-90, 90)}px;--r:${rnd(-700, 700)}deg;--s:${rnd(0.7, 1.4)};--c:${COLORS[k % COLORS.length]}`;
    return kind === 'confetti' ? h('i', { style }) : h('span', { style }, picture(kind === 'stars' ? '⭐' : '🎈', '', ''));
  }));
  root.append(box);
  setTimeout(() => box.remove(), 6500);
}
/** Короткий спалах зірочок після правильної відповіді. */
export function burst(root) {
  if (calm()) return;
  const box = h('div', { class: 'burst', 'aria-hidden': 'true' }, Array.from({ length: 10 }, (_, k) => h('span', { style: `--a:${k * 36 + rnd(-12, 12)}deg;--l:${rnd(90, 190)}px` }, picture('⭐', '', ''))));
  root.append(box);
  setTimeout(() => box.remove(), 900);
}
