// «Що нового»: коротка картка вчителеві після оновлення сайту. Закрита картка не повертається до наступної версії.
import { $ } from './i18n.js';
import { h, link, btn, picture } from './ui.js';

const KEY = 'klitynka-news', EDITION = '2.6';
const read = () => { try { return localStorage.getItem(KEY); } catch { return EDITION; } };
const NEWS = () => [
  ['🧩', $('Окрема сторінка «Шаблони»'), $('Усі види вправ одним переліком: анаграма, лабіринт, кросворд та інші. Готові вправи лишилися окремо'), '/templates'],
  ['🪜', $('Рівні складності працюють самі'), $('Оберіть «Легший» або «Складніший»: сайт змінить завдання й напише, що саме стало іншим'), '/activities/new'],
  ['🔤', $('Свої відповіді замість картинок'), $('Впишіть слово, літеру або цифру там, де раніше була лише картинка'), null],
  ['🎙', $('Запис голосу прямо на сайті'), $('Натисніть мікрофон біля завдання й прочитайте його. Файл завантажувати не треба'), null],
  ['🎯', $('П’ять нових ігор'), $('Баскетбол, латаття, боулінг, цирк і паровозик. У вправі тепер завжди одна гра'), '/library'],
];
export function whatsNew() {
  if (read() === EDITION) return null;
  const box = h('section', { class: 'whatsnew', 'aria-labelledby': 'whatsnew' },
    h('div', { class: 'head sub' }, h('h2', { id: 'whatsnew' }, $('Що нового')), btn($('Зрозуміло, сховати'), () => { try { localStorage.setItem(KEY, EDITION); } catch { /* без пам’яті картка просто з’явиться ще раз */ } box.remove(); document.querySelector('main h1')?.focus?.(); }, 'quiet')),
    h('ul', null, NEWS().map(([pic, name, about, to]) => h('li', null, picture(pic, '', ''), h('div', null, h('h3', null, to ? link(name, to) : name), h('p', { class: 'soft small' }, about))))));
  return box;
}
