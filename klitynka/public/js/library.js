import { h, link, btn, get, post, go, toast, head, notebook, SKILLS, skillOf, picture, banner } from './ui.js';
import { player, resultView } from './player.js';

/** Шаблони, де всі пункти на одному полі: повторити лише частину не можна. */
const SOLID = ['gaps', 'memory', 'crossword', 'wordsearch', 'labels'];
/** Програвач без збереження результату: готові вправи та перегляд учителем. */
export async function practice(path, { quiet = false, look } = {}, ...extra) {
  const load = async () => { const x = await get(`${path}/preview`); return look ? { ...x, look } : x; };
  const v = await load();
  const stage = h('div', { class: 'holder' });
  const play = (view) => stage.replaceChildren(player(view, {
    quiet,
    check: (item, answer) => post(`${path}/check`, { item, answer }),
    hint: (item, options) => post(`${path}/hint`, { item, options }),
    finish: (res, game) => {
      const list = [...res.values()], score = list.filter((r) => r.correct).length, max = view.items.length;
      const wrong = view.items.map((x) => x.i).filter((i) => !res.get(i)?.correct);
      stage.replaceChildren(resultView({ kid: view.kid, look: view.look, fresh: !quiet, grade: Math.max(1, Math.round((score / max) * 12)), score, max, game, names: view.names },
        wrong.length > 0 && !SOLID.includes(view.type) && btn('Повторити помилки', () => play({ ...view, items: view.items.filter((x) => wrong.includes(x.i)) }), 'main'),
        btn('Пройти ще раз', async () => play(await load()), extra.length || (wrong.length && !SOLID.includes(view.type)) ? '' : 'main'), ...extra));
    },
  }));
  play(v);
  return { title: v.title, stage };
}
const add = (id) => async () => { const r = await post(`/library/${id}/add`); toast('Додано до ваших вправ'); go(`/activities/${r.id}/preview`); };

/** Полиця з добором за напрямом розвитку. */
export function kidShelf(items, opts, limit = Infinity) {
  const shelf = h('div', { class: 'shelf' });
  const chips = [['', 'Усі', '🎒'], ...Object.entries(SKILLS).map(([k, [n, icon]]) => [k, n, icon])].map(([k, n, icon]) => h('button', { type: 'button', class: 'chip', onclick: () => pick(k), 'data-k': k }, picture(icon, '', ''), n));
  const pick = (k) => {
    chips.forEach((c) => c.setAttribute('aria-pressed', String(c.dataset.k === k)));
    shelf.replaceChildren(...items.filter((a) => !k || skillOf(a.type) === k).slice(0, limit).map((a) => notebook(a, opts(a))));
  };
  pick('');
  return h('div', null, h('div', { class: 'chipset', role: 'group', 'aria-label': 'Напрям' }, chips), shelf);
}
/** Вільне тренування: відкрите гостям і учням, результат не зберігається. */
export async function training() {
  const list = await get('/library');
  return h('div', { class: 'page' }, banner('Тренування', 'Обирай вправу й грай скільки хочеш. Результат тут не зберігається.'), h('h2', { class: 'part' }, 'Підготовка до школи'), kidShelf(list.filter((a) => a.kid), (a) => ({ href: `/try/${a.id}` })),
    h('h2', { class: 'part' }, 'Для школи'), h('div', { class: 'shelf' }, list.filter((a) => !a.kid).map((a) => notebook(a, { href: `/try/${a.id}` }))));
}

export async function library() {
  const list = await get('/library');
  const card = (a) => ({ href: `/library/${a.id}`, actions: btn('Додати до моїх', add(a.id)) });
  const shelf = (items) => h('div', { class: 'shelf' }, items.map((a) => notebook(a, card(a))));
  return h('div', { class: 'page' }, link('До моїх вправ', '/activities', 'back'),
    head('Готові вправи', 'Додайте вправу до своїх, за потреби змініть і задайте класу'),
    h('h2', { class: 'part' }, 'Підготовка до школи'), h('p', { class: 'soft part-note' }, 'Для дітей, які ще не читають: картинки, озвучені завдання й зірочки замість оцінок'), kidShelf(list.filter((a) => a.kid), card),
    h('h2', { class: 'part' }, 'Для школи'), shelf(list.filter((a) => !a.kid)));
}
export async function libraryItem(id) {
  const { title, stage } = await practice(`/library/${id}`);
  return h('div', { class: 'page' }, link('До готових вправ', '/library', 'back'), head(title, null, btn('Додати до моїх', add(id), 'main')), stage);
}
/** Повторення помилок після здачі. Оцінку не змінює. */
export async function repeat(id) {
  const { title, stage } = await practice(`/my/attempts/${id}/repeat`, {}, link('До завдань', '/', 'btn'));
  return h('div', { class: 'page' }, link('До результату', `/play/${id}`, 'back'), head(title, 'Лише те, де були помилки. На оцінку це не впливає.'), stage);
}
export async function tryItem(id) {
  const { title, stage } = await practice(`/library/${id}`, {}, link('Інші вправи', '/training', 'btn main'));
  return h('div', { class: 'page' }, link('До вправ', '/training', 'back'), head(title), stage);
}
