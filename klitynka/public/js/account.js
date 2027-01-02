// Налаштування кабінету: дані, мова, шкала, пароль, пошта, свої дані, видалення.
import { $, LANGS, lang, setLang } from './i18n.js';
import { h, link, btn, get, post, api, field, modal, toast, go, head, day, fetched } from './ui.js';
import { SCALES } from './scale.js';
import { installPart } from './install.js';
import { easyButton } from './read.js';

const scaleName = { 12: () => $('12 балів'), 100: () => $('Відсотки, 0–100%'), 5: () => $('5 балів'), af: () => $('Літери, A–F') };
const pass = (name, auto) => h('input', { name, type: 'password', autocomplete: auto, maxlength: 100 });
/** Окрема форма зі своєю кнопкою: зміни в одній не залежать від інших. */
function part(title, note, fields, ok, onsubmit) {
  const err = h('p', { class: 'err', role: 'alert' }), b = h('button', { class: 'btn main' }, ok);
  return h('section', { class: 'sheet' }, h('h2', null, title), note && h('p', { class: 'soft small' }, note), h('form', { class: 'stack', novalidate: true, onsubmit: async (e) => {
    e.preventDefault(); b.disabled = true; err.textContent = '';
    try { await onsubmit(Object.fromEntries(new FormData(e.target)), e.target); } catch (x) { err.textContent = x.message; } finally { b.disabled = false; }
  } }, fields, err, h('div', null, b)));
}

export async function account(setUser) {
  const a = await get('/account'), teacher = a.role === 'teacher', save = async (d) => setUser(await api('PATCH', '/account', d));
  const tongue = h('select', { name: 'lang' }, Object.entries(LANGS).map(([k, n]) => h('option', { value: k, selected: k === lang(), lang: k }, n)));
  const scale = teacher && h('select', { name: 'scale' }, SCALES.map((k) => h('option', { value: k, selected: k === a.scale }, scaleName[k]())));
  const about = part(teacher ? $('Про вас') : $('Про тебе'), $`Логін: ${a.login}. Кабінет створено ${day(a.created)}`, [
    field($('Прізвище та ім’я'), h('input', { name: 'name', value: a.name, maxlength: 80, autocomplete: 'name', disabled: a.managed }), a.managed && $('Ім’я може виправити вчитель')), field($('Мова сайту'), tongue),
    teacher && field($('Шкала оцінок'), scale, $('Так оцінки бачите ви, ваші учні та їхні батьки. Результати перераховуються самі, нічого не зникає.'))].filter(Boolean), $('Зберегти'), async (d) => {
    await save({ ...(!a.managed && { name: d.name }), lang: d.lang, ...(teacher && { scale: d.scale }) });
    if (!setLang(d.lang)) { toast($('Зміни збережено')); go('/account'); }
  });
  const password = part($('Пароль'), $('Після зміни пароля вхід на інших пристроях закриється.'), [field($('Поточний пароль'), pass('old', 'current-password')), field($('Новий пароль'), pass('password', 'new-password'), teacher ? $('Щонайменше 8 символів') : $('Щонайменше 6 символів'))], $('Змінити пароль'),
    async (d, form) => { await post('/account/password', d); form.reset(); toast($('Пароль змінено')); });
  const email = teacher && part($('Електронна пошта'), a.mail ? $('Потрібна лише для того, щоб відновити забутий пароль.') : $('Знадобиться, щоб відновити забутий пароль, коли сайт почне надсилати листи.'), [
    field($('Адреса'), h('input', { name: 'email', type: 'email', value: a.email ?? '', autocomplete: 'email', maxlength: 120 }), $('Залиште порожньою, щоб прибрати')), field($('Поточний пароль'), pass('old', 'current-password'))], $('Зберегти пошту'),
  async (d) => { await save({ email: d.email, old: d.old }); toast($('Пошту збережено')); go('/account'); });
  const t = a.tariff, plan = t?.limited && h('section', { class: 'sheet' }, h('h2', null, $('Безкоштовний тариф')), h('ul', { class: 'usage' }, [[$('Власні вправи'), t.used.activities, t.free.activities], [$('Класи'), t.used.classes, t.free.classes]].map(([n, x, max]) =>
    h('li', null, h('span', null, n), h('b', { class: 'num' }, $`${x} з ${max}`), h('div', { class: 'meter' }, h('i', { style: `width:${Math.min(100, (x / max) * 100)}%` }))))), h('p', { class: 'small soft' }, $('Готові вправи, які ви додали й не змінювали, не рахуються. Усе, що вже створено, залишиться.')), h('p', { style: 'margin-top:12px' }, t.asked ? $`Запит на повний тариф надіслано ${day(t.asked)}` : link($('Що дає повний тариф'), '/pricing', 'btn')));
  const drop = () => {
    const old = pass('old', 'current-password');
    modal($('Видалити кабінет назавжди?'), h('div', { class: 'stack' }, h('p', null, teacher ? $('Зникнуть усі ваші вправи, класи, завдання, результати та файли. Разом із ними зникнуть кабінети учнів, яких ви додали списком, якщо вони не вчаться в іншого вчителя.') : $('Зникнуть твої результати, герой і нагороди.')), h('p', null, $('Відновити їх буде неможливо.')), field($('Поточний пароль'), old)), {
      ok: $('Видалити назавжди'), cls: 'danger', onok: async () => { await post('/account/delete', { old: old.value }); setUser(null); toast($('Кабінет видалено')); go('/'); } });
  };
  const data = h('section', { class: 'sheet' }, h('h2', null, teacher ? $('Ваші дані') : $('Твої дані')), h('p', { class: 'soft small' }, teacher ? $('Один файл з усім, що ви створили: вправи, класи, завдання й результати.') : $('Один файл з усіма результатами.')), h('div', { class: 'row' },
    h('a', { class: 'btn', href: '/api/account/export', download: 'klitynka.json', onclick: fetched }, $('Завантажити мої дані')), !a.managed && !a.owner && btn($('Видалити кабінет'), drop, 'quiet danger')), a.managed && h('p', { class: 'small soft', style: 'margin-top:12px' }, $('Цей кабінет створив учитель, тож і видалити його може вчитель')));
  const about2 = h('p', { class: 'about-links' }, link($('Довідка'), '/help'), link($('Приватність'), '/privacy'), link($('Умови користування'), '/terms'), teacher && link($('Тарифи'), '/pricing'));
  return h('div', { class: 'page' }, head($('Налаштування')), h('div', { class: 'two' }, h('div', { class: 'stack' }, about, plan, data), h('div', { class: 'stack' }, password, email, h('section', { class: 'sheet' }, h('h2', null, $('Вигляд тексту')), h('p', { class: 'soft small' }, $('Простіший шрифт, більші проміжки між літерами й нерухоме тло. Діє на цьому пристрої.')), easyButton()), installPart())), about2);
}

/** Картка з формою на тлі сцени: вхід, реєстрація, новий пароль. */
export function authForm(title, fields, submit, onsubmit, ...foot) {
  const err = h('p', { class: 'err', role: 'alert' });
  const b = h('button', { class: 'btn main big' }, submit);
  return h('div', { class: 'gate' }, h('div', { class: 'gate-art', 'aria-hidden': 'true' }, h('img', { src: '/bg/board.webp', srcset: '/bg/board-s.webp 1000w, /bg/board.webp 1800w', sizes: '(min-width:1000px) 60vw, 84vw', alt: '', width: 1800, height: 1500 })), h('div', { class: 'gate-card' }, h('h1', null, title), h('form', {
    class: 'stack', novalidate: true, onsubmit: async (e) => {
      e.preventDefault(); b.disabled = true; err.textContent = '';
      try { await onsubmit(Object.fromEntries(new FormData(e.target))); } catch (x) { err.textContent = x.message; } finally { b.disabled = false; }
    },
  }, fields, err, b, foot)));
}

// ── Забутий пароль ──
export const forgot = () => {
  const card = authForm($('Забули пароль?'), [h('p', null, $('Якщо ви вчитель і вказали пошту, надішлемо на неї посилання для нового пароля.')), field($('Логін або пошта'), h('input', { name: 'who', autocomplete: 'username', autocapitalize: 'none', maxlength: 120 }))], $('Надіслати посилання'), async (d) => {
    const r = await post('/forgot', d);
    card.querySelector('form').replaceChildren(h('p', { role: 'status' }, r.mail ? $('Якщо такий учитель є і в його кабінеті вказано пошту, лист уже в дорозі. Посилання діє одну годину. Перевірте й теку «Спам».') : $('Цей сайт поки не надсилає листів. Напишіть власнику сайту: він створить для вас посилання на новий пароль.')), link($('До входу'), '/login', 'btn main big'));
  }, h('p', { class: 'small soft' }, $('Учневі новий пароль видає вчитель на сторінці класу.')), h('p', { class: 'small' }, link($('До входу'), '/login')));
  return card;
};
export const reset = (q) => {
  const token = q.get('t') ?? ''; history.replaceState(null, '', '/#/reset');
  return authForm($('Новий пароль'), [field($('Новий пароль'), pass('password', 'new-password'), $('Учителю щонайменше 8 символів, учневі 6'))], $('Зберегти пароль'), async (d) => {
    const r = await post('/reset', { token, password: d.password }); toast($('Пароль змінено. Увійдіть з новим')); go(`/login?l=${encodeURIComponent(r.login)}`);
  }, h('p', { class: 'small' }, link($('Попросити нове посилання'), '/forgot')));
};
