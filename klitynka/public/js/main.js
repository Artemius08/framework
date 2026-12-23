import { h, link, btn, get, post, leaving, unsaved, go, empty, refresh, hush, picture } from './ui.js';
import { stopMusic } from './audio.js';
import * as pub from './public.js';
import * as T from './teacher.js';
import * as S from './student.js';
import * as L from './library.js';

const main = document.getElementById('main'), top = document.getElementById('top');
let user = null, turn = 0, shown = location.hash;
const setUser = (u) => { user = u; };

const ROUTES = {
  teacher: [['/', (_, q) => T.overview(q, user)], ['/activities', T.activities], ['/activities/new', () => T.editor(null)], ['/activities/(\\d+)/edit', ([id]) => T.editor(id)],
    ['/activities/(\\d+)/preview', ([id]) => T.preview(id)], ['/assignments', T.assignments], ['/assignments/(\\d+)', ([id]) => T.assignmentPage(id)],
    ['/library', L.library], ['/library/(\\d+)', ([id]) => L.libraryItem(id)],
    ['/classes', T.classes], ['/classes/(\\d+)', ([id]) => T.classPage(id)], ['/students/(\\d+)', ([id]) => T.studentPage(id)]],
  student: [['/', () => S.tasks(user)], ['/training', L.training], ['/try/(\\d+)', ([id]) => L.tryItem(id)], ['/play/(\\d+)', ([id], _, alive) => S.play(id, alive)], ['/progress', S.progress]],
  guest: [['/', pub.landing], ['/training', L.training], ['/try/(\\d+)', ([id]) => L.tryItem(id)], ['/login', () => pub.login(setUser)], ['/register/(teacher|student)', ([r]) => pub.register(setUser, r)]],
};
const NAV = {
  teacher: [['/', 'Огляд', '📊'], ['/activities', 'Вправи', '🎨'], ['/assignments', 'Завдання', '📝'], ['/classes', 'Класи', '👥']],
  student: [['/', 'Завдання', '📝'], ['/training', 'Тренування', '🎲'], ['/progress', 'Прогрес', '⭐']], guest: [['/training', 'Вправи', '🎲']],
};

function header(path) {
  const role = user?.role ?? 'guest';
  const at = (p) => (p === '/' ? path === '/' || path.startsWith('/play') : p === '/training' ? /^\/(training|try)/.test(path) : path.startsWith(p) || (p === '/activities' && path.startsWith('/library')));
  document.body.className = role;
  top.replaceChildren(h('div', { class: 'bar' },
    h('a', { class: 'logo', href: '#/' }, h('img', { src: '/icon.svg', alt: '' }), 'Клітинка'),
    h('nav', { 'aria-label': 'Розділи' }, NAV[role].map(([p, t, icon]) => h('a', { href: `#${p}`, 'aria-current': at(p) ? 'page' : null }, picture(icon, '', ''), t))),
    h('div', { class: 'who' }, user ? [h('span', { class: 'small' }, user.name), btn('Вийти', async () => { if (!leaving()) return; await post('/logout'); user = null; go('/'); }, 'quiet')] : link('Увійти', '/login', 'btn'))));
}

async function render() {
  const my = ++turn, alive = () => my === turn;
  const [path, query] = (location.hash.slice(1) || '/').split('?');
  shown = location.hash;
  header(path);
  hush(); stopMusic();
  document.querySelectorAll('dialog').forEach((d) => d.close());
  let view;
  try {
    let hit;
    for (const [p, fn] of ROUTES[user?.role ?? 'guest']) { const m = new RegExp(`^${p}$`).exec(path); if (m) hit = () => fn(m.slice(1), new URLSearchParams(query), alive); }
    if (!hit && !user) { go('/login'); return; }
    view = hit ? await hit() : h('div', { class: 'page' }, empty('Такої сторінки немає', 'Перевірте адресу або поверніться на головну.', link('На головну', '/', 'btn main')));
  } catch (e) {
    if (e.status === 401 && user) { user = null; go('/login'); return; }
    view = h('div', { class: 'page' }, empty('Не вдалося відкрити сторінку', e.message, btn('Спробувати ще раз', refresh, 'main')));
    if (!e.status && e.status !== 0) console.error(e);
  }
  if (!alive()) return;
  main.replaceChildren(view);
  const title = view.querySelector('h1')?.textContent;
  document.title = user && title ? `${title} – Клітинка` : 'Клітинка: інтерактивні завдання для уроків';
  window.scrollTo(0, 0);
  main.focus({ preventScroll: true });
}
let restoring = false;
window.addEventListener('hashchange', () => {
  if (restoring) { restoring = false; return; }
  if (!leaving()) { restoring = true; location.hash = shown; return; }
  render();
});
window.addEventListener('beforeunload', (e) => { if (unsaved()) e.preventDefault(); });
get('/me').then(setUser).catch(() => {}).finally(render);
