// Вхід і реєстрація.
import { $ } from './i18n.js';
import { h, link, api, post, field, goHome, lazy, modal, toast, wanted } from './ui.js';
import { slugOf } from './shelves.js';
import { authForm } from './account.js';
import { cyrillic, latin } from './layout.js';

const start = lazy(() => import('./start.js')), give = async (id) => (await start()).give(id);

/** Вхід. Набране не в тій розкладці читаємо за клавішами; пароль кирилицею справжній у багатьох дорослих, тож спершу пробуємо його як є. */
const enter = async (name, password) => {
  const login = cyrillic(name) ? latin(name) : name;
  try { return await post('/login', { login, password }); } catch (e) {
    if (e.status !== 401 || !cyrillic(name + password)) throw e;
    if (cyrillic(password)) try { return await post('/login', { login, password: latin(password) }); } catch (x) { if (x.status !== 401) throw x; }
    throw cyrillic(name) ? Error($('Логін пишуть латинськими літерами. Перемкніть клавіатуру на англійську й спробуйте ще раз')) : e;
  }
};
/** Підказка біля поля: українські літери в логіні, увімкнений Caps Lock у паролі. */
const nudge = (input, text, on, events) => { const el = h('span', { class: 'small nudge', role: 'status' }); for (const t of events) input.addEventListener(t, (e) => { const say = on(e) ? text : ''; if (el.textContent !== say) el.textContent = say; }); return el; };
const loginField = (value = '') => { const input = h('input', { name: 'login', value, autocomplete: 'username', autocapitalize: 'none', autocorrect: 'off', spellcheck: 'false' }); return h('div', null, field($('Логін'), input), nudge(input, $('Логін пишуть латинськими літерами'), () => cyrillic(input.value), ['input'])); };
const passField = (props = {}) => { const input = h('input', { name: 'password', type: 'password', autocomplete: 'current-password', ...props }); return h('div', null, field($('Пароль'), input), nudge(input, $('Увімкнено Caps Lock'), (e) => e.getModifierState?.('CapsLock'), ['keydown', 'keyup'])); };

/** Картка учня відкриває вхід уже заповненим. Пароль одразу прибираємо з адреси, щоб він не лишився в історії. */
export const login = (setUser, q) => { const l = q?.get('l') ?? '', p = q?.get('p') ?? ''; if (p) history.replaceState(null, '', '/login'); return authForm($('Вхід'), [
  loginField(l), passField({ value: p }),
], $('Увійти'), async (d) => { setUser(await enter(d.login, d.password)); goHome(); },
/^\/(activities|assignments|classes)\/\d/.test(wanted.page ?? '') && h('p', { class: 'small soft' }, $('Ця сторінка відкривається лише вчителеві. Якщо посилання надіслав учитель, попросіть його натиснути у вправі «Посилання»: тоді вона відкриється без входу.')), h('p', { class: 'small' }, link($('Забули пароль?'), '/forgot')), h('p', { class: 'small' }, $('Ще немає кабінету? '), link($('Зареєструватися'), '/register/student'))); };

/** Вхід скінчився посеред роботи: пароль питаємо тут-таки, і відкрита сторінка лишається на місці. */
export const again = (user, setUser) => {
  const box = passField(), pass = box.querySelector('input');
  modal($('Увійдіть ще раз'), h('div', { class: 'stack' }, h('p', null, $`Вхід до кабінету «${user.name}» скінчився. Введіть пароль і продовжуйте з того самого місця.`), h('input', { value: user.login, autocomplete: 'username', hidden: true }), box),
    { ok: $('Увійти'), onok: async () => { setUser(await enter(user.login, pass.value)); toast($('Готово, можна продовжувати')); } });
};

/** Логін пропонуємо з імені: «Олена Коваль» стає olena.koval. Своє слово людини не чіпаємо. */
const suggest = (e) => { const f = e.target.form, l = f.elements.login; if (!l.value || l.value === l.dataset.auto) l.value = l.dataset.auto = slugOf(e.target.value).replaceAll('-', '.').slice(0, 40); };
export const register = (setUser, role, q) => { const take = Number(q?.get('take') || NaN); const least = (r) => (r === 'teacher' ? $('Щонайменше 8 символів') : $('Щонайменше 6 символів')), hint = h('span', null, least(role)), ok = h('div', { hidden: role === 'teacher' }, h('label', { class: 'check' }, h('input', { type: 'checkbox', name: 'agree' }), h('span', null, $('Мої батьки або опікуни згодні, щоб я мав чи мала тут кабінет. Або мені вже є 18'), h('br'), h('span', { class: 'small soft' }, $('Тобі ще немає 14? Створи кабінет разом із батьками'))))), mail = h('div', { hidden: role !== 'teacher' }, field($('Електронна пошта'), h('input', { name: 'email', type: 'email', autocomplete: 'email', maxlength: 120 }), $('Необов’язково. Лише щоб відновити забутий пароль'))); return authForm($('Новий кабінет'), [
  h('fieldset', { class: 'roles' }, h('legend', { class: 'sr' }, $('Роль')), [['teacher', $('Я вчитель')], ['student', $('Я учень')]].map(([v, t]) =>
    h('label', null, h('input', { type: 'radio', name: 'role', value: v, checked: role === v, onchange: () => { mail.hidden = v !== 'teacher'; ok.hidden = v === 'teacher'; hint.textContent = least(v); } }), t))),
  field($('Прізвище та ім’я'), h('input', { name: 'name', autocomplete: 'name', maxlength: 80, onchange: suggest })),
  field($('Логін'), h('input', { name: 'login', autocomplete: 'username', autocapitalize: 'none', autocorrect: 'off', spellcheck: 'false', maxlength: 60 }), $('Для входу. Латинські літери та цифри, можна змінити')),
  field($('Пароль'), h('input', { name: 'password', type: 'password', autocomplete: 'new-password' }), hint), mail, ok,
h('p', { class: 'small soft' }, $('Створюючи кабінет, ви погоджуєтеся з '), link($('умовами користування'), '/terms'), $(' і правилами '), link($('приватності'), '/privacy'), '.'),
], $('Створити кабінет'), async ({ email, agree, ...d }) => { setUser(await api('POST', '/register', { ...d, ...(d.role === 'teacher' && email && { email }), ...(d.role === 'student' && { agree: agree === 'on' }) })); if (take >= 0 && d.role === 'teacher') await give(take).catch(() => {}); goHome(); },
h('p', { class: 'small' }, $('Уже є кабінет? '), link($('Увійти'), '/login'))); };
