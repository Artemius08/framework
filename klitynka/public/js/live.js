// Жива гра: великий екран учителя та пульт учня.
import { $, lang } from './i18n.js';
import { h, link, btn, post, api, go, field, modal, toast, onLeave, picture, rich, pl, vacant, saveCsv, ask as sure } from './ui.js';
import { rank, phrase, ticks } from './arrange.js';
import { gate, nameField, dataNote, nameKey, siteBase, isLocal, localNote } from './share.js';
import { learnNames, isPic, isOwn, bare, named } from './pics.js';
import { airOf, effect, unbroken } from './stage.js';
import { bgStyle } from './looks.js';
import { qr } from './qr.js';
import { CHARS } from './heroes.js';
import { sfx, playMusic, stopMusic } from './audio.js';

// Кожному гравцеві свій герой: за номером або ім’ям, щоб він не мінявся від запитання до запитання
const CREW = Object.keys(CHARS);
const heroOf = (key) => CREW[[...String(key)].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % CREW.length];

export const SHAPES = [['#d6284b', 'M12 3L22 20H2Z'], ['#1d5fd6', 'M12 2L22 12L12 22L2 12Z'], ['#9a6400', 'M12 2.5a9.5 9.5 0 1 0 .01 0Z'], ['#1c7c3c', 'M3 3H21V21H3Z'], ['#7337c7', 'M12 2l3 7 7 .6-5.4 4.7L18.300 22 12 17.700 5.700 22l1.700-7.700L2 9.600 9 9Z'], ['#0c7285', 'M8 2h8v6h6v8h-6v6H8v-6H2V8h6Z']];
export const shape = (k) => { const el = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); el.setAttribute('viewBox', '0 0 24 24'); el.setAttribute('aria-hidden', 'true'); const p = document.createElementNS(el.namespaceURI, 'path'); p.setAttribute('d', SHAPES[k][1]); p.setAttribute('fill', '#fff'); el.append(p); return el; };
export const optionBody = (o) => (o.pics ? h('span', { class: 'o-pics' }, o.pics.map((p) => picture(p, '', ''))) : o.pic || isPic(o.v) || isOwn(o.v) ? picture(o.pic ?? o.v) : h('span', null, rich(o.text ?? o.v)));
export const sceneOf = (x) => x && h('div', { class: 'l-scene' }, x.shadow ? picture(x.shadow, 'shadow', $('Тінь')) : x.sum ? h('div', { class: 'l-sum' }, x.sum.op === '-' ? Array.from({ length: x.sum.a }, (_, k) => h('span', { class: k >= x.sum.a - x.sum.b ? 'gone' : '' }, picture(x.sum.pic, '', '')))
  : [Array.from({ length: x.sum.a }, () => picture(x.sum.pic, '', '')), h('b', null, '+'), Array.from({ length: x.sum.b }, () => picture(x.sum.pic, '', ''))]) : [(x.row ?? x.pics).map((p) => picture(p)), x.row && h('b', null, '?')]);
export const backdrop = (el, look) => { const bg = look.bg === 'zoshyt' ? 'space' : look.bg; el.style.cssText = bgStyle(bg); return airOf(bg, look.motion); };
/** Пояснення над запитанням, коли саме слово ще не каже, що робити. */
export const leadOf = (type) => ({ match: $('Що це означає?'), crossword: $('Яке це слово?'), anagram: $('Яке це слово?'), guess: $('Яке це слово?'), twins: $('Що підходить у пару?'), rank: $('Який порядок правильний?'), multi: $('Правильних відповідей кілька'), phrase: $('Складіть речення'), typing: $('Впишіть відповідь'), gaps: $('Яке слово пропущено?') })[type];
/** Літери, рядки чи слова, з яких складають відповідь. */
export const partsOf = (q) => (q.letters ? h('div', { class: 't-letters' }, q.letters.map((c) => h('span', null, c.toUpperCase()))) : (q.steps ?? q.ticks ?? q.words) && h('div', { class: `t-words ${q.steps ? 'rows' : q.ticks ? 'rows twin' : ''}` }, (q.steps ?? q.ticks ?? q.words).map((w) => h('span', null, rich(w)))));
/** За рівних балів місце однакове. */
const placeOf = (p, all) => 1 + all.filter((x) => x.score > p.score).length;
const rightOf = (g) => (g.question.ticks ? h('div', { class: 't-words rows' }, g.answer.split('; ').map((t) => h('span', null, rich(t)))) : g.question.steps ? h('ol', null, g.answer.split(' → ').map((t) => h('li', null, rich(t)))) : h('b', null, rich(g.answer)));
/** Довге слово на кнопці в пів екрана телефону не має ламатися посередині. */
const wordy = (o) => (bare(o.text ?? o.v).split(/[\s-]+/).some((w) => w.length > 9) ? 'wordy' : '');
const askOf = (g, ...more) => h('div', { class: 'l-q' }, h('div', null, leadOf(g.type) && h('p', { class: 'l-lead' }, leadOf(g.type)), h('h1', null, rich(g.question.prompt))), more);
/** Лічильник, що сам зупиняється разом зі сторінкою. */
export function timer(left, seconds, out) {
  const until = performance.now() + left, el = h('div', { class: 'l-time', role: 'timer' }, h('b'));
  const step = () => { const ms = Math.max(0, until - performance.now()); el.style.setProperty('--p', String(ms / (seconds * 1000))); el.firstChild.textContent = String(Math.ceil(ms / 1000)); el.classList.toggle('hot', ms < 5000); };
  out.push(setInterval(step, 100)); step();
  return el;
}
function connect(url, draw, lost) {
  const timers = []; let es, slept = 0;
  const clear = () => { timers.splice(0).forEach(clearInterval); };
  const open = () => {
    es?.close(); es = new EventSource(`${url}?lang=${lang()}`);
    es.onmessage = (e) => { clear(); draw(JSON.parse(e.data), timers); };
    // Коротку втрату мережі браузер виправить сам; закрите з’єднання означає, що гри вже немає.
    es.onerror = () => { if (es.readyState === EventSource.CLOSED) { clear(); lost(); } };
  };
  // Після сну телефона з’єднання буває мертвим, хоч і вважається відкритим: нове одразу показує, що зараз у грі.
  const seen = () => {
    if (document.hidden) { slept = Date.now(); return; }
    if (slept && Date.now() - slept > 2000 && es.readyState !== EventSource.CLOSED) open();
    slept = 0;
  };
  document.addEventListener('visibilitychange', seen); open();
  const stop = () => { document.removeEventListener('visibilitychange', seen); clear(); es.close(); };
  onLeave(() => { stop(); stopMusic(); });
  return stop;
}

// ── Учитель ──
export function liveDialog(a) {
  const sec = h('select', null, [10, 20, 30, 60].map((n) => h('option', { value: n, selected: n === 20 }, $`${n} секунд`)));
  const some = [5, 10, 15, 20].filter((n) => n < a.items), limit = some.length > 0 && h('select', null, h('option', { value: 0 }, $`Усі ${a.items}`), some.map((n) => h('option', { value: n, selected: n === 15 }, $`${n} навмання`)));
  modal($`Гра з класом: «${a.title}»`, h('div', { class: 'stack' }, h('p', null, $('Запитання видно на великому екрані, а учні відповідають зі своїх телефонів чи планшетів. Чим швидша правильна відповідь, тим більше балів.')), h('div', { class: 'two-in' }, field($('Час на відповідь'), sec), limit && field($('Запитань у грі'), limit))), {
    ok: $('Відкрити гру'), onok: async () => { const r = await post('/live', { activity: a.id, seconds: Number(sec.value), limit: limit ? Number(limit.value) : 0 }); go(`/live/${r.code}`); },
  });
}
/** Після гри: які запитання варто пояснити ще раз. Імена з відповідями є лише у файлі, бо діалог видно на великому екрані. */
function reportDialog(title, { asks, players }) {
  const share = (x) => (x.of ? Math.round((x.right / x.of) * 100) : 0), hard = asks.map((x, k) => ({ ...x, k })).filter((x) => x.of).sort((a, b) => share(a) - share(b)), all = hard.length ? Math.round(hard.reduce((n, x) => n + share(x), 0) / hard.length) : 0;
  const say = (v) => (isPic(v) || isOwn(v) ? picture(v) : rich(v));
  const save = () => saveCsv(title, [[$('Учень'), $('Бали'), $('Правильно'), ...asks.map((x, k) => `${k + 1}. ${named(x.prompt)}`)], ...players.map((p) => [p.name, p.score, p.marks.filter((m) => m?.ok).length, ...p.marks.map((m) => (!m ? '' : m.ok ? $('так') : m.v ? named(m.v) : $('без відповіді')))]), ['', '', '', ...asks.map((x) => $`Відповідь: ${named(x.answer)}`)]]);
  modal($('Як упорався клас'), h('div', { class: 'stack' }, h('p', null, $`Правильних відповідей: ${all}%. Запитання починаються з найважчого.`),
    h('ol', { class: 'hard-list' }, hard.map((x) => h('li', { class: share(x) < 50 ? 'low' : '' }, h('div', null, h('b', null, `${x.k + 1}. `, rich(x.prompt)), h('span', null, $('Відповідь: '), say(x.answer)), x.trap && !x.trap.typed && h('span', { class: 'trap' }, $`Часта помилка (${x.trap.n}): `, say(x.trap.v))), h('div', { class: 'hard-n' }, h('b', { class: 'num' }, `${share(x)}%`), h('span', { class: 'num' }, $`${x.right} з ${x.of}`)), h('i', { 'aria-hidden': 'true', style: `--p:${share(x)}%` })))),
    h('p', { class: 'small soft' }, $('Імена й відповіді кожного учня є у файлі. Сайт їх не зберігає, тому завантажте файл до того, як закриєте гру.'))), { ok: $('Завантажити для Excel'), cancel: $('Закрити'), onok: save }).classList.add('mid-dialog');
}
export async function host(code) {
  const base = await siteBase(), root = h('div', { translate: 'no', class: 'live-host' }), inner = h('div', { class: 'l-in' }), url = `${base}/g/${code}`;
  let bg = null, phase = '', key = '';
  const next = (t) => btn(t, () => post(`/live/${code}/next`), 'main big');
  const close = async () => { await api('DELETE', `/live/${code}`).catch(() => {}); go('/activities'); };
  // Посеред гри кнопка стоїть поруч із «Показати відповідь»: випадковий дотик не має обривати гру всьому класу.
  const quit = () => btn($('Завершити гру'), () => (/^(ask|reveal)/.test(phase) ? sure($('Завершити гру зараз?'), $('Гра закриється в усіх учнів, а бали не збережуться.'), $('Завершити гру'), close) : close()), 'quiet');
  connect(`/api/live/${code}/host`, (g, timers) => {
    learnNames(g.names);
    if (!bg) { bg = backdrop(root, g.look) ?? h('i'); root.prepend(bg); playMusic(g.look.music); }
    const fresh = phase !== `${g.phase}${g.at}`; phase = `${g.phase}${g.at}`;
    if (fresh && g.phase === 'reveal') sfx('yes'); if (fresh && g.phase === 'end') { sfx('end'); effect(root, g.look.fx === 'none' ? 'confetti' : g.look.fx); }
    const bar = (...kids) => h('div', { class: 'l-bar' }, kids);
    // Коли заходить ще один учень, код і решта імен стоять на місці: інакше код весь час «влітає» наново.
    inner.classList.toggle('settled', g.phase === 'lobby' && !!inner.querySelector('.l-lobby'));
    if (g.phase === 'lobby') {
      inner.replaceChildren(h('div', { class: 'l-lobby' }, h('div', { class: 'l-join' }, qr(url), h('div', null, h('h1', null, g.title), h('p', null, $('Наведіть камеру на код або відкрийте '), h('b', null, `${base.replace(/^https?:\/\//, '')}/g`), $(' і введіть:')), h('div', { class: 'l-digits', role: 'img', 'aria-label': $`Код гри: ${code}` }, [...String(code)].map((d, i) => h('b', { style: `--i:${i}` }, d))), isLocal(base) && localNote())),
        h('div', { class: `l-who ${g.players.length ? 'has' : ''}` }, h('div', { class: 'l-crew', 'aria-hidden': 'true' }, ['bunny', 'fox', 'kozachka', 'dino', 'penguin', 'lion', 'robot'].map((k, i) => h('img', { src: `/game/big-${k}.webp`, alt: '', style: `--i:${i}` }))), h('h2', null, g.players.length ? $`У грі ${pl(g.players.length, $('учень'), $('учні'), $('учнів'))}` : $('Чекаємо на учнів')), h('ul', null, g.players.map((p) => h('li', null, h('button', { type: 'button', title: $('Прибрати з гри'), 'aria-label': $`Прибрати з гри: ${p.name}`, onclick: () => post(`/live/${code}/kick`, { player: p.id }).catch((e) => toast(e.message)) }, p.name)))))),
      bar(quit(), g.players.length > 0 && next([$('Почати гру'), h('span', { class: 'l-n num' }, ` · ${g.players.length}`)])));
      return;
    }
    if (g.phase === 'end') {
      const top = g.players.slice(0, 3), order = [1, 0, 2].filter((k) => top[k]);
      inner.replaceChildren(...[h('h1', { class: 'l-title' }, $('Переможці')), h('div', { class: 'podium' }, order.map((k) => h('div', { class: `p${k + 1}` }, h('img', { class: 'champ', src: `/game/big-${heroOf(top[k].id ?? top[k].name)}.webp`, alt: '' }), picture(['🥇', '🥈', '🥉'][placeOf(top[k], top) - 1], '', ''), h('b', null, top[k].name), h('span', null, pl(top[k].score, $('бал'), $('бали'), $('балів')))))),
        g.players.length > 3 && h('ol', { class: 'l-rest', start: 4 }, g.players.slice(3, 13).map((p) => h('li', { value: placeOf(p, g.players) }, h('b', null, p.name), h('span', { class: 'num' }, String(p.score))))), bar(quit(), g.report.asks.length > 0 && btn($('Як упорався клас'), () => reportDialog(g.title, g.report), 'big'), btn($('Зіграти ще раз'), () => post(`/live/${code}/again`), 'main big'))].filter(Boolean));
      return;
    }
    const q = g.question, ask = g.phase === 'ask', right = (o) => !ask && o.v === g.answer;
    // Під час відповіді оновлюється лише лічильник відповідей, щоб екран не блимав.
    if (!fresh && ask && key === phase) { inner.querySelector('.l-count').textContent = $`Відповіли ${g.answered} з ${g.players.length}`; inner.querySelector('.l-time').replaceWith(timer(g.left, g.seconds, timers)); return; }
    key = phase;
    inner.replaceChildren(...[h('div', { class: 'l-top' }, h('span', null, $`${g.at + 1} з ${g.total}`), h('span', { class: 'l-count', role: 'status' }, $`Відповіли ${g.answered} з ${g.players.length}`), h('span', null, $('Код '), h('b', { class: 'num' }, code))),
      askOf(g, ask && timer(g.left, g.seconds, timers)), q.pic && h('div', { class: 'l-pic' }, picture(q.pic)), sceneOf(q.scene),
      !q.options && ask && partsOf(q), !q.options && !ask && h('div', { class: 'l-right' }, rightOf(g), h('span', null, $`Правильно відповіли ${g.right} з ${g.players.length}`)),
      q.options && h('div', { class: `l-opts ${ask ? '' : 'shown'}` }, q.options.map((o, k) => h('div', { class: `l-opt ${right(o) ? 'right' : ''}`, style: `--tone:${SHAPES[k][0]}` }, shape(k), optionBody(o), !ask && h('em', { class: 'num', 'aria-label': $`Обрали: ${g.votes[o.v] ?? 0}` }, String(g.votes[o.v] ?? 0))))),
      !ask && g.why && h('p', { class: 'l-why' }, picture('💡', 'inline', ''), rich(g.why)),
      !ask && h('ol', { class: 'l-table' }, g.players.slice(0, 5).map((p, i) => h('li', { style: `--i:${i};--w:${Math.round((p.score / Math.max(1, g.players[0].score)) * 100)}%` }, h('i', { class: 'l-place' }, String(placeOf(p, g.players))), h('img', { src: `/game/h-${heroOf(p.id ?? p.name)}.webp`, alt: '' }), h('b', null, p.name), p.gain > 0 && h('span', { class: 'gain' }, `+${p.gain}`), h('span', { class: 'num' }, String(p.score))))),
      bar(quit(), next(ask ? $('Показати відповідь') : g.at + 1 === g.total ? $('Підсумки') : $('Наступне запитання')))].filter(Boolean));
    const opts = inner.querySelector('.l-opts'); if (opts) unbroken(opts, '.l-opt');
  }, () => inner.replaceChildren(vacant('castle', '⭐', $('Гру завершено'), $('Цієї гри вже немає. Створіть нову зі списку вправ.'), link($('До вправ'), '/activities', 'btn main'))));
  root.append(inner);
  return root;
}

// ── Учень ──
export function join(code) {
  return gate({ bg: 'space' }, $('Гра з класом'), $('Код гри показано на великому екрані'), [field($('Код гри'), h('input', { name: 'code', inputmode: 'numeric', maxlength: 7, autocomplete: 'off', class: 'codein', value: code ?? '' })), field($('Ім’я'), nameField(24)), dataNote()], $('Приєднатися'), async (d) => {
    const r = await post('/live/join', d);
    try { localStorage.setItem(nameKey, d.name.trim()); } catch { /* приватний режим */ }
    go(`/gp/${r.token}`);
  });
}
export function pad(token) {
  const root = h('div', { translate: 'no', class: 'live-pad' }), inner = h('div', { class: 'l-in' });
  let bg = null, sent = '';
  const big = (title, sub, pic, cls = '') => h('div', { class: `l-msg ${cls}` }, pic && picture(pic, '', ''), h('h1', null, title), sub && h('p', null, sub));
  const over = () => inner.replaceChildren(big($('Гру завершено'), $('Дякуємо за участь'), '🎈'), link($('На головну'), '/', 'btn main big'));
  const stop = connect(`/api/live/play/${token}`, (g, timers) => {
    if (g.phase === 'gone') { stop(); over(); return; }
    learnNames(g.names);
    if (!bg) { bg = backdrop(root, g.look) ?? h('i'); root.prepend(bg); }
    const top = h('div', { class: 'l-top' }, h('b', null, g.name), g.at >= 0 && h('span', null, $`${g.at + 1} з ${g.total}`), h('span', { class: 'num' }, pl(g.score, $('бал'), $('бали'), $('балів'))));
    if (g.phase === 'lobby') { inner.replaceChildren(top, big($('Ти у грі'), $('Чекаємо, доки вчитель почне'), '🎮')); return; }
    if (g.phase === 'end') { inner.replaceChildren(top, big(!g.score ? $('Гру зіграно') : g.place <= 3 ? $`${g.place} місце!` : $`${g.place} місце з ${g.players}`, $`Зібрано ${pl(g.score, $('бал'), $('бали'), $('балів'))}`, (g.score ? ['🥇', '🥈', '🥉'][g.place - 1] : null) ?? '🎈', 'win'), link($('На головну'), '/', 'btn main big')); if (g.score && g.place <= 3) effect(root, 'confetti'); return; }
    if (g.phase === 'reveal') {
      navigator.vibrate?.(g.correct ? 60 : [40, 60, 40]);
      const a = g.answer;
      inner.replaceChildren(top, h('div', { class: `l-msg ${g.correct ? 'good' : 'bad'}` }, h('div', { class: 'l-token', 'aria-hidden': 'true' }, picture(g.correct ? '🌟' : '🌱', '', '')), h('h1', null, g.correct ? $('Правильно!') : g.given === null ? $('Час вийшов') : $('Не цього разу')), g.correct ? h('p', null, h('b', null, `+${g.gain}`), g.streak > 1 ? $` і серія ${g.streak}` : '') : h(g.question.steps || g.question.ticks ? 'div' : 'p', { class: 'l-was' }, $('Правильно: '), g.question.steps ? rightOf(g) : isPic(a) || isOwn(a) ? picture(a) : rich(a)), g.score > 0 && h('p', null, $`Зараз ти на ${g.place} місці`)));
      return;
    }
    if (g.given !== null) { inner.replaceChildren(top, big($('Відповідь прийнято'), $('Чекаємо на інших'), '🎯')); return; }
    if (sent === String(g.at) && inner.querySelector('.l-do')) { inner.querySelector('.l-time').replaceWith(timer(g.left, g.seconds, timers)); return; }
    sent = String(g.at);
    const q = g.question, send = async (v) => { area.inert = true; try { await post(`/live/play/${token}`, { answer: v }); } catch (e) { area.inert = false; toast(e.message); } };
    const typed = () => { const input = h('input', { type: 'text', 'aria-label': $('Ваша відповідь'), placeholder: $('Ваша відповідь'), enterkeyhint: 'send', autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', maxlength: 200 }); return h('form', { class: 'l-type', onsubmit: (e) => { e.preventDefault(); if (input.value.trim()) send(input.value.trim()); } }, input, h('button', { class: 'btn main big' }, $('Відповісти'))); };
    const area = q.options ? h('div', { class: 'l-opts' }, q.options.map((o, k) => h('button', { type: 'button', class: `l-opt ${q.options.some(wordy) ? 'wordy' : ''}`, style: `--tone:${SHAPES[k][0]}`, 'aria-label': o.pics ? o.v : null, onclick: () => send(o.v) }, shape(k), optionBody(o)))) : q.steps ? rank(q, send) : q.ticks ? ticks(q, send) : q.words ? phrase(q, send) : typed();
    area.classList.add('l-do'); if (q.options) unbroken(area, '.l-opt');
    inner.replaceChildren(...[top, askOf(g, timer(g.left, g.seconds, timers)), q.pic && h('div', { class: 'l-pic' }, picture(q.pic)), sceneOf(q.scene), q.letters && partsOf(q), area].filter(Boolean));
    if (!q.options && !q.steps && !q.ticks && !q.words) area.querySelector('input').focus();
  }, over);
  inner.append(big($('Приєднуюся…')));
  root.append(inner);
  return root;
}
