// Розминка дня: кілька запитань із того, що учень уже знав. Сайт сам вирішує, коли про щось спитати знову.
import { $ } from './i18n.js';
import { h, link, get, post, pl, cell, vacant } from './ui.js';
import { newBadges } from './path.js';
import { player, resultView } from './player.js';
import { gradeOf } from './scale.js';
import { coins } from './hero.js';

const questions = (n) => pl(n, $('запитання'), $('запитання'), $('запитань'));
/** Картка на головній сторінці учня. Поки повторювати нічого, її немає. */
export function warmCard(w) {
  if (!w.left && !w.n) return null;
  return h('section', { class: `warm ${w.left ? '' : 'met'}` }, cell(w.bg, '☀'),
    h('div', null, h('h2', null, $('Розминка дня')), h('p', null, w.left ? [w.n ? $`Лишилося ${questions(w.left)}.` : $`${questions(w.left)} із того, що ти вже знаєш. Чи не забулося?`, ' ', h('span', { class: 'warm-pay' }, coins(w.coin), $('за кожну правильну відповідь'))] : $`Пригадано ${w.ok} з ${w.n}. Наступна розминка буде завтра.`),
      h('ol', { 'aria-hidden': 'true' }, Array.from({ length: w.n + w.left }, (_, k) => h('li', { class: k < w.n ? 'on' : null })))),
    w.left > 0 && link(w.n ? $('Продовжити') : $('Почати'), '/warmup', 'btn main big'));
}

export async function warmup() {
  const root = h('div', { class: 'page' }), back = link($('До завдань'), '/', 'back'), w = await get('/my/warmup');
  if (!w.left) { root.append(back, vacant('meadow', '🎯', w.n ? $('На сьогодні розминку пройдено') : $('Розминки поки немає'), w.n ? $`Пригадано ${w.ok} з ${w.n}. Наступна розминка буде завтра.` : $('Вона з’явиться через кілька днів після перших виконаних завдань.'), link($('До завдань'), '/', 'btn main'))); return root; }
  const v = await get('/my/warmup/preview'), won = { coins: 0, gift: 0, badges: [] };
  root.append(back, h('div', { class: 'head' }, h('div', null, h('h1', null, $('Розминка дня')), h('p', { class: 'soft' }, $('Пригадай те, що вже знаєш. На оцінки це не впливає')))), player(v, {
    check: async (item, answer) => { const r = await post('/my/warmup/check', { item, answer }); won.coins += r.coins; if (r.news) { won.gift += r.news.gift; won.badges.push(...r.news.badges); } return r; },
    finish: (res, game) => {
      const list = [...res.values()], score = list.filter((r) => r.correct).length, max = v.items.length;
      root.lastChild.replaceWith(resultView({ kid: v.kid, look: v.look, fresh: true, grade: gradeOf(score, max), title: score === max ? $('Усе пам’ятаєш!') : score * 2 >= max ? $('Гарна пам’ять!') : $('Добре, що нагадали'), score, max, game, names: v.names, lang: v.items[0].lang, prize: [won.coins > 0 && coins(won.coins, 'prize'), newBadges(won)] }, link($('До завдань'), '/', 'btn main')));
      root.append(h('p', { class: 'small mist-note' }, score < max ? $('Те, що забулося, з’явиться в розминці завтра, а решта – згодом. Так запам’ятовується надовго.') : $('Те, що ти пам’ятаєш, сайт питатиме дедалі рідше: через тиждень, три тижні, два місяці.')));
      window.dispatchEvent(new Event('klitynka-coins'));
    },
  }));
  return root;
}
