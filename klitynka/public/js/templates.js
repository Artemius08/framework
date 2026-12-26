// «Шаблони»: усі види вправ одним переліком, без поділу на навички. Звідси починають нову вправу.
import { $ } from './i18n.js';
import { h, head, link, picture, TYPES, KID_TYPES } from './ui.js';

const FOR = [['', $('Усі')], ['kid', $('Дошкільнятам')], ['school', $('Школярам')]];
/** Перемикач віку: лише добирає, але нічого не розкладає за темами. */
export const typeSeg = (at, pick) => h('div', { class: 'seg', role: 'group', 'aria-label': $('Для кого') }, FOR.map(([v, n]) => h('button', { type: 'button', 'aria-pressed': String(at === v), onclick: () => pick(v) }, n)));
/** Спершу найуживаніші, далі за абеткою немає сенсу: сусідні види схожі на вигляд. */
const FIRST = ['quiz', 'pics', 'anagram', 'maze', 'match', 'memory', 'crossword', 'letter', 'wordsearch', 'puzzle', 'groups', 'count', 'gaps', 'dots', 'wheel', 'diff', 'truefalse', 'shadow', 'guess', 'links'];
const ALL = { ...TYPES, ...KID_TYPES }, order = [...new Set([...FIRST, ...Object.keys(ALL)])];
export const typesFor = (who) => order.filter((k) => !who || (who === 'kid') === Object.hasOwn(KID_TYPES, k)).map((k) => [k, ALL[k]]);

let who = '';
export function templates() {
  const grid = h('ul', { class: 'tpls' }), top = h('div', { class: 'tpl-top' });
  const draw = () => {
    top.replaceChildren(typeSeg(who, (v) => { who = v; draw(); top.querySelector('[aria-pressed=true]').focus(); }));
    grid.replaceChildren(...typesFor(who).map(([k, [name, about, pic, color]]) => h('li', { style: `--cov:${color}` },
      h('a', { class: 'tpl', href: `/activities/new?t=${k}` }, h('span', { class: 'tpl-art' }, h('img', { src: `/tpl/${k}.webp`, alt: '', loading: 'lazy', width: 480, height: 300, onerror: (e) => e.target.replaceWith(picture(pic, '', '')) })), h('b', null, name), h('span', null, about)),
      h('a', { class: 'tpl-ex', href: `/library?t=${k}`, 'aria-label': $`Готові приклади: ${name}` }, $('Готові приклади')))));
  };
  draw();
  return h('div', { class: 'page wide' }, head($('Шаблони'), $('Оберіть вид вправи й наповніть його своїм змістом')), top, grid);
}
