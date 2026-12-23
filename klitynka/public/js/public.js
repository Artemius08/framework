import { h, link, api, get, post, field, go, TYPES, KID_TYPES, picture } from './ui.js';
import { practice, kidShelf } from './library.js';
import { BGS } from './looks.js';

/** Три вправи, які можна пройти просто в шапці. */
const DEMOS = [['Дошкільнята', 'sort'], ['Лабіринт', 'maze'], ['Школа', 'quiz']];

export async function landing() {
  const all = await get('/library').catch(() => []);
  const spot = h('div', { class: 'demo' });
  const tabs = DEMOS.map(([name, type], i) => h('button', { type: 'button', class: 'chip', onclick: () => open(i) }, name));
  const open = async (i) => {
    tabs.forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
    const a = all.find((x) => x.type === DEMOS[i][1]);
    if (a) spot.replaceChildren((await practice(`/library/${a.id}`, { quiet: true, look: { bg: 'zoshyt', music: 'none', hero: a.look.hero, fx: 'confetti' } })).stage);
  };
  await open(0);
  const kinds = (set) => h('ul', { class: 'kindlist' }, Object.values(set).map(([n, d, icon, color]) => h('li', { style: `--cov:${color}` }, h('i', null, picture(icon, '', '')), h('div', null, h('b', null, n), h('span', null, d)))));
  return h('div', { class: 'landing' },
    h('section', { class: 'hero', style: 'background-image:url(/bg/hero.svg)' }, h('div', { class: 'in' },
      h('div', { class: 'say-it' },
        h('h1', null, 'Вправи, у які діти хочуть гратися ще раз'),
        h('p', { class: 'lead' }, 'Оберіть фон, музику й героя, додайте свої завдання та задайте їх класу. Результати й розбір помилок з’являться одразу.'),
        h('div', { class: 'row' }, link('Я вчитель', '/register/teacher', 'btn main big'), link('Я учень', '/register/student', 'btn big'))),
      all.length > 0 && h('div', null, h('div', { class: 'chipset', role: 'group', 'aria-label': 'Приклади вправ' }, tabs), spot))),
    all.length > 0 && h('section', { class: 'band kids' }, h('div', { class: 'in' },
      h('h2', null, 'Готуємося до школи'), h('p', { class: 'lead' }, 'Лічба, логіка, перші літери, увага й пам’ять. Читати не треба: завдання звучать уголос, а за відповіді дитина збирає зірочки. Грати можна без реєстрації.'),
      kidShelf(all.filter((a) => a.kid), (a) => ({ href: `/try/${a.id}` }), 8), h('p', { class: 'all' }, link(`Усі готові вправи (${all.length})`, '/training', 'btn big')))),
    h('section', { class: 'band make' }, h('div', { class: 'in' },
      h('div', null, h('h2', null, 'Одне завдання, дев’ять світів'), h('p', { class: 'lead' }, 'У конструкторі ви бачите вправу такою, якою її побачить дитина. Змініть фон, увімкніть мелодію, оберіть, хто йтиме до мети, і чим завершиться перемога.'), link('Відкрити конструктор', '/register/teacher', 'btn main big')),
      h('div', { class: 'worlds', 'aria-hidden': 'true' }, Object.keys(BGS).filter((b) => b !== 'zoshyt').slice(0, 6).map((b, i) => h('i', { style: `background-image:url(/bg/${b}.svg)` }, picture(['🐰', '🎒', '🦊', '🐙', '🚀', '🐧'][i], '', '')))))),
    h('section', { class: 'band' }, h('div', { class: 'in' }, h('h2', null, 'Двадцять видів вправ'), h('h3', null, 'Підготовка до школи'), kinds(KID_TYPES), h('h3', null, 'Для школи'), kinds(TYPES))),
    h('section', { class: 'band cabinets' }, h('div', { class: 'in' },
      h('div', { class: 'sheet' }, h('h2', null, 'Кабінет вчителя'), h('ul', null, ['Чернетка вправи від ШІ за однією темою', 'Класи з кодом для приєднання', 'Термін здачі, кількість спроб і ліміт часу', 'Журнал оцінок з експортом у CSV', 'Найважчі запитання та учні, яким потрібна увага'].map((x) => h('li', null, x))), link('Створити кабінет вчителя', '/register/teacher', 'btn main')),
      h('div', { class: 'sheet' }, h('h2', null, 'Кабінет учня'), h('ul', null, ['Усі завдання з термінами в одному місці', 'Оцінка або зірочки одразу після виконання', 'Наліпки за зібрані зірочки', 'Помилки, які варто повторити', 'Реєстрація без електронної пошти'].map((x) => h('li', null, x))), link('Приєднатися до класу', '/register/student', 'btn main')))),
    h('footer', null, 'Картинки: Twemoji, ліцензія CC BY 4.0'));
}

function authForm(title, fields, submit, onsubmit, foot) {
  const err = h('p', { class: 'err', role: 'alert' });
  const b = h('button', { class: 'btn main big' }, submit);
  return h('div', { class: 'auth', style: 'background-image:url(/bg/school.svg)' }, h('div', { class: 'sheet' }, h('h1', null, title), h('form', {
    class: 'stack', novalidate: true, onsubmit: async (e) => {
      e.preventDefault(); b.disabled = true; err.textContent = '';
      try { await onsubmit(Object.fromEntries(new FormData(e.target))); } catch (x) { err.textContent = x.message; } finally { b.disabled = false; }
    },
  }, fields, err, b, foot)));
}
export const login = (setUser) => authForm('Вхід', [
  field('Логін', h('input', { name: 'login', autocomplete: 'username', autocapitalize: 'none' })),
  field('Пароль', h('input', { name: 'password', type: 'password', autocomplete: 'current-password' })),
], 'Увійти', async (d) => { setUser(await post('/login', d)); go('/'); },
h('p', { class: 'small' }, 'Ще немає кабінету? ', link('Зареєструватися', '/register/student'), h('br'), h('span', { class: 'soft' }, 'Учень забув пароль? Новий може видати вчитель на сторінці класу.')));

export const register = (setUser, role) => authForm('Новий кабінет', [
  h('fieldset', { class: 'roles' }, h('legend', { class: 'sr' }, 'Роль'), [['teacher', 'Я вчитель'], ['student', 'Я учень']].map(([v, t]) =>
    h('label', null, h('input', { type: 'radio', name: 'role', value: v, checked: role === v }), t))),
  field('Прізвище та ім’я', h('input', { name: 'name', autocomplete: 'name', maxlength: 80 })),
  field('Логін', h('input', { name: 'login', autocomplete: 'username', autocapitalize: 'none', maxlength: 60 }), 'Латинські літери та цифри, наприклад olena.k'),
  field('Пароль', h('input', { name: 'password', type: 'password', autocomplete: 'new-password' }), 'Щонайменше 6 символів'),
], 'Створити кабінет', async (d) => { setUser(await api('POST', '/register', d)); go('/'); },
h('p', { class: 'small' }, 'Уже є кабінет? ', link('Увійти', '/login')));
