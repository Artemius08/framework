// Перші хвилини вчителя: обрати вправу, показати код, побачити перших учнів. Клас, список учнів і завдання потрібні лише тим, хто захоче оцінок у журналі.
import { $, lang } from './i18n.js';
import { h, link, btn, get, post, go, head, toast, picture, notebook, categoryOf, onLeave, isKid } from './ui.js';
import { gradesIn } from './shelves.js';
import { siteBase, isLocal, localNote, sendLinks, copy } from './share.js';
import { liveDialog } from './live.js';
import { qr } from './qr.js';

/** Готова вправа одразу стає доступною учням: копія в «Моїх вправах» і посилання на неї. */
export async function give(lib) { const { id } = await post(`/library/${lib}/add`); await post(`/activities/${id}/share`, { on: true }); return id; }

const KEY = 'klitynka-grade';
const kept = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
const SHOWN = 6;
/** Кілька вправ на вибір, а не весь каталог: спершу клас, потім за бажанням предмет. */
async function picker(after) {
  const all = await get(`/library?lang=${lang()}`), grades = [...new Set(all.flatMap(gradesIn))].sort((a, b) => a - b), box = h('div', { class: 'shelf pick-shelf' }), subjects = h('div', { class: 'chipset', role: 'group', 'aria-label': $('Предмет') });
  const groups = grades.length ? [['kid', $('Дошкільнята')], ...grades.map((g) => [String(g), $`${g} клас`])] : [['kid', $('Дошкільнята')], ['school', $('Школа')]];
  let who = groups.some(([k]) => k === kept()) ? kept() : null, cat = '', from = 0;
  const chip = (now, k, name, icon, pick) => h('button', { type: 'button', class: 'chip', 'aria-pressed': String(k === now), onclick: () => { pick(k); draw(); } }, icon && picture(icon, '', ''), name);
  const row = h('div', { class: 'chipset', role: 'group', 'aria-label': $('Клас') }), next = btn($('Показати інші'), () => { from += SHOWN; draw(); }), foot = h('div', { class: 'row pick-foot' }, next, link($('Усі готові вправи'), '/library', 'btn quiet'), link($('Створити свою'), '/activities/new', 'btn quiet'));
  function draw() {
    row.replaceChildren(...groups.map(([k, n]) => chip(who, k, n, null, (v) => { who = v; cat = ''; from = 0; try { localStorage.setItem(KEY, v); } catch { /* сховище вимкнено */ } })));
    subjects.hidden = box.hidden = foot.hidden = !who; if (!who) return;
    const mine = all.filter((a) => (who === 'kid' ? isKid(a.type) : !isKid(a.type) && (who === 'school' || gradesIn(a).includes(Number(who))))), cats = new Map(mine.map((a) => { const c = categoryOf(a); return [c.key, c]; }));
    subjects.replaceChildren(...(cats.size > 1 ? [chip(cat, '', $('Усі предмети'), null, () => { cat = ''; from = 0; }), ...[...cats.values()].map((c) => chip(cat, c.key, c.name, c.icon, (k) => { cat = k; from = 0; }))] : []));
    // Різні види наперед: шість вікторин поспіль нічого не скажуть про сайт.
    const seen = new Map(), list = mine.filter((a) => !cat || categoryOf(a).key === cat).map((a) => { const n = seen.get(a.type) ?? 0; seen.set(a.type, n + 1); return [n, a]; }).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
    if (from >= list.length) from = 0; next.hidden = list.length <= SHOWN;
    box.replaceChildren(...list.slice(from, from + SHOWN).map((a) => notebook(a, { href: `/library/${a.id}`, actions: btn($('Дати учням'), async () => { await give(a.id); toast($('Готово: покажіть учням код')); after(); }, 'main') })));
  }
  draw();
  return h('div', { class: 'starter' }, row, subjects, box, foot);
}

/** Код для учнів і те, хто вже відкрив вправу. Оновлюється саме, доки сторінку видно. */
async function door(a) {
  const base = await siteBase(), url = `${base}/s/${a.share}`, input = h('input', { value: url, readonly: true, 'aria-label': $('Посилання'), onfocus: (e) => e.target.select() });
  const seen = h('div', { class: 'seen', role: 'status' }), list = h('ul', { class: 'came' });
  const show = ({ opened, done, names }) => {
    seen.replaceChildren(...(opened ? [picture(done ? '🎉' : '👏', '', ''), h('p', null, h('b', null, $`Відкрили: ${opened}. Завершили: ${done}`), h('span', null, done ? $('Результати й помилки кожного вже зібрано.') : $('Перші учні вже працюють. Результат з’явиться, щойно хтось дійде до кінця.')))]
      : [h('i', { class: 'wait-dot', 'aria-hidden': 'true' }), h('p', null, h('b', null, $('Чекаємо на першого учня')), h('span', null, $('Щойно хтось відкриє вправу, ви побачите це тут.')))]));
    list.replaceChildren(...names.map((x) => h('li', { class: x.done ? 'done' : '' }, x.name, x.done && h('b', { class: 'num' }, $`${x.score} з ${x.max}`))));
  };
  show(a);
  const timer = setInterval(async () => { if (document.hidden) return; try { const r = await get(`/activities/${a.id}/door`); if (r.opened !== a.opened || r.done !== a.done) { a = { ...a, ...r }; show(a); } } catch { /* немає зв’язку: спробуємо ще раз */ } }, 4000);
  onLeave(() => clearInterval(timer));
  return h('section', { class: 'sheet door', 'aria-label': $('Код для учнів') }, qr(url), h('div', { class: 'stack' }, h('h2', null, a.title), h('p', null, $('Учні наводять камеру на код, пишуть ім’я й починають. Реєстрація їм не потрібна.')), h('div', { class: 'row door-link' }, input, btn($('Скопіювати'), () => copy(input, url, $('Посилання скопійовано')), 'main')),
    isLocal(base) ? localNote() : sendLinks(url, a.title), seen, list,
    h('div', { class: 'row' }, a.done > 0 || a.opened > 0 ? link($('Хто пройшов'), `/activities/${a.id}/runs`, 'btn') : null, h('a', { class: 'btn', href: `/s/${a.share}`, target: '_blank' }, $('Відкрити як учень')), a.live && btn($('Провести грою на дошці'), () => { liveDialog(a); }))));
}

/** r — відповідь /overview, steps — кроки з постійним класом: їх показуємо згорнутими. */
export async function startPage(r, user, steps) {
  const a = r.start.shared, again = () => go('/'), pick = await picker(again);
  const klass = h('details', { class: 'sheet later' }, h('summary', null, h('b', null, $('Потрібні домашні завдання, оцінки й журнал?')), h('span', { class: 'soft small' }, $('Створіть постійний клас. Це можна зробити будь-коли.'))), steps);
  if (!a) return h('div', { class: 'page' }, head($`Вітаємо, ${user.name}`, $('Оберіть клас і вправу, а ми дамо код для учнів. Реєструвати їх не треба.')),
    h('ol', { class: 'trio' }, [$('Оберіть вправу'), $('Покажіть учням код'), $('Дивіться, хто впорався')].map((t, i) => h('li', { class: i ? '' : 'now' }, h('i', { 'aria-hidden': 'true' }, String(i + 1)), t))),
    h('h2', { class: 'part' }, $('Який клас?')), pick, klass);
  return h('div', { class: 'page' }, head($`Вітаємо, ${user.name}`, $('Вправа готова. Покажіть учням код або надішліть посилання.')), await door(a), klass, h('h2', { class: 'part' }, $('Дати учням іншу вправу')), pick);
}
