// «Шаблони»: усі види вправ одним переліком, без поділу на навички. Звідси починають нову вправу.
import { $ } from './i18n.js';
import { h, head, link, picture, TYPES, KID_TYPES } from './ui.js';

/** Спершу найуживаніші, далі за абеткою немає сенсу: сусідні види схожі на вигляд. */
const FIRST = ['quiz', 'pics', 'anagram', 'maze', 'match', 'memory', 'crossword', 'letter', 'wordsearch', 'puzzle', 'groups', 'count', 'gaps', 'dots', 'wheel', 'diff', 'truefalse', 'shadow', 'guess', 'links'];
const ALL = { ...TYPES, ...KID_TYPES }, order = [...new Set([...FIRST, ...Object.keys(ALL)])];
export const typeList = () => order.map((k) => [k, ALL[k]]);

export function templates() {
  const grid = h('ul', { class: 'tpls' }, typeList().map(([k, [name, about, pic, color]]) => h('li', { style: `--cov:${color}` },
      h('a', { class: 'tpl', href: `/activities/new?t=${k}` }, h('span', { class: 'tpl-art' }, h('img', { src: `/tpl/${k}.webp`, alt: '', loading: 'lazy', width: 480, height: 300, onerror: (e) => e.target.replaceWith(picture(pic, '', '')) })), h('b', null, name), h('span', null, about)),
      h('a', { class: 'tpl-ex', href: `/library?t=${k}`, 'aria-label': $`Готові приклади: ${name}` }, $('Готові приклади')))));
  return h('div', { class: 'page wide' }, head($('Шаблони'), $('Оберіть вид вправи й наповніть його своїм змістом')), grid);
}
