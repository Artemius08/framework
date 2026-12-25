// Задати вправу: кільком класам одразу, зараз або пізніше, зі словом учителя. Тут же термін і коментарі.
import { $ } from './i18n.js';
import { h, btn, get, post, api, field, modal, toast, go, refresh, pl, dateTime } from './ui.js';
import { siteBase, isLocal, sendLinks, copy } from './share.js';

export const LEVELS = { easy: $('Легший'), hard: $('Складніший') };
export const levelTable = (students, has, picks) => (students.length ? h('ul', null, students.map((s) => h('li', null, h('span', null, s.name), h('select', { 'aria-label': $`Рівень: ${s.name}`, onchange: (e) => { if (e.target.value) picks[s.id] = e.target.value; else delete picks[s.id]; } },
  h('option', { value: '' }, $('Основний')), has.map((l) => h('option', { value: l, selected: picks[s.id] === l }, LEVELS[l])))))) : h('p', { class: 'small' }, $('У класі ще немає учнів. Рівні можна буде роздати на сторінці завдання.')));

/** Поле дати й часу працює в місцевому часі, сервер — у мілісекундах. */
const local = (ms) => (ms ? new Date(ms - new Date(ms).getTimezoneOffset() * 6e4).toISOString().slice(0, 16) : '');
const when = (input) => (input.value ? new Date(input.value).getTime() : null);
const evening = (days) => { const d = new Date(); d.setDate(d.getDate() + days); d.setHours(20, 0, 0, 0); return d.getTime(); };
/** Термін і швидкі варіанти: найчастіше здають завтра, за три дні або за тиждень. */
function dueField(value) {
  const input = h('input', { type: 'datetime-local', value: local(value) });
  return [input, h('div', { class: 'stack tight' }, field($('Здати до'), input, $('Залиште порожнім, якщо терміну немає')),
    h('div', { class: 'row quick' }, [[1, $('Завтра')], [3, $('За 3 дні')], [7, $('За тиждень')]].map(([d, t]) => h('button', { type: 'button', class: 'btn', onclick: () => { input.value = local(evening(d)); } }, t)), h('button', { type: 'button', class: 'btn quiet', onclick: () => { input.value = ''; } }, $('Без терміну'))))];
}
const opensField = (value) => { const input = h('input', { type: 'datetime-local', value: local(value) }); return [input, field($('Відкрити учням'), input, $('Порожньо — одразу. До цього часу учні бачать назву, але почати не можуть'))]; };
const noteField = (value) => h('textarea', { rows: 2, maxlength: 500, placeholder: $('Наприклад: спершу повторіть правило на с. 45'), value: value ?? '' });

/** a — вправа або ціла папка: тоді a.all містить номери її вправ. */
export async function assignDialog(a) {
  const classes = await get('/classes');
  if (!classes.length) { modal($('Спершу створіть клас'), h('p', null, $('Вправу можна задати класу, у якому є учні.')), { ok: $('До класів'), onok: () => go('/classes') }); return; }
  const chosen = new Set(classes.length === 1 ? [classes[0].id] : []);
  const [due, dueBox] = dueField(null), [opens, opensBox] = opensField(null), note = noteField();
  const tries = h('select', null, [[1, '1'], [2, '2'], [3, '3'], [0, $('Без обмежень')]].map(([v, t]) => h('option', { value: v }, t)));
  const min = h('input', { type: 'number', min: 1, max: 180, inputmode: 'numeric' }), show = h('input', { type: 'checkbox', checked: true });
  const has = a.all ? [] : a.levels ?? Object.keys((await get(`/activities/${a.id}`)).variants), rows = h('div', { class: 'lev-list' }), one = h('p', { class: 'small soft' }); let picks = {};
  const levels = has.length > 0 && h('fieldset', { class: 'levels' }, h('legend', null, $('Хто який рівень отримає')), one, rows);
  const drawLevels = async () => {
    if (!levels) return;
    picks = {}; const [id] = chosen;
    if (chosen.size !== 1) { rows.replaceChildren(); one.textContent = chosen.size ? $('Коли класів кілька, рівні роздають на сторінці кожного завдання.') : $('Спершу оберіть клас.'); return; }
    one.textContent = $('Учні не бачать, який у них рівень.');
    const { students } = await get(`/classes/${id}`); if (chosen.size === 1 && chosen.has(id)) rows.replaceChildren(levelTable(students, has, picks));
  };
  await drawLevels();
  const cls = h('fieldset', { class: 'chips pickcls' }, h('legend', null, classes.length > 1 ? $('Кому задати') : $('Клас')), h('div', null, classes.map((c) => h('label', { class: 'pickone' }, h('input', { type: 'checkbox', class: 'sr', checked: chosen.has(c.id), onchange: (e) => { if (e.target.checked) chosen.add(c.id); else chosen.delete(c.id); drawLevels().catch((x) => toast(x.message)); } }), h('span', null, h('b', null, c.name), h('small', null, pl(c.students, $('учень'), $('учні'), $('учнів'))))))));
  const d = modal($`Задати «${a.title}»`, h('div', { class: 'stack' }, a.all && h('p', { class: 'note' }, $`Клас отримає всі вправи папки окремими завданнями: ${a.all.length}`), cls, dueBox, field($('Слово до завдання'), note, $('Учні побачать його перед початком')),
    h('details', { class: 'extra' }, h('summary', null, $('Більше налаштувань')), h('div', { class: 'stack' }, opensBox, h('div', { class: 'two-in' }, field($('Кількість спроб'), tries), field($('Хвилин на виконання'), min)), h('p', { class: 'small soft' }, $('Залиште хвилини порожніми, якщо час не обмежений.')), h('label', { class: 'check' }, show, $('Показувати учням правильні відповіді')))), levels), {
    ok: $('Задати'), onok: async () => {
      if (!chosen.size) throw new Error($('Оберіть хоча б один клас'));
      const r = await post('/assignments', { activity: a.id, activities: a.all, classes: [...chosen], due: when(due), opens: when(opens), note: note.value, attempts: Number(tries.value), minutes: min.value ? Number(min.value) : null, showAnswers: show.checked, levels: picks });
      toast(a.all ? $`Задано вправ: ${a.all.length}` : r.ids.length > 1 ? $`Завдання отримали ${pl(r.ids.length, $('клас'), $('класи'), $('класів'))}` : $('Завдання задано')); go(r.ids.length > 1 ? '/assignments' : `/assignments/${r.id}`);
    } });
  d.classList.add('mid-dialog');
}
/** Термін, початок і слово вже заданого завдання. */
export function termDialog(r) {
  const [due, dueBox] = dueField(r.due), [opens, opensBox] = opensField(r.opens), note = noteField(r.note);
  modal($('Термін і слово до завдання'), h('div', { class: 'stack' }, dueBox, opensBox, field($('Слово до завдання'), note)), { onok: async () => { await api('PATCH', `/assignments/${r.id}`, { due: when(due) === r.due - (r.due % 6e4) ? r.due : when(due), opens: when(opens), note: note.value }); refresh(); } });
}
/** Нагадування в чат класу. Імена спершу приховано: список боржників у спільному чаті може засмутити дитину. */
export async function remindDialog(r) {
  const base = await siteBase(), late = r.students.filter((s) => !s.best), names = h('input', { type: 'checkbox', onchange: () => fill() });
  const text = h('textarea', { rows: 6, 'aria-label': $('Текст нагадування'), oninput: () => links() }), sends = h('div');
  const links = () => sends.replaceChildren(isLocal(base) ? '' : sendLinks(base, text.value.trim()));
  const fill = () => {
    text.value = [$`Нагадую про завдання «${r.title}».`, r.due && $`Здати потрібно до ${dateTime(r.due)}.`, names.checked ? $`Ще не здали: ${late.map((s) => s.name).join(', ')}.` : $`Ще не здали: ${pl(late.length, $('учень'), $('учні'), $('учнів'))}.`].filter(Boolean).join(' ');
    links();
  };
  fill();
  modal($('Нагадати про завдання'), h('div', { class: 'stack' }, text, h('label', { class: 'check' }, names, h('span', null, $('Додати імена'), h('small', { class: 'soft', style: 'display:block' }, $('Краще для особистих повідомлень батькам, а не для спільного чату.')))),
    h('div', null, btn($('Скопіювати'), () => copy(text, isLocal(base) ? text.value.trim() : `${text.value.trim()} ${base}`, $('Текст скопійовано')), 'main')), sends), { ok: $('Готово'), cls: '', cancel: null });
}
const READY = [$('Чудова робота!'), $('Помітний поступ, так тримати!'), $('Переглянь помилки й спробуй ще раз.'), $('Підійди до мене, розберемо разом.')];
/** Коментар до роботи одного учня: він побачить його у своєму кабінеті, а батьки — у звіті. */
export function commentDialog(id, s) {
  const text = h('textarea', { rows: 4, maxlength: 500, value: s.comment ?? '', 'aria-label': $('Коментар') });
  modal($`Коментар: ${s.name}`, h('div', { class: 'stack' }, h('p', { class: 'small soft' }, $('Учень побачить його поруч зі своєю роботою, а батьки — у звіті.')), text,
    h('div', { class: 'row whys' }, READY.map((t) => h('button', { type: 'button', class: 'btn', onclick: () => { text.value = text.value.trim() ? `${text.value.trim()} ${t}` : t; text.focus(); } }, t))), s.comment && h('p', { class: 'small soft' }, s.read ? $('Учень уже прочитав попередній коментар.') : $('Учень ще не бачив цього коментаря. Щоб прибрати його, залиште поле порожнім.'))), {
    onok: async () => { const r = await api('PUT', `/assignments/${id}/comments/${s.id}`, { text: text.value }); toast(r.text ? $('Коментар надіслано') : $('Коментар прибрано')); refresh(); } });
}
export { said, opensTag } from './said.js';
