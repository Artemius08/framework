import { h, link, api, get, post, field, go, TYPES, picture, notebook } from './ui.js';
import { player, resultView } from './player.js';

const DEMO = {
  type: 'match', items: ['Іменник', 'Дієслово', 'Прикметник', 'Прислівник'].map((prompt, i) => ({ i, prompt })),
  pool: ['біжить', 'швидко', 'річка', 'зелений'],
};
const KEY = ['річка', 'біжить', 'зелений', 'швидко'];

export async function landing() {
  const kids = (await get('/library').catch(() => [])).filter((a) => a.kid);
  const stage = h('div');
  const play = () => stage.replaceChildren(player(DEMO, {
    check: async (i, a) => ({ correct: KEY[i] === a, answer: KEY[i] }),
    finish: (res) => {
      const score = [...res.values()].filter((r) => r.correct).length;
      stage.replaceChildren(resultView({ grade: Math.max(1, score * 3), score, max: 4 },
        h('button', { class: 'btn', onclick: play }, 'Пройти ще раз'), link('Створити свою вправу', '/register/teacher', 'btn main')));
    },
  }));
  play();
  return h('div', null,
    h('section', { class: 'hero' },
      h('div', null,
        h('h1', null, 'Вправи, які клас проходить сам, а ви бачите результат'),
        h('p', { class: 'lead' }, 'Введіть слова чи запитання, задайте вправу класу й отримайте оцінки за 12-бальною шкалою разом із розбором помилок.'),
        h('div', { class: 'row' }, link('Я вчитель', '/register/teacher', 'btn main big'), link('Я учень', '/register/student', 'btn big'))),
      stage),
    kids.length > 0 && h('section', { class: 'kids' }, h('div', null,
      h('div', { class: 'kids-head' }, h('div', null, h('h2', null, 'Готуємося до школи'), h('p', null, 'Лічба, логіка, перші літери й увага. Читати не треба: завдання звучать уголос, а за відповіді дитина збирає зірочки.')), h('div', { class: 'parade', 'aria-hidden': 'true' }, ['🦊', '🐰', '🐻'].map((p) => picture(p, '', '')))),
      h('div', { class: 'shelf' }, kids.map((a) => notebook(a, { href: `/try/${a.id}` }))))),
    h('section', { class: 'kinds' }, h('div', null, h('h2', null, 'Для школи: сім видів вправ'),
      h('dl', null, Object.values(TYPES).map(([n, d, icon]) => h('div', null, picture(icon, '', ''), h('div', null, h('dt', null, n), h('dd', null, d))))))),
    h('section', { class: 'ai-band' }, h('div', null, picture('🪄', '', ''), h('div', null, h('h2', null, 'Вправа з однієї теми'), h('p', null, 'Напишіть тему, оберіть вік і кількість пунктів. ШІ складе чернетку, а ви перевірите її та задасте класу.')), link('Створити кабінет вчителя', '/register/teacher', 'btn'))),
    h('section', { class: 'sides' },
      h('div', null, h('h2', null, 'Кабінет вчителя'), h('ul', null, [
        'Готові вправи, власний редактор і чернетки від ШІ', 'Класи з кодом для приєднання', 'Термін здачі, кількість спроб і ліміт часу',
        'Журнал оцінок з експортом у CSV', 'Найважчі запитання та учні, яким потрібна увага'].map((t) => h('li', null, t))),
      link('Створити кабінет вчителя', '/register/teacher', 'btn main')),
      h('div', null, h('h2', null, 'Кабінет учня'), h('ul', null, [
        'Усі завдання з термінами в одному місці', 'Оцінка одразу після виконання', 'Графік власних результатів',
        'Помилки, які варто повторити', 'Реєстрація без електронної пошти'].map((t) => h('li', null, t))),
      link('Приєднатися до класу', '/register/student', 'btn main'))),
    h('footer', null, 'Картинки: Twemoji, ліцензія CC BY 4.0'));
}

function authForm(title, fields, submit, onsubmit, foot) {
  const err = h('p', { class: 'err', role: 'alert' });
  const b = h('button', { class: 'btn main big' }, submit);
  return h('div', { class: 'auth' }, h('div', { class: 'sheet' }, h('h1', null, title), h('form', {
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
