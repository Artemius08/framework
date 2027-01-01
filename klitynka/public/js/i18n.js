// Мова інтерфейсу. Рядки в коді українські, переклад шукаємо в словнику за самим рядком: $('Далі') або $`Задано: ${n}` (у словнику «Задано: {0}»).
export const LANGS = { uk: 'Українська', en: 'English' };
const KEY = 'klitynka-lang', page = typeof document !== 'undefined';
export const isLang = (l) => typeof l === 'string' && Object.hasOwn(LANGS, l);

const saved = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
/** Пристрої в Україні бувають налаштовані й російською, тож для них теж відкриваємо українську. */
const guess = () => ((navigator.languages ?? [navigator.language]).some((l) => /^(uk|ru|be)\b/i.test(l)) ? 'uk' : 'en');
let current = 'uk', now = () => current;
const dicts = { en: null };
if (page) {
  // Адреси з ?lang= дають пошуковики: сторінка має відкритися тією мовою, якою її знайшли.
  const asked = new URLSearchParams(location.search).get('lang');
  current = isLang(asked) ? asked : isLang(saved()) ? saved() : guess();
  document.documentElement.lang = current;
}
/** Словник потрібен раніше за решту коду: частина підписів створюється, щойно модуль відкрито. Чекає на нього лише begin.js. */
export const book = async () => { if (page && current === 'en') dicts.en ??= (await import('./en.js')).default; };
/** Сервер обслуговує різні мови одночасно, тому сам каже, яка зараз. */
export const useLang = (pick, books) => { now = pick; Object.assign(dicts, books); };
export const lang = () => now();
/** Тексти на сторінці створено старою мовою, тому після зміни її треба відкрити наново. */
export function setLang(l) { if (!isLang(l) || l === current) return false; try { localStorage.setItem(KEY, l); } catch { return false; }
  const u = new URL(location.href); if (u.searchParams.has('lang')) { u.searchParams.delete('lang'); history.replaceState(null, '', u); }
  // Після входу адреса ще зміниться, тож перезавантажуємо вже нову сторінку.
  setTimeout(() => location.reload()); return true;
}

const keys = new WeakMap();
const keyOf = (x) => { let k = keys.get(x); if (k === undefined) keys.set(x, k = x.reduce((a, s, i) => `${a}{${i - 1}}${s}`)); return k; };
export function $(x, ...v) {
  const book = dicts[now()];
  if (typeof x === 'string') return book?.[x] ?? x;
  const text = book?.[keyOf(x)];
  return text === undefined ? x.reduce((a, s, i) => `${a}${v[i - 1]}${s}`) : text.replace(/\{(\d+)\}/g, (_, i) => String(v[i]));
}
/** Для дат і чисел: англійською звичний порядок «24 December». */
/** Назва в лапках, звичних для мови сайту. */
export const quoted = (t) => (now() === 'en' ? `“${t}”` : `«${t}»`);
export const locale = () => (now() === 'en' ? 'en-GB' : 'uk');
