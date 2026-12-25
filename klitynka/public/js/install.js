// Встановлення сайту як застосунку. Браузер сам каже, коли це можливо; на iPhone та iPad такої події немає, там підказуємо шлях словами.
import { $ } from './i18n.js';
import { h, btn, toast } from './ui.js';

let offer = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); offer = e; window.dispatchEvent(new Event('klitynka-install')); });
window.addEventListener('appinstalled', () => { offer = null; window.dispatchEvent(new Event('klitynka-install')); });
const installed = () => matchMedia('(display-mode:standalone)').matches || navigator.standalone === true;
const apple = () => /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/** Розділ у налаштуваннях. Якщо встановити не можна або вже встановлено, його немає. */
export function installPart() {
  const el = h('section', { class: 'sheet' });
  const draw = () => {
    el.hidden = installed() || (!offer && !apple());
    if (el.hidden) return;
    el.replaceChildren(h('h2', null, $('Клітинка як застосунок')), h('p', { class: 'soft small' }, $('Відкривається зі значка на екрані, без адресного рядка.')),
      offer ? btn($('Встановити на цей пристрій'), async () => { const x = offer; offer = null; x.prompt(); if ((await x.userChoice).outcome === 'accepted') toast($('Встановлено')); draw(); }, 'main')
        : h('p', null, $('У Safari натисніть «Поділитися», а потім «На початковий екран».')));
  };
  draw(); window.addEventListener('klitynka-install', draw);
  return el;
}
