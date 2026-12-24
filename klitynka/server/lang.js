// Мова й шкала поточного запиту. Запити виконуються впереміш, тож зберігаємо їх окремо для кожного.
import { AsyncLocalStorage } from 'node:async_hooks';
import { useLang, isLang } from '../public/js/i18n.js';
import { useScale, isScale } from '../public/js/scale.js';
import en from '../public/js/en.js';

const store = new AsyncLocalStorage(), here = () => store.getStore();
useLang(() => here()?.lang ?? 'uk', { en });
useScale(() => here()?.scale ?? '12');
const enter = (more, fn) => store.run({ ...here(), ...more }, fn);
export const inLang = (lang, fn) => enter({ lang: isLang(lang) ? lang : 'uk' }, fn);
export const inScale = (scale, fn) => enter({ scale: isScale(scale) ? scale : '12' }, fn);
export const inRequest = (lang, fn) => store.run({ lang: isLang(lang) ? lang : 'uk', scale: '12' }, fn);
/** Шкала стає відомою пізніше, коли знайдено користувача. */
export const knowScale = (scale) => { const s = here(); if (s) s.scale = isScale(scale) ? scale : '12'; };
