// Грамоти: аркуш А4 на кожного обраного учня. Усе збирається в браузері, на сервері нічого не зберігається.
import { $, locale } from './i18n.js';
import { h, link, btn, get, field, head, empty, vacant, picture, pl, isKid } from './ui.js';

const FRAMES = { gala: [$('Урочиста'), '🏅'], meadow: [$('Галявина'), '🌻'], space: [$('Космос'), '🚀'], plain: [$('Для чорно-білого принтера'), '🖨'] };
const HERO = { meadow: 'fox', space: 'robot' };
const WHY = [$('за старанність і успіхи в навчанні'), $('за наполегливість'), $('за великий поступ'), $('за допомогу товаришам'), $('за перемогу у грі'), $('за цікаві запитання')];

function sheet(o, name) {
  const scene = HERO[o.frame];
  return h('article', { class: `dip d-${o.frame}` },
    scene && [h('img', { class: 'd-bg', src: `/bg/${o.frame}.webp`, alt: '' }), h('img', { class: 'd-hero', src: `/game/big-${HERO[o.frame]}.webp`, alt: '' }), h('span', { class: 'd-cup' }, picture('🏆', '', ''))],
    h('div', { class: 'd-in' }, o.frame === 'gala' && h('span', { class: 'd-medal' }, picture('🏅', '', '')),
      h('h2', null, o.title), h('p', { class: 'd-to' }, $('нагороджується')), h('p', { class: `d-name ${name.length > 24 ? 'long' : ''}` }, name), h('p', { class: 'd-class' }, o.group), h('p', { class: 'd-why' }, o.why),
      h('div', { class: 'd-sign' }, h('span', null, h('b', null, o.date), h('i', null, $('дата'))), h('span', null, h('b', null), h('i', null, o.by)))));
}
export async function diplomaPage(from, id, user) {
  const r = await get(`/${from}/${id}`), work = from === 'assignments', back = link(work ? $('До завдання') : $('До класу'), `/${from}/${id}`, 'back');
  if (!r.students.length) return h('div', { class: 'page' }, back, vacant('meadow', '🎒', $('У класі ще немає учнів'), $('Спершу додайте учнів до класу.')));
  // Найкращих позначено одразу: 10–12 балів або три зірки. Учитель може змінити вибір.
  const mark = (s) => (work ? s.best?.grade ?? null : s.avg), best = r.students.filter((s) => mark(s) !== null && mark(s) >= 10);
  const chosen = new Set((best.length ? best : work ? r.students.filter((s) => s.best) : r.students).map((s) => s.id));
  const o = { frame: work && isKid(r.type) ? 'meadow' : 'gala', title: $('Грамота'), group: work ? r.class_name : r.name, why: work ? $`за чудовий результат у вправі «${r.title}»` : WHY[0], by: user.name, date: new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'long', year: 'numeric' }).format(Date.now()) };
  const out = h('div', { class: 'dips' }), print = btn('', () => window.print(), 'main'), count = h('span', { class: 'small soft' });
  const draw = () => {
    const list = r.students.filter((s) => chosen.has(s.id));
    print.textContent = $`Друкувати: ${pl(list.length, $('грамота'), $('грамоти'), $('грамот'))}`; print.disabled = !list.length; count.textContent = $`Обрано ${list.length} з ${r.students.length}`;
    out.replaceChildren(...(list.length ? list.map((s) => sheet(o, s.name)) : [h('div', { class: 'no-print' }, empty($('Нікого не обрано'), $('Позначте в списку хоча б одного учня.')))]));
  };
  const input = (k, max) => h('input', { value: o[k], maxlength: max, oninput: (e) => { o[k] = e.target.value; draw(); } }), why = input('why', 120);
  const boxes = r.students.map((s) => h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: chosen.has(s.id), onchange: (e) => { if (e.target.checked) chosen.add(s.id); else chosen.delete(s.id); draw(); } }), h('span', null, s.name)));
  const all = (on) => { for (const [i, s] of r.students.entries()) { if (on) chosen.add(s.id); else chosen.delete(s.id); boxes[i].querySelector('input').checked = on; } draw(); };
  draw();
  return h('div', { class: 'page wide printing dip-page' }, h('div', { class: 'no-print' }, back, head($('Грамоти'), $('Оберіть учнів, змініть слова й надрукуйте. У вікні друку вкажіть альбомну орієнтацію, якщо браузер не зробить цього сам.'), print)),
    h('div', { class: 'dip-body' },
      h('section', { class: 'sheet no-print dip-set' },
        h('fieldset', { class: 'dip-frames' }, h('legend', null, $('Вигляд')), h('div', null, Object.entries(FRAMES).map(([k, [n, icon]]) => h('label', { class: 'pickone' }, h('input', { type: 'radio', name: 'frame', class: 'sr', checked: o.frame === k, onchange: () => { o.frame = k; draw(); } }), picture(icon, '', ''), h('span', null, n))))),
        field($('Заголовок'), input('title', 40)), field($('За що'), why), h('div', { class: 'row whys' }, WHY.map((w) => h('button', { type: 'button', class: 'btn', onclick: () => { o.why = why.value = w; draw(); } }, w))),
        field($('Клас'), input('group', 60)), field($('Учитель'), input('by', 80)), field($('Дата'), input('date', 40)),
        h('fieldset', { class: 'dip-who' }, h('legend', null, $('Кому')), h('div', { class: 'row' }, btn($('Усім'), () => all(true), 'quiet'), btn($('Нікому'), () => all(false), 'quiet'), count), h('div', { class: 'checks' }, boxes))),
      out));
}
