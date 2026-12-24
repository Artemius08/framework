// Спільна бібліотека: вправи, якими вчителі поділилися одне з одним.
import { h, link, btn, get, post, go, toast, head, empty, modal, field, refresh } from './ui.js';
import { catalog } from './catalog.js';
import { practice } from './library.js';

export const libraryTabs = (at) => h('nav', { class: 'seg lib-tabs', 'aria-label': 'Чиї вправи' }, [['/library', 'Від «Клітинки»'], ['/library/shared', 'Від учителів']].map(([p, t]) => h('a', { href: `#${p}`, 'aria-current': p === at ? 'page' : null }, t)));
const add = (id) => async () => { const r = await post(`/shared/${id}/add`); toast('Копію додано до ваших вправ'); go(`/activities/${r.id}/preview`); };

export async function sharedLibrary() {
  const list = await get('/shared');
  return h('div', { class: 'page wide' }, head('Готові вправи', 'Вправи колег. Додайте копію до своїх, змініть і задайте класу', link('Поділитися своєю', '/activities', 'btn')), libraryTabs('/library/shared'),
    list.length ? catalog('shared', list, (a) => ({ href: `/library/shared/${a.id}`,
      note: h('p', { class: 'small soft' }, [a.mine ? 'Ваша вправа' : `Автор: ${a.author}`, a.levels > 0 && `Рівнів: ${a.levels + 1}`, a.taken > 0 && `Додали: ${a.taken}`].filter(Boolean).join('. ')), actions: !a.mine && btn('Додати до моїх', add(a.id)) }))
      : empty('Тут ще немає вправ', 'Станьте першим: у «Моїх вправах» відкрийте меню «Ще» біля вправи й оберіть «Поділитися з учителями».', link('До моїх вправ', '/activities', 'btn main')));
}
export async function sharedItem(id) {
  const { title, stage, author, mine } = await practice(`/shared/${id}`);
  const report = () => {
    const why = h('select', null, ['Помилки у відповідях', 'Фото або дані дитини', 'Чужа вправа без дозволу', 'Неприйнятний вміст', 'Реклама'].map((x) => h('option', null, x))), more = h('textarea', { maxlength: 250, rows: 3 });
    modal('Поскаржитися на вправу', h('div', { class: 'stack' }, field('Що не так?', why), field('Докладніше', more, 'Необов’язково'), h('p', { class: 'small soft' }, 'Ви більше не бачитимете цю вправу. Після трьох скарг вона зникне для всіх.')), { ok: 'Надіслати скаргу', cls: 'danger', onok: async () => { await post(`/shared/${id}/report`, { reason: [why.value, more.value.trim()].filter(Boolean).join('. ') }); toast('Дякуємо, скаргу надіслано'); go('/library/shared'); } });
  };
  return h('div', { class: 'page' }, link('До вправ учителів', '/library/shared', 'back'), head(title, mine ? 'Ваша вправа у спільній бібліотеці' : `Автор: ${author}`, !mine && btn('Поскаржитися', report, 'quiet'), !mine && btn('Додати до моїх', add(id), 'main')), stage);
}
export function publishDialog(a) {
  if (a.published) {
    modal('Прибрати зі спільної бібліотеки?', h('p', null, `Інші вчителі більше не побачать «${a.title}». Копії, які вони вже додали до своїх (${a.taken}), залишаться в них.`), { ok: 'Прибрати', cls: 'danger', onok: async () => { await post(`/activities/${a.id}/publish`, { on: false }); toast('Вправу прибрано зі спільної бібліотеки'); refresh(); } });
    return;
  }
  const sure = h('input', { type: 'checkbox' });
  modal('Поділитися з учителями', h('div', { class: 'stack' }, h('p', null, `«${a.title}» побачать усі вчителі на сайті разом із вашим іменем. Вони зможуть узяти собі копію, а ваша вправа й результати ваших учнів для них закриті.`),
    h('p', { class: 'small soft' }, 'Якщо ви потім зміните вправу, у бібліотеці теж буде нова версія.'), h('label', { class: 'check' }, sure, 'У вправі немає фото, імен чи інших даних дітей, і я маю право ділитися її матеріалами')), {
    ok: 'Поділитися', onok: async () => { if (!sure.checked) throw new Error('Поставте позначку, щоб поділитися'); await post(`/activities/${a.id}/publish`); toast('Вправа у спільній бібліотеці'); refresh(); },
  });
}
export const publishTag = (a) => (a.hidden ? h('span', { class: 'tag bad' }, 'Прихована через скарги') : a.published ? h('span', { class: 'tag good' }, `У спільній${a.taken ? `, додали: ${a.taken}` : ''}`) : null);
