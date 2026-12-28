// Низ відкритих сторінок: куди піти далі, мова й пояснення.
import { $, lang, setLang, LANGS } from './i18n.js';
import { h, link, picture } from './ui.js';
import { TOOLS, toolPath } from './types.js';
import { easyButton } from './read.js';

export const foot = () => h('footer', { class: 'h-foot' }, h('div', { class: 'in' },
  h('div', null, h('a', { class: 'logo', href: '/' }, h('img', { src: '/icon.svg', alt: '' }), $('Клітинка')), h('p', null, $('Інтерактивні завдання, у яких хочеться зробити ще одне.'))),
  h('nav', { 'aria-label': $('Учителям') }, h('b', null, $('Учителям')), link($('Створити кабінет'), '/register/teacher'), link($('Готові вправи'), '/training'), link($('Інструменти для уроку'), '/tools'), link($('Тарифи'), '/pricing'), link($('Увійти'), '/login')),
  h('nav', { 'aria-label': $('Учням') }, h('b', null, $('Учням')), link($('Приєднатися до класу'), '/register/student'), link($('Гра з класом'), '/g'), link($('Тренування'), '/training'), link($('Зошит для друку'), '/worksheets')),
  h('nav', { 'aria-label': $('Про сайт') }, h('b', null, $('Про сайт')), link($('Довідка'), '/help'), link($('Приватність'), '/privacy'), link($('Умови користування'), '/terms')),
  h('div', { class: 'h-langs' }, h('b', null, $('Мова сайту')), Object.entries(LANGS).map(([k, n]) => h('button', { type: 'button', lang: k, 'aria-pressed': String(k === lang()), onclick: () => setLang(k) }, n)), easyButton('easy-b')),
  h('p', { class: 'credits' }, $('Тривимірні моделі: Fluent Emoji, Microsoft, ліцензія MIT. Голоси створено штучним інтелектом: ElevenLabs (elevenlabs.io) і Supertonic 3, ліцензія OpenRAIL-M'))));
/** Чотири кнопки для кабінету вчителя. */
export const toolStrip = () => h('section', { class: 'ls-strip', 'aria-label': $('Інструменти для уроку') }, h('h2', null, $('Інструменти для уроку')), h('div', { class: 'ls-tabs' }, Object.entries(TOOLS).map(([k, [n, , pic]]) => h('a', { href: toolPath(k) }, picture(pic, '', ''), n))));
