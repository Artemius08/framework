import { h, link, btn, get, post, go, toast, head, notebook } from './ui.js';
import { player, resultView } from './player.js';

/** Програвач без збереження результату: готові вправи та перегляд учителем. */
export async function practice(path, ...extra) {
  const v = await get(`${path}/preview`);
  const stage = h('div');
  const play = (view) => stage.replaceChildren(player(view, {
    check: (item, answer) => post(`${path}/check`, { item, answer }),
    finish: (res) => {
      const list = [...res.values()], score = list.filter((r) => r.correct).length, max = view.items.length;
      stage.replaceChildren(resultView({ kid: view.kid, grade: Math.max(1, Math.round((score / max) * 12)), score, max },
        btn('Пройти ще раз', async () => play(await get(`${path}/preview`)), extra.length ? '' : 'main'), ...extra));
    },
  }));
  play(v);
  return { title: v.title, stage };
}
const add = (id) => async () => { const r = await post(`/library/${id}/add`); toast('Додано до ваших вправ'); go(`/activities/${r.id}/preview`); };

export async function library() {
  const list = await get('/library');
  const shelf = (items) => h('div', { class: 'shelf' }, items.map((a) => notebook(a, { href: `/library/${a.id}`, actions: [btn('Додати до моїх', add(a.id), 'main'), link('Спробувати', `/library/${a.id}`, 'btn quiet')] })));
  return h('div', { class: 'page' }, link('До моїх вправ', '/activities', 'back'),
    head('Готові вправи', 'Додайте вправу до своїх, за потреби змініть і задайте класу'),
    h('h2', { class: 'part' }, 'Підготовка до школи'), h('p', { class: 'soft part-note' }, 'Для дітей, які ще не читають: картинки, озвучені завдання й зірочки замість оцінок'), shelf(list.filter((a) => a.kid)),
    h('h2', { class: 'part' }, 'Для школи'), shelf(list.filter((a) => !a.kid)));
}
export async function libraryItem(id) {
  const { title, stage } = await practice(`/library/${id}`);
  return h('div', { class: 'page' }, link('До готових вправ', '/library', 'back'), head(title, null, btn('Додати до моїх', add(id), 'main')), stage);
}
export async function tryItem(id) {
  const { title, stage } = await practice(`/library/${id}`, link('Інші вправи', '/', 'btn main'));
  return h('div', { class: 'page' }, link('На головну', '/', 'back'), head(title), stage);
}
