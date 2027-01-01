// Вхід і реєстрація.
import { $ } from './i18n.js';
import { h, link, api, post, field, goHome, lazy } from './ui.js';
import { slugOf } from './shelves.js';
import { authForm } from './account.js';

const start = lazy(() => import('./start.js')), give = async (id) => (await start()).give(id);

/** Картка учня відкриває вхід уже заповненим. Пароль одразу прибираємо з адреси, щоб він не лишився в історії. */
export const login = (setUser, q) => { const l = q?.get('l') ?? '', p = q?.get('p') ?? ''; if (p) history.replaceState(null, '', '/login'); return authForm($('Вхід'), [
  field($('Логін'), h('input', { name: 'login', value: l, autocomplete: 'username', autocapitalize: 'none' })),
  field($('Пароль'), h('input', { name: 'password', value: p, type: 'password', autocomplete: 'current-password' })),
], $('Увійти'), async (d) => { setUser(await post('/login', d)); goHome(); },
h('p', { class: 'small' }, link($('Забули пароль?'), '/forgot')), h('p', { class: 'small' }, $('Ще немає кабінету? '), link($('Зареєструватися'), '/register/student'))); };

/** Логін пропонуємо з імені: «Олена Коваль» стає olena.koval. Своє слово людини не чіпаємо. */
const suggest = (e) => { const f = e.target.form, l = f.elements.login; if (!l.value || l.value === l.dataset.auto) l.value = l.dataset.auto = slugOf(e.target.value).replaceAll('-', '.').slice(0, 40); };
export const register = (setUser, role, q) => { const take = Number(q?.get('take') || NaN); const least = (r) => (r === 'teacher' ? $('Щонайменше 8 символів') : $('Щонайменше 6 символів')), hint = h('span', null, least(role)), ok = h('div', { hidden: role === 'teacher' }, h('label', { class: 'check' }, h('input', { type: 'checkbox', name: 'agree' }), h('span', null, $('Мої батьки або опікуни згодні, щоб я мав чи мала тут кабінет. Або мені вже є 18'), h('br'), h('span', { class: 'small soft' }, $('Тобі ще немає 14? Створи кабінет разом із батьками'))))), mail = h('div', { hidden: role !== 'teacher' }, field($('Електронна пошта'), h('input', { name: 'email', type: 'email', autocomplete: 'email', maxlength: 120 }), $('Необов’язково. Лише щоб відновити забутий пароль'))); return authForm($('Новий кабінет'), [
  h('fieldset', { class: 'roles' }, h('legend', { class: 'sr' }, $('Роль')), [['teacher', $('Я вчитель')], ['student', $('Я учень')]].map(([v, t]) =>
    h('label', null, h('input', { type: 'radio', name: 'role', value: v, checked: role === v, onchange: () => { mail.hidden = v !== 'teacher'; ok.hidden = v === 'teacher'; hint.textContent = least(v); } }), t))),
  field($('Прізвище та ім’я'), h('input', { name: 'name', autocomplete: 'name', maxlength: 80, onchange: suggest })),
  field($('Логін'), h('input', { name: 'login', autocomplete: 'username', autocapitalize: 'none', maxlength: 60 }), $('Для входу. Латинські літери та цифри, можна змінити')),
  field($('Пароль'), h('input', { name: 'password', type: 'password', autocomplete: 'new-password' }), hint), mail, ok,
h('p', { class: 'small soft' }, $('Створюючи кабінет, ви погоджуєтеся з '), link($('умовами користування'), '/terms'), $(' і правилами '), link($('приватності'), '/privacy'), '.'),
], $('Створити кабінет'), async ({ email, agree, ...d }) => { setUser(await api('POST', '/register', { ...d, ...(d.role === 'teacher' && email && { email }), ...(d.role === 'student' && { agree: agree === 'on' }) })); if (take >= 0 && d.role === 'teacher') await give(take).catch(() => {}); goHome(); },
h('p', { class: 'small' }, $('Уже є кабінет? '), link($('Увійти'), '/login'))); };
