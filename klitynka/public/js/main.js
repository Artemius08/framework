import { $, lang, setLang, LANGS } from './i18n.js';
import { setScale } from './scale.js';
import { picsSpeak } from './pics.js';
import { h, s, link, btn, get, post, leaving, unsaved, go, here, wanted, href, empty, vacant, refresh, picture, runLeave, cell, toast, untoast, sweep, pl, lazy } from './ui.js';
import { hush } from './voice.js';
import { stopMusic } from './audio.js';
import * as pub from './public.js';
import * as S from './student.js';
import * as L from './library.js';
import * as A from './adventure.js';
import { leaveZen, airOf } from './stage.js';
import { skyOf, seasonOf } from './season.js';
import { heroPage, coins } from './hero.js';
import { heroPic, setMine } from './game.js';
import { sharedLibrary, sharedItem } from './shared.js';
import { mistakes } from './mistakes.js';
import { warmup } from './warmup.js';
import { account, forgot, reset } from './account.js';
import { startOffline, flush, forget, ownQueue } from './offline.js';
import './install.js';
import './read.js';
import { oops } from './oops.js';

/** Частини сайту, потрібні не всім: завантажуємо, коли їх відкривають. Учень не чекає на код учителя. */
const later = (load) => { const part = lazy(load); return new Proxy({}, { get: (_, name) => async (...a) => (await part())[name](...a) }); };
const G = later(() => import('./live.js')), H = later(() => import('./share.js')), board = later(() => import('./teams.js'));
const T = later(() => import('./teacher.js')), bin = later(() => import('./trash.js')), tpl = later(() => import('./templates.js')), home = later(() => import('./home.js')), lesson = later(() => import('./lesson.js')), kit = later(() => import('./kit.js')), print = later(() => import('./print.js')), parents = later(() => import('./parents.js')), cards = later(() => import('./classlist.js')), own = later(() => import('./site.js')), dip = later(() => import('./diploma.js')), info = later(() => import('./info.js'));

const sky = document.getElementById('sky'), main = document.getElementById('main'), top = document.getElementById('top');
// Колись адреси починалися з «#». Старі посилання й надруковані коди мають працювати далі.
const tidy = () => { if (location.hash.startsWith('#/') && !href(here()).startsWith('/#')) history.replaceState(null, '', here()); };
tidy();
// Вправу вставлено на чужий сайт: меню там зайве.
document.body.classList.toggle('embed', window.parent !== window);
let user = null, turn = 0, shown = here();
/** Мову зберігає кабінет: на будь-якому пристрої людина бачить свою. */
const setUser = (u) => { if (u?.id !== user?.id && user) { forget(); untoast(); } user = u; ownQueue(u?.id); setMine(u?.hero ?? null); if (u) setLang(u.lang); };

const about = document.querySelector('meta[name=description]');
/** Заголовок і опис, які сервер склав саме для цієї адреси. Пошуковики виконують скрипти, тож загальні слова не мають їх замінити. */
const served = (() => {
  const own = document.querySelector('link[rel=canonical]'), both = document.querySelector('link[hreflang]'), locale = document.querySelector('meta[property="og:locale"]')?.content ?? '';
  return own && new URL(own.href).pathname === location.pathname && (!both || locale.startsWith(lang())) ? { path: location.pathname, title: document.title, about: about.content } : null;
})();
// Відкриті всім: вправа за посиланням і гра з класом. Гість не повинен мати облікового запису.
const OPEN = [['/s/([A-Za-z2-9]{8})', ([c]) => H.open(c.toUpperCase())], ['/c/([A-Za-z2-9]{8})', ([c]) => kit.kitPage(c.toUpperCase())], ['/r/([a-f0-9]{32})', ([k], _, alive) => H.run(k, alive)], ['/g(?:/(\\d{6}))?', ([c]) => G.join(c)], ['/gp/([a-f0-9]{32})', ([k]) => G.pad(k)], ['/p/([a-f0-9]{32})', ([k]) => parents.parentPage(k)], ['/pricing', () => info.pricing(user)], ['/help', () => info.help(user)], ['/privacy', () => info.privacy(user)], ['/terms', () => info.terms(user)], ['/training(?:/([a-z\\d-]{2,60}))?', (m) => L.training(m, null, null, user)], ['/adventure', () => A.adventures(user)], ['/adventure/([a-z\\d-]{2,60})(?:/(\\d+))?', (m) => A.adventure(m, user)], ['/tools(?:/(groups|timer|dice))?', ([k]) => lesson.tools(user, k)], ['/reset', (_, q) => reset(q)], ['/try/(\\d+)', ([id]) => L.tryItem(id, user)], ['/try/(\\d+)/print', ([id]) => print.sheetPage(id, true, true)], ['/worksheets', () => print.kidBook()]];
/** Картку відкрили там, де вже хтось увійшов: на спільному планшеті це звична річ. */
const already = () => h('div', { class: 'page' }, empty($`Зараз відкрито кабінет: ${user.name}`, $('Щоб увійти за своєю карткою, спершу вийдіть із цього кабінету.'), h('div', { class: 'row' }, btn($('Вийти й увійти за карткою'), async () => { await flush(); await post('/logout'); setUser(null); refresh(); }, 'main'), link($('Залишитися'), '/', 'btn'))));
const ROUTES = {
  teacher: [['/', (_, q) => T.overview(q, user)], ['/account', () => account(setUser)], ['/site', own.site], ['/activities', T.activities], ['/activities/new', (_, q) => T.editor(null, user, q)], ['/templates', () => tpl.templates()], ['/trash', () => bin.trash()], ['/activities/(\\d+)/edit', ([id]) => T.editor(id, user)],
    ['/activities/(\\d+)/preview', ([id]) => T.preview(id)], ['/activities/(\\d+)/print', ([id]) => print.sheetPage(id)], ['/library/(\\d+)/print', ([id]) => print.sheetPage(id, true)], ['/folders/(\\d+)/print', ([id]) => print.bookPage(id)], ['/activities/(\\d+)/runs', ([id]) => H.runs(id)], ['/folders/(\\d+)/runs', ([id]) => kit.kitRuns(id)], ['/activities/(\\d+)/teams', ([id]) => board.teams(`/activities/${id}`, `/activities/${id}/preview`)], ['/library/(\\d+)/teams', ([id]) => board.teams(`/library/${id}`, `/library/${id}`)], ['/students/(\\d+)/month', ([id]) => parents.month(id)], ['/classes/(\\d+)/reports', ([id]) => parents.classReports(id)], ['/live/(\\d{6})', ([c]) => G.host(c)], ['/assignments', T.assignments], ['/assignments/(\\d+)', ([id]) => T.assignmentPage(id)], ['/(assignments|classes)/(\\d+)/diplomas', ([from, id]) => dip.diplomaPage(from, id, user)],
    ['/library', L.library], ['/library/(\\d+)', ([id]) => L.libraryItem(id)], ['/library/shared', sharedLibrary], ['/library/shared/(\\d+)', ([id]) => sharedItem(id)],
    ['/classes', T.classes], ['/classes/(\\d+)', ([id]) => T.classPage(id)], ['/classes/(\\d+)/cards', ([id]) => cards.cardsPage(id)], ['/login', () => already()], ['/students/(\\d+)', ([id]) => T.studentPage(id)]],
  student: [['/', () => S.tasks(user)], ['/account', () => account(setUser)], ['/repeat/(\\d+)', ([id]) => L.repeat(id)], ['/play/(\\d+)', ([id], _, alive) => S.play(id, alive)], ['/progress', S.progress], ['/mistakes', mistakes], ['/warmup', warmup], ['/login', () => already()], ['/hero', () => heroPage(user, () => header('/hero'))]],
  guest: [['/', home.landing], ['/login', (_, q) => pub.login(setUser, q)], ['/forgot', forgot], ['/register/(teacher|student)', ([r], q) => pub.register(setUser, r, q)]],
};
const NAV = {
  teacher: [['/', $('Огляд'), '📊'], ['/library', $('Готові вправи'), '📚', $('Готові')], ['/templates', $('Шаблони'), '🧩'], ['/activities', $('Мої вправи'), '🎨', $('Мої')], ['/assignments', $('Задані завдання'), '📝', $('Задані')], ['/classes', $('Класи й учні'), '🎓', $('Класи')]],
  student: [['/', $('Завдання'), '📝'], ['/training', $('Тренування'), '🎲'], ['/g', $('Гра'), '🎮'], ['/progress', $('Прогрес'), '⭐'], ['/hero', $('Мій герой'), '🎁', $('Герой')]], guest: [['/training', $('Вправи'), '🎲'], ['/tools', $('Для уроку'), '⏰'], ['/g', $('Гра з класом'), '🎮']],
};

const tune = () => s('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, s('path', { d: 'M4 7h9m5 0h2M4 17h2m5 0h9' }), s('circle', { cx: 15.5, cy: 7, r: 2.5 }), s('circle', { cx: 8.5, cy: 17, r: 2.5 }));
const otherLang = () => { const to = lang() === 'uk' ? 'en' : 'uk'; return h('button', { type: 'button', class: 'btn quiet lang', lang: to, 'aria-label': `${to === 'en' ? 'EN' : 'УКР'}, ${LANGS[to]}`, onclick: () => { if (leaving()) setLang(to); } }, to === 'en' ? 'EN' : 'УКР'); };
function header(path) {
  const role = user?.role ?? 'guest', nav = user?.owner ? [...NAV.teacher, ['/site', $('Сайт'), '🏠']] : NAV[role];
  const at = (p) => (p === '/' ? path === '/' || /^\/(play|repeat|mistakes|warmup)/.test(path) : p === '/training' ? /^\/(training|try|adventure)/.test(path) : p === '/activities' ? /^\/(activities|folders)/.test(path) : path.startsWith(p));
  for (const r of ['teacher', 'student', 'guest']) document.body.classList.toggle(r, r === role);
  top.replaceChildren(h('div', { class: 'bar' },
    h('a', { class: 'logo', href: '/' }, h('img', { src: '/icon.svg', alt: '' }), $('Клітинка')),
    h('nav', { 'aria-label': $('Розділи') }, nav.map(([p, t, icon, short]) => h('a', { href: p, 'aria-current': at(p) ? 'page' : null, 'aria-label': short && t }, picture(icon, '', ''), short ? [h('span', { class: 'full' }, t), h('span', { class: 'short' }, short)] : t))),
    h('div', { class: 'who' }, user ? [role === 'teacher' && h('a', { class: 'me-help', href: '/tools', 'aria-current': path.startsWith('/tools') ? 'page' : null }, $('Для уроку')), role === 'teacher' && h('a', { class: 'me-help', href: '/help', 'aria-current': path === '/help' ? 'page' : null }, $('Довідка')), user.hero ? h('a', { class: 'me', href: '/hero', 'aria-label': `${$`${user.name}. Мій герой`}, ${pl(user.coins, $('монета'), $('монети'), $('монет'))}` }, heroPic(user.hero), coins(user.coins)) : null, h('a', { class: 'me-set', href: '/account', 'aria-label': $`Налаштування: ${user.name}`, title: $('Налаштування'), 'aria-current': path === '/account' ? 'page' : null }, tune(), !user.hero && h('span', { class: 'small' }, user.name)), btn($('Вийти'), async () => { if (!leaving()) return; await flush(); await post('/logout'); setUser(null); go('/'); }, 'quiet')].filter(Boolean) : [otherLang(), link($('Увійти'), '/login', 'btn')])));
}

// Натиснули на клітинку – її світ розростається до цілої вправи.
let picked = null;
document.addEventListener('click', (e) => { const c = e.target.closest?.('.nb, .trail li'); picked = c && e.target.closest('a,button') ? c.querySelector('.cover, .stop') : null; }, true);
async function dive(view) {
  const from = picked, to = view.querySelector('.stage'); picked = null;
  if (!from?.isConnected || !to || !document.startViewTransition || matchMedia('(prefers-reduced-motion:reduce)').matches) { main.replaceChildren(view); return; }
  const b = from.getBoundingClientRect();
  if (b.bottom < 0 || b.top > innerHeight) { main.replaceChildren(view); return; }
  from.style.viewTransitionName = 'world';
  const t = document.startViewTransition(() => { from.style.viewTransitionName = ''; main.replaceChildren(view); window.scrollTo(0, 0); to.style.viewTransitionName = 'world'; });
  t.finished.catch(() => {}).then(() => { to.style.viewTransitionName = ''; });
  await t.updateCallbackDone.catch(() => {});
}

async function render() {
  const my = ++turn, alive = () => my === turn;
  shown = here();
  const [path, query] = shown.split('?');
  header(path);
  hush(); stopMusic(); runLeave(); picsSpeak(null);
  setScale(user?.scale ?? (lang() === 'uk' ? '12' : '100'));
  document.querySelectorAll('dialog').forEach((d) => d.close());
  // Швидкий перехід минає без знаків, а повільний показує смужку вгорі: людина знає, що сторінка вже відкривається.
  const signs = [setTimeout(() => { if (alive()) { main.setAttribute('aria-busy', 'true'); document.body.classList.add('wait'); } }, 260), setTimeout(() => alive() && toast($('Інтернет повільний, сторінка ще відкривається…')), 9000)];
  const ready = () => { signs.forEach(clearTimeout); if (alive()) { main.removeAttribute('aria-busy'); document.body.classList.remove('wait'); } };
  let view;
  try {
    let hit;
    for (const [p, fn] of [...OPEN, ...ROUTES[user?.role ?? 'guest']]) { const m = new RegExp(`^${p}$`).exec(path); if (m) hit = () => fn(m.slice(1), new URLSearchParams(query), alive); }
    // Посилання, скопійоване вчителем зі свого кабінету: готова вправа відкривається всім, а учень потрапляє до своїх завдань.
    const shared = user?.role !== 'teacher' && /^\/library\/(\d+)$/.exec(path);
    if (shared || (!hit && user?.role === 'student' && ROUTES.teacher.some(([p]) => new RegExp(`^${p}$`).test(path)))) { ready(); history.replaceState(null, '', href(shared ? `/try/${shared[1]}` : '/')); if (!shared) toast($('Це сторінка вчителя. Твої завдання тут')); render(); return; }
    // Сторінка кабінету: спершу вхід, а потім саме те, що людина хотіла відкрити.
    if (!hit && !user && [...ROUTES.teacher, ...ROUTES.student].some(([p]) => new RegExp(`^${p}$`).test(path))) { ready(); wanted.page = shown; go('/login'); return; }
    view = (hit && await hit()) || h('div', { class: 'page lost' }, cell('zoshyt', '🔍'), h('h1', null, $('Такої сторінки немає')), h('p', { class: 'soft' }, $('Перевірте адресу або поверніться на головну.')), h('div', { class: 'row' }, link($('На головну'), '/', 'btn main'), link($('Готові вправи'), user?.role === 'teacher' ? '/library' : '/training', 'btn')));
  } catch (e) {
    if (e.status === 401 && user) { ready(); setUser(null); wanted.page = shown; go('/login'); return; }
    view = h('div', { class: 'page' }, vacant('sea', '⚓', $('Не вдалося відкрити сторінку'), e.message, btn($('Спробувати ще раз'), refresh, 'main')));
    // Інтернет повернувся: сторінка відкривається сама, якщо її досі чекають.
    const failed = view; if (!navigator.onLine) addEventListener('online', () => setTimeout(() => failed.isConnected && refresh(), 300), { once: true });
    if (!e.status && e.status !== 0) { console.error(e); oops(e); }
  }
  ready();
  if (!alive()) return;
  await dive(view); sweep();
  if (!view.querySelector('.stage')) leaveZen();
  // Світ за сторінками учня й добіркою вправ. Під час вправи його немає: там своя сцена.
  const world = (user?.role === 'student' || /^\/(training|adventure)/.test(path)) && user?.role !== 'teacher' && !view.querySelector('.stage,.gate') && !view.matches('.live-pad');
  document.body.classList.toggle('world', world);
  if (!world) { sky.replaceChildren(); sky.removeAttribute('style'); } else if (!sky.style.backgroundImage) {
    const bg = skyOf(), air = { yule: 'winter', meadow: seasonOf() === 'spring' ? 'spring' : 'meadow' }[bg] ?? bg;
    sky.style.backgroundImage = `url(/bg/${bg}.webp)`; document.body.dataset.sky = bg; sky.append(airOf(air) ?? '');
  }
  document.body.classList.toggle('bare', view.matches('.live-host,.live-pad'));
  const title = view.querySelector('h1')?.textContent.replaceAll('\u2060', '');
  const ours = served?.path === path;
  document.title = ours ? served.title : title && path !== '/' ? $`${title} – Клітинка` : $('Клітинка: інтерактивні завдання для уроків');
  about.content = ours ? served.about : $('Учитель створює вправи й задає їх класу, учні проходять, оцінки та аналіз з’являються одразу.');
  window.scrollTo(0, 0);
  main.focus({ preventScroll: true });
}
window.addEventListener('klitynka-page', render);
// Кнопки «Назад» і «Вперед», а також адреса, змінена вручну.
window.addEventListener('popstate', () => {
  tidy();
  if (here() === shown) return;
  if (!leaving()) { history.pushState(null, '', href(shown)); return; }
  render();
});
// Посилання сайту відкриваємо без перезавантаження. Нова вкладка, завантаження файлу й чужі адреси лишаються браузеру.
document.addEventListener('click', (e) => {
  const a = e.target.closest?.('a[href]');
  if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target || a.hasAttribute('download') || a.origin !== location.origin) return;
  if (a.matches('.skip')) { e.preventDefault(); main.focus(); return; }
  if (/^\/api\/|\.\w+$/.test(a.pathname)) return;
  e.preventDefault(); go(a.hash.startsWith('#/') ? a.hash.slice(1) : a.pathname + a.search);
});
// Дитина тримає планшет, і великий палець лежить на екрані, або двоє торкаються дошки водночас. Браузер тоді не надсилає click, і кнопки наче не працюють: натискаємо їх самі.
const touches = new Map();
document.addEventListener('pointerdown', (e) => {
  if (e.pointerType !== 'touch') return;
  if (e.isPrimary) touches.clear();
  // defaultPrevented: рухлива гра вже обробила цей дотик сама.
  touches.set(e.pointerId, { b: !e.defaultPrevented && e.target.closest?.('button,a[href],summary,[role=button]'), x: e.clientX, y: e.clientY, t: e.timeStamp });
  if (touches.size > 1) for (const at of touches.values()) at.many = true;
});
document.addEventListener('pointercancel', (e) => { touches.delete(e.pointerId); });
document.addEventListener('pointerup', (e) => {
  const at = touches.get(e.pointerId); touches.delete(e.pointerId);
  if (!at?.b || !at.many || Math.hypot(e.clientX - at.x, e.clientY - at.y) > 12 || e.timeStamp - at.t > 700) return;
  let real = false; const seen = () => { real = true; };
  at.b.addEventListener('click', seen, { capture: true, once: true });
  setTimeout(() => { at.b.removeEventListener('click', seen, true); /* у малюнків SVG методу click немає, вони слухають дотик самі */ if (!real && at.b.isConnected) at.b.click?.(); }, 80);
});
window.addEventListener('beforeunload', (e) => { if (unsaved()) e.preventDefault(); });
document.querySelector('.skip').textContent = $('До вмісту');
startOffline(refresh);
// Картинка не завантажилася через поганий зв’язок: просимо її ще двічі, а не лишаємо порожню рамку.
document.addEventListener('error', (e) => {
  const i = e.target, n = Number(i?.dataset?.again ?? 0); if (i?.tagName !== 'IMG' || n > 1 || !/^https?:/.test(i.src)) return;
  i.dataset.again = n + 1; setTimeout(() => { if (!i.isConnected) return; const u = new URL(i.src); u.searchParams.set('again', n + 1); i.src = u.href; }, 800 * (n + 1));
}, true);
get('/me').then(setUser).catch(() => {}).then(() => flush()).catch(() => {}).finally(render);
/** Вхід скінчився посеред роботи або в сусідній вкладці відкрили інший кабінет. */
let asking = false;
window.addEventListener('klitynka-out', async () => {
  const was = user; if (!was || asking) return;
  asking = true;
  try {
    const me = await get('/me'); if (user !== was || me?.id === was.id) return;
    if (!me) { pub.again(was, setUser); return; }
    setUser(me); go('/'); toast($`Тепер відкрито кабінет: ${me.name}`);
  } catch { /* зв’язку немає: спитаємо наступного разу */ } finally { asking = false; }
});
/** Після здачі роботи монет стає більше: оновлюємо гаманець у шапці. */
window.addEventListener('klitynka-coins', async () => { setUser(await get('/me')); header(here().split('?')[0]); });
