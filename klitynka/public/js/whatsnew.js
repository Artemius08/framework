// «Що нового»: коротка картка вчителеві після оновлення сайту. Закрита картка не повертається до наступної версії.
import { $ } from './i18n.js';
import { h, link, btn, picture } from './ui.js';

const KEY = 'klitynka-news', EDITION = '2.5';
const read = () => { try { return localStorage.getItem(KEY); } catch { return EDITION; } };
const NEWS = () => [
  ['🎁', $('Десятки нових вправ'), $('Про зимові свята, для дошкільнят, 4, 9 і 10 класів, з літератури й мистецтва'), '/library?s=new'],
  ['🎯', $('Розминка дня'), $('Учні щодня пригадують п’ять давніших запитань, а ви бачите в огляді, що забувається'), null],
  ['🎙', $('Завдання вашим голосом'), $('У конструкторі, на кроці «Завдання», відкрийте «Ваш голос» і натисніть мікрофон'), '/activities/new'],
  ['🖨', $('Аркуші й робочі зошити'), $('Вправи для малят друкуються великими картинками, а ціла папка – зошитом із обкладинкою'), '/activities'],
];
export function whatsNew() {
  if (read() === EDITION) return null;
  const box = h('section', { class: 'whatsnew', 'aria-labelledby': 'whatsnew' },
    h('div', { class: 'head sub' }, h('h2', { id: 'whatsnew' }, $('Що нового')), btn($('Зрозуміло, сховати'), () => { try { localStorage.setItem(KEY, EDITION); } catch { /* без пам’яті картка просто з’явиться ще раз */ } box.remove(); document.querySelector('main h1')?.focus?.(); }, 'quiet')),
    h('ul', null, NEWS().map(([pic, name, about, to]) => h('li', null, picture(pic, '', ''), h('div', null, h('h3', null, to ? link(name, to) : name), h('p', { class: 'soft small' }, about))))));
  return box;
}
