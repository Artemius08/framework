// Спільна бібліотека: вправи, якими вчителі поділилися одне з одним.
import { $, lang, LANGS } from './i18n.js';
import { h, link, btn, get, post, go, toast, head, vacant, modal, field, refresh, notebook, pl, TYPES, KID_TYPES } from './ui.js';
import { practice } from './library.js';

export const libraryTabs = (at) => h('nav', { class: 'seg lib-tabs', 'aria-label': $('Чиї вправи') }, [['/library', $('Від «Клітинки»')], ['/library/shared', $('Від учителів')]].map(([p, t]) => h('a', { href: p, 'aria-current': p === at ? 'page' : null }, t)));
const add = (id) => async () => { const r = await post(`/shared/${id}/add`); toast($('Копію додано до ваших вправ')); go(`/activities/${r.id}/preview`); };

/** Що шукали, пам’ятаємо, доки сайт відкрито: після перегляду вправи список лишається тим самим. */
const f = { q: '', who: '', type: '', lang: null, subject: '', sort: 'popular', page: 1 };
export async function sharedLibrary() {
  f.lang ??= lang();
  const out = h('div', { class: 'cat-out' }), side = h('select', { 'aria-label': $('Предмет'), onchange: () => change({ subject: side.value }) });
  const select = (label, k, rows) => h('select', { 'aria-label': label, 'data-k': k, onchange: (e) => change({ [k]: e.target.value }) }, rows.map(([v, t]) => h('option', { value: v, selected: f[k] === v }, t)));
  const search = h('input', { type: 'search', value: f.q, placeholder: $('Назва, предмет або автор'), 'aria-label': $('Пошук вправ'), oninput: () => { clearTimeout(wait); wait = setTimeout(() => change({ q: search.value }), 300); } });
  const seg = h('div', { class: 'seg', role: 'group', 'aria-label': $('Для кого') }, [['', $('Усі вправи')], ['kid', $('Підготовка до школи')], ['school', $('Школа')]].map(([k, n]) => h('button', { type: 'button', 'data-k': k, onclick: () => change({ who: k, type: '', subject: '' }) }, n)));
  const kind = h('select', { 'aria-label': $('Вид вправи'), onchange: () => change({ type: kind.value }) });
  let wait, turn = 0;
  const change = (part) => { Object.assign(f, { page: 1 }, part); return draw().catch((e) => toast(e.message)); };
  const reset = () => { Object.assign(f, { q: '', who: '', type: '', lang: '', subject: '', page: 1 }); search.value = ''; bar.querySelector('[data-k=lang]').value = ''; return draw(); };
  const draw = async () => {
    const my = ++turn, r = await get(`/shared?${new URLSearchParams(f)}`);
    if (my !== turn) return;
    seg.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.k === f.who)));
    const types = { ...(f.who !== 'school' && KID_TYPES), ...(f.who !== 'kid' && TYPES) };
    kind.replaceChildren(h('option', { value: '' }, $('Усі види вправ')), ...Object.entries(types).map(([k, [n]]) => h('option', { value: k, selected: k === f.type }, n)));
    side.hidden = f.who === 'kid' || !r.subjects.length;
    side.replaceChildren(h('option', { value: '' }, $('Усі предмети')), ...r.subjects.map((x) => h('option', { value: x.name, selected: x.name.toLowerCase() === f.subject.toLowerCase() }, x.name)));
    const card = (a) => ({ href: `/library/shared/${a.id}`,
      note: h('p', { class: 'small soft' }, [a.mine ? $('Ваша вправа') : $`Автор: ${a.author}`, a.levels > 0 && $`Рівнів: ${a.levels + 1}`, a.taken > 0 && $`Додали: ${a.taken}`, a.lang !== lang() && LANGS[a.lang]].filter(Boolean).join('. ')), actions: !a.mine && btn($('Додати до моїх'), add(a.id)) });
    const step = (d, t) => btn(t, async () => { f.page = r.page + d; await draw(); out.scrollIntoView({ block: 'start' }); }, '', { disabled: r.page + d < 1 || r.page + d > r.pages });
    out.replaceChildren(...(r.total ? [h('p', { class: 'found', role: 'status' }, $`Знайдено: ${pl(r.total, $('вправа'), $('вправи'), $('вправ'))}`), h('div', { class: 'shelf' }, r.rows.map((a) => notebook(a, card(a)))),
      r.pages > 1 && h('nav', { class: 'pager', 'aria-label': $('Сторінки') }, step(-1, $('Назад')), h('span', { class: 'num' }, $`Сторінка ${r.page} з ${r.pages}`), step(1, $('Вперед')))].filter(Boolean)
      : [f.q || f.who || f.type || f.lang || f.subject ? vacant('desert', '⛵', $('Нічого не знайдено'), $('Змініть слово в пошуку або приберіть фільтри.'), btn($('Показати всі вправи'), reset, 'main'))
        : vacant('rainbow', '🎁', $('Тут ще немає вправ'), $('Станьте першим: у «Моїх вправах» відкрийте меню «Ще» біля вправи й оберіть «Поділитися з учителями».'), link($('До моїх вправ'), '/activities', 'btn main'))]));
  };
  const bar = h('div', { class: 'cat-top many' }, seg, search, kind, side, select($('Мова вправ'), 'lang', [['', $('Будь-яка мова')], ...Object.entries(LANGS)]), select($('Порядок'), 'sort', [['popular', $('Спершу популярні')], ['fresh', $('Спершу нові')]]));
  await draw();
  return h('div', { class: 'page wide' }, head($('Готові вправи'), $('Вправи колег. Додайте копію до своїх, змініть і задайте класу'), link($('Поділитися своєю'), '/activities', 'btn')), libraryTabs('/library/shared'), h('div', { class: 'catalog' }, bar, out));
}
export async function sharedItem(id) {
  const { title, stage, author, mine } = await practice(`/shared/${id}`);
  const report = () => {
    const why = h('select', null, [$('Помилки у відповідях'), $('Фото або дані дитини'), $('Чужа вправа без дозволу'), $('Неприйнятний вміст'), $('Реклама')].map((x) => h('option', null, x))), more = h('textarea', { maxlength: 250, rows: 3 });
    modal($('Поскаржитися на вправу'), h('div', { class: 'stack' }, field($('Що не так?'), why), field($('Докладніше'), more, $('Необов’язково')), h('p', { class: 'small soft' }, $('Ви більше не бачитимете цю вправу. Після трьох скарг вона зникне для всіх.'))), { ok: $('Надіслати скаргу'), cls: 'danger', onok: async () => { await post(`/shared/${id}/report`, { reason: [why.value, more.value.trim()].filter(Boolean).join('. ') }); toast($('Дякуємо, скаргу надіслано')); go('/library/shared'); } });
  };
  return h('div', { class: 'page' }, link($('До вправ учителів'), '/library/shared', 'back'), head(title, mine ? $('Ваша вправа у спільній бібліотеці') : $`Автор: ${author}`, !mine && btn($('Поскаржитися'), report, 'quiet'), !mine && btn($('Додати до моїх'), add(id), 'main')), stage);
}
export function publishDialog(a) {
  if (a.published) {
    modal($('Прибрати зі спільної бібліотеки?'), h('p', null, $`Інші вчителі більше не побачать «${a.title}». Копії, які вони вже додали до своїх (${a.taken}), залишаться в них.`), { ok: $('Прибрати'), cls: 'danger', onok: async () => { await post(`/activities/${a.id}/publish`, { on: false }); toast($('Вправу прибрано зі спільної бібліотеки')); refresh(); } });
    return;
  }
  const sure = h('input', { type: 'checkbox' });
  modal($('Поділитися з учителями'), h('div', { class: 'stack' }, h('p', null, $`«${a.title}» побачать усі вчителі на сайті разом із вашим іменем. Вони зможуть узяти собі копію, а ваша вправа й результати ваших учнів для них закриті.`),
    h('p', { class: 'small soft' }, $('Якщо ви потім зміните вправу, у бібліотеці теж буде нова версія. Завдання, які ви записали своїм голосом, колеги теж почують.')), h('label', { class: 'check' }, sure, $('У вправі немає фото, імен чи інших даних дітей, і я маю право ділитися її матеріалами'))), {
    ok: $('Поділитися'), onok: async () => { if (!sure.checked) throw new Error($('Поставте позначку, щоб поділитися')); await post(`/activities/${a.id}/publish`); toast($('Вправа у спільній бібліотеці')); refresh(); },
  });
}
export const publishTag = (a) => (a.hidden ? h('span', { class: 'tag bad' }, $('Прихована через скарги')) : a.published ? h('span', { class: 'tag good' }, $`У спільній${a.taken ? $`, додали: ${a.taken}` : ''}`) : null);
