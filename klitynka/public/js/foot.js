// Низ відкритих сторінок: куди піти далі, мова й пояснення.
import { $, lang, setLang, LANGS } from './i18n.js';
import { h, link } from './ui.js';

export const foot = () => h('footer', { class: 'h-foot' }, h('div', { class: 'in' },
  h('div', null, h('a', { class: 'logo', href: '/' }, h('img', { src: '/icon.svg', alt: '' }), $('Клітинка')), h('p', null, $('Інтерактивні вправи для школи й підготовки до неї.'))),
  h('nav', { 'aria-label': $('Учителям') }, h('b', null, $('Учителям')), link($('Створити кабінет'), '/register/teacher'), link($('Готові вправи'), '/training'), link($('Тарифи'), '/pricing'), link($('Увійти'), '/login')),
  h('nav', { 'aria-label': $('Учням') }, h('b', null, $('Учням')), link($('Приєднатися до класу'), '/register/student'), link($('Гра з класом'), '/g'), link($('Тренування'), '/training')),
  h('nav', { 'aria-label': $('Про сайт') }, h('b', null, $('Про сайт')), link($('Довідка'), '/help'), link($('Приватність'), '/privacy'), link($('Умови користування'), '/terms')),
  h('div', { class: 'h-langs' }, h('b', null, $('Мова сайту')), Object.entries(LANGS).map(([k, n]) => h('button', { type: 'button', lang: k, 'aria-pressed': String(k === lang()), onclick: () => setLang(k) }, n))),
  h('p', { class: 'credits' }, $('Тривимірні моделі: Fluent Emoji, Microsoft, ліцензія MIT. Голос створено штучним інтелектом: Supertonic 3, ліцензія OpenRAIL-M'))));
