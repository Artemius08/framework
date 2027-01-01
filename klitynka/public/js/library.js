import { $, lang, LANGS } from './i18n.js';
import { h, link, btn, more, get, post, go, toast, ask, head, kindOf, typeName, notebook, SKILLS, skillOf, picture, banner, here, href, categoryOf, isKid, lazy } from './ui.js';
import { catalog } from './catalog.js';
import { player, resultView } from './player.js';
import { canTeams } from './types.js';
import { libraryTabs } from './shared.js';
import { gradeOf } from './scale.js';
import { alike, shelves, shelfPath, shelfName, shelfTitle } from './shelves.js';
import { mapCard } from './adventure.js';
import { playsOf, playOf, asPlay } from './looks.js';

const share = lazy(() => import('./share.js'));

/** Шаблони, де всі пункти на одному полі: повторити лише частину не можна. */
const SOLID = ['gaps', 'memory', 'twins', 'crossword', 'wordsearch', 'labels'];
/** Обраний спосіб гри діє, доки людина ходить від вправи до вправи. */
let way = null;
/** «Грати інакше»: та сама вправа кульками, рибками чи скриньками. */
function ways(now, plays, pick) {
  const art = (k) => (plays[k][2] ? h('img', { src: `/game/${plays[k][2]}.webp`, alt: '', loading: 'lazy' }) : h('i', null, h('b'), h('b'), h('b'), h('b')));
  // На телефоні всі способи лежать смужкою, на широкому екрані — у списку за однією кнопкою: інакше вони забирають місце в назви.
  const list = h('div', { class: 'way-list', role: 'group', 'aria-label': $('Грати інакше') }, Object.entries(plays).map(([k, [name]]) => h('button', { type: 'button', 'data-k': k, title: name, 'aria-label': name, 'aria-pressed': String(k === now), onclick: () => {
    for (const b of list.children) b.setAttribute('aria-pressed', String(b.dataset.k === k));
    face.replaceChildren(art(k)); open(false); pick(k);
  } }, art(k), h('span', { 'aria-hidden': 'true' }, name))));
  const face = h('span', { class: 'way-now', 'aria-hidden': 'true' }, art(now)), more = h('button', { type: 'button', class: 'way-open', 'aria-expanded': 'false', onclick: () => open(!row.classList.contains('open')) }, face, $('Грати інакше'));
  const row = h('div', { class: 'playways', onkeydown: (e) => { if (e.key === 'Escape' && row.classList.contains('open')) { open(false); more.focus(); } } }, more, list);
  const away = (e) => { if (!row.contains(e.target)) open(false); };
  function open(on) { row.classList.toggle('open', on); more.setAttribute('aria-expanded', String(on)); document[on ? 'addEventListener' : 'removeEventListener']('pointerdown', away); if (on) list.querySelector('[aria-pressed=true]')?.focus({ preventScroll: true }); }
  return row;
}
/** «Інший вид вправи»: те саме завдання вікториною, кросвордом чи розмальовкою. Нічого не зберігає, доки вчитель сам не попросить. */
function kindsRow(now, first, kinds, pick) {
  const face = (k) => { const [name, , icon] = kindOf(k); return [h('span', { class: 'way-now', 'aria-hidden': 'true' }, picture(icon, '', '')), h('span', { class: 'kind-name' }, h('small', null, $('Вид вправи')), name)]; };
  const more = h('button', { type: 'button', class: 'way-open', 'aria-expanded': 'false', onclick: () => open(!row.classList.contains('open')) }, face(now));
  const list = h('div', { class: 'way-list kind-list', role: 'group', 'aria-label': $('Інший вид вправи') }, h('p', { class: 'small soft' }, kinds.length ? $('Завдання те саме, змінюється лише вправа.') : $('Зміст цієї вправи поки не підходить для інших видів.')), [[first], ...kinds].map(([k, n, of]) => { const [name, , icon, color] = kindOf(k); return h('button', { type: 'button', 'data-k': k, style: `--cov:${color}`, 'aria-pressed': String(k === now), onclick: async () => {
    open(false); if (k === now) return; const was = now; now = k; mark();
    try { await pick(k); } catch (e) { now = was; mark(); toast(e.message); }
  } }, h('i', null, picture(icon, '', '')), h('span', null, name, k === first ? h('small', null, $('початковий вид')) : n < of && h('small', null, $`${n} з ${of} завдань`))); }));
  const mark = () => { for (const b of list.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.k === now)); more.replaceChildren(...face(now)); };
  const row = h('div', { class: 'playways kinds', onkeydown: (e) => { if (e.key === 'Escape' && row.classList.contains('open')) { open(false); more.focus(); } } }, more, list);
  const away = (e) => { if (!row.contains(e.target)) open(false); };
  function open(on) { row.classList.toggle('open', on); more.setAttribute('aria-expanded', String(on)); document[on ? 'addEventListener' : 'removeEventListener']('pointerdown', away); if (on) list.querySelector('[aria-pressed=true]')?.focus({ preventScroll: true }); }
  return row;
}
/** Програвач без збереження результату: готові вправи та перегляд учителем. */
export async function practice(path, { quiet = false, look, host, saver, done } = {}, ...extra) {
  // kind — вид, у якому зміст показано зараз; null — той, у якому вправу складено.
  let kind = null; const as = () => (kind ? `?as=${kind}` : '');
  const load = async () => { const x = await get(`${path}/preview${as()}`); return look ? { ...x, look } : x; };
  const v = await load(), free = !look && !host; let plays = playsOf(v.type); const ready = path.startsWith('/library/');
  // У готових вправах обраний спосіб лишається, а власну вправу вчитель спершу бачить такою, якою її отримає клас.
  let chosen = ready && Object.hasOwn(plays, way ?? '') ? way : null;
  const dress = (view) => (free && chosen && Object.hasOwn(plays, chosen) ? { ...view, look: { ...view.look, ...asPlay(chosen) } } : view);
  const stage = h('div', { class: 'holder' });
  let now = v;
  const play = (view) => { now = view; return stage.replaceChildren(player(dress(view), {
    quiet, host,
    check: (item, answer) => post(`${path}/check${as()}`, { item, answer }),
    hint: (item, options) => post(`${path}/hint${as()}`, { item, options }),
    finish: async (res, game) => {
      const list = [...res.values()], score = list.filter((r) => r.correct).length, max = view.items.length;
      // Повторення самих помилок зірок не додає: рахуємо лише повне проходження.
      if (max === v.items.length) await done?.(score, max);
      const wrong = view.items.map((x) => x.i).filter((i) => !res.get(i)?.correct);
      stage.replaceChildren(resultView({ kid: view.kid, look: view.look, fresh: !quiet, grade: gradeOf(score, max), score, max, game, names: view.names, lang: view.lang },
        wrong.length > 0 && !SOLID.includes(view.type) && btn($('Повторити помилки'), () => play({ ...view, items: view.items.filter((x) => wrong.includes(x.i)) }), done ? '' : 'main'),
        btn($('Пройти ще раз'), async () => play(await load()), extra.length || (wrong.length && !SOLID.includes(view.type)) ? '' : 'main'), ...extra));
    },
  })); };
  play(v);
  const box = free ? h('div', { class: 'switches' }) : null, strip = () => ways(chosen && Object.hasOwn(plays, chosen) ? chosen : playOf(now.look), plays, (k) => { chosen = k; if (ready) way = k; play(now); });
  const keep = h('div', { class: 'kind-keep', hidden: true, role: 'status' });
  if (box) box.append(...[v.kinds && kindsRow(v.type, v.type, v.kinds, async (k) => {
    const was = kind; kind = k === v.type ? null : k; let view; try { view = await load(); } catch (e) { kind = was; throw e; }
    plays = playsOf(view.type); play(view); box.lastChild.replaceWith(strip()); saver?.(keep, kind, v);
  }), strip()].filter(Boolean));
  return { keep, kind: () => kind, title: v.title, type: v.type, author: v.author, mine: v.mine, stage, switcher: box };
}
const add = (id, kind = () => null) => async () => { const r = await post(`/library/${id}/add${kind() ? `?as=${kind()}` : ''}`); toast($('Додано до ваших вправ')); go(`/activities/${r.id}/preview`); };

/** Полиця з добором за напрямом розвитку. */
export function kidShelf(items, opts, limit = Infinity) {
  const shelf = h('div', { class: 'shelf' });
  const chips = [['', $('Усі'), '🎒'], ...Object.entries(SKILLS).map(([k, [n, icon]]) => [k, n, icon])].map(([k, n, icon]) => h('button', { type: 'button', class: 'chip', onclick: () => pick(k), 'data-k': k }, picture(icon, '', ''), n));
  const pick = (k) => {
    chips.forEach((c) => c.setAttribute('aria-pressed', String(c.dataset.k === k)));
    shelf.replaceChildren(...items.filter((a) => !k || skillOf(a.type) === k).slice(0, limit).map((a) => notebook(a, opts(a))));
  };
  pick('');
  return h('div', null, h('div', { class: 'chipset', role: 'group', 'aria-label': $('Напрям') }, chips), shelf);
}
/** Добірка однією мовою. Спершу мовою сайту, іншу можна обрати: англійські вправи потрібні й на уроках англійської. */
let shelfLang = null;
async function byLang(name, card, { ready, ...opts } = {}) {
  const box = h('div'), asked = new URLSearchParams(here().split('?')[1]).get('l'), at = () => shelfLang ?? lang();
  if (Object.hasOwn(LANGS, asked ?? '')) shelfLang = asked;
  const seg = h('div', { class: 'seg langs', role: 'group', 'aria-label': $('Мова вправ') }, Object.entries(LANGS).map(([k, n]) => h('button', { type: 'button', lang: k, 'data-k': k, onclick: async () => { shelfLang = k; try { await draw(); } catch (e) { toast(e.message); } } }, n)));
  const draw = async () => {
    const l = at(), list = await get(`/library?lang=${l}`);
    seg.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.k === l)));
    box.replaceChildren(catalog(`${name}:${l}`, list, card, { ...opts, ...ready?.(list, l), url: true, l: l === lang() ? '' : l }));
  };
  await draw();
  return [h('div', { class: 'langrow' }, h('span', { class: 'soft small' }, $('Мова вправ')), seg), box];
}
/** Вільне тренування: відкрите гостям і учням, результат не зберігається. */
export async function training([slug] = [], _ = null, __ = null, user = null) {
  let mine = null;
  // Добірка належить одній мові: спершу шукаємо мовою сайту, потім іншими.
  if (slug) for (const l of [lang(), ...Object.keys(LANGS).filter((x) => x !== lang())]) { mine = shelves(await get(`/library?lang=${l}`), l).find((x) => x.slug === slug); if (mine) { shelfLang = l; break; } }
  if (slug && !mine) return null;
  const top = banner($('Тренування'), $('Обирай вправу й грай скільки хочеш. Результат тут не зберігається.')), more = h('nav', { class: 'shelves', 'aria-labelledby': 'shelves' }), title = top.querySelector('h1'), about = top.querySelector('p'), plain = about.textContent, paper = $('Грайте на екрані або натисніть «Надрукувати» на сторінці вправи: буде робочий аркуш.');
  const ready = (list, l) => {
    more.replaceChildren(h('h2', { id: 'shelves' }, $('Добірки за класами й предметами')), h('ul', null, shelves(list, l).map((x) => h('li', null, h('a', { href: href(shelfPath(x)), 'aria-current': x.slug === slug && 'page' }, shelfName(x), h('b', null, String(x.items.length)))))));
    if (!mine || l !== mine.lang) return { base: null };
    const base = { kid: { who: 'kid' }, grade: { grade: mine.value }, exam: { q: mine.value }, season: { q: mine.value }, subject: { cat: categoryOf(mine.items[0]).key } }[mine.kind];
    return { base, moved: (gone) => { title.textContent = gone ? $('Тренування') : shelfTitle(mine); about.textContent = !gone && mine.kind === 'kid' ? paper : plain; } };
  };
  if (mine) title.textContent = shelfTitle(mine);
  if (mine?.kind === 'kid') about.textContent = paper;
  return h('div', { class: 'page' }, top, !slug && await mapCard(user).catch(() => null), await byLang('training', (a) => ({ href: `/try/${a.id}` }), { simple: true, ready }), more);
}

export async function library() {
  return h('div', { class: 'page wide' }, head($('Готові вправи'), $('Додайте вправу до своїх, за потреби змініть і задайте класу')), ...((list) => [h('div', { class: 'lib-row' }, libraryTabs('/library'), list[0]), list[1]])(await byLang('library', (a) => ({ href: `/library/${a.id}`, actions: btn($('Додати до моїх'), add(a.id)) }))));
}
/** Під вправою: що пройти або взяти далі. Список довантажується сам, вправа його не чекає. */
function similar(id, path) {
  const box = h('section', { class: 'similar', hidden: true, 'aria-labelledby': 'similar' }), num = Number(id);
  (async () => {
    for (const l of [lang(), ...Object.keys(LANGS).filter((x) => x !== lang())]) {
      const near = alike(await get(`/library?lang=${l}`), num, (a) => categoryOf(a).key); if (!near.length) continue;
      box.append(h('h2', { id: 'similar' }, $('Схожі вправи')), h('div', { class: 'shelf' }, near.map((a) => notebook(a, { href: `${path}/${a.id}` })))); box.hidden = false; return;
    }
  })().catch(() => {});
  return box;
}
export async function libraryItem(id) {
  const { title, type, stage, switcher, kind } = await practice(`/library/${id}`);
  // Одна дія замість трьох: вправу додано до своїх, посилання відкрито, код на екрані.
  let given = null; const hand = async () => { const as = kind() ? `?as=${kind()}` : ''; if (given?.as !== as) given = { as, id: (await post(`/library/${id}/add${as}`)).id }; await (await share()).shareDialog({ id: given.id, title }); };
  // На широкому екрані кнопки видно всі, на вужчому другорядні лежать у меню «Ще»: вправі потрібне місце.
  const extra = (c) => [canTeams(type) && link($('Командна гра'), `/library/${id}/teams`, `btn ${c}`), link($('Друкувати'), `/library/${id}/print`, `btn ${c}`)];
  return h('div', { class: 'page slim mine lib' }, link($('До готових вправ'), '/library', 'back'), head(title, null, ...extra('lg'), more($('Інші дії з вправою'), ...extra('quiet')), btn($('Додати до моїх'), add(id, kind)), btn($('Дати учням'), hand, 'main')), switcher, stage, similar(id, '/library'));
}
/** Повторення помилок після здачі. Оцінку не змінює. */
export async function repeat(id) {
  const { title, stage } = await practice(`/my/attempts/${id}/repeat`, {}, link($('До завдань'), '/', 'btn'));
  return h('div', { class: 'page' }, link($('До результату'), `/play/${id}`, 'back'), head(title, $('Лише те, де були помилки. На оцінку це не впливає.')), stage);
}
export async function tryItem(id, user) {
  const { title, type, stage, switcher } = await practice(`/library/${id}`, {}, link($('Інші вправи'), '/training', 'btn'));
  // Аркуш для дошкільняти друкують і батьки без кабінету. У шкільних вправах на ньому є відповіді, тож він лише для вчителів.
  return h('div', { class: 'page slim' }, link($('До вправ'), '/training', 'back'), head(title, null, isKid(type) && link($('Надрукувати'), `/try/${id}/print`, 'btn keep')), switcher, stage, !user && h('aside', { class: 'sheet give-cta' }, picture('🎓', '', ''), h('p', null, h('b', null, $('Ви вчитель?')), $(' Дайте цю вправу своїм учням: вони відкриють її за кодом без реєстрації, а ви побачите результати.')), link($('Дати учням'), `/register/teacher?take=${id}`, 'btn main')), similar(id, '/try'));
}
