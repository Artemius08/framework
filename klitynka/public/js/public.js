import { $ } from './i18n.js';
import { h, link, api, get, post, field, go, TYPES, KID_TYPES, picture } from './ui.js';
import { authForm } from './account.js';
import { practice, kidShelf } from './library.js';
import { BGS, bgStyle, thumbStyle } from './looks.js';
import { airOf } from './stage.js';
import { qr } from './qr.js';

/** Світи на головній: у кожному своя вправа, яку можна пройти одразу. */
const WORLDS = [['space', 'maze', $('Космос')], ['sea', 'memory', $('Море')], ['forest', 'sort', $('Ліс')], ['winter', 'count', $('Зима')], ['autumn', 'quiz', $('Осінь')], ['rainbow', 'links', $('Веселка')]];

export async function landing() {
  const all = await get('/library').catch(() => []);
  const spot = h('div', { class: 'demo' }), world = h('div', { class: 'worldview' }), sky = h('div');
  const tabs = WORLDS.map(([bg, , name], i) => h('button', { type: 'button', class: 'orb', style: thumbStyle(bg), title: name, 'aria-label': $`Світ: ${name}`, onclick: () => open(i) }));
  const open = async (i) => {
    const [bg, type] = WORLDS[i], a = all.find((x) => x.type === type);
    tabs.forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
    world.style.cssText = bgStyle(bg); world.dataset.bg = bg; sky.replaceChildren(airOf(bg) ?? '');
    if (a) spot.replaceChildren((await practice(`/library/${a.id}`, { quiet: true, host: world, look: { bg: 'zoshyt', music: 'none', hero: a.look.hero, game: 'quest', fx: 'confetti', pace: 'auto' } })).stage);
  };
  world.append(sky, h('div', { class: 'orbs', role: 'group', 'aria-label': $('Світ вправи') }, tabs), spot);
  await open(0);
  const kinds = (set) => h('ul', { class: 'kindlist' }, Object.values(set).map(([n, d, icon, color]) => h('li', { style: `--cov:${color}` }, h('i', null, picture(icon, '', '')), h('div', null, h('b', null, n), h('span', null, d)))));
  const paper = h('div', { class: 'mini-paper', 'aria-hidden': 'true' }, h('b', null, $('Дії з дробами')), ['1/2 + 1/4 =', $('2/3 від 12 ='), '1/2 : 1/4 ='].map((t) => h('span', null, t, h('i'))));
  return h('div', { class: 'landing' },
    h('section', { class: 'hero' },
      h('div', { class: 'pitch' }, h('h1', null, $('Вправи, у які діти хочуть гратися ще раз')),
        h('p', { class: 'lead' }, $('Створіть завдання за кілька хвилин, оберіть для нього світ і проведіть урок: з класом на дошці, за посиланням або на папері.')),
        h('div', { class: 'row' }, link($('Створити кабінет вчителя'), '/register/teacher', 'btn main big'), link($('Я учень'), '/register/student', 'btn big')),
        h('p', { class: 'small soft' }, $('Маєте код гри з великого екрана? '), link($('Приєднатися до гри'), '/g'))),
      world),
    h('section', { class: 'band ways' }, h('div', { class: 'in' }, h('h2', null, $('Одна вправа, три уроки')),
      h('div', { class: 'ways-grid' },
        h('article', { class: 'way-live' }, h('div', null, h('h3', null, $('Гра з усім класом')), h('p', null, $('Запитання на дошці, відповіді з телефонів. Учні вводять код, змагаються на швидкість, а наприкінці на них чекає п’єдестал.'))),
          h('div', { class: 'mini-live', 'aria-hidden': 'true' }, h('p', null, $('Яка планета найближча до Сонця?')), h('ul', null, [[$('Меркурій'), '#1c7c3c'], [$('Венера'), '#d6284b'], [$('Марс'), '#1d5fd6'], [$('Земля'), '#9a6400']].map(([t, c]) => h('li', { style: `--tone:${c}` }, t))))),
        h('article', { class: 'way-link' }, h('div', null, h('h3', null, $('За посиланням')), h('p', null, $('Учень наводить камеру, пише ім’я і починає. Реєстрації немає, а результат бачите ви.')), h('p', { class: 'small' }, $('Код веде до готових вправ, спробуйте.'))), qr(`${location.origin}/#/training`)),
        h('article', { class: 'way-print' }, h('div', null, h('h3', null, $('На папері')), h('p', null, $('Та сама вправа стає охайним аркушем із відповідями окремо.'))), paper)))),
    all.length > 0 && h('section', { class: 'band kids' }, h('div', { class: 'in' },
      h('h2', null, $('Готуємося до школи')), h('p', { class: 'lead' }, $('Завдання звучать уголос, наступне відкривається саме, а за відповіді дитина збирає зірочки. Читати й натискати зайве не треба. Грати можна без реєстрації.')),
      kidShelf(all.filter((a) => a.kid), (a) => ({ href: `/try/${a.id}` }), 8), h('p', { class: 'all' }, link($`Усі готові вправи (${all.length})`, '/training', 'btn big')))),
    h('section', { class: 'band make' }, h('div', { class: 'in' },
      h('div', null, h('h2', null, $('Правила гри обираєте ви')), h('p', { class: 'lead' }, $('Таймер, життя, бали за серії, підказки й пояснення помилок. Свої фото в запитаннях, свій фон і музика. Поруч завжди видно, якою вправу побачить учень.')), link($('Відкрити конструктор'), '/register/teacher', 'btn main big')),
      h('div', { class: 'worlds', 'aria-hidden': 'true' }, Object.keys(BGS).filter((b) => b !== 'zoshyt').slice(0, 6).map((b, i) => h('i', { style: `background-image:url(/bg/${b}-s.webp)` }, picture(['🐰', '🎒', '🦊', '🐙', '🚀', '🐧'][i], '', '')))))),
    h('section', { class: 'band' }, h('div', { class: 'in' }, h('h2', null, $`${Object.keys({ ...KID_TYPES, ...TYPES }).length} видів вправ`), h('h3', null, $('Підготовка до школи')), kinds(KID_TYPES), h('h3', null, $('Для школи')), kinds(TYPES))),
    h('section', { class: 'band cabinets' }, h('div', { class: 'in' },
      h('div', null, h('h2', null, $('Учителю видно все')), h('ul', null, [$('Чернетка вправи від ШІ за однією темою'), $('Класи з кодом для приєднання'), $('Термін здачі, кількість спроб і ліміт часу'), $('Журнал оцінок з експортом у CSV'), $('Найважчі запитання та учні, яким потрібна увага')].map((x) => h('li', null, x))), link($('Створити кабінет вчителя'), '/register/teacher', 'btn main big')),
      h('div', null, h('h2', null, $('Учневі зрозуміло все')), h('ul', null, [$('Завдання йдуть стежкою, одне за одним'), $('Оцінка або зірочки одразу після виконання'), $('Повторення лише тих завдань, де була помилка'), $('Наліпки за зібрані зірочки'), $('Реєстрація без електронної пошти')].map((x) => h('li', null, x))), link($('Приєднатися до класу'), '/register/student', 'btn big')))),
    h('footer', null, $('Тривимірні моделі: Fluent Emoji, Microsoft, ліцензія MIT. Голос створено штучним інтелектом: Supertonic 3, ліцензія OpenRAIL-M')));
}

/** Картка учня відкриває вхід уже заповненим. Пароль одразу прибираємо з адреси, щоб він не лишився в історії. */
export const login = (setUser, q) => { const l = q?.get('l') ?? '', p = q?.get('p') ?? ''; if (p) history.replaceState(null, '', '#/login'); return authForm($('Вхід'), [
  field($('Логін'), h('input', { name: 'login', value: l, autocomplete: 'username', autocapitalize: 'none' })),
  field($('Пароль'), h('input', { name: 'password', value: p, type: 'password', autocomplete: 'current-password' })),
], $('Увійти'), async (d) => { setUser(await post('/login', d)); go('/'); },
h('p', { class: 'small' }, link($('Забули пароль?'), '/forgot')), h('p', { class: 'small' }, $('Ще немає кабінету? '), link($('Зареєструватися'), '/register/student'))); };

export const register = (setUser, role) => { const mail = h('div', { hidden: role !== 'teacher' }, field($('Електронна пошта'), h('input', { name: 'email', type: 'email', autocomplete: 'email', maxlength: 120 }), $('Необов’язково. Лише щоб відновити забутий пароль'))); return authForm($('Новий кабінет'), [
  h('fieldset', { class: 'roles' }, h('legend', { class: 'sr' }, $('Роль')), [['teacher', $('Я вчитель')], ['student', $('Я учень')]].map(([v, t]) =>
    h('label', null, h('input', { type: 'radio', name: 'role', value: v, checked: role === v, onchange: () => { mail.hidden = v !== 'teacher'; } }), t))),
  field($('Прізвище та ім’я'), h('input', { name: 'name', autocomplete: 'name', maxlength: 80 })),
  field($('Логін'), h('input', { name: 'login', autocomplete: 'username', autocapitalize: 'none', maxlength: 60 }), $('Латинські літери та цифри, наприклад olena.k')),
  field($('Пароль'), h('input', { name: 'password', type: 'password', autocomplete: 'new-password' }), $('Щонайменше 6 символів')), mail,
], $('Створити кабінет'), async ({ email, ...d }) => { setUser(await api('POST', '/register', { ...d, ...(d.role === 'teacher' && email && { email }) })); go('/'); },
h('p', { class: 'small' }, $('Уже є кабінет? '), link($('Увійти'), '/login'))); };
