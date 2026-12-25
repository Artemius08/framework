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
export const inRequest = (lang, fn, zone) => store.run({ lang: isLang(lang) ? lang : 'uk', scale: '12', zone }, fn);
/** День (РРРР-ММ-ДД) за годинником того, хто надіслав запит: на хостингу сервер живе за іншим часом. */
const clocks = new Map(), HOME = 'Europe/Kyiv';
const clock = (zone) => { if (!clocks.has(zone)) clocks.set(zone, new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' })); return clocks.get(zone); };
export const dayOf = (t) => { let c; try { c = clock(String(here()?.zone || HOME)); } catch { c = clock(HOME); } return c.format(t); };
/** Шкала стає відомою пізніше, коли знайдено користувача. */
export const knowScale = (scale) => { const s = here(); if (s) s.scale = isScale(scale) ? scale : '12'; };
