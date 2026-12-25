// «Легше читати»: простіший шрифт, більші проміжки й спокійне тло. Для дітей, яким важко читати, і для слабкого зору.
// Вибір лишається на пристрої, тож працює і без кабінету.
import { $ } from './i18n.js';
import { h } from './ui.js';

const KEY = 'klitynka-read', page = document.documentElement;
try { page.classList.toggle('easy', localStorage.getItem(KEY) === '1'); } catch { /* сховище вимкнено */ }
export const easy = () => page.classList.contains('easy');
export function setEasy(v) {
  page.classList.toggle('easy', v);
  try { if (v) localStorage.setItem(KEY, '1'); else localStorage.removeItem(KEY); } catch { /* сховище вимкнено */ }
  for (const b of document.querySelectorAll('[data-easy]')) b.setAttribute('aria-pressed', String(v));
  // Літери стали ширші або вужчі: поле вправи перемірює себе.
  for (const r of document.querySelectorAll('.stage')) r.fit?.(true);
}
const toggle = (cls, ...inside) => h('button', { type: 'button', class: cls, 'data-easy': '', 'aria-pressed': String(easy()), onclick: () => setEasy(!easy()) }, inside);
/** Кругла кнопка в грі. */
export const easyTool = () => { const b = toggle('tool easy-tool', h('span', { 'aria-hidden': 'true' }, 'Aa')); b.setAttribute('aria-label', $('Легше читати')); b.title = $('Легше читати'); return b; };
/** Кнопка з підписом: унизу сайту й у налаштуваннях. */
export const easyButton = (cls = 'btn') => toggle(cls, h('span', { class: 'easy-aa', 'aria-hidden': 'true' }, 'Aa'), $('Легше читати'));
