// Звіт для батьків: місяць дитини на одній сторінці. Той самий аркуш бачить учитель і той, хто має посилання.
import { $, quoted } from './i18n.js';
import { h, link, btn, get, post, modal, toast, day, fmt, pl, stars, starsOf, mark, gradeText, refresh, head, empty, printNow } from './ui.js';
import { scale, setScale, gapView } from './scale.js';
import { siteBase, isLocal, localNote, sendLinks } from './share.js';
import { qr } from './qr.js';

const gap = (d) => { const v = gapView(d); return typeof v === 'number' ? fmt(v) : v; };
const names = (list) => list.map(quoted).join(', ');
function advice(r) {
  const out = [];
  const weak = r.subjects.filter((s) => s.avg < 7).map((s) => s.key);
  if (r.missed.length) out.push($`Не здано вчасно: ${names(r.missed.slice(0, 4))}. Запитайте, що завадило, і за потреби напишіть учителю.`);
  if (r.again.length) out.push($`Варто повторити разом: ${names(r.again)}. У кабінеті дитини є розділ «Робота над помилками», на оцінку він не впливає.`);
  else if (weak.length) out.push($`Приділіть трохи більше часу: ${weak.join(', ')}.`);
  if (r.waiting.length) out.push($`Ще чекають на виконання: ${r.waiting.slice(0, 4).map((w) => `${quoted(w.title)}${w.due ? $` до ${day(w.due)}` : ''}`).join(', ')}.`);
  if (r.better.length) out.push($`Є за що похвалити: ${names(r.better)}.`);
  if (!out.length) out.push($('Продовжуйте в тому самому темпі: кілька коротких занять на тиждень дають більше, ніж одне довге.'));
  return out;
}
/** Слово в потрібній формі без самого числа: число стоїть окремо й великим. */
const words = (n, one, few, many) => pl(n, one, few, many).slice(String(n).length + 1);
function sheet(r) {
  const n = r.works.length, sum = r.works.reduce((k, w) => k + starsOf(w.grade), 0), diff = r.avg !== null && r.before !== null ? r.avg - r.before : null;
  const kpi = (v, t) => h('div', null, h('b', { class: 'num' }, v), h('span', null, t)), max = Math.max(1, ...r.weeks.map((w) => w.n));
  return h('article', { class: 'paper parent' },
    h('header', null, h('div', null, h('h1', null, r.name), h('p', null, $`${r.classes.join(', ')}. Учитель: ${r.teacher}`)), h('p', { class: 'p-when' }, `${day(r.from)} – ${day(r.to)}`)),
    !n ? h('p', { class: 'p-lead' }, $('За останні 30 днів виконаних завдань немає.')) : [
      h('div', { class: 'p-kpis' }, kpi(String(n), words(n, $('виконане завдання'), $('виконані завдання'), $('виконаних завдань'))), r.kid ? kpi($`${sum} з ${n * 3}`, $('зірочок зібрано')) : kpi(gradeText(r.avg, true), scale() === '12' ? $('середня оцінка з 12') : scale() === '5' ? $('середня оцінка з 5') : $('середня оцінка')), kpi(String(r.minutes), words(r.minutes, $('хвилина за вправами'), $('хвилини за вправами'), $('хвилин за вправами'))), kpi(String(r.missed.length), $('не здано вчасно'))),
      diff !== null && !r.kid && h('p', { class: 'p-lead' }, Math.abs(diff) < 0.5 ? $('Результати тримаються на рівні минулого місяця.') : diff > 0 ? $`Результати кращі, ніж минулого місяця: середня зросла на ${gap(diff)}.` : $`Середня нижча, ніж минулого місяця, на ${gap(diff)}.`),
      r.memory.n > 4 && h('p', { class: 'p-lead' }, $`Чи тримається пройдене в пам’яті: у коротких щоденних розминках пригадано ${r.memory.ok} з ${r.memory.n}.`),
      h('div', { class: 'p-cols' },
        h('section', null, h('h2', null, $('За предметами')), h('ul', { class: 'p-bars' }, r.subjects.map((s) => h('li', null, h('span', null, s.key), h('i', null, h('u', { style: `width:${(s.avg / 12) * 100}%` })), h('b', { class: 'num' }, r.kid ? stars(s.avg) : gradeText(s.avg, true)))))),
        h('section', null, h('h2', null, $('Завдань за тиждень')), h('ul', { class: 'p-weeks' }, r.weeks.map((w) => h('li', null, h('b', { class: 'num' }, String(w.n)), h('i', { style: `height:${(w.n / max) * 84}px` }), h('span', null, w.w === 0 ? $('цей') : w.w === 1 ? $('минулий') : $`${w.w} тому`)))))),
      h('section', null, h('h2', null, $('Виконані завдання')), h('table', null, h('thead', null, h('tr', null, h('th', null, $('Завдання')), h('th', null, $('Предмет')), h('th', null, $('Здано')), h('th', { class: 'r' }, $('Правильно')), h('th', { class: 'r' }, r.kid ? $('Зірочки') : $('Оцінка')))),
        h('tbody', null, r.works.slice(0, 14).map((w) => h('tr', null, h('td', null, w.title), h('td', null, w.subject), h('td', null, day(w.finished)), h('td', { class: 'r num' }, $`${w.score} з ${w.max}`), h('td', { class: 'r' }, mark(w.grade, w.type)))))), n > 14 && h('p', { class: 'small' }, $`і ще ${pl(n - 14, $('завдання'), $('завдання'), $('завдань'))}`))],
    r.said.length > 0 && h('section', null, h('h2', null, $('Слово вчителя')), h('ul', { class: 'p-said' }, r.said.map((c) => h('li', null, h('b', null, quoted(c.title)), ' ', c.text)))),
    // Разом, щоб останній рядок не переходив на порожню сторінку сам.
    h('div', { class: 'p-last' }, h('section', { class: 'p-advice' }, h('h2', null, $('Як допомогти')), h('ul', null, advice(r).map((t) => h('li', null, t.replace(/\.\.$/, '.'))))),
      h('footer', null, $`Показано найкращу спробу кожного завдання за 30 днів. Звіт сформовано ${day(Date.now())}`)));
}
export async function month(id) {
  const r = await get(`/students/${id}/month`);
  const share = async () => {
    const [{ key }, base] = await Promise.all([post(`/students/${id}/parent`, { on: true }), siteBase()]), url = `${base}/#/p/${key}`, input = h('input', { value: url, readonly: true, 'aria-label': $('Посилання'), onfocus: (e) => e.target.select() });
    const d = modal($('Посилання для батьків'), h('div', { class: 'sharebox' }, qr(url), h('div', { class: 'stack' }, h('p', null, $`Звіт (${r.name}) відкриє кожен, хто має це посилання, без реєстрації. Він сам оновлюється і завжди показує останні 30 днів. Надсилайте його лише батькам цієї дитини.`), input,
      h('div', { class: 'row' }, btn($('Скопіювати'), async () => { input.select(); try { await navigator.clipboard.writeText(url); } catch { document.execCommand('copy'); } toast($('Посилання скопійовано')); }, 'main')), isLocal(base) ? localNote() : sendLinks(url, $`Звіт для батьків: ${r.name}`),
      btn($('Скасувати посилання'), async () => { await post(`/students/${id}/parent`, { on: false }); d.close(); toast($('Посилання більше не діє')); refresh(); }, 'quiet danger'))), { ok: $('Готово'), cancel: null });
    d.classList.add('wide-dialog');
  };
  return h('div', { class: 'page printing' }, h('div', { class: 'no-print' }, link($('До учня'), `/students/${id}`, 'back'), h('div', { class: 'head' }, h('p', { class: 'soft' }, r.key ? $('Посилання для батьків діє.') : $('Надрукуйте звіт або надішліть батькам посилання.')), h('div', { class: 'row' }, btn($('Посилання для батьків'), share), btn($('Друкувати'), printNow, 'main')))), sheet(r));
}
/** Звіти всього класу до батьківських зборів: кожен учень на своїй сторінці. */
export async function classReports(id) {
  const r = await get(`/classes/${id}/reports`), idle = r.list.filter((x) => !x.works.length), out = h('div'), back = link($('До класу'), `/classes/${id}`, 'back');
  const draw = (skip) => { const list = skip ? r.list.filter((x) => x.works.length) : r.list; out.replaceChildren(...list.map(sheet)); return list.length; };
  const count = h('p', { class: 'soft', role: 'status' }), show = (skip) => { count.textContent = $`${pl(draw(skip), $('звіт'), $('звіти'), $('звітів'))} за останні 30 днів. Кожен на окремій сторінці.`; };
  if (!r.list.length) return h('div', { class: 'page' }, back, head($('Звіти для батьків')), empty($('У класі ще немає учнів'), $('Додайте учнів, і тут з’являться їхні звіти.')));
  show(idle.length < r.list.length);
  return h('div', { class: 'page printing' }, h('div', { class: 'no-print' }, back, h('div', { class: 'head' }, h('div', null, h('h1', null, $`Звіти для батьків, ${r.name}`), count),
    h('div', { class: 'row' }, idle.length > 0 && idle.length < r.list.length && h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: true, onchange: (e) => show(e.target.checked) }), $('Лише ті, хто виконував завдання')), btn($('Друкувати'), printNow, 'main')))), out);
}
export async function parentPage(key) {
  const r = await get(`/parent/${key}`); setScale(r.scale);
  return h('div', { class: 'page printing' }, sheet(r), h('div', { class: 'row no-print' }, btn($('Друкувати'), printNow)));
}
