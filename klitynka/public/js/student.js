import { $ } from './i18n.js';
import { h, link, btn, get, post, field, modal, toast, go, refresh, head, vacant, mark, gradeText, pl, fmt, day, dateTime, clock, typeName, isKid, stars, starsOf, picture, rich, banner, s, kindOf, cell, folded, serverNow } from './ui.js';
import { player, resultView } from './player.js';
import { heroPic, petPic } from './game.js';
import { gradeLine, bars, daysBoard } from './charts.js';
import { sendAnswer, sendFinish, withQueue } from './offline.js';
import { coins } from './hero.js';
import { mistakesCard } from './mistakes.js';
import { warmCard } from './warmup.js';
import { weekCard, badgeBoard, newBadges } from './path.js';
import { said, opensTag } from './said.js';
import { mapCard } from './adventure.js';
import { firstName } from './roster.js';

function joinDialog() {
  const input = h('input', { maxlength: 12, autocomplete: 'off', autocapitalize: 'characters', autocorrect: 'off', spellcheck: 'false', style: 'text-transform:uppercase;letter-spacing:.15em' });
  modal($('Приєднатися до класу'), field($('Код класу'), input, $('Шість символів, які дав учитель')), {
    ok: $('Приєднатися'), onok: async () => { const c = await post('/join', { code: input.value }); toast($`Ти в класі «${c.name}»`); refresh(); },
  });
}
const start = (id) => async () => go(`/play/${(await post(`/my/assignments/${id}/start`)).id}`);

/** Завдання як стежка: від одного до наступного. */
const greeter = (hero) => hero && h('div', { class: 'greeter' }, petPic(hero), heroPic(hero));
const trail = (list, hero, notes) => h('ol', { class: 'trail' }, list.map((a, i) => {
  const [name, , icon, color] = kindOf(a.type), bg = a.look?.bg ?? 'zoshyt';
  return h('li', { style: `--cov:${color}` }, i < list.length - 1 && s('svg', { viewBox: '0 0 100 100', preserveAspectRatio: 'none', 'aria-hidden': 'true' }, s('path', { d: 'M0 0C0 60 100 40 100 100' })),
    h('div', { class: 'stop' }, cell(bg, a.pic ?? icon)),
    h('div', { class: 'say-card' }, !i && greeter(hero), h('h3', null, a.title), h('p', { class: 'small soft' }, `${name}, ${pl(a.items, $('пункт'), $('пункти'), $('пунктів'))}`), notes(a), btn(a.open ? $('Продовжити') : $('Почати'), start(a.id), i ? 'big' : 'main big')));
}));
export const savedNote = () => h('div', { class: 'done-all' }, picture('🎈', '', ''), h('p', null, h('b', null, $('Роботу збережено на цьому пристрої.')), $(' Щойно з’явиться інтернет, вона надішлеться сама, і ти побачиш результат. Не виходь зі свого кабінету.')));
let justDone = null;
export async function tasks(user) {
  const [{ classes, assignments }, wrong, path, warm] = await Promise.all([get('/my'), get('/my/mistakes').catch(() => null), get('/my/path').catch(() => null), get('/my/warmup').catch(() => null)]), map = await mapCard(user).catch(() => null);
  const now = serverNow();
  const canPlay = (a) => !(a.opens > now) && (!a.due || a.due > now) && (!a.max_attempts || a.used < a.max_attempts);
  const todo = assignments.filter((a) => a.open || (!a.best && canPlay(a))).sort((a, b) => (a.due ?? Infinity) - (b.due ?? Infinity));
  const soon = assignments.filter((a) => a.opens > now && !a.open).sort((a, b) => a.opens - b.opens), rest = assignments.filter((a) => !todo.includes(a) && !soon.includes(a)), news = rest.filter((a) => a.fresh);
  const due = (a) => a.due && h('p', { class: 'small' }, h('span', { class: a.due - now < 864e5 ? 'tag warn' : 'soft' }, $`Здати до ${dateTime(a.due)}`));
  const limit = (a) => a.time_limit && h('p', { class: 'small soft' }, $`${a.time_limit / 60} хв на виконання`);
  return h('div', { class: 'page' },
    h('div', { class: 'hello-row' }, banner($`Привіт, ${firstName(user.name)}!`, classes.length ? `${todo.length ? $`Чекає ${pl(todo.length, $('завдання'), $('завдання'), $('завдань'))}` : assignments.length ? $('Усі завдання виконано') : $('Завдань поки немає')}. ${classes.map((c) => c.name).join(', ')}` : $('Приєднайся до класу, щоб побачити завдання'), classes.length > 0 && btn($('Приєднатися до класу'), joinDialog)), path && classes.length > 0 && weekCard(path)),
    !classes.length ? vacant('school', '🎒', $('Почни з коду класу'), $('Учитель має код із шести символів. Введи його, і завдання класу з’являться тут.'), h('div', { class: 'row' }, btn($('Ввести код'), joinDialog, 'main big'), link($('Поки що потренуватися'), '/training', 'btn big')))
      : [news.length > 0 && h('section', { class: 'news', 'aria-label': $('Новий коментар учителя') }, picture('🔔', '', ''), h('div', null, news.map((a) => h('p', null, h('b', null, `${a.title}: `), a.comment))), btn($('Прочитано'), async () => { await post('/my/comments/seen'); refresh(); })), h('h2', { class: 'sr' }, $('Треба зробити')),
        todo.length ? trail(todo, user.hero, (a) => [due(a), limit(a), said(a.note), said(a.comment)])
          : h('div', { class: 'done-all' }, greeter(user.hero), picture('🎈', '', ''), h('p', null, assignments.length > 0 && h('b', null, $('Усе здано.')), $(' Нові завдання з’являться тут.'))),
        warm && warmCard(warm), map,
        soon.length > 0 && [h('h2', { class: 'part' }, $('Скоро')), h('div', { class: 'sheet' }, h('ul', { class: 'list' }, soon.map((a) => h('li', null, h('div', null, h('div', { class: 't' }, a.title), h('div', { class: 'meta' }, h('span', null, a.subject), h('span', null, typeName(a.type))), said(a.note)), opensTag(a)))))],
        wrong && mistakesCard(wrong),
        rest.length > 0 && [h('h2', { class: 'part' }, $('Завершені')), whole(h('ul', { class: 'list' }), rest.map((a) => h('li', { class: canPlay(a) ? null : 'keep' },
          h('div', null, h('div', { class: 't' }, a.title), h('div', { class: 'meta' }, h('span', null, a.subject), h('span', null, typeName(a.type))), said(a.comment)),
          h('div', { class: 'row' }, a.best ? [canPlay(a) && btn($('Ще спроба'), start(a.id)), link(isKid(a.type) ? $('Зірочки') : $('Розбір'), `/play/${a.best.id}`, 'btn quiet'), mark(a.best.grade, a.type)]
            : h('span', { class: 'tag bad' }, $('Не здано'))))))]]);
}

export async function play(id, alive) {
  const at = `/my/attempts/${id}`, a = withQueue(at, await get(at));
  const root = h('div', { class: 'page' }, link($('До завдань'), '/', 'back'), h('div', { class: 'head' }, h('h1', null, a.title)));
  if (a.state === 'done') {
    const fresh = justDone?.id === id, game = fresh ? justDone.game : null; justDone = null;
    if (fresh && (a.coins || a.gift)) window.dispatchEvent(new Event('klitynka-coins'));
    root.append(resultView({ ...a, fresh, game, prize: [fresh && a.coins > 0 && coins(a.coins, 'prize'), fresh && newBadges(a), a.comment && said(a.comment.text, a.comment.by)] }, a.canRepeat && link($('Повторити помилки'), `/repeat/${id}`, 'btn'), a.again && btn($('Ще спроба'), start(a.assignment)), link($('До завдань'), '/', 'btn main')));
    return root;
  }
  if (a.waiting) { root.append(savedNote()); return root; }
  if (a.note) root.append(said(a.note));
  root.append(player(a, {
    left: a.left, answered: a.answered, fresh: async () => { const now = await get(at); return now.state === 'open' ? now.left : 0; },
    check: (item, answer) => sendAnswer(at, item, answer),
    hint: (item, options) => post(`/my/attempts/${id}/hint`, { item, options }),
    finish: async (_, game) => { const sent = await sendFinish(at); justDone = { id, game }; if (alive()) { if (sent) refresh(); else root.replaceChildren(link($('До завдань'), '/', 'back'), savedNote()); } },
  }));
  return root;
}

/** Аркуш із довгим списком: решта рядків відкривається кнопкою. */
const whole = (into, rows) => { const f = folded(into, rows); return h('div', { class: 'sheet' }, f.into, f.more); };
export const mistakesList = (list) => { const f = folded(h('ul', { class: 'items' }), list.map((m) => h('li', null,
  h('div', { style: 'font-weight:550' }, rich(m.prompt)),
  h('div', { class: 'small' }, h('span', { class: 'err' }, m.given ? [$('Відповідь: '), rich(m.given)] : $('Без відповіді')), h('span', { style: 'color:var(--ok)' }, $(' Правильно: '), rich(m.answer))),
  h('div', { class: 'small soft' }, m.title))), 6); return h('div', null, f.into, f.more); };

/** Спільні блоки статистики: їх бачить і учень, і вчитель на сторінці учня. */
export function statBlocks(r, { mistakesTitle, resultHref }) {
  const works = folded(h('tbody'), r.results.map((x) => h('tr', null, h('td', null, resultHref ? link(x.title, resultHref(x)) : x.title), h('td', { style: 'white-space:nowrap' }, day(x.finished)), h('td', { class: 'r num' }, clock(x.duration)), h('td', { class: 'r num' }, isKid(x.type) ? stars(x.grade) : h('b', null, gradeText(x.grade))))), 10);
  const kpi = (v, t, pic) => h('div', null, pic && picture(pic, '', ''), h('b', { class: 'num' }, v), h('span', { class: 'small' }, t));
  const avgBars = (rows, name) => bars(rows.map((x) => ({ label: name(x.key), value: x.avg, note: gradeText(x.avg, true), title: pl(x.n, $('завдання'), $('завдання'), $('завдань')) })), 12);
  return [
    h('div', { class: 'kpis' }, kpi(gradeText(r.avg, true), $('середня оцінка'), '⭐'), kpi($`${r.done} з ${r.total}`, $('завдань здано'), '📝'), kpi(String(r.missed), $('пропущено'), '⏰'),
      kpi(r.seconds >= 3600 ? $`${fmt(r.seconds / 3600)} год` : $`${Math.ceil(r.seconds / 60)} хв`, $('за вправами'), '📚')),
    r.done > 0 && h('div', { class: 'two' },
      h('section', { class: 'sheet' }, h('h2', null, $('Оцінки за завданнями')), gradeLine(r.trend, { even: true, label: $('Оцінки за завданнями в порядку здачі') })),
      h('section', { class: 'sheet' }, h('h2', null, $('Середня за предметами')), avgBars(r.subjects, (k) => k), h('h2', { style: 'margin:28px 0 16px' }, $('Середня за видами вправ')), avgBars(r.types, typeName))),
    r.done > 0 && h('div', { class: 'two' },
      h('section', { class: 'sheet' }, h('h2', null, mistakesTitle), r.mistakes.length ? mistakesList(r.mistakes) : h('p', { class: 'soft' }, $('Помилок для повторення немає.'))),
      h('section', { class: 'sheet' }, h('h2', null, $('Здані завдання')), h('div', { class: 'scroll' }, h('table', null,
        h('thead', null, h('tr', null, h('th', null, $('Завдання')), h('th', null, $('Здано')), h('th', { class: 'r' }, $('Час')), h('th', { class: 'r' }, $('Оцінка')))),
        works.into)), works.more)),
  ];
}

const STICKERS = ['🐱', '🐶', '🐰', '🦊', '🐻', '🐼', '🦁', '🐸', '🐙', '🦋', '🐢', '🐧', '🦉', '🐬', '🦒', '🚀', '🚂', '⛵', '🎈', '🎁'];
export async function progress() {
  const [r, wrong, path, cal] = await Promise.all([get('/my/stats'), get('/my/mistakes'), get('/my/path'), get('/my/calendar').catch(() => null)]);
  if (r.done && r.results.every((x) => isKid(x.type))) {
    const sum = r.results.reduce((n, x) => n + starsOf(x.grade), 0);
    return h('div', { class: 'page' }, head($('Мої зірочки')), h('div', { class: 'jar' }, picture('⭐', '', ''), h('b', null, String(sum)), h('span', null, $`за ${pl(r.done, $('виконане завдання'), $('виконані завдання'), $('виконаних завдань'))}`)),
      h('section', { class: 'sheet stickers' }, h('h2', null, $('Мої наліпки')), h('p', { class: 'soft small' }, sum >= STICKERS.length * 2 ? $('Зібрано всю колекцію!') : $('Кожні дві зірочки відкривають нову наліпку')),
        h('ul', null, STICKERS.map((p, i) => h('li', { class: sum >= (i + 1) * 2 ? 'got' : '' }, sum >= (i + 1) * 2 ? picture(p) : h('span', { 'aria-label': $('Ще закрита') }, '?'))))), badgeBoard(path), daysBoard(cal, $('Мої заняття')),
      h('div', { class: 'sheet' }, h('ul', { class: 'list' }, r.results.map((x) => h('li', { class: 'keep' }, h('span', { class: 't' }, x.title), stars(x.grade))))));
  }
  return h('div', { class: 'page' }, head($('Мій прогрес'), $('Враховується найкраща спроба кожного завдання')), mistakesCard(wrong), r.done > 0 && [badgeBoard(path), daysBoard(cal, $('Мої заняття'))],
    r.done ? statBlocks(r, { mistakesTitle: $('Варто повторити') }) : vacant('rainbow', '⭐', $('Поки немає результатів'), $('Виконай перше завдання, і тут з’являться оцінки та графік.'), link($('До завдань'), '/', 'btn main')));
}
