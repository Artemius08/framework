// Папки для вправ учителя: рядок папок над каталогом, переміщення однієї вправи або кількох одразу.
import { examDialog, canExam } from './exam.js';
import { $ } from './i18n.js';
import { h, btn, link, post, api, field, modal, ask, refresh, toast, picture, pl, vacant, typeName, more } from './ui.js';
import { assignDialog } from './assign.js';
import { kitDialog } from './kit.js';
import { catalog } from './catalog.js';

/** Відкрита папка пам’ятається, доки відкрито сайт: '' — усі, 'none' — без папки, інакше номер. */
let open = '';
export const openFolder = () => (typeof open === 'number' ? open : null);

const nameDialog = (title, value, ok, save) => { const n = h('input', { value, maxlength: 60, placeholder: $('Наприклад, 3 клас. Математика') }); modal(title, field($('Назва папки'), n), { ok, onok: () => save(n.value) }); };
const create = (then = refresh) => nameDialog($('Нова папка'), '', $('Створити папку'), async (name) => { const f = await post('/folders', { name }); open = f.id; await then(f); });

export function moveDialog(a, folders) {
  if (!folders.length) { create(async (f) => { await post('/activities/move', { ids: [a.id], folder: f.id }); toast($`Вправа в папці «${f.name}»`); refresh(); }); return; }
  const to = h('select', null, h('option', { value: '' }, $('Без папки')), folders.map((f) => h('option', { value: f.id, selected: f.id === a.folder }, f.name)));
  modal($`Куди покласти «${a.title}»?`, field($('Папка'), to), { ok: $('Перемістити'), onok: async () => { await post('/activities/move', { ids: [a.id], folder: to.value ? Number(to.value) : null }); toast($('Вправу переміщено')); refresh(); } });
}
/** Кілька вправ одразу. Уже покладені в цю папку не показуємо. */
function fillDialog(folder, list, folders) {
  const rest = list.filter((a) => a.folder !== folder.id), names = new Map(folders.map((f) => [f.id, f.name]));
  const rows = rest.map((a) => { const box = h('input', { type: 'checkbox', value: a.id }); return { box, text: `${a.title} ${a.subject} ${typeName(a.type)}`.toLowerCase(), el: h('label', { class: 'check' }, box, h('span', null, a.title, h('small', { class: 'soft' }, ` ${a.subject}, ${typeName(a.type).toLowerCase()}${a.folder ? $`. Зараз у «${names.get(a.folder)}»` : ''}`))) }; });
  const search = h('input', { type: 'search', placeholder: $('Пошук'), 'aria-label': $('Пошук вправ'), oninput: () => { const q = search.value.trim().toLowerCase(); for (const r of rows) r.el.hidden = !!q && !r.text.includes(q); } });
  modal($`Додати вправи в «${folder.name}»`, h('div', { class: 'stack' }, search, h('div', { class: 'pick-list' }, rows.map((r) => r.el))), {
    ok: $('Додати в папку'), onok: async () => { const ids = rows.filter((r) => r.box.checked).map((r) => Number(r.box.value)); await post('/activities/move', { ids, folder: folder.id }); toast($`Додано: ${pl(ids.length, $('вправа'), $('вправи'), $('вправ'))}`); refresh(); },
  });
}

export function withFolders(list, folders, card) {
  if (typeof open === 'number' && !folders.some((f) => f.id === open)) open = '';
  const bar = h('div', { class: 'folders', role: 'group', 'aria-label': $('Папки') }), out = h('div');
  const inside = (k) => (k === '' ? list : list.filter((a) => (k === 'none' ? !a.folder : a.folder === k)));
  const names = new Map(folders.map((f) => [f.id, f.name]));
  const chip = (k, n, icon) => h('button', { type: 'button', class: 'chip', 'aria-pressed': String(open === k), onclick: () => { open = k; draw(); } }, picture(icon, '', ''), n, h('b', { class: 'num' }, String(inside(k).length)));
  const draw = () => {
    if (open === 'none' && !folders.length) open = '';
    const f = folders.find((x) => x.id === open), items = inside(open);
    bar.replaceChildren(...[chip('', $('Усі'), '🎒'), ...folders.map((x) => chip(x.id, x.name, '🗂')), folders.length > 0 && inside('none').length > 0 && chip('none', $('Без папки'), '📝'), btn($('Нова папка'), () => create(), 'quiet')].filter(Boolean));
    const tools = f && h('div', { class: 'head sub' }, h('h2', null, f.name), h('div', { class: 'row' }, items.length > 0 && btn($('Задати класу'), () => assignDialog({ title: f.name, all: items.map((a) => a.id).reverse() }), 'main'), items.length > 0 && btn(f.code ? $('Посилання на добірку') : $('Одне посилання на всі'), () => kitDialog(f)),
      more($`Інші дії з папкою «${f.name}»`, list.length > items.length && btn($('Додати вправи'), () => fillDialog(f, list, folders), 'quiet'), items.length > 0 && link($('Надрукувати зошитом'), `/folders/${f.id}/print`, 'btn quiet'), canExam(items) && btn($('Скласти контрольну'), () => examDialog(list, items.map((a) => a.id), f.id), 'quiet'), f.code && link($('Хто пройшов'), `/folders/${f.id}/runs`, 'btn quiet'),
      btn($('Перейменувати'), () => nameDialog($('Перейменувати папку'), f.name, $('Зберегти'), async (name) => { await api('PATCH', `/folders/${f.id}`, { name }); refresh(); }), 'quiet'),
      btn($('Видалити папку'), () => ask($('Видалити папку?'), $`Вправи з папки «${f.name}» залишаться у списку, лише без папки.`, $('Видалити папку'), async () => { await api('DELETE', `/folders/${f.id}`); open = ''; refresh(); }), 'quiet danger'))));
    const note = (a) => { const c = card(a); return open === '' && a.folder ? { ...c, note: [h('p', { class: 'small in-folder' }, picture('🗂', '', ''), names.get(a.folder)), c.note] } : c; };
    out.replaceChildren(...[tools, items.length ? catalog(`mine:${open}`, items, note)
      : vacant('forest', '📚', $('У папці поки порожньо'), $('Покладіть сюди наявні вправи або створіть нову: вона одразу потрапить у цю папку.'), h('div', { class: 'row' }, list.length > 0 && btn($('Додати вправи'), () => fillDialog(f, list, folders), 'main'), link($('Створити вправу'), '/activities/new', 'btn')))].filter(Boolean));
  };
  draw();
  return h('div', null, bar, out);
}
