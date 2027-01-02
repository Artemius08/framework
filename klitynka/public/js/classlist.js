// Список класу: учитель вставляє прізвища, сайт створює облікові записи й готує картки з логінами для друку.
import { $ } from './i18n.js';
import { h, link, btn, get, post, modal, field, go, head, empty, pl, setGuard, printNow } from './ui.js';
import { ROSTER, parseNames } from './roster.js';
import { siteBase, isLocal, localNote } from './share.js';
import { qr } from './qr.js';

/** Паролі живуть лише тут, доки відкрито сторінку: сервер зберігає їх так, що прочитати вже не можна. */
let ready = null;
const show = (cls, cards) => { ready = { cls: String(cls), cards }; go(`/classes/${cls}/cards`); };

export function rosterDialog(cls, students) {
  const have = new Set(students.map((s) => s.name.toLowerCase()));
  const input = h('textarea', { rows: 10, placeholder: $('Бондар Софія\nГнатюк Марко\nІванчук Дарина'), oninput: () => draw() }), info = h('p', { class: 'small', 'aria-live': 'polite' });
  const agree = h('input', { type: 'checkbox' });
  const draw = () => {
    const names = parseNames(input.value), same = names.filter((n, i) => have.has(n.toLowerCase()) || names.findIndex((x) => x.toLowerCase() === n.toLowerCase()) !== i);
    info.replaceChildren(names.length ? h('b', null, $`Буде додано: ${pl(names.length, $('учень'), $('учні'), $('учнів'))}.`) : '', names.length ? ` ${names.slice(0, 3).join(', ')}${names.length > 3 ? '…' : ''}` : '', names.length > ROSTER.once ? $` За один раз можна не більше ${ROSTER.once}.` : '',
      same.length ? ' ' : '', same.length ? h('span', { class: 'tag warn', style: 'margin-left:8px' }, $`Повторюється: ${same.slice(0, 3).join(', ')}${same.length > 3 ? $(' та інші') : ''}`) : '');
  };
  modal($('Додати учнів списком'), h('div', { class: 'stack' }, field($('Прізвище та ім’я, кожен учень з нового рядка'), input, $('Можна вставити список з Excel, Word або журналу. Номери, дати народження й телефони приберуться самі.')), info,
    h('p', { class: 'small soft' }, $('Сайт придумає кожному логін і пароль та підготує картки для друку. Учням не треба реєструватися.')),
    h('label', { class: 'check' }, agree, h('span', null, $('Я маю згоду батьків (або самих учнів, якщо їм уже є 18) або вписую ініціали чи прізвиська замість імен'), h('br'), h('span', { class: 'small soft' }, link($('Що зберігає сайт про учнів'), '/privacy'))))), {
    ok: $('Створити й показати картки'), onok: async () => { const names = parseNames(input.value); show(cls.id, (await post(`/classes/${cls.id}/students`, { names, agree: agree.checked })).cards); },
  });
}
export function cardsDialog(cls, students) {
  const boxes = students.map((s) => h('input', { type: 'checkbox', value: s.id }));
  const all = h('input', { type: 'checkbox', onchange: () => boxes.forEach((b) => { b.checked = all.checked; }) });
  modal($('Нові картки для входу'), h('div', { class: 'stack' }, h('p', null, $('Обраним учням сайт видасть нові паролі, а старі перестануть діяти. Решти це не торкнеться.')),
    h('label', { class: 'check' }, all, h('b', null, $('Усі учні'))), h('div', { class: 'pick-list' }, students.map((s, i) => h('label', { class: 'check' }, boxes[i], s.name)))), {
    ok: $('Видати нові паролі'), onok: async () => { const ids = boxes.filter((b) => b.checked).map((b) => Number(b.value)); show(cls.id, (await post(`/classes/${cls.id}/cards`, { students: ids })).cards); },
  });
}
export async function cardsPage(id) {
  const [cls, base] = await Promise.all([get(`/classes/${id}`), siteBase()]), back = link($`До класу ${cls.name}`, `/classes/${id}`, 'back');
  if (ready?.cls !== id) return h('div', { class: 'page' }, back, head($('Картки для входу')), empty($('Паролі показуються лише один раз'), $('Щоб надрукувати картки знову, видайте учням нові паролі на сторінці класу.'), link($('До класу'), `/classes/${id}`, 'btn main')));
  const { cards } = ready; ready = null;
  let kept = false; setGuard(() => !kept);
  const local = isLocal(base), site = base.replace(/^https?:\/\//, '');
  const card = (c) => h('li', null, h('div', null, h('b', { class: 'c-name' }, c.name), h('span', { class: 'c-class' }, cls.name), h('dl', null, h('dt', null, $('Логін')), h('dd', { class: c.login.length > 12 ? 'tight' : null }, c.login), h('dt', null, $('Пароль')), h('dd', null, c.password)), !local && h('span', { class: 'c-site' }, site)),
    !local && qr(`${base}/#/login?l=${encodeURIComponent(c.login)}&p=${encodeURIComponent(c.password)}`));
  return h('div', { class: 'page printing' }, h('div', { class: 'no-print' }, back, head($('Картки для входу'), $`${pl(cards.length, $('картка'), $('картки'), $('карток'))}. Надрукуйте або збережіть як PDF зараз: удруге ці паролі сайт не покаже.`, btn($('Друкувати'), async () => { if (await printNow()) kept = true; }, 'main')),
    local ? localNote() : h('p', { class: 'small soft', style: 'margin-bottom:16px' }, $('QR-код відкриває вхід із заповненим логіном і паролем. Картка — це ключ до кабінету, тож віддавайте її лише самому учневі або батькам.'))),
  h('section', { class: 'paper' }, /* Кожна пара карток — окремий рядок: суцільну сітку Firefox розриває між сторінками зарано. */ h('div', { class: 'login-cards' }, cards.map((_, i) => i % 2 === 0 && h('ul', { class: 'c-row' }, cards.slice(i, i + 2).map(card))))));
}
