// Робота над помилками: коротке тренування з того, де учень помилився в різних вправах.
import { $, quoted } from './i18n.js';
import { h, link, btn, get, post, picture, pl, day, banner, vacant } from './ui.js';
import { newBadges } from './path.js';
import { player, resultView } from './player.js';
import { gradeOf } from './scale.js';

const tasks = (n) => pl(n, $('завдання'), $('завдання'), $('завдань'));
/** Картка на головній сторінці учня. Коли повторювати нічого, її немає. */
export const mistakesCard = (m) => (m.now > 0 ? h('section', { class: 'done-all fixes' }, picture('🎯', '', ''), h('div', null, h('h2', null, $('Робота над помилками')), h('p', null, `${pl(m.now, $('Чекає'), $('Чекають'), $('Чекає')).split(' ')[1]} ${tasks(m.now)}: ${m.topics.slice(0, 2).map((t) => quoted(t.title)).join(', ')}${m.topics.length > 2 ? $(' та інші') : ''}.`)), link($('Виправити'), '/mistakes', 'btn main big')) : null);
const facts = (m) => h('div', { class: 'kpis three' }, [[m.now, $('повторити зараз')], [m.later, $('повторити згодом')], [m.fixed, $('виправлено')]].map(([n, t]) => h('div', null, h('b', { class: 'num' }, String(n)), h('span', { class: 'small' }, t))));

export async function mistakes() {
  const root = h('div', { class: 'page' }), back = () => link($('До завдань'), '/', 'back');
  const start = async () => {
    const m = await get('/my/mistakes');
    if (!m.now) {
      root.replaceChildren(back(), banner($('Робота над помилками'), $('Тут збираються завдання, де були помилки')), m.later + m.fixed ? facts(m) : '',
        vacant('candy', '⭐', m.later ? $('На сьогодні все') : $('Помилок для повторення немає'), m.later ? $`Повернися ${day(m.next)}: перевіримо, чи запам’яталося.` : $('Коли в якійсь вправі буде помилка, завдання з’явиться тут.'), link($('До завдань'), '/', 'btn main')));
      return;
    }
    const v = await get('/my/mistakes/preview'), news = { gift: 0, badges: [] };
    root.replaceChildren(back(), h('div', { class: 'head' }, h('div', null, h('h1', null, $('Робота над помилками')), h('p', { class: 'soft' }, $`${tasks(v.items.length)}${m.now > v.items.length ? $` з ${m.now}` : ''}. На оцінки це не впливає`))), player(v, {
      check: async (item, answer) => { const r = await post('/my/mistakes/check', { item, answer }); if (r.news) { news.gift += r.news.gift; news.badges.push(...r.news.badges); } return r; },
      finish: async (res, game) => {
        const list = [...res.values()], score = list.filter((r) => r.correct).length, max = v.items.length, now = await get('/my/mistakes');
        root.lastChild.replaceWith(resultView({ kid: v.kid, look: v.look, fresh: true, grade: gradeOf(score, max), title: score === max ? $('Усе правильно!') : score * 2 >= max ? $('Гарний результат') : $('Ще трохи потренуймося'), score, max, game, names: v.names, lang: v.items[0].lang, prize: newBadges(news) }, now.now > 0 && btn($`Далі: ще ${tasks(now.now)}`, start, 'main'), link($('До завдань'), '/', now.now ? 'btn' : 'btn main')));
        if (news.gift) window.dispatchEvent(new Event('klitynka-coins'));
        root.append(facts(now), h('p', { class: 'small mist-note' }, $('Помилка вважається виправленою, коли на завдання двічі відповіли правильно з перервою у два дні.')));
      },
    }));
  };
  await start();
  return root;
}
