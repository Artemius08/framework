const NS = 'http://www.w3.org/2000/svg';
function build(el, props, kids) {
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'value' || k === 'checked' || k === 'disabled') el[k] = v;
    else if (k === 'style') el.style.cssText = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat(9).filter((x) => x !== null && x !== undefined && x !== false));
  return el;
}
/** Текст завжди потрапляє у вузли, а не в innerHTML, тому введене користувачами не може стати розміткою. */
export const h = (tag, props, ...kids) => build(document.createElement(tag), props, kids);
export const s = (tag, props, ...kids) => build(document.createElementNS(NS, tag), props, kids);

export class ApiError extends Error { constructor(status, m) { super(m); this.status = status; } }
export async function api(method, path, body) {
  let r;
  try {
    r = await fetch(`/api${path}`, method === 'GET' ? {} : { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body ?? {}) });
  } catch { throw new ApiError(0, 'Немає зв’язку із сервером. Перевірте інтернет і спробуйте ще раз'); }
  const v = await r.json().catch(() => ({}));
  if (!r.ok) throw new ApiError(r.status, v?.error ?? 'Щось пішло не так. Спробуйте ще раз');
  return v;
}
export const get = (p) => api('GET', p);
export const post = (p, b) => api('POST', p, b);

let timer;
export function toast(m) {
  const t = document.getElementById('toast');
  t.textContent = m; t.className = 'on';
  clearTimeout(timer); timer = setTimeout(() => { t.className = ''; }, 3500);
}
/** Кнопка, що блокується на час запиту й показує помилку. */
export const btn = (label, fn, cls = '', props = {}) => h('button', {
  type: 'button', class: `btn ${cls}`, ...props,
  onclick: async (e) => {
    const b = e.currentTarget;
    b.disabled = true;
    try { await fn(e); } catch (x) { toast(x.message); } finally { b.disabled = false; }
  },
}, label);
export const link = (label, href, cls = '') => h('a', { class: cls, href: `#${href}` }, label);

export const pl = (n, one, few, many) => {
  const a = n % 10, b = n % 100;
  return `${n} ${a === 1 && b !== 11 ? one : a >= 2 && a <= 4 && (b < 12 || b > 14) ? few : many}`;
};
export const fmt = (n) => (n === null || n === undefined ? '–' : (Math.round(n * 10) / 10).toLocaleString('uk'));
export const day = (t) => new Date(t).toLocaleDateString('uk', { day: 'numeric', month: 'short' });
export const dateTime = (t) => new Date(t).toLocaleString('uk', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
export const clock = (ms) => { const x = Math.max(0, Math.round(ms / 1000)); return `${Math.floor(x / 60)}:${String(x % 60).padStart(2, '0')}`; };

export const TYPES = {
  quiz: ['Вікторина', 'Запитання з варіантами відповіді'],
  match: ['Знайди пару', 'З’єднати слово з поясненням'],
  groups: ['Групування', 'Розкласти слова за групами'],
  gaps: ['Пропущені слова', 'Вставити слова в текст'],
  truefalse: ['Правда чи неправда', 'Оцінити твердження'],
  anagram: ['Анаграма', 'Скласти слово з літер за підказкою'],
  typing: ['Впиши слово', 'Написати слово за підказкою'],
};
export const typeName = (t) => TYPES[t][0];

export const field = (label, input, hint) => h('label', { class: 'f' }, label, hint && h('small', null, hint), input);
export const mark = (g) => h('span', { class: 'mark', role: 'img', 'aria-label': `Оцінка ${g}` }, String(g));
export const empty = (title, text, ...actions) => h('div', { class: 'empty' }, h('h2', null, title), h('p', { class: 'soft' }, text), ...actions);
export const head = (title, sub, ...actions) => h('div', { class: 'head' }, h('div', null, h('h1', null, title), sub && h('p', { class: 'soft' }, sub)), h('div', { class: 'row' }, ...actions));

export function modal(title, body, { ok = 'Зберегти', cls = 'main', onok, cancel = 'Скасувати' } = {}) {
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
    cancel && h('button', { type: 'button', class: 'btn quiet', onclick: () => d.close() }, cancel), submit)));
  document.body.append(d);
  d.showModal();
  return d;
}
export const ask = (title, text, ok, fn) => modal(title, h('p', null, text), { ok, cls: 'danger', onok: fn });

// ── Навігація ──
let guard = null;
/** Сторінка з формою передає функцію, що каже, чи є незбережені зміни. */
export const setGuard = (fn) => { guard = fn; };
export const unsaved = () => !!guard?.();
export const leaving = () => {
  if (unsaved() && !confirm('Незбережені зміни буде втрачено. Вийти?')) return false;
  guard = null;
  return true;
};
export const go = (p) => { if (location.hash === `#${p}`) window.dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = p; };
export const refresh = () => window.dispatchEvent(new HashChangeEvent('hashchange'));
