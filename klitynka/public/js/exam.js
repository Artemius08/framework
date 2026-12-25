// «Скласти контрольну»: одна вікторина із запитань кількох вправ учителя.
import { $ } from './i18n.js';
import { h, get, post, modal, typeName, go, toast, pl, field } from './ui.js';
import { questionsOf, draw } from './convert.js';

const FROM = new Set(['quiz', 'truefalse', 'wheel', 'match', 'twins', 'flash', 'groups', 'paint', 'gaps', 'typing', 'anagram', 'guess', 'crossword']);
export const canExam = (list) => list.filter((a) => FROM.has(a.type)).length > 1;
const MOST = 60;
/** chosen — номери вправ, позначених одразу (наприклад, уся папка). */
export function examDialog(list, chosen = [], folder = null) {
  const on = new Set(chosen), rest = list.filter((a) => FROM.has(a.type)).sort((a, b) => on.has(b.id) - on.has(a.id));
  const rows = rest.map((a) => {
    const box = h('input', { type: 'checkbox', checked: on.has(a.id), onchange: () => count() });
    return { a, box, text: `${a.title} ${a.subject} ${typeName(a.type)}`.toLowerCase(), el: h('label', { class: 'check' }, box, h('span', null, a.title, h('small', { class: 'soft' }, ` ${a.subject}, ${typeName(a.type).toLowerCase()}, ${pl(a.items, $('пункт'), $('пункти'), $('пунктів'))}`))) };
  });
  const title = h('input', { value: $('Контрольна робота'), maxlength: 120, required: true });
  const size = h('select', null, [10, 12, 15, 20, 24, 30].map((n) => h('option', { value: n, selected: n === 12 }, pl(n, $('запитання'), $('запитання'), $('запитань')))), h('option', { value: MOST }, $('Усі запитання')));
  const search = h('input', { type: 'search', placeholder: $('Пошук'), 'aria-label': $('Пошук вправ'), oninput: () => { const q = search.value.trim().toLowerCase(); for (const r of rows) r.el.hidden = !!q && !r.text.includes(q); } });
  const sum = h('p', { class: 'small soft', role: 'status' }), picked = () => rows.filter((r) => r.box.checked).map((r) => r.a);
  const count = () => { const p = picked(); sum.textContent = p.length ? $`Обрано: ${pl(p.length, $('вправа'), $('вправи'), $('вправ'))}. Запитання візьмемо порівну з кожної.` : $('Позначте вправи, з яких узяти запитання.'); };
  count();
  modal($('Скласти контрольну'), h('div', { class: 'stack' }, h('div', { class: 'exam-top' }, field($('Назва'), title), field($('Скільки запитань'), size)), search, h('div', { class: 'pick-list' }, rows.map((r) => r.el)), sum), {
    ok: $('Скласти'), onok: async () => {
      const from = picked(); if (from.length < 2) throw new Error($('Позначте щонайменше дві вправи'));
      const full = await Promise.all(from.map((a) => get(`/activities/${a.id}`))), first = full[0];
      // Мова — та, якою більшість обраних вправ.
      const uk = full.filter((a) => a.lang === 'uk').length, lang = uk * 2 >= full.length ? 'uk' : 'en';
      const questions = draw(full.map(questionsOf), Number(size.value));
      if (!questions.length) throw new Error($('Із цих вправ не вийшло запитань. Оберіть інші.'));
      const subject = full.every((a) => a.subject === first.subject) ? first.subject : $('Різні предмети');
      const r = await post('/activities', { title: title.value, subject, type: 'quiz', lang, look: { bg: first.look?.bg, order: 'mix' }, folder, content: { questions }, variants: {} });
      toast($`Готово: ${pl(questions.length, $('запитання'), $('запитання'), $('запитань'))}. Перегляньте їх перед уроком`); go(`/activities/${r.id}/edit`);
    },
  }).classList.add('mid-dialog');
}
