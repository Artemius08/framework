// Сторінки мапи пригод: список мап, сама мапа й вправа-острів. Пройдене зберігає кабінет учня, а в гостя цей пристрій.
import { $, lang, LANGS } from './i18n.js';
import { h, s, link, get, post, here, href, pl, cell, picture, banner, head, starsOf, kindOf } from './ui.js';
import { gradeOf } from './scale.js';
import { shelves, shelfName } from './shelves.js';
import { maps, lookAt, standing, spots } from './journey.js';
import { practice } from './library.js';
import { heroPic, petPic } from './game.js';

const KEY = 'klitynka-map';
const local = () => { try { return JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { return {}; } };
const keep = (v) => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* сховище вимкнено */ } };
/** Зірки за вправи: {номер: 1–3}. У спільного пристрою кабінети не змішуються, тож для учня беремо лише збережене в кабінеті. */
const starsNow = async (user) => (user?.role === 'student' ? get('/my/steps') : local().got ?? {});
async function save(user, id, n) {
  if (user?.role === 'student') { await post('/my/steps', { id, stars: n }); return; }
  const v = local(), got = v.got ?? {}; keep({ ...v, got: { ...got, [id]: Math.max(got[id] ?? 0, n) } });
}
/** На мапі «Зимові свята» не повторюємо «Зимові свята:» на кожному острові. */
const bare = (t, shelf) => { const s = t.startsWith(`${shelf}: `) ? t.slice(shelf.length + 2) : t; return s[0].toUpperCase() + s.slice(1); };
const path = (x, k) => `/adventure/${x.slug}?m=${k + 1}`;
/** Добірка за адресою: спершу мовою сайту, потім іншими. */
async function find(slug) { for (const l of [lang(), ...Object.keys(LANGS).filter((x) => x !== lang())]) { const x = shelves(await get(`/library?lang=${l}`), l).find((y) => y.slug === slug); if (x) return x; } return null; }
const count = (st, m) => $`${st.done} з ${m.stops.length} островів`;
const bossPic = (bg, cls = '') => h('img', { src: `/game/boss-${bg}.webp`, alt: '', class: cls, loading: 'lazy' });

/** Картка «Мапа пригод» для головної учня й тренування: веде туди, де дитина зупинилася. */
export async function mapCard(user) {
  const at = local().last, x = at && await find(at.slug), all = x ? maps(x) : [], m = all[at?.k];
  if (!m) return h('a', { class: 'mapcard', href: href('/adventure') }, cell('meadow', null), h('div', null, h('b', null, $('Мапа пригод')), h('span', null, $('Острови із завданнями, а наприкінці бос. Обери свою мапу.'))), h('i', { class: 'go', 'aria-hidden': 'true' }));
  const st = standing(m, await starsNow(user)), next = m.stops[Math.min(st.now, m.stops.length - 1)];
  return h('a', { class: 'mapcard', href: href(path(x, at.k)) }, cell(next.look?.bg ?? 'meadow', null), h('div', null, h('b', null, $`Мапа пригод: ${shelfName(x)}`), h('span', null, st.now < m.stops.length ? next.boss ? $('Лишився тільки бос. Готуйся!') : $`Далі: «${next.title}». Пройдено ${count(st, m)}` : $('Цю мапу пройдено. Обирай наступну!'))), h('i', { class: 'go', 'aria-hidden': 'true' }));
}

/** Усі мапи: за класом, предметом і для дошкільнят. */
export async function adventures(user) {
  const l = lang(), got = await starsNow(user), list = shelves(await get(`/library?lang=${l}`), l).map((x) => [x, maps(x)]).filter(([, m]) => m.length);
  const card = ([x, ms]) => { const n = ms.reduce((k, m) => k + m.stops.length, 0), done = ms.reduce((k, m) => k + standing(m, got).done, 0), cur = Math.max(0, ms.findIndex((m) => standing(m, got).now < m.stops.length)), boss = ms[cur].stops.at(-1);
    return h('li', null, h('a', { class: 'mapone', href: href(path(x, cur)) }, h('span', { class: 'mapone-pic' }, cell(lookAt(boss).bg, null), bossPic(lookAt(boss).bg)), h('b', null, shelfName(x)), h('span', { class: 'small' }, done ? $`${done} з ${n} островів` : ms.length > 1 ? `${pl(ms.length, $('мапа'), $('мапи'), $('мап'))}, ${pl(n, $('острів'), $('острови'), $('островів'))}` : pl(n, $('острів'), $('острови'), $('островів'))), h('i', { class: 'mapbar', style: `--p:${Math.round((done / n) * 100)}%`, 'aria-hidden': 'true' }))); };
  const part = (t, kinds) => { const k = list.filter(([x]) => kinds.includes(x.kind)); return k.length > 0 && [h('h2', { class: 'part' }, t), h('ul', { class: 'maplist' }, k.map(card))]; };
  return h('div', { class: 'page' }, link($('До вправ'), '/training', 'back'), banner($('Мапа пригод'), $('Проходь острів за островом, збирай зірки й подружися з босом. Можна зупинитися будь-коли й повернутися завтра.')),
    part($('Для найменших і на свята'), ['kid', 'season']), part($('За класами'), ['grade', 'exam']), part($('За предметами'), ['subject']));
}

export async function adventure([slug, id], user) {
  const x = await find(slug), all = x ? maps(x) : []; if (!all.length) return null;
  if (id) return island(x, all, Number(id), user);
  const got = await starsNow(user), asked = Number(new URLSearchParams(here().split('?')[1]).get('m')) - 1, k = all[asked] ? asked : Math.max(0, all.findIndex((m) => standing(m, got).now < m.stops.length)), m = all[k], st = standing(m, got), at = spots(m.stops.length);
  keep({ ...local(), last: { slug, k } });
  const hero = user?.hero ?? { kind: 'fox', wear: [] }, where = Math.min(st.now, m.stops.length - 1);
  const line = (cls, w, a) => s('svg', { class: cls, viewBox: `0 0 100 ${w}`, preserveAspectRatio: 'none', 'aria-hidden': 'true' }, ['way', 'been'].map((c) => { const pts = a.slice(0, c === 'way' ? a.length : st.now + 1); return pts.length > 1 && s('path', { class: c, d: pts.map(([px, py], i) => { if (!i) return `M${px} ${py}`; const [qx, qy] = pts[i - 1]; return cls === 'wide' ? `C${(qx + px) / 2} ${qy} ${(qx + px) / 2} ${py} ${px} ${py}` : `C${qx} ${(qy + py) / 2} ${px} ${(qy + py) / 2} ${px} ${py}`; }).join('') }); }));
  const stop = (a, i) => {
    const n = got[a.id] ?? 0, open = i <= st.now || n > 0, bg = lookAt(a).bg ?? 'meadow', short = x.kind === 'grade' ? a.title.replace(/,? \d+(?:[–-]\d+)? клас$/, '') : bare(a.title, shelfName(x)), name = a.boss ? $`Бос: ${short}` : short;
    const inside = [h('span', { class: 'isle' }, cell(bg, a.boss ? null : a.pic ?? kindOf(a.type)[2]), a.boss && bossPic(bg, 'isle-boss'), !open && h('i', { class: 'lock', 'aria-hidden': 'true' }), i === where && h('span', { class: 'isle-hero' }, petPic(hero), heroPic(hero))), h('b', null, name),
      n > 0 ? h('span', { class: 'stars', role: 'img', 'aria-label': pl(n, $('зірка'), $('зірки'), $('зірок')) }, [1, 2, 3].map((q) => picture('⭐', q > n ? 'off' : '', ''))) : open && h('span', { class: 'isle-go' }, a.boss ? $('До боса') : i ? $('Далі') : $('Почати'))];
    return h('li', { class: `${n ? 'done' : i === st.now ? 'now' : 'shut'} ${a.boss ? 'boss' : ''}`, style: `--x:${at[i].x.toFixed(1)}%;--y:${at[i].y}%;--mx:${at[i].mx}%;--my:${at[i].my.toFixed(1)}%` }, open ? h('a', { href: href(`/adventure/${slug}/${a.id}`) }, inside) : h('div', { title: $('Спершу пройди попередній острів') }, inside, h('span', { class: 'sr' }, $('Ще закрито: спершу пройди попередній острів'))));
  };
  const next = k + 1 < all.length ? link($('Наступна мапа'), path(x, k + 1), 'btn main big') : link($('Обрати іншу мапу'), '/adventure', 'btn main big');
  return h('div', { class: 'page wide' }, link($('Усі мапи'), '/adventure', 'back'), head($`Мапа пригод: ${shelfName(x)}`, `${count(st, m)}, ${pl(st.stars, $('зірка'), $('зірки'), $('зірок'))}`),
    all.length > 1 && h('nav', { class: 'chipset', 'aria-label': $('Мапи цієї теми') }, all.map((q, i) => h('a', { class: 'chip', href: href(path(x, i)), 'aria-current': i === k ? 'page' : null }, $`Мапа ${i + 1}`, standing(q, got).now === q.stops.length && ' ✓'))),
    st.now === m.stops.length && h('div', { class: 'done-all' }, picture('🎈', '', ''), h('p', null, h('b', null, $('Мапу пройдено!')), st.stars < m.stops.length * 3 ? $(' Повернися на острів, де ще не всі три зірки, або йди далі.') : $(' І на кожному острові три зірки. Неймовірно!')), next),
    h('section', { class: 'map', style: `--n:${m.stops.length}`, 'aria-label': $('Мапа') }, line('wide', 100, at.map((p) => [p.x, p.y])), line('tall', 100, at.map((p) => [p.mx, p.my])), h('ol', null, m.stops.map(stop))));
}

/** Вправа з мапи. Острів зараховано, щойно дитина дійшла до кінця: помилки не зупиняють, а лише зменшують зірки. */
async function island(x, all, id, user) {
  const k = all.findIndex((m) => m.stops.some((a) => a.id === id)); if (k < 0) return null;
  const m = all[k], i = m.stops.findIndex((a) => a.id === id), a = m.stops[i], back = path(x, k);
  const got = await starsNow(user); if (i > standing(m, got).now && !got[id]) return h('div', { class: 'page' }, link($('До мапи'), back, 'back'), head(a.title, $('Цей острів ще закрито. Спершу пройди попередній.')), link($('До мапи'), back, 'btn main big'));
  const { stage } = await practice(`/library/${id}`, { look: lookAt(a), done: (score, max) => save(user, id, starsOf(gradeOf(score, max))) }, link(a.boss ? $('До мапи') : $('Далі мапою'), back, 'btn main'));
  return h('div', { class: 'page slim' }, link($('До мапи'), back, 'back'), head(a.boss ? $`Бос: ${a.title}` : a.title), stage);
}
