/** Таблиця «Хто в чому помилився»: учні в рядках, запитання в стовпцях. */
import { $ } from './i18n.js';
import { h, modal, mark, rich, pl } from './ui.js';
import { LEVELS } from './assign.js';

const state = (a) => (!a ? ['–', 'none', $('без відповіді')] : a[0] ? ['✓', 'good', $('правильно')] : ['✗', 'bad', $('неправильно')]);
const badge = (a) => { const [sign, cls, text] = state(a); return h('span', { class: `cell-mark ${cls}`, role: 'img', 'aria-label': text }, sign); };
const show = (title, body) => modal(title, body, { ok: $('Закрити'), cancel: null });

/** Усі відповіді одного учня. */
const studentDialog = (s, items, type) => show(s.name, h('div', { class: 'stack' }, h('div', { class: 'wt-top' }, mark(s.grade, type), h('span', { class: 'soft' }, $`${s.answers.filter((a) => a?.[0]).length} з ${items.length}`)),
  h('ol', { class: 'wt-list' }, items.map((it, i) => h('li', null, badge(s.answers[i]), h('div', null, h('div', { class: 'wt-ask' }, rich(it.prompt)),
    h('div', { class: 'small soft' }, s.answers[i] ? [$('Відповідь: '), rich(s.answers[i][1])] : $('Без відповіді'), !s.answers[i]?.[0] && [$('. Правильно: '), rich(it.answer)])))))));

/** Одне запитання: хто як відповів. Однакові відповіді разом, спершу помилкові. */
function itemDialog(it, i, students) {
  const groups = new Map();
  for (const s of students) { const a = s.answers[i], key = a ? `${a[0]}${a[1]}` : ''; groups.set(key, { a, names: [...(groups.get(key)?.names ?? []), s.name] }); }
  const rank = (g) => (g.a?.[0] ? 2 : g.a ? 0 : 1);
  show($`Запитання ${i + 1}`, h('div', { class: 'stack' }, h('div', null, h('div', { class: 'wt-ask' }, rich(it.prompt)), h('div', { class: 'small soft' }, $('Правильно: '), rich(it.answer))),
    h('ul', { class: 'wt-list' }, [...groups.values()].sort((x, y) => rank(x) - rank(y) || y.names.length - x.names.length).map((g) => h('li', null, badge(g.a),
      h('div', null, h('div', { class: 'wt-ask' }, g.a ? rich(g.a[1]) : $('Без відповіді')), h('div', { class: 'small soft' }, g.names.join(', '))))))));
}

const table = ({ level, items, students }, type) => [level && h('h3', null, LEVELS[level]), h('div', { class: 'scroll' }, h('table', { class: 'wtab' },
  h('thead', null, h('tr', null, h('th', null, $('Учень')), items.map((it, i) => h('th', { class: 'wt-q' }, h('button', { type: 'button', 'aria-label': $`Запитання ${i + 1}: хто як відповів`, onclick: () => itemDialog(it, i, students) }, String(i + 1)))))),
  h('tbody', null, students.map((s) => h('tr', null, h('th', { scope: 'row' }, h('button', { type: 'button', class: 'linky', onclick: () => studentDialog(s, items, type) }, s.name)), s.answers.map((a) => h('td', null, badge(a)))))),
  h('tfoot', null, h('tr', null, h('th', { scope: 'row' }, $('Правильно')), items.map((_, i) => h('td', { class: 'num' }, `${Math.round((students.filter((s) => s.answers[i]?.[0]).length / students.length) * 100)}%`))))))];

export const answerTable = (groups, type) => groups.length > 0 && h('section', { class: 'sheet wt-box' }, h('h2', null, $('Хто в чому помилився')),
  h('p', { class: 'soft small' }, $('За найкращою спробою. Натисніть ім’я, щоб побачити всі відповіді учня, або номер, щоб побачити запитання.')), groups.map((g) => table(g, type)));
