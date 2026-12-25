// Ціль тижня й дошка нагород учня.
import { $, locale } from './i18n.js';
import { h, picture, cell, pl, day } from './ui.js';
import { BADGES, GOAL, GIFT } from './badges.js';

const noon = (d) => new Date(`${d}T12:00:00`);
/** Сім клітинок тижня. День зафарбовано, якщо того дня здано роботу або виправлено помилки. */
export function weekCard(p) {
  const left = GOAL - p.done;
  return h('section', { class: `week ${p.met ? 'met' : ''}` }, h('h2', null, $('Ціль тижня')),
    h('ol', null, p.week.map((d) => h('li', { class: `${d.on ? 'on' : ''} ${d.today ? 'today' : ''}` }, h('span', { 'aria-hidden': 'true' }, noon(d.d).toLocaleDateString(locale(), { weekday: 'short' })), h('i', null, d.on && picture('⭐', '', '')),
      h('span', { class: 'sr' }, `${noon(d.d).toLocaleDateString(locale(), { weekday: 'long' })}: ${d.on ? $('було заняття') : $('без заняття')}`)))),
    h('p', { class: 'small' }, p.met ? (p.row > 1 ? $`Виконано! Це вже ${pl(p.row, $('тиждень'), $('тижні'), $('тижнів'))} поспіль.` : $('Виконано! Наступна ціль чекає в понеділок.'))
      : [p.done ? $`Ще ${pl(left, $('день'), $('дні'), $('днів'))} із заняттям, і отримаєш` : $`Займайся ${pl(GOAL, $('день'), $('дні'), $('днів'))} цього тижня й отримаєш`, ' ', h('span', { class: 'coins' }, h('img', { src: '/game/coin.webp', alt: '' }), h('b', { class: 'num' }, String(GIFT))), h('span', { class: 'sr' }, pl(GIFT, $('монета'), $('монети'), $('монет')))]));
}
/** Аркуш у клітинку, який поступово заповнюють маленькі світи. */
export function badgeBoard(p) {
  const got = p.badges.filter((b) => b.at).length;
  return h('section', { class: 'sheet badges' }, h('div', { class: 'badges-top' }, h('h2', null, $('Мої нагороди')), h('span', { class: 'soft small num' }, $`${got} з ${p.badges.length}`)),
    h('ul', null, p.badges.map(({ id, have, at }) => {
      const [name, how, bg, pic, need] = BADGES[id];
      return h('li', { class: at ? 'got' : '' }, at ? cell(bg, pic) : h('div', { class: 'blank', 'aria-hidden': 'true' }, picture(pic, '', '')), h('b', null, name), h('p', { class: 'small soft' }, at ? day(at) : how),
        !at && need > 1 && h('div', { class: 'way' }, h('div', { class: 'meter', 'aria-hidden': 'true' }, h('i', { style: `width:${(have / need) * 100}%` })), h('span', { class: 'small num' }, $`${have} з ${need}`)));
    })));
}
/** Нові нагороди на екрані результату. */
export const newBadges = (r) => (r.badges?.length || r.gift ? h('div', { class: 'newbadges' }, r.gift > 0 && h('p', null, h('b', null, $('Ціль тижня виконано!')), ` +${r.gift} `, h('img', { src: '/game/coin.webp', alt: $('монет'), width: 22, height: 22 })),
  (r.badges ?? []).filter((id) => BADGES[id]).slice(0, 3).map((id) => h('div', null, cell(BADGES[id][2], BADGES[id][3]), h('span', null, h('small', null, $('Нова нагорода')), h('b', null, BADGES[id][0]))))) : null);
