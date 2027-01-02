// Кошик учителя: видалені вправи, класи й завдання чекають тут 30 днів.
import { $ } from './i18n.js';
import { h, link, btn, get, post, api, picture, head, vacant, ask, toast, go, refresh, pl, dateTime, kindOf, serverNow } from './ui.js';

const HOME = { activity: () => '/activities', class: (id) => `/classes/${id}`, assignment: (id) => `/assignments/${id}` };
const putBack = async (id) => { const r = await post(`/trash/${id}`, {}), to = HOME[r.kind](r.id); toast($('Повернуто з усіма результатами')); if (location.pathname === to) refresh(); else go(to); };
/** Видаляє й одразу пропонує повернути. */
export async function toBin(path, said, after) {
  const { trash } = await api('DELETE', path);
  after(); toast(said, { label: $('Повернути'), fn: () => putBack(trash) });
}
export const binLine = () => h('p', { class: 'bin-line small soft' }, link($('Кошик'), '/trash', 'btn quiet'), $('Видалене лежить там 30 днів'));

const works = (n) => pl(n, $('робота'), $('роботи'), $('робіт'));
const about = ({ kind, info }) => (kind === 'class' ? [$('Клас'), pl(info.students, $('учень'), $('учні'), $('учнів')), info.tasks > 0 && pl(info.tasks, $('завдання'), $('завдання'), $('завдань'))]
  : kind === 'assignment' ? [$('Завдання'), info.class] : [$('Вправа'), info.subject]).concat(info.works > 0 && works(info.works)).filter(Boolean);
const left = (t) => { const d = Math.max(1, Math.ceil((t.until - serverNow()) / 864e5)); return $`Зникне через ${pl(d, $('день'), $('дні'), $('днів'))}`; };

export async function trash() {
  const list = await get('/trash');
  return h('div', { class: 'page' }, head($('Кошик'), $('Видалене чекає тут 30 днів разом з усіма результатами, а потім зникає назавжди.'),
    list.length > 1 && btn($('Очистити кошик'), () => ask($('Очистити кошик?'), $('Усе, що в ньому лежить, зникне назавжди разом із результатами учнів.'), $('Стерти назавжди'), async () => { await api('DELETE', '/trash'); refresh(); }), 'quiet danger')),
  list.length ? h('ul', { class: 'bin' }, list.map((t) => h('li', null, h('span', { class: 'bin-pic' }, picture(t.kind === 'class' ? '🎓' : kindOf(t.info.type)[2], '', '')),
    h('div', { class: 'bin-text' }, h('h2', null, t.title), h('p', { class: 'meta' }, about(t).map((x) => h('span', null, x))), h('p', { class: 'small soft' }, $`Видалено ${dateTime(t.at)}`, '. ', left(t))),
    h('div', { class: 'row' }, btn($('Повернути'), () => putBack(t.id), 'main', { 'aria-label': $`Повернути: ${t.title}` }),
      btn($('Стерти назавжди'), () => ask($('Стерти назавжди?'), $`«${t.title}» зникне разом із результатами. Повернути буде неможливо.`, $('Стерти назавжди'), async () => { await api('DELETE', `/trash/${t.id}`); refresh(); }), 'quiet danger', { 'aria-label': $`Стерти назавжди: ${t.title}` })))))
    : vacant('winter', '🎁', $('Кошик порожній'), $('Сюди потрапляють видалені вправи, класи й завдання.'), link($('До моїх вправ'), '/activities', 'btn main big')));
}
