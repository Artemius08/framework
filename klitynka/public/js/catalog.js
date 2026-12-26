// Каталог вправ: спершу для кого, потім категорія, вид вправи й пошук. Спільний для вчителя й учня.
import { $, locale } from './i18n.js';
import { h, s, btn, notebook, picture, categoryOf, typeName, isKid, SKILLS, pl, here, href } from './ui.js';

const FOR = [['', $('Усі вправи')], ['kid', $('Підготовка до школи')], ['school', $('Школа')]];
const ROW = 5;
/** Клас указано в самій назві: «Відсотки, 6 клас» або «Жанри, 5–7 клас». */
export const gradesIn = (a) => { const m = /(\d{1,2})(?:\s?[–-]\s?(\d{1,2}))?[ -]?(?:й )?клас/i.exec(a.title), from = Number(m?.[1]), to = Number(m?.[2] ?? from); return m && to - from < 12 ? Array.from({ length: Math.max(1, to - from + 1) }, (_, i) => from + i) : []; };
/** Вибір пам’ятається, доки сайт відкрито: після перегляду вправи вчитель повертається туди, де був. */
const kept = new Map();
let unfolded = false;

const CLEAR = { who: '', cat: '', type: '', q: '', grade: 0 };
/** Фільтри в адресі: /training?g=5&s=математика. Таким посиланням можна поділитися, а «Назад» повертає той самий вибір. */
export const listPath = ({ who, cat = '', type, q, grade, l } = {}, page = '/training') => {
  const p = new URLSearchParams(Object.entries({ w: who, s: cat.replace(/^school:/, ''), g: grade || '', t: type, q: q?.trim(), l }).filter(([, v]) => v).map(([k, v]) => [k, String(v)])).toString();
  return p ? `${page}?${p}` : page;
};
function fromPath() {
  const p = new URLSearchParams(here().split('?')[1]), v = (k) => (p.get(k) ?? '').slice(0, 80), s = v('s').toLowerCase();
  return ['w', 's', 'g', 't', 'q'].some((k) => p.has(k)) ? { who: ['kid', 'school'].includes(v('w')) ? v('w') : '', cat: s && !s.startsWith('kid:') ? `school:${s}` : s, type: v('t'), q: v('q'), grade: Number(v('g')) || 0 } : null;
}
/**
 * card(a) повертає параметри картки. simple — без вибору виду вправи, для дітей. url — вибір видно в адресі.
 * Без фільтрів вправи розкладено за категоріями, по кілька з кожної.
 */
export function catalog(name, list, card, { simple = false, url = false, l = '' } = {}) {
  const f = { ...(kept.get(name) ?? CLEAR), ...(url && fromPath()) }, page = here().split('?')[0];
  kept.set(name, f);
  const keepPath = () => { const to = listPath({ ...f, l }, page); if (url && here().split('?')[0] === page && here() !== to) history.replaceState(history.state, '', href(to)); };
  const cats = new Map();
  for (const a of list) { const c = categoryOf(a); (cats.get(c.key) ?? cats.set(c.key, { ...c, items: [] }).get(c.key)).items.push(a); }
  const order = Object.keys(SKILLS).map((k) => `kid:${k}`);
  const all = [...cats.values()].sort((a, b) => b.kid - a.kid || (a.kid ? order.indexOf(a.key) - order.indexOf(b.key) : a.name.localeCompare(b.name, locale())));
  const both = all.some((c) => c.kid) && all.some((c) => !c.kid);
  if (!both || (f.who && !all.some((c) => c.kid === (f.who === 'kid')))) f.who = '';
  if (!cats.has(f.cat)) f.cat = '';
  if (f.type && !list.some((a) => a.type === f.type)) f.type = '';
  const grades = [...new Set(list.flatMap(gradesIn))].sort((a, b) => a - b); if (!grades.includes(f.grade)) f.grade = 0;

  /** Скільки вправ категорії підходить обраному класу: порожніх категорій не показуємо. */
  const size = (c) => (f.grade ? c.items.filter((a) => gradesIn(a).includes(f.grade)).length : c.items.length);
  const inWho = (c) => !f.who || c.kid === (f.who === 'kid');
  const out = h('div', { class: 'cat-out' }), side = h('div', { class: 'cat-list', role: 'group', 'aria-label': $('Категорія') });
  const seg = h('div', { class: 'seg', role: 'group', 'aria-label': $('Для кого') });
  const search = h('input', { type: 'search', value: f.q, placeholder: $('Пошук за назвою або темою'), 'aria-label': $('Пошук вправ'), oninput: () => { f.q = search.value; show(); } });
  const kind = h('select', { 'aria-label': $('Вид вправи'), onchange: () => { f.type = kind.value; show(); } });
  const grade = grades.length > 1 && h('select', { 'aria-label': $('Клас'), onchange: () => { f.grade = Number(grade.value); if (f.cat && !size(cats.get(f.cat))) f.cat = ''; draw(); } });
  const shelf = (items) => h('div', { class: 'shelf' }, items.map((a) => notebook(a, card(a))));
  const reset = () => { Object.assign(f, CLEAR); search.value = ''; draw(); };

  // На телефоні все, крім пошуку, сховано за однією кнопкою: інакше до першої вправи треба гортати цілий екран.
  const tune = h('button', { type: 'button', class: 'btn cat-tune', 'aria-expanded': String(unfolded), onclick: () => { unfolded = !unfolded; el.classList.toggle('open', unfolded); tune.setAttribute('aria-expanded', String(unfolded)); } });
  const show = () => {
    keepPath();
    const on = [f.who, f.type, f.grade, l].filter(Boolean).length; tune.replaceChildren(s('svg', { viewBox: '0 0 20 20', 'aria-hidden': 'true' }, s('path', { d: 'M2 5h9M16 5h2M2 15h3M10 15h8' }), s('circle', { cx: 13.5, cy: 5, r: 2.5 }), s('circle', { cx: 7.5, cy: 15, r: 2.5 })), $('Фільтри'), on > 0 && h('b', { class: 'num' }, String(on)) || '');
    const q = f.q.trim().toLowerCase(), narrow = () => q || f.type || f.cat || f.grade;
    const fits = (a) => (!f.type || a.type === f.type) && (!f.grade || gradesIn(a).includes(f.grade)) && (!q || `${a.title} ${a.subject} ${typeName(a.type)} ${categoryOf(a).name}`.toLowerCase().includes(q));
    const groups = all.filter((c) => inWho(c) && (!f.cat || c.key === f.cat)).map((c) => ({ ...c, items: c.items.filter(fits) })).filter((c) => c.items.length);
    // Коли в категоріях по одній-дві вправи, заголовок над кожною лише розтягує сторінку: показуємо їх разом.
    const parts = f.cat ? groups : [true, false].flatMap((kid) => {
      const part = groups.filter((c) => c.kid === kid), items = part.flatMap((c) => c.items);
      return part.length > 1 && items.length < part.length * 3 ? [{ name: kid ? FOR[1][1] : FOR[2][1], icon: kid ? '🎒' : '🏫', items, whole: true }] : part;
    });
    const total = groups.reduce((n, c) => n + c.items.length, 0);
    if (!total) { out.replaceChildren(h('div', { class: 'empty' }, h('h2', null, $('Нічого не знайдено')), h('p', { class: 'soft' }, $('Змініть слово в пошуку або приберіть фільтри.')), btn($('Показати всі вправи'), reset, 'main'))); return; }
    out.replaceChildren(
      narrow() && (!simple || f.grade || q) ? h('p', { class: 'found', role: 'status' }, $`Знайдено: ${pl(total, $('вправа'), $('вправи'), $('вправ'))}`, btn($('Прибрати фільтри'), reset, 'quiet')) : '',
      ...parts.map((c) => {
        const cut = !narrow() && !c.whole && c.items.length > ROW + 1;
        return h('section', { class: 'cat-sec' }, h('h2', { class: 'part' }, picture(c.icon, '', ''), c.name, h('span', { class: 'count' }, String(c.items.length)),
          cut && h('button', { type: 'button', class: 'btn quiet', onclick: () => { f.cat = c.key; draw(); out.scrollIntoView({ block: 'start' }); } }, $('Показати всі'))), h('div', { class: `${cut ? 'cut' : ''} ${!narrow() && !c.whole && c.items.length > 2 ? 'aside' : ''}` }, shelf(cut ? c.items.slice(0, ROW) : c.items)));
      }));
  };
  const draw = () => {
    seg.replaceChildren(...FOR.map(([k, n]) => h('button', { type: 'button', 'aria-pressed': String(f.who === k), onclick: () => { f.who = k; if (f.cat && !inWho(cats.get(f.cat))) f.cat = ''; if (f.type && k && isKid(f.type) !== (k === 'kid')) f.type = ''; draw(); } }, n)));
    const item = (key, n, icon, count) => h('button', { type: 'button', 'aria-pressed': String(f.cat === key), onclick: () => { f.cat = key; draw(); } }, picture(icon, '', ''), h('span', null, n), h('b', null, String(count)));
    const shown = all.filter((c) => inWho(c) && size(c)), part = (kid, title) => { const x = shown.filter((c) => c.kid === kid); return x.length ? [both && !f.who && h('h3', null, title), x.map((c) => item(c.key, c.name, c.icon, size(c)))] : []; };
    side.replaceChildren(...[item('', $('Усі категорії'), '🗂', shown.reduce((n, c) => n + size(c), 0)), part(true, $('Підготовка до школи')), part(false, $('Шкільні предмети'))].flat(4).filter(Boolean));
    const types = [...new Set(list.filter((a) => !f.who || isKid(a.type) === (f.who === 'kid')).map((a) => a.type))].sort((a, b) => typeName(a).localeCompare(typeName(b), locale()));
    kind.replaceChildren(h('option', { value: '' }, $('Усі види вправ')), ...types.map((t) => h('option', { value: t, selected: t === f.type }, typeName(t))));
    if (grade) { grade.replaceChildren(...[0, ...grades].map((g) => h('option', { value: g, selected: g === f.grade }, g ? $`${g} клас` : $('Усі класи')))); grade.hidden = f.who === 'kid'; if (grade.hidden) f.grade = 0; }
    show();
  };
  const el = h('div', { class: `catalog ${simple ? 'simple' : ''} ${unfolded ? 'open' : ''}` });
  draw();
  el.append(h('div', { class: 'cat-top' }, both && seg, search, tune, grade, !simple && kind), h('div', { class: 'cat-body' }, side, out));
  return el;
}
