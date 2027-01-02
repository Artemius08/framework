// Вгадати слово по літерах: кожна літера, якої немає, відпускає кульку. І пари на перевернутих картках зі словами.
import { $ } from './i18n.js';
import { h, picture, packed, listen } from './ui.js';
import { isPic, isOwn, bare, named } from './pics.js';
import { seal, BALLOONS } from './seal.js';
import { memoCols } from './kidplay.js';
import { byKey } from './layout.js';

export function guess(item, answer, cue = () => {}) {
  const open = item.slots.map((x) => x.c ?? null), tried = new Map(); let misses = 0, locked = false, truth = null;
  const word = h('div', { class: 'gword', role: 'img' }), keys = h('div', { class: 'gkeys', role: 'group', 'aria-label': $('Літери') }), said = h('p', { class: 'sr', role: 'status' });
  const air = h('div', { class: 'gair', 'aria-hidden': 'true' }, Array.from({ length: BALLOONS }, (_, k) => h('span', { style: `--k:${k}` }, picture('🎈', '', '')))), again = h('div', { class: 'row' });
  const draw = () => {
    const line = [], real = truth && [...truth];
    item.slots.forEach((x, k) => {
      if (x.c === ' ' || !line.length) line.push([]); if (x.c === ' ') return;
      line.at(-1).push(h('span', { class: x.c ? 'fix' : open[k] ? 'on' : real ? 'late' : '' }, (open[k] ?? real?.[k] ?? '').toUpperCase()));
    });
    word.replaceChildren(...line.map((w) => h('span', { class: 'gpart' }, w)));
    word.setAttribute('aria-label', $`Слово: ${open.map((c) => (c === ' ' ? ',' : c ?? $('порожньо'))).join(' ')}`);
    [...air.children].forEach((b, k) => b.classList.toggle('flew', k >= BALLOONS - misses));
    [...keys.children].forEach((b) => { const v = tried.get(b.dataset.c); b.disabled = locked || v !== undefined; b.classList.toggle('y', v === true); b.classList.toggle('n', v === false); });
  };
  const lock = (r) => { locked = true; document.removeEventListener('keydown', typed); if (r?.answer) truth = r.answer.toLowerCase(); draw(); };
  const finish = async () => {
    locked = true; draw(); let sent = false; again.replaceChildren();
    await answer(open.map((c) => c ?? '_').join(''), (r) => { sent = true; lock(r); });
    // Відповідь не дійшла до сервера: її можна надіслати ще раз.
    if (!sent) again.replaceChildren(h('button', { type: 'button', class: 'btn main', onclick: finish }, $('Перевірити')));
  };
  const press = (c) => {
    if (locked || tried.has(c)) return;
    const hits = item.slots.flatMap((x, k) => (x.m && x.m === seal(item.salt, k, c) ? [k] : []));
    tried.set(c, hits.length > 0); for (const k of hits) open[k] = c; if (!hits.length) misses++;
    const over = misses >= BALLOONS || open.every(Boolean), focus = keys.contains(document.activeElement);
    cue(hits.length ? 'tap' : 'balloons'); said.textContent = hits.length ? $`Є літера ${c}` : $`Літери ${c} немає. Лишилося кульок: ${BALLOONS - misses}`;
    draw(); if (over) finish(); else if (focus) keys.querySelector('button:not(:disabled)')?.focus({ preventScroll: true });
  };
  const typed = (e) => {
    if (!keys.isConnected) return;
    if (e.target.matches?.('input,textarea,select') || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return;
    const key = e.key.toLowerCase(), c = [...key].length === 1 && item.abc.includes(key) ? key : byKey(e, item.abc.includes('ю') ? 'uk' : 'en'); if (c && item.abc.includes(c)) { e.preventDefault(); press(c); }
  };
  listen(keys, 'keydown', typed);
  keys.append(...[...item.abc].map((c) => h('button', { type: 'button', 'data-c': c, onclick: () => press(c) }, c.toUpperCase())));
  draw();
  const box = h('div', { class: 'guess' }, air, word, said, keys, again); box.lock = lock;
  return box;
}

/** Синя картка — слово, жовта — його пара. */
export function twins(view, { send, results, after, tap }) {
  const found = new Set(results.keys()); let open = [], busy = false, moves = 0;
  const count = h('p', { class: 'moves', role: 'status' }), n = view.cards.length;
  const size = (s, t = bare(s)) => (t.length > 34 ? 'tiny' : t.length > 14 || t.split(/[\s-]/).some((w) => w.length > 9) ? 'small' : '');
  const cards = view.cards.map((x, k) => h('button', { type: 'button', class: `flip word ${x.b ? 'gold' : ''}`, onclick: async () => {
    if (busy || open.includes(k) || found.has(x.i)) return;
    tap(); open.push(k); draw();
    if (open.length < 2) return;
    busy = true; moves++; count.textContent = $`Ходів: ${moves}`;
    const [p, q] = open.map((o) => view.cards[o]);
    if (p.i === q.i) { const r = await send(p.i, (p.b ? p : q).t); if (r) { found.add(p.i); after(r); } } else await new Promise((ok) => setTimeout(ok, 1300));
    open = []; busy = false; draw();
  } }, h('span', { class: 'back-side' }), h('span', { class: `face ${size(x.t)}` }, isPic(x.t) || isOwn(x.t) ? picture(x.t, '', '') : h('b', null, packed(x.t)))));
  const draw = () => cards.forEach((b, k) => {
    const x = view.cards[k], up = open.includes(k) || found.has(x.i); b.classList.toggle('up', up); b.classList.toggle('got', found.has(x.i));
    b.setAttribute('aria-label', up ? named(x.t) : x.b ? $`Жовта картка ${k + 1}` : $`Синя картка ${k + 1}`);
  });
  draw();
  return h('div', { class: 'twinbox' }, h('div', { class: 'memo words', style: memoCols(n) }, cards), count);
}
