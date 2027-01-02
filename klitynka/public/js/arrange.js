// Упорядкувати: розставити рядки по порядку й скласти речення зі слів.
import { $ } from './i18n.js';
import { h, s, rich } from './ui.js';
import { bare, named, hasOwn } from './pics.js';

const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
const STEP = ' → ';
const arrow = (up) => s('svg', { viewBox: '0 0 20 20', 'aria-hidden': 'true' }, s('path', { d: up ? 'M10 16V4M5 9l5-5 5 5' : 'M10 4v12M5 11l5 5 5-5' }));

/** Список, який переставляють: перетягнути або посунути стрілками. */
export function rank(item, answer) {
  let locked = false;
  const list = h('ol', { class: 'ranks', 'aria-label': $('Порядок') }), said = h('p', { class: 'sr', role: 'status' });
  const all = () => [...list.children];
  /** Рядки, що змінили місце, під’їжджають, а не стрибають. */
  const slide = (change, skip) => {
    const was = new Map(all().map((x) => [x, x.getBoundingClientRect().top])); change();
    if (calm()) return;
    for (const x of all()) { const d = was.get(x) - x.getBoundingClientRect().top; if (d && x !== skip) x.animate([{ transform: `translateY(${d}px)` }, { transform: 'none' }], { duration: 200, easing: 'cubic-bezier(.3,1,.4,1)' }); }
  };
  const ends = () => all().forEach((x, k, a) => { const [up, down] = x.querySelectorAll('button'); up.disabled = locked || !k; down.disabled = locked || k === a.length - 1; });
  const move = (x, d) => {
    const next = d < 0 ? x.previousElementSibling : x.nextElementSibling; if (!next) return;
    slide(() => (d < 0 ? next.before(x) : next.after(x))); ends();
    const [up, down] = x.querySelectorAll('button'), b = d < 0 ? up : down; (b.disabled ? (d < 0 ? down : up) : b).focus({ preventScroll: true });
    said.textContent = $`${named(x.dataset.v)}: місце ${all().indexOf(x) + 1}`;
  };
  const drag = (x, e) => {
    if (locked || e.button || e.target.closest('button')) return;
    // Пальцем тягнемо лише за ручку, щоб сторінку можна було гортати.
    if (e.pointerType !== 'mouse' && !e.target.closest('.grip')) return;
    const id = e.pointerId; if (x.classList.contains('held')) return;
    // Поле буває збільшене: рух пальця переводимо в його власні пікселі.
    const z = x.getBoundingClientRect().height / x.offsetHeight || 1;
    e.preventDefault(); x.setPointerCapture(id); x.classList.add('held');
    let from = e.clientY / z;
    // Слухаємо весь документ: щойно картка міняється місцем із сусідньою, браузер забирає в неї мишу.
    const go = (m) => {
      if (m.pointerId !== id) return;
      if (!x.isConnected || (m.pointerType === 'mouse' && !m.buttons)) { stop(m); return; }
      if (!x.hasPointerCapture(id)) { try { x.setPointerCapture(id); } catch { /* дотик уже закінчився */ } }
      let shift = m.clientY / z - from;
      const me = x.offsetHeight;
      const place = (d, y) => { const at = x.offsetTop; slide(() => (d < 0 ? y.before(x) : y.after(x)), x); from += x.offsetTop - at; shift = m.clientY / z - from; };
      // Швидкий рух перескакує кілька рядків за раз.
      for (let k = all().length; k > 0; k--) {
        const prev = x.previousElementSibling, next = x.nextElementSibling;
        if (prev && shift < -(prev.offsetHeight / 2 + 6)) place(-1, prev); else if (next && shift > next.offsetHeight / 2 + 6) place(1, next); else break;
      }
      x.style.transform = `translateY(${Math.max(-me, Math.min(me, shift))}px)`;
    };
    const stop = (m) => { if (m.pointerId !== id) return; x.classList.remove('held'); x.style.transform = ''; ends(); for (const t of ['pointermove', 'pointerup', 'pointercancel']) document.removeEventListener(t, t === 'pointermove' ? go : stop); };
    document.addEventListener('pointermove', go); document.addEventListener('pointerup', stop); document.addEventListener('pointercancel', stop);
  };
  list.append(...item.steps.map((t) => { const x = h('li', { onpointerdown: (e) => drag(x, e) }, h('i', { class: 'grip', 'aria-hidden': 'true' }), h('span', null, rich(t)),
    h('span', { class: 'updown' }, h('button', { type: 'button', 'aria-label': $`${named(t)}: вище`, onclick: () => move(x, -1) }, arrow(true)), h('button', { type: 'button', 'aria-label': $`${named(t)}: нижче`, onclick: () => move(x, 1) }, arrow(false)))); x.dataset.v = t; return x; }));
  const lock = (r) => {
    locked = true; ends(); list.classList.add('shut'); ready.remove();
    if (!r?.answer && !r?.correct) return;
    const right = r.correct ? all().map((x) => x.dataset.v) : r.answer.split(STEP);
    all().forEach((x, k) => x.classList.add(x.dataset.v === right[k] ? 'y' : 'n'));
  };
  const ready = h('button', { type: 'button', class: 'btn main big', onclick: () => answer(all().map((x) => x.dataset.v).join(STEP), lock) }, $('Перевірити'));
  ends();
  const box = h('div', { class: 'rankbox' }, list, said, ready); box.lock = lock;
  return box;
}

/** Кілька правильних: позначити все, що підходить, і лише тоді перевірити. */
export function ticks(item, answer) {
  const on = new Set(); let locked = false;
  const buttons = item.ticks.map((t, k) => h('button', { type: 'button', class: 'tick', role: 'checkbox', 'aria-checked': 'false', onclick: () => { if (locked) return; if (!on.delete(k)) on.add(k); draw(); } }, h('i', { 'aria-hidden': 'true' }), h('span', null, rich(t))));
  const draw = () => { buttons.forEach((b, k) => b.setAttribute('aria-checked', String(on.has(k)))); ready.disabled = locked || !on.size; };
  const lock = (r) => {
    locked = true; draw(); ready.remove(); buttons.forEach((b) => { b.disabled = true; });
    if (r?.correct === undefined || r.saved) return;
    const right = r.correct ? [...on].map((k) => item.ticks[k]) : r.answer?.split('; ');
    if (right) buttons.forEach((b, k) => { const yes = right.includes(item.ticks[k]); if (yes || on.has(k)) b.classList.add(yes ? on.has(k) ? 'y' : 'm' : 'n'); if (yes && !on.has(k)) b.append(h('small', null, $('теж правильна'))); });
  };
  const ready = h('button', { type: 'button', class: 'btn main big', onclick: () => answer(item.ticks.filter((_, k) => on.has(k)).join('; '), lock) }, $('Перевірити'));
  draw();
  const box = h('div', { class: 'tickbox' }, h('p', { class: 'soft small' }, $('Позначте всі правильні відповіді')), h('div', { class: `ticks ${item.ticks.some((t) => bare(t).length > 34) ? 'long' : ''} ${item.ticks.some(hasOwn) ? 'shots' : ''}`, role: 'group', 'aria-label': $('Варіанти') }, buttons), ready); box.lock = lock;
  return box;
}

/** Слова стають у рядок у тому порядку, у якому їх натискають. */
export function phrase(item, answer) {
  const n = item.words.length, picked = []; let locked = false;
  const line = h('div', { class: 'phrase', role: 'group', 'aria-label': $('Ваше речення') }), src = h('div', { class: 'phrase src', role: 'group', 'aria-label': $('Слова') });
  const word = (k, extra) => h('button', { type: 'button', class: 'word', disabled: locked, ...extra }, item.words[k]);
  const draw = () => {
    line.replaceChildren(...(picked.length ? picked.map((k, at) => word(k, { 'aria-label': $`${item.words[k]}: прибрати`, onclick: () => { picked.splice(at, 1); draw(); (line.children[Math.min(at, picked.length - 1)] ?? src.querySelector('button'))?.focus?.({ preventScroll: true }); } })) : [h('span', { class: 'soft' }, $('Натискайте слова по черзі'))]), ...(picked.length === n && item.tail ? [h('b', null, item.tail)] : []));
    src.replaceChildren(...item.words.map((_, k) => word(k, { disabled: locked || picked.includes(k), onclick: () => { picked.push(k); draw(); if (picked.length === n) ready.focus({ preventScroll: true }); else src.querySelector('button:not(:disabled)')?.focus({ preventScroll: true }); } })));
    ready.disabled = locked || picked.length < n; src.hidden = locked;
  };
  const lock = (r) => { locked = true; draw(); ready.remove(); if (r?.correct) line.classList.add('y'); else if (r && !r.saved) line.classList.add('n'); };
  const ready = h('button', { type: 'button', class: 'btn main big', onclick: () => answer(picked.map((k) => item.words[k]).join(' '), lock) }, $('Перевірити'));
  draw();
  const box = h('div', { class: 'phrasebox' }, line, src, ready); box.lock = lock;
  return box;
}
