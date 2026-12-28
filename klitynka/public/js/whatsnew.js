// «Що нового»: коротка картка вчителеві після оновлення сайту. Закрита картка не повертається до наступної версії.
import { $ } from './i18n.js';
import { h, link, btn, picture } from './ui.js';

const KEY = 'klitynka-news', EDITION = '2.8';
const read = () => { try { return localStorage.getItem(KEY); } catch { return EDITION; } };
const NEWS = () => [
  ['🎁', $('Фото замість тексту'), $('Натисніть на камеру біля завдання або відповіді й поставте своє фото. Працює в усіх видах вправ'), '/activities/new'],
  ['🎯', $('Ігри, де правильне треба зловити'), $('Дощ відповідей, тир, збирання в польоті, розріж і змійка: лови правильне, решту пропускай'), '/library'],
  ['🧩', $('Інша вправа з тим самим завданням'), $('Угорі вправи відкрийте «Вид вправи» й оберіть інший: завдання перенесуться самі'), '/library'],
  ['🎨', $('Розмальовка за номерами'), $('Завдання 1 має відповідь 1, завдання 2 має відповідь 2. Ті самі номери стоять на малюнку'), '/activities/new'],
];
export function whatsNew() {
  if (read() === EDITION) return null;
  const box = h('section', { class: 'whatsnew', 'aria-labelledby': 'whatsnew' },
    h('div', { class: 'head sub' }, h('h2', { id: 'whatsnew' }, $('Що нового')), btn($('Зрозуміло, сховати'), () => { try { localStorage.setItem(KEY, EDITION); } catch { /* без пам’яті картка просто з’явиться ще раз */ } box.remove(); document.querySelector('main h1')?.focus?.(); }, 'quiet')),
    h('ul', null, NEWS().map(([pic, name, about, to]) => h('li', null, picture(pic, '', ''), h('div', null, h('h3', null, to ? link(name, to) : name), h('p', { class: 'soft small' }, about))))));
  return box;
}
