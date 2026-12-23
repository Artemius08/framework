import { h, s, btn, toast, clock, pl, picture, rich, stars, starsOf, speak } from './ui.js';

/**
 * Програвач вправи. check(item, answer) → {correct, answer?}; finish() викликається один раз.
 * Однаково працює для демо, перегляду вчителем і спроби учня.
 */
export function player(view, { check, finish, left = null, answered = [], finishLabel = 'Показати результат' }) {
  const total = view.items.length;
  const results = new Map(answered.map((a) => [a.item, a]));
  const cells = h('div', { class: 'cells', role: 'img' });
  const timeEl = h('span', { class: 'num' });
  const body = h('div');
  const root = h('div', { class: `book play ${view.kid ? 'kid' : ''}` }, h('div', { class: 'pbar' }, cells, timeEl), body);
  let over = false, current = null;

  const drawCells = () => {
    cells.setAttribute('aria-label', `Виконано ${results.size} із ${total}`);
    cells.replaceChildren(...view.items.map(({ i }) => {
      const r = results.get(i);
      return h('i', { class: `${r ? (r.correct ? 'y' : 'n') : ''} ${i === current ? 'now' : ''}` }, r ? (r.correct ? '✓' : view.kid ? '' : '✗') : '');
    }));
  };
  const end = async () => {
    if (over) return;
    over = true; clearInterval(tick);
    try { await finish(results); } catch (e) { over = false; toast(e.message); }
  };
  const send = async (item, answer) => {
    try {
      const r = { item, given: answer, ...(await check(item, answer)) };
      results.set(item, r); drawCells();
      return r;
    } catch (e) {
      if (e.status === 409) { toast('Час вийшов'); end(); } else toast(e.message);
      return null;
    }
  };
  const verdict = (r, prefix = '') => (view.kid ? h('p', { class: r.correct ? 'good' : '' }, r.correct ? 'Молодець!' : r.answer ? 'Майже! Подивись, яка відповідь правильна' : 'Майже! Спробуймо далі') : h('p', { class: r.correct ? 'good' : 'bad' },
    r.correct ? `${prefix}Правильно` : r.answer ? `${prefix}Неправильно. Відповідь: ${r.answer}` : `${prefix}Неправильно`));

  let tick;
  if (left !== null) {
    const until = performance.now() + left;
    const step = () => {
      if (!root.isConnected && performance.now() > until - left + 2000) return clearInterval(tick);
      const ms = until - performance.now();
      timeEl.textContent = ms < 36e5 ? `Залишилося ${clock(ms)}` : '';
      if (ms <= 0) end();
    };
    tick = setInterval(step, 500); step();
  }

  // ── По одному запитанню ──
  function sequential() {
    const next = view.items.find(({ i }) => !results.has(i));
    if (!next) { current = null; drawCells(); body.replaceChildren(h('p', { class: 'q' }, 'Усі відповіді дано'), btn(finishLabel, end, 'main big')); return; }
    current = next.i; drawCells();
    const fb = h('div', { class: 'fb', 'aria-live': 'polite' });
    let busy = false;
    const answer = async (value, paint) => {
      if (busy) return;
      busy = true;
      const r = await send(next.i, value);
      if (!r) { busy = false; return; }
      paint(r);
      if (view.kid) speak(r.correct ? 'Молодець!' : 'Майже!');
      const last = results.size === total;
      const b = btn(last ? finishLabel : 'Далі', last ? end : sequential, 'main big');
      fb.replaceChildren(verdict(r), b);
      b.focus({ preventScroll: true });
    };
    const area = view.type === 'anagram' ? anagram(next, answer) : view.type === 'typing' ? typing(answer) : options(next, answer);
    const ask = h('p', { class: 'q' }, next.prompt);
    body.replaceChildren(...(view.kid ? [h('div', { class: 'askrow' }, h('button', { type: 'button', class: 'say', 'aria-label': 'Послухати завдання', onclick: () => speak(next.prompt, true) }, picture('🔊', '', '')), ask), scene(next.scene)].filter(Boolean) : [ask]), area, fb);
    if (view.kid) speak(next.prompt);
    if (view.type === 'typing' && root.isConnected) area.querySelector('input').focus();
  }
  const scene = (x) => x && h('div', { class: `scene ${x.row ? 'series' : ''}` }, x.shadow ? picture(x.shadow, 'shadow', 'Тінь')
    : [(x.row ?? x.pics).map((p) => picture(p)), x.row && h('span', { class: 'next', 'aria-label': 'Що далі?' }, '?')]);
  function options(item, answer) {
    const opts = item.options.map((o) => (typeof o === 'string' ? { v: o } : o));
    const buttons = opts.map((o, n) => h('button', { class: `opt ${o.pics ? 'many' : ''}`, type: 'button', 'aria-label': o.pics ? o.v : null, onclick: () => answer(o.v, (r) => {
      buttons.forEach((b, k) => {
        b.disabled = true;
        const state = opts[k].v === o.v ? (r.correct ? 'y' : 'n') : opts[k].v === r.answer ? 'y' : '';
        if (state) b.classList.add(state);
        if (state && !view.kid) b.firstChild.textContent = state === 'y' ? '✓' : '✗';
      });
    }) }, !view.kid && h('kbd', null, String(n + 1)), o.pics ? o.pics.map((p) => picture(p, '', '')) : o.pic ? picture(o.pic) : h('span', null, o.text ?? o.v)));
    return h('div', { class: 'opts' }, buttons);
  }
  root.tabIndex = -1;
  const onKey = (e) => {
    if (!root.isConnected) return document.removeEventListener('keydown', onKey);
    if (e.target.matches?.('input,textarea,select') || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return;
    if (/^[1-6]$/.test(e.key)) root.querySelectorAll('.opt')[e.key - 1]?.click();
  };
  document.addEventListener('keydown', onKey);

  function anagram(item, answer) {
    const picked = [];
    const word = h('div', { class: 'letters', 'aria-label': 'Ваше слово' }), src = h('div', { class: 'letters src' });
    let locked = false;
    const draw = () => {
      word.replaceChildren(...item.letters.map((_, k) => (k < picked.length
        ? h('button', { type: 'button', disabled: locked, 'aria-label': `Прибрати ${item.letters[picked[k]]}`, onclick: () => { picked.splice(k, 1); draw(); } }, item.letters[picked[k]].toUpperCase())
        : h('span'))));
      src.replaceChildren(...item.letters.map((c, k) => h('button', { type: 'button', disabled: locked || picked.includes(k), onclick: () => {
        picked.push(k); draw();
        if (picked.length === item.letters.length) submit.focus(); else src.querySelector('button:not(:disabled)')?.focus();
      } }, c.toUpperCase())));
      submit.disabled = locked || picked.length < item.letters.length;
    };
    const submit = h('button', { type: 'button', class: 'btn main', onclick: () => answer(picked.map((k) => item.letters[k]).join(''), () => { locked = true; draw(); }) }, 'Перевірити');
    draw();
    return h('div', null, word, src, submit);
  }
  function typing(answer) {
    const input = h('input', { 'aria-label': 'Ваша відповідь', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', maxlength: 200 });
    const b = h('button', { class: 'btn main' }, 'Перевірити');
    return h('form', { class: 'typeform', onsubmit: (e) => {
      e.preventDefault();
      if (input.value.trim()) answer(input.value, () => { input.disabled = true; b.disabled = true; });
    } }, input, b);
  }

  // ── Усе на одному полі: обрати картку, потім місце (або перетягнути) ──
  function board() {
    const isGroups = view.type === 'groups';
    let pool = isGroups ? view.items.map((x) => ({ text: x.prompt, item: x.i })) : view.pool.map((text) => ({ text }));
    const drop = (text) => { const k = pool.findIndex((t) => t.text === text); if (k >= 0) pool.splice(k, 1); };
    const settle = (r) => {
      if (isGroups) pool = pool.filter((t) => t.item !== r.item);
      else if (r.correct) drop(r.given);
      else if (r.answer) drop(r.answer);
    };
    results.forEach(settle);
    let picked = null, busy = false, last = null;
    const place = async (target) => {
      if (busy) return;
      if (!picked) { toast('Спершу оберіть картку'); return; }
      busy = true;
      const tile = picked;
      const r = await send(isGroups ? tile.item : target, isGroups ? target : tile.text);
      busy = false;
      if (!r) return;
      picked = null; last = isGroups ? `«${tile.text}»: ` : ''; settle(r); draw(r);
    };
    const over_ = { ondragover: (e) => { e.preventDefault(); } };
    const slot = (i) => {
      const r = results.get(i);
      if (!r) return h('button', { type: 'button', class: 'slot', 'aria-label': 'Порожнє місце', onclick: () => place(i), ...over_, ondrop: (e) => { e.preventDefault(); place(i); } });
      return h('button', { type: 'button', class: `slot ${r.correct ? 'y' : 'n'}`, disabled: true },
        r.correct ? `✓ ${r.given}` : ['✗ ', h('s', null, r.given), r.answer && [' ', h('b', null, r.answer)]]);
    };
    function draw(r) {
      drawCells();
      const tiles = h('div', { class: 'tiles', 'aria-label': 'Картки' }, pool.map((t) => h('button', {
        type: 'button', class: 'tile', draggable: 'true', 'aria-pressed': String(picked === t),
        onclick: () => { picked = picked === t ? null : t; draw(r); body.querySelector('.tile[aria-pressed=true]')?.focus(); },
        ondragstart: (e) => { picked = t; e.dataTransfer.setData('text/plain', t.text); field.classList.add('armed'); },
      }, t.text)));
      const field = view.type === 'match'
        ? h('ul', { class: 'slots' }, view.items.map((x) => h('li', null, h('span', { class: 'p' }, x.prompt), slot(x.i))))
        : isGroups ? h('div', { class: 'groups' }, view.groups.map((g) => h('div', {
          class: 'group', role: 'button', tabindex: 0, 'aria-label': `Група ${g}`, onclick: () => place(g), ...over_,
          ondrop: (e) => { e.preventDefault(); place(g); },
          onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); place(g); } },
        }, h('h3', null, g), view.items.filter((x) => results.get(x.i)?.given === g).map((x) => {
          const ok = results.get(x.i).correct;
          return h('span', { class: `done ${ok ? 'y' : 'n'}` }, ok ? `✓ ${x.prompt}` : ['✗ ', h('s', null, x.prompt)]);
        }))))
          : h('div', { class: 'gaptext' }, view.parts.map((p) => (typeof p === 'string' ? p : slot(p.gap))));
      field.classList.toggle('armed', !!picked);
      const all = results.size === total;
      body.replaceChildren(
        h('p', { class: 'q' }, all ? 'Усе на місцях' : isGroups ? 'Розкладіть слова за групами' : view.type === 'match' ? 'Доберіть пару до кожного слова' : 'Вставте слова в текст'),
        ...(isGroups ? [all ? null : tiles, field] : [field, all ? null : tiles]).filter(Boolean),
        h('div', { class: 'fb', 'aria-live': 'polite' }, r ? verdict(r, last) : h('p', { class: 'soft small' }, 'Натисніть картку, а потім місце для неї, або перетягніть'),
          all && btn(finishLabel, end, 'main big')));
    }
    draw(null);
  }

  if (['match', 'groups', 'gaps'].includes(view.type)) board(); else sequential();
  return root;
}

export const bigMark = (g) => h('div', { class: 'bigmark', role: 'img', 'aria-label': `Оцінка ${g} з 12` }, String(g),
  s('svg', { viewBox: '0 0 170 150', 'aria-hidden': 'true' }, s('path', { pathLength: 1, d: 'M112 12C62 -6 12 26 9 76c-3 46 46 68 90 61 42-7 66-40 61-75C155 26 112 4 66 16' })));

const PRAISE = ['', 'Гарний початок!', 'Дуже добре!', 'Чудово!'];
export function resultView(r, ...actions) {
  if (r.kid) {
    speak(PRAISE[starsOf(r.grade)]);
    return h('div', { class: 'book play kid final' }, stars(r.grade, 'huge'), h('h1', null, PRAISE[starsOf(r.grade)]), h('div', { class: 'row' }, ...actions));
  }
  return h('div', { class: 'book play' },
    h('div', { class: 'res' }, bigMark(r.grade), h('div', { class: 'txt' },
      h('h1', null, r.grade >= 10 ? 'Чудова робота' : r.grade >= 7 ? 'Гарний результат' : r.grade >= 4 ? 'Є над чим попрацювати' : 'Варто повторити тему'),
      h('p', { class: 'soft' }, `${pl(r.score, 'правильна відповідь', 'правильні відповіді', 'правильних відповідей')} з ${r.max}${r.duration ? `, час ${clock(r.duration)}` : ''}`),
      h('div', { class: 'row' }, ...actions))),
    r.review && h('ol', { class: 'review' }, r.review.map((x) => h('li', null,
      h('b', { class: x.correct ? '' : 'err', style: x.correct ? 'color:var(--ok)' : '', 'aria-label': x.correct ? 'Правильно' : 'Неправильно' }, x.correct ? '✓' : '✗'),
      h('div', null, h('div', { style: 'font-weight:550' }, rich(x.prompt)),
        h('div', { class: 'small soft' }, x.given === null ? 'Без відповіді' : `Ваша відповідь: ${x.given}`, !x.correct && x.answer ? `. Правильно: ${x.answer}` : ''))))));
}
