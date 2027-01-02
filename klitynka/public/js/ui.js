import { $, lang, locale } from './i18n.js';
import { gradeView } from './scale.js';
import { PICS, picUrl, isPic, isOwn, nameOf } from './pics.js';
import { coverStyle, isMine } from './looks.js';
import { TYPES, KID_TYPES } from './types.js';
export { TYPES, KID_TYPES };

const NS = 'http://www.w3.org/2000/svg';
/** Часовий пояс пристрою: за ним сервер розуміє, який зараз день. */
const ZONE = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone ?? ''; } catch { return ''; } })();
/** «5–7» не розривається між рядками: навколо тире без пробілів стоїть невидимий знак, що склеює. */
const whole = (x) => (typeof x === 'string' && x.includes('–') ? x.replace(/(\S)–(?=\S)/g, '$1\u2060–\u2060') : x);
function build(el, props, kids) {
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'value' || k === 'checked' || k === 'disabled') el[k] = v;
    else if (k === 'style') el.style.cssText = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  const list = kids.flat(9).filter((x) => x !== null && x !== undefined && x !== false);
  el.append(...(el.tagName === 'TEXTAREA' ? list : list.map(whole)));
  return el;
}
/** Текст завжди потрапляє у вузли, а не в innerHTML, тому введене користувачами не може стати розміткою. */
export const h = (tag, props, ...kids) => build(document.createElement(tag), props, kids);
export const s = (tag, props, ...kids) => build(document.createElementNS(NS, tag), props, kids);

/** Годинник на шкільному комп’ютері часом бреше на години, тож терміни завдань звіряємо з часом сервера. Малу різницю дає сама мережа. */
let drift = 0;
const compare = (r) => { const t = Date.parse(r.headers.get('Date') ?? '') - Date.now(); if (Number.isFinite(t)) drift = Math.abs(t) > 90_000 ? t : 0; };
export const serverNow = () => Date.now() + drift;

export class ApiError extends Error { constructor(status, m) { super(m); this.status = status; } }
/** Сервер не впізнав людину: вхід скінчився або в сусідній вкладці відкрили інший кабінет. Що робити далі, вирішує main.js. */
export const stranger = (status) => { if (status === 401 || status === 403) window.dispatchEvent(new Event('klitynka-out')); };
export async function api(method, path, body) {
  let r;
  try {
    r = await fetch(`/api${path}`, method === 'GET' ? { headers: { 'X-Lang': lang(), 'X-Zone': ZONE } } : { method, headers: { 'Content-Type': 'application/json', 'X-Lang': lang(), 'X-Zone': ZONE }, body: JSON.stringify(body ?? {}) });
  } catch { throw new ApiError(0, $('Немає зв’язку із сервером. Перевірте інтернет і спробуйте ще раз')); }
  compare(r);
  const v = await r.json().catch(() => ({}));
  // Сайт саме перезапускається: відповідає не він, а хостинг. Для людини це те саме, що коротка втрата зв’язку, і відповіді учня так само чекають у черзі.
  if (r.status >= 502 && r.status <= 504 && !v?.error) throw new ApiError(0, $('Немає зв’язку із сервером. Перевірте інтернет і спробуйте ще раз'));
  if (!r.ok) { if (path !== '/login') stranger(r.status); throw new ApiError(r.status, v?.error ?? $('Щось пішло не так. Спробуйте ще раз')); }
  return v;
}
export const get = (p) => api('GET', p);
export const post = (p, b) => api('POST', p, b);

/** Частина сайту, яку завантажуємо, лише коли вона потрібна, і лише один раз. */
export function lazy(load) {
  let part = null, lost = false;
  return async () => {
    try { return await (part ??= load()); } catch (e) {
      part = null;
      // Safari запам’ятовує невдале завантаження й більше не пробує, а вкладка, відкрита до оновлення сайту, не сходиться з новим кодом.
      // В обох випадках допомагає лише перезавантаження сторінки. Робимо його, щойно є зв’язок.
      const old = e instanceof SyntaxError && newly();
      if ((lost || old) && await fetch('/icon.svg', { method: 'HEAD', cache: 'no-store' }).then((r) => r.ok, () => false)) { location.reload(); await new Promise(() => {}); }
      lost = true; throw e instanceof TypeError || e instanceof SyntaxError ? new ApiError(0, $('Немає зв’язку із сервером. Перевірте інтернет і спробуйте ще раз')) : e;
    }
  };
}
/** Сам собою сайт перезавантажує сторінку не частіше, ніж раз на хвилину: інакше помилка в коді крутила б її без кінця. */
const newly = () => { try { const k = 'klitynka-again', t = Date.now(), was = Number(sessionStorage.getItem(k)); if (t - was < 60_000) return false; sessionStorage.setItem(k, String(t)); return true; } catch { return false; } };

let timer;
/** «3/4», «1:2» чи «1.5» Excel перетворив би на дату або час. Нерозривний пробіл спереду лишає їх текстом. */
const DATEY = () => (lang() === 'uk' ? /^-?\d{1,4}[./:-]\d{1,4}([./:-]\d{1,4})?$/ : /^-?\d{1,4}[/:-]\d{1,4}([/:-]\d{1,4})?$/);
/** Таблиця для Excel: крапка з комою, мітка UTF-8, а клітинка, схожа на формулу, стає текстом. */
export function saveCsv(name, rows) {
  const date = DATEY(), cell = (v) => { let x = String(v ?? ''); if (date.test(x)) x = `\u00a0${x}`; else if (/^[=+\-@\t\r]/.test(x) && !/^-\d+(,\d+)?$/.test(x)) x = `'${x}`; return `"${x.replace(/"/g, '""')}"`; };
  saveFile(new File([`\ufeff${rows.map((x) => x.map(cell).join(';')).join('\r\n')}`], `${name}.csv`, { type: 'text/csv' }));
}
/** На iPhone у застосунку з головного екрана й у браузері всередині месенджера завантажень немає: там файл передаємо через «Поділитися». */
const shut = () => navigator.standalone === true || (navigator.maxTouchPoints > 1 && /AppleWebKit\//.test(navigator.userAgent) && !/Safari\//.test(navigator.userAgent));
export function saveFile(file, again) {
  // Safari спершу питає, чи завантажити, і лише тоді читає файл: посилання має дочекатися відповіді.
  const save = () => { const url = URL.createObjectURL(file); h('a', { href: url, download: file.name }).click(); setTimeout(() => URL.revokeObjectURL(url), 300_000); };
  if (shut() && navigator.canShare?.({ files: [file] })) navigator.share({ files: [file] }).catch((e) => {
    // Доки файл вантажився, дозвіл від натискання минув: просимо натиснути ще раз.
    if (e.name === 'NotAllowedError' && !again) toast($('Файл готовий'), { label: $('Зберегти'), fn: async () => saveFile(file, true) }); else if (e.name !== 'AbortError') save();
  }); else save();
}
/** Те саме для файлу із сервера: onclick посилання з download. */
export const fetched = async (e) => {
  const a = e.currentTarget; if (!shut() || !navigator.canShare) return;
  e.preventDefault();
  try { const r = await fetch(a.href), b = await r.blob(); if (!r.ok) throw Error(); saveFile(new File([b], a.download, { type: b.type })); } catch { toast($('Не вдалося завантажити файл. Спробуйте ще раз')); }
};
/** Друк. Браузер усередині месенджера не друкує й мовчить: тоді кажемо, де сторінку можна надрукувати. Відповідає, чи вдалося. */
export async function printNow() {
  let ok = !(shut() || /; wv\)/.test(navigator.userAgent)) || !/native code/.test(String(window.print));
  const yes = () => { ok = true; };
  window.addEventListener('beforeprint', yes, { once: true });
  try { window.print(); } catch { /* window.print немає зовсім */ }
  if (ok) return true;
  await new Promise((r) => setTimeout(r, 2500)); window.removeEventListener('beforeprint', yes);
  if (!ok) toast($('Тут друк не працює. Відкрийте цю сторінку в Safari або Chrome'), { label: $('Скопіювати посилання'), fn: async () => toast(await clip(location.href) ? $('Посилання скопійовано') : $('Не вдалося скопіювати')) });
  return ok;
}
/**
 * Хто веде, коли на екрані кілька дотиків: палець, долоня, сусід біля дошки. Слухаємо один.
 * Новий дотик перебирає керування, доки попередній нічого не зробив: долоня, що лягла першою, не заважає пальцю.
 */
export function leader() {
  let id = null, works = false, x = 0, y = 0;
  return {
    take: (e) => { if (works && !e.isPrimary && e.pointerId !== id) return false; id = e.pointerId; works = false; x = e.clientX; y = e.clientY; return true; },
    is: (e) => { if (e.pointerId !== id) return false; works ||= Math.hypot(e.clientX - x, e.clientY - y) > 24; return true; },
    works: () => { works = true; },
    free: (e) => { if (e.pointerId !== id) return false; id = null; works = false; return true; },
  };
}
/** Чекає, доки умова перестане діяти: наприклад, доки надсилається попередня відповідь. */
export const until = async (busy) => { while (busy()) await new Promise((ok) => setTimeout(ok, 50)); };
/** Копіює текст і каже, чи вийшло. Без https (школа у своїй мережі) і в деяких месенджерах працює лише старий спосіб: виділене поле. */
export async function clip(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* нижче старий спосіб */ }
  const was = document.activeElement, t = h('textarea', { readonly: true, style: 'position:fixed;top:0;left:0;opacity:0;font-size:16px', 'aria-hidden': 'true' });
  // Поза відкритим вікном поле не виділиться: сторінка під вікном неактивна.
  t.value = text; ([...document.querySelectorAll('dialog[open]')].pop() || document.body).append(t); t.focus({ preventScroll: true }); t.setSelectionRange(0, text.length);
  let ok = false; try { ok = document.execCommand('copy'); } catch { /* заборонено */ }
  t.remove(); was?.focus?.({ preventScroll: true }); return ok;
}
/** act — кнопка в повідомленні: {label, fn}. З нею воно тримається довше. */
export function toast(m, act) {
  const t = document.getElementById('toast');
  t.replaceChildren(h('span', null, m), act ? h('button', { type: 'button', onclick: () => { untoast(); act.fn().catch((e) => toast(e.message)); } }, act.label) : ''); t.className = act ? 'on act' : 'on';
  clearTimeout(timer); timer = setTimeout(untoast, act ? 9000 : 3500);
}
/** Прибрати повідомлення зараз: після виходу з кабінету «Відновити» вже нічого не відновить. */
export function untoast() { const t = document.getElementById('toast'); t.className = ''; t.replaceChildren(); }
/** Кнопка, що блокується на час запиту й показує помилку. */
export const btn = (label, fn, cls = '', props = {}) => h('button', {
  type: 'button', class: `btn ${cls}`, ...props,
  onclick: async (e) => {
    const b = e.currentTarget;
    b.disabled = true;
    try { await fn(e); } catch (x) { toast(x.message); } finally { b.disabled = false; }
  },
}, label);
/** Сторінки з ключем у адресі лишаються після «#»: тоді ключ не потрапляє на сервер і в журнали відвідувань. */
const SECRET = /^\/(p|r|gp|reset)(?=\/|\?|$)|^\/login\?/;
export const href = (p) => (SECRET.test(p) ? `/#${p}` : p);
export const link = (label, to, cls = '') => h('a', { class: cls, href: href(to) }, label);

/** Для пошуку: великі літери, вигляд апострофа, ґ і ё значення не мають. */
export const plain = (t) => String(t ?? '').normalize('NFC').toLowerCase().replace(/[’'ʼ‘`´′]/g, '').replace(/ґ/g, 'г').replace(/ё/g, 'е');
export const pl = (n, one, few, many) => {
  if (lang() === 'en') return `${n} ${n === 1 ? one : many}`;
  const a = n % 10, b = n % 100;
  return `${n} ${a === 1 && b !== 11 ? one : a >= 2 && a <= 4 && (b < 12 || b > 14) ? few : many}`;
};
export const fmt = (n) => (n === null || n === undefined ? '–' : (Math.round(n * 10) / 10).toLocaleString(locale()));
export const day = (t) => new Date(t).toLocaleDateString(locale(), { day: 'numeric', month: 'short' });
export const dateTime = (t) => new Date(t).toLocaleString(locale(), { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
export const clock = (ms) => { const x = Math.max(0, Math.round(ms / 1000)); return `${Math.floor(x / 60)}:${String(x % 60).padStart(2, '0')}`; };

const ALL = { ...TYPES, ...KID_TYPES };
export const isKid = (t) => t in KID_TYPES;
export const typeName = (t) => ALL[t][0];
export const kindOf = (t) => ALL[t];

/** Напрями підготовки до школи: для добору вправ і для звіту вчителя. */
export const SKILLS = {
  count: [$('Лічба'), '🔢', ['count', 'compare', 'sums', 'dots']], logic: [$('Логіка'), '🧩', ['pattern', 'sort', 'order', 'puzzle']], focus: [$('Увага й пам’ять'), '🔍', ['shadow', 'memory', 'maze', 'diff', 'peek']],
  write: [$('Літери й письмо'), '✏', ['letter', 'trace']], world: [$('Світ навколо'), '🌻', ['pics', 'links']],
};
/** Шкільні шаблони за тим, що робить учень. */
export const WAYS = {
  ask: [$('Запитання й відповіді'), '❓', ['quiz', 'multi', 'truefalse', 'wheel', 'flash']], join: [$('З’єднати й розкласти'), '🧩', ['paint', 'match', 'twins', 'groups', 'rank', 'gaps', 'labels']], spell: [$('Слова й літери'), '🔤', ['phrase', 'guess', 'anagram', 'typing', 'crossword', 'wordsearch']],
};
const SUBJECT_ICONS = [['матем|алгеб|геометр|math|algebr|geometr', '📐'], ['літерат|читан|literat|reading', '📚'], ['англ|німец|франц|польс|мова|english|language|vocabul|spelling|grammar', '📖'], ['істор|histor', '🏰'], ['географ|світ|geograph|general|world', '🌍'], ['біолог|природ|biolog|nature|science', '🌱'], ['фізик|хімі|physic|chemi', '🔬'], ['інформ|comput', '⌨'], ['музи|music', '🎵'], ['мистец|малюв|^art|drawing', '🎨'], ['громад|право|civic|law', '⚖'], ['здоров|безпек|health|safety', '❤'], ['фізкульт|спорт|sport|^pe$', '⚽']];
/** Категорія вправи: для дошкільнят це напрям розвитку, для школи — предмет. */
export function categoryOf(a) {
  if (isKid(a.type)) { const k = skillOf(a.type); return { key: `kid:${k}`, name: SKILLS[k][0], icon: SKILLS[k][1], kid: true }; }
  const name = a.subject.trim(), low = name.toLowerCase();
  return { key: `school:${low}`, name: name[0].toUpperCase() + name.slice(1), icon: SUBJECT_ICONS.find(([rx]) => new RegExp(rx).test(low))?.[1] ?? '📚', kid: false };
}
export const skillOf = (type) => Object.keys(SKILLS).find((k) => SKILLS[k][2].includes(type));

/** Малюнок, на якому стоять позначки: повідомляє рамці свої пропорції. Так позначки на кожному екрані стоять на тих самих місцях. */
export const pinned = (e) => {
  const i = picture(e);
  i.addEventListener('load', () => { const [w, t] = [i.naturalWidth || 1, i.naturalHeight || 1]; i.parentElement?.style.setProperty('--r', String(w / t)); i.parentElement?.style.setProperty('--nh', `${t}px`); });
  return i;
};
export const picture = (e, cls = '', alt) => h('img', { src: picUrl(e), class: `pic ${isOwn(e) ? 'own ' : ''}${cls}`, alt: alt ?? nameOf(e), draggable: 'false' });
const PIC_RX = new RegExp(`(my:[a-f0-9]{32}|txt:(?:(?!txt:|my:)[^ \\p{Extended_Pictographic}])+|${Object.keys(PICS).sort((a, b) => b.length - a.length).join('|')})\\uFE0F?`, 'u');
/** Текст, у якому символи картинок замінено самими картинками. */
/** Адреси всіх картинок, що трапляються в тексті або даних. */
export const picsIn = (t) => [...new Set(String(t).match(new RegExp(PIC_RX.source, 'gu')) ?? [])].map((x) => x.replace('\uFE0F', '')).filter((x) => isPic(x) || isOwn(x)).map(picUrl);
export const rich = (t) => { const all = String(t).split(PIC_RX).filter((x) => x && x.trim() !== ''); const lone = all.length === 1; return String(t).split(PIC_RX).map((x) => (isOwn(x) ? picture(x, `inline photo ${lone ? 'solo' : ''}`) : isPic(x) ? picture(x, 'inline') : x)).filter(Boolean); };

/** «Скільки? 🐟🐟🐟🐟🐟» на картці: предмети стоять рівними рядами під текстом і не вилазять за край. */
export function packed(t) {
  const parts = rich(t), pics = parts.filter((x) => x.tagName); if (pics.length < 2 || pics.some((x) => x.matches('.photo'))) return parts;
  const out = []; let row = null;
  for (const x of parts) { if (!x.tagName) { if (x.trim()) { row = null; out.push(h('em', null, x.trim())); } } else { if (!row) out.push(row = h('i', { class: 'pics' })); row.append(x); } }
  for (const x of out) if (x.matches('.pics')) { const n = x.childElementCount; x.style.cssText = `--c:${n < 4 ? n : Math.ceil(n / (n > 10 ? 3 : 2))}`; }
  return [h('b', { class: 'packed' }, out)];
}
/** Слово, про яке питають малечу («зайчик»), більше й кольорове: одразу видно, на що дивитися. */
export const keyed = (t) => String(t).split(/(«[^»]+»|“[^”]+”)/).filter(Boolean).flatMap((x) => (/^[«“]/.test(x) ? [h('b', { class: 'key' }, rich(x.slice(1, -1)))] : rich(x)));

/** Дошкільнята отримують зірочки, а не бали. */
export const starsOf = (g) => (g >= 10 ? 3 : g >= 6 ? 2 : 1);
export const stars = (g, cls = '') => h('span', { class: `stars ${cls}`, role: 'img', 'aria-label': pl(starsOf(g), $('зірка'), $('зірки'), $('зірок')) },
  [1, 2, 3].map((n) => picture('⭐', n > starsOf(g) ? 'off' : '', '')));

/** Клітинка-світ: на постаменті стоїть картинка вправи. Свій фон учителя лишається звичайним тлом. */
export const cell = (bg, pic, cls = '') => h('span', { class: `cell ${cls}`, 'aria-hidden': 'true' }, h('img', { src: `/bg/cell-${isMine(bg) ? 'zoshyt' : bg}.webp`, alt: '', loading: 'lazy', width: 560, height: 448, draggable: 'false' }), pic && h('i'), pic && picture(pic, 'big', ''));
/** Картка вправи: світ, у якому вона відбувається, і предмет, про який вона. */
export function notebook(a, { href: to, note, actions } = {}) {
  const [name, , icon, color] = ALL[a.type], bg = a.look?.bg ?? 'zoshyt';
  const art = h(to ? 'a' : 'div', { class: `cover ${isMine(bg) ? 'mine-bg' : `w-${bg}`}`, href: to && href(to), tabindex: to && -1, 'aria-hidden': 'true', style: isMine(bg) ? coverStyle(bg) : null }, cell(bg, a.pic ?? icon), h('span', { class: 'how', title: name }, picture(icon, '', '')), a.recent && h('span', { class: 'new-tag' }, $('Нове')));
  return h('article', { class: 'nb', style: `--cov:${color}` }, art,
    h('div', { class: 'under' }, h('h3', null, to ? link(a.title, to) : a.title), h('p', { class: 'small soft' }, h('i', { class: 'dot' }), `${name}, ${pl(a.items, $('пункт'), $('пункти'), $('пунктів'))}`), note, actions && h('div', { class: 'row' }, actions)));
}
export const phone = () => matchMedia('(max-width:700px),(max-height:500px)').matches;
/** Меню «Ще» для другорядних дій. */
export const more = (label, ...items) => {
  // На телефоні меню виїжджає знизу екрана: у полиці, яку гортають убік, його обрізало б.
  const sheet = () => {
    const list = h('div', null, ...pop.childNodes), up = h('dialog', { class: 'menu-sheet', 'aria-label': label, onclose: () => { pop.append(...list.childNodes); up.remove(); } }, h('p', null, label), list);
    // Закриваємо ще до самої дії: вона може відкрити власне вікно. Дотик повз меню теж його закриває.
    up.addEventListener('click', () => up.close(), true); document.body.append(up); up.showModal();
  };
  // На широкому екрані кнопка буває біля самого краю: тоді меню зсувається так, щоб його було видно цілком.
  const place = () => { if (!d.open) return; pop.style.translate = ''; const b = pop.getBoundingClientRect(), W = document.documentElement.clientWidth; if (b.left < 8 || b.right > W - 8) pop.style.translate = `${Math.round(b.left < 8 ? 8 - b.left : W - 8 - b.right)}px`; pop.scrollIntoView({ block: 'nearest', inline: 'nearest' }); };
  const pop = h('div', { class: 'pop' }, items), sum = h('summary', { class: 'btn quiet', 'aria-label': `${$('Ще')}. ${label}`, onclick: (e) => { if (phone()) { e.preventDefault(); sheet(); } } }, $('Ще'));
  const d = h('details', { class: 'more', ontoggle: place, onfocusout: (e) => { if (!d.contains(e.relatedTarget)) d.open = false; }, onkeydown: (e) => { if (e.key === 'Escape' && d.open) { d.open = false; sum.focus(); } } }, sum, pop);
  return d;
};

/** Список, що виїжджає знизу екрана. Дотик до пункту чи повз список закриває його. */
export function pickOne(title, items) {
  const up = h('dialog', { class: 'menu-sheet pick-sheet', translate: 'no', 'aria-label': title, onclose: () => up.remove() }, h('p', null, title), h('div', null, items));
  up.addEventListener('click', () => up.close(), true); document.body.append(up); up.showModal();
}

/** Довгий список: спершу кілька рядків, решту відкриває кнопка more. into — список або тіло таблиці. */
export function folded(into, rows, n = 8) {
  const rest = rows.length > n + 2 ? rows.slice(n) : []; into.append(...rows.slice(0, rows.length - rest.length));
  const more = rest.length > 0 && h('p', { class: 'unfold' }, btn($`Показати ще ${rest.length}`, () => { into.append(...rest); more.remove(); rest[0].querySelector('a,button')?.focus(); }));
  return { into, more };
}
export const field = (label, input, hint) => h('label', { class: 'f' }, label, hint && h('small', null, hint), input);
/** Оцінка у шкалі вчителя. average — середня з кількох робіт. */
export const gradeText = (g, average = false) => { if (g === null || g === undefined) return '–'; const v = gradeView(g, average); return typeof v === 'number' ? fmt(v) : v; };
/** Таблиця, рядки якої на телефоні стають картками: ім’я з оцінкою видно відразу, без гортання вбік. Ролі для читачів з екрана: зі зміненим display браузер про таблицю забуває. */
export function rows(table) {
  table.classList.add('rows');
  for (const [what, role] of [['thead,tbody', 'rowgroup'], ['tr', 'row'], ['th', 'columnheader'], ['td', 'cell']]) for (const e of table.querySelectorAll(what)) e.setAttribute('role', role);
  table.setAttribute('role', 'table');
  return table;
}
export const mark = (g, type) => (type && isKid(type) ? stars(g) : h('span', { class: 'mark', role: 'img', 'aria-label': $`Оцінка ${gradeText(g)}` }, gradeText(g)));
export const empty = (title, text, ...actions) => h('div', { class: 'empty' }, h('h2', null, title), h('p', { class: 'soft' }, text), ...actions);
/** Те саме з острівцем: на порожній сторінці видно, чого тут чекати. */
export const vacant = (bg, pic, ...rest) => { const box = empty(...rest); box.prepend(cell(bg, pic)); return box; };
/** Привітання на сторінках учня: лежить просто на тлі світу. */
export const banner = (title, sub, ...actions) => h('section', { class: 'hello' }, h('div', null, h('h1', null, title), sub && h('p', null, sub), actions.length > 0 && h('div', { class: 'row' }, actions)));
export const head = (title, sub, ...actions) => h('div', { class: 'head' }, h('div', null, h('h1', { title: title.length > 50 ? title : null }, title), sub && h('p', { class: 'soft' }, sub)), h('div', { class: 'row' }, ...actions));

export function modal(title, body, { ok = $('Зберегти'), cls = 'main', onok, cancel = $('Скасувати') } = {}) {
  const err = h('p', { class: 'err', role: 'alert' });
  const submit = h('button', { class: `btn ${cls}` }, ok);
  const d = h('dialog', { onclose: () => d.remove() }, h('form', {
    class: 'stack', novalidate: true,
    onsubmit: async (e) => {
      e.preventDefault();
      submit.disabled = true; err.textContent = '';
      try { await onok?.(); d.close(); } catch (x) { err.textContent = x.message; } finally { submit.disabled = false; }
    },
  }, h('h2', null, title), body, err, h('div', { class: 'row' },
    cancel && h('button', { type: 'button', class: 'btn quiet', onclick: () => d.close() }, cancel), ok && submit)));
  document.body.append(d);
  d.showModal();
  // Вікно без полів отримує фокус на кнопці внизу, і довгий текст на телефоні відкривався б з кінця.
  if (!d.contains(document.activeElement) || !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)) { d.scrollTop = 0; requestAnimationFrame(() => { d.scrollTop = 0; }); }
  return d;
}
export const ask = (title, text, ok, fn) => modal(title, h('p', null, text), { ok, cls: 'danger', onok: fn });

// ── Навігація ──
let leave = null;
/** Що зробити, коли сторінку закриють: розірвати з’єднання, зупинити таймер. */
export const onLeave = (fn) => { leave = fn; };
/** Слухач на документі живе, доки його елемент на сторінці: інакше в пам’яті лишалися б усі пройдені вправи. */
const holds = new Set();
export const listen = (el, type, fn, on = document) => { on.addEventListener(type, fn); holds.add({ el, off: () => on.removeEventListener(type, fn) }); };
export const sweep = () => { for (const x of holds) if (!x.el.isConnected) { x.off(); holds.delete(x); } };
export const runLeave = () => { const f = leave; leave = null; f?.(); };
let guard = null;
/** Сторінка з формою передає функцію, що каже, чи є незбережені зміни: true або своє запитання перед виходом. */
export const setGuard = (fn) => { guard = fn; };
export const unsaved = () => !!guard?.();
export const leaving = () => {
  const why = guard?.();
  if (why && !confirm(typeof why === 'string' ? why : $('Незбережені зміни буде втрачено. Вийти?'))) return false;
  guard = null;
  return true;
};
/** Сторінка, на якій зараз людина: шлях разом із запитом. */
export const here = () => (location.hash.startsWith('#/') ? location.hash.slice(1) : location.pathname + location.search);
/** Перейти на сторінку. Якщо вона вже відкрита, перечитує її. */
export const go = (p) => { if (!leaving()) return; if (here() !== p) history.pushState(null, '', href(p)); window.dispatchEvent(new Event('klitynka-page')); };
/** Сторінка, яку відкрили без входу: повертаємо на неї, щойно людина увійде. */
export const wanted = { page: null };
export const goHome = () => { const p = wanted.page ?? '/'; wanted.page = null; go(p); };
export const refresh = () => { if (leaving()) window.dispatchEvent(new Event('klitynka-page')); };
