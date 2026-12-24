// Жива гра: великий екран учителя та пульт учня.
import { $, lang } from './i18n.js';
import { h, link, btn, post, api, go, field, modal, toast, onLeave, picture, rich, pl, empty } from './ui.js';
import { gate, nameField, nameKey, siteBase, isLocal, localNote } from './share.js';
import { learnNames, isPic, isOwn } from './pics.js';
import { airOf, effect } from './stage.js';
import { bgStyle } from './looks.js';
import { qr } from './qr.js';
import { sfx, playMusic, stopMusic } from './audio.js';

export const SHAPES = [['#d6284b', 'M12 3L22 20H2Z'], ['#1d5fd6', 'M12 2L22 12L12 22L2 12Z'], ['#9a6400', 'M12 2.5a9.5 9.5 0 1 0 .01 0Z'], ['#1c7c3c', 'M3 3H21V21H3Z'], ['#7337c7', 'M12 2l3 7 7 .6-5.4 4.7L18.300 22 12 17.700 5.700 22l1.700-7.700L2 9.600 9 9Z'], ['#0c7285', 'M8 2h8v6h6v8h-6v6H8v-6H2V8h6Z']];
export const shape = (k) => { const el = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); el.setAttribute('viewBox', '0 0 24 24'); el.setAttribute('aria-hidden', 'true'); const p = document.createElementNS(el.namespaceURI, 'path'); p.setAttribute('d', SHAPES[k][1]); p.setAttribute('fill', '#fff'); el.append(p); return el; };
export const optionBody = (o) => (o.pics ? h('span', { class: 'o-pics' }, o.pics.map((p) => picture(p, '', ''))) : o.pic || isPic(o.v) || isOwn(o.v) ? picture(o.pic ?? o.v) : h('span', null, o.text ?? o.v));
export const sceneOf = (x) => x && h('div', { class: 'l-scene' }, x.shadow ? picture(x.shadow, 'shadow', $('Тінь')) : x.sum ? h('div', { class: 'l-sum' }, x.sum.op === '-' ? Array.from({ length: x.sum.a }, (_, k) => h('span', { class: k >= x.sum.a - x.sum.b ? 'gone' : '' }, picture(x.sum.pic, '', '')))
  : [Array.from({ length: x.sum.a }, () => picture(x.sum.pic, '', '')), h('b', null, '+'), Array.from({ length: x.sum.b }, () => picture(x.sum.pic, '', ''))]) : [(x.row ?? x.pics).map((p) => picture(p)), x.row && h('b', null, '?')]);
export const backdrop = (el, look) => { const bg = look.bg === 'zoshyt' ? 'space' : look.bg; el.style.cssText = bgStyle(bg); return airOf(bg, look.motion); };
/** Лічильник, що сам зупиняється разом зі сторінкою. */
export function timer(left, seconds, out) {
  const until = performance.now() + left, el = h('div', { class: 'l-time', role: 'timer' }, h('b'));
  const step = () => { const ms = Math.max(0, until - performance.now()); el.style.setProperty('--p', String(ms / (seconds * 1000))); el.firstChild.textContent = String(Math.ceil(ms / 1000)); el.classList.toggle('hot', ms < 5000); };
  out.push(setInterval(step, 100)); step();
  return el;
}
function connect(url, draw, lost) {
  const es = new EventSource(`${url}?lang=${lang()}`), timers = [];
  const clear = () => { timers.splice(0).forEach(clearInterval); };
  es.onmessage = (e) => { clear(); draw(JSON.parse(e.data), timers); };
  // Коротку втрату мережі браузер виправить сам; закрите з’єднання означає, що гри вже немає.
  es.onerror = () => { if (es.readyState === EventSource.CLOSED) { clear(); lost(); } };
  const stop = () => { clear(); es.close(); };
  onLeave(() => { stop(); stopMusic(); });
  return stop;
}

// ── Учитель ──
export function liveDialog(a) {
  const sec = h('select', null, [10, 20, 30, 60].map((n) => h('option', { value: n, selected: n === 20 }, $`${n} секунд`)));
  modal($`Гра з класом: «${a.title}»`, h('div', { class: 'stack' }, h('p', null, $('Запитання видно на великому екрані, а учні відповідають зі своїх телефонів чи планшетів. Чим швидша правильна відповідь, тим більше балів.')), field($('Час на відповідь'), sec)), {
    ok: $('Відкрити гру'), onok: async () => { const r = await post('/live', { activity: a.id, seconds: Number(sec.value) }); go(`/live/${r.code}`); },
  });
}
export async function host(code) {
  const base = await siteBase(), root = h('div', { class: 'live-host' }), inner = h('div', { class: 'l-in' }), url = `${base}/#/g/${code}`;
  let bg = null, phase = '', key = '';
  const next = (t) => btn(t, () => post(`/live/${code}/next`), 'main big');
  const quit = () => btn($('Завершити гру'), async () => { await api('DELETE', `/live/${code}`).catch(() => {}); go('/activities'); }, 'quiet');
  const code_ = () => h('b', { class: 'l-code' }, `${code.slice(0, 3)} ${code.slice(3)}`);
  connect(`/api/live/${code}/host`, (g, timers) => {
    learnNames(g.names);
    if (!bg) { bg = backdrop(root, g.look) ?? h('i'); root.prepend(bg); playMusic(g.look.music); }
    const fresh = phase !== `${g.phase}${g.at}`; phase = `${g.phase}${g.at}`;
    if (fresh && g.phase === 'reveal') sfx('yes'); if (fresh && g.phase === 'end') { sfx('end'); effect(root, g.look.fx === 'none' ? 'confetti' : g.look.fx); }
    const bar = (...kids) => h('div', { class: 'l-bar' }, kids);
    if (g.phase === 'lobby') {
      inner.replaceChildren(h('div', { class: 'l-lobby' }, h('div', { class: 'l-join' }, qr(url), h('div', null, h('h1', null, g.title), h('p', null, $('Наведіть камеру на код або відкрийте '), h('b', null, `${base.replace(/^https?:\/\//, '')}/#/g`), $(' і введіть:')), code_(), isLocal(base) && localNote())),
        h('div', { class: 'l-who' }, h('h2', null, g.players.length ? $`У грі ${pl(g.players.length, $('учень'), $('учні'), $('учнів'))}` : $('Чекаємо на учнів')), h('ul', null, g.players.map((p) => h('li', null, h('button', { type: 'button', title: $('Прибрати з гри'), 'aria-label': $`Прибрати з гри: ${p.name}`, onclick: () => post(`/live/${code}/kick`, { player: p.id }).catch((e) => toast(e.message)) }, p.name)))))),
      bar(quit(), g.players.length > 0 && next($('Почати гру'))));
      return;
    }
    if (g.phase === 'end') {
      const top = g.players.slice(0, 3), order = [1, 0, 2].filter((k) => top[k]);
      inner.replaceChildren(h('h1', { class: 'l-title' }, $('Переможці')), h('div', { class: 'podium' }, order.map((k) => h('div', { class: `p${k + 1}` }, picture(['🥇', '🥈', '🥉'][k], '', ''), h('b', null, top[k].name), h('span', null, pl(top[k].score, $('бал'), $('бали'), $('балів')))))),
        g.players.length > 3 && h('ol', { class: 'l-rest', start: 4 }, g.players.slice(3, 13).map((p) => h('li', null, h('b', null, p.name), h('span', { class: 'num' }, String(p.score))))), bar(btn($('До вправ'), () => go('/activities'), 'main big')));
      return;
    }
    const q = g.question, ask = g.phase === 'ask', right = (o) => !ask && o.v === g.answer;
    // Під час відповіді оновлюється лише лічильник відповідей, щоб екран не блимав.
    if (!fresh && ask && key === phase) { inner.querySelector('.l-count').textContent = $`Відповіли ${g.answered} з ${g.players.length}`; inner.querySelector('.l-time').replaceWith(timer(g.left, g.seconds, timers)); return; }
    key = phase;
    inner.replaceChildren(...[h('div', { class: 'l-top' }, h('span', null, $`${g.at + 1} з ${g.total}`), h('span', { class: 'l-count', role: 'status' }, $`Відповіли ${g.answered} з ${g.players.length}`), h('span', null, $('Код '), h('b', { class: 'num' }, code))),
      h('div', { class: 'l-q' }, h('h1', null, rich(q.prompt)), ask && timer(g.left, g.seconds, timers)), q.pic && h('div', { class: 'l-pic' }, picture(q.pic)), sceneOf(q.scene),
      h('div', { class: `l-opts ${ask ? '' : 'shown'}` }, q.options.map((o, k) => h('div', { class: `l-opt ${right(o) ? 'right' : ''}`, style: `--tone:${SHAPES[k][0]}` }, shape(k), optionBody(o), !ask && h('em', { class: 'num', 'aria-label': $`Обрали: ${g.votes[o.v] ?? 0}` }, String(g.votes[o.v] ?? 0))))),
      !ask && g.why && h('p', { class: 'l-why' }, picture('💡', 'inline', ''), g.why),
      !ask && h('ol', { class: 'l-table' }, g.players.slice(0, 5).map((p) => h('li', null, h('b', null, p.name), p.gain > 0 && h('span', { class: 'gain' }, `+${p.gain}`), h('span', { class: 'num' }, String(p.score))))),
      bar(quit(), next(ask ? $('Показати відповідь') : g.at + 1 === g.total ? $('Підсумки') : $('Наступне запитання')))].filter(Boolean));
  }, () => inner.replaceChildren(empty($('Гру завершено'), $('Цієї гри вже немає. Створіть нову зі списку вправ.'), link($('До вправ'), '/activities', 'btn main'))));
  root.append(inner);
  return root;
}

// ── Учень ──
export function join(code) {
  return gate({ bg: 'space' }, $('Гра з класом'), $('Код гри показано на великому екрані'), [field($('Код гри'), h('input', { name: 'code', inputmode: 'numeric', maxlength: 7, autocomplete: 'off', class: 'codein', value: code ?? '' })), field($('Ім’я'), nameField(24))], $('Приєднатися'), async (d) => {
    const r = await post('/live/join', d);
    try { localStorage.setItem(nameKey, d.name.trim()); } catch { /* приватний режим */ }
    go(`/gp/${r.token}`);
  });
}
export function pad(token) {
  const root = h('div', { class: 'live-pad' }), inner = h('div', { class: 'l-in' });
  let bg = null, sent = '';
  const big = (title, sub, pic, cls = '') => h('div', { class: `l-msg ${cls}` }, pic && picture(pic, '', ''), h('h1', null, title), sub && h('p', null, sub));
  const over = () => inner.replaceChildren(big($('Гру завершено'), $('Дякуємо за участь'), '🎈'), link($('На головну'), '/', 'btn main big'));
  const stop = connect(`/api/live/play/${token}`, (g, timers) => {
    if (g.phase === 'gone') { stop(); over(); return; }
    learnNames(g.names);
    if (!bg) { bg = backdrop(root, g.look) ?? h('i'); root.prepend(bg); }
    const top = h('div', { class: 'l-top' }, h('b', null, g.name), g.at >= 0 && h('span', null, $`${g.at + 1} з ${g.total}`), h('span', { class: 'num' }, pl(g.score, $('бал'), $('бали'), $('балів'))));
    if (g.phase === 'lobby') { inner.replaceChildren(top, big($('Ти у грі'), $('Чекаємо, доки вчитель почне'), '🎮')); return; }
    if (g.phase === 'end') { inner.replaceChildren(top, big(g.place <= 3 ? $`${g.place} місце!` : $`${g.place} місце з ${g.players}`, $`Зібрано ${pl(g.score, $('бал'), $('бали'), $('балів'))}`, ['🥇', '🥈', '🥉'][g.place - 1] ?? '🎈', 'win'), link($('На головну'), '/', 'btn main big')); if (g.place <= 3) effect(root, 'confetti'); return; }
    if (g.phase === 'reveal') {
      navigator.vibrate?.(g.correct ? 60 : [40, 60, 40]);
      const a = g.answer;
      inner.replaceChildren(top, h('div', { class: `l-msg ${g.correct ? 'good' : 'bad'}` }, h('h1', null, g.correct ? $('Правильно!') : g.given === null ? $('Час вийшов') : $('Не цього разу')), g.correct ? h('p', null, h('b', null, `+${g.gain}`), g.streak > 1 ? $` і серія ${g.streak}` : '') : h('p', null, $('Правильно: '), rich(a)), h('p', null, $`Зараз ти на ${g.place} місці`)));
      return;
    }
    if (g.given !== null) { inner.replaceChildren(top, big($('Відповідь прийнято'), $('Чекаємо на інших'), '🎯')); return; }
    if (sent === String(g.at) && inner.querySelector('.l-opts')) { inner.querySelector('.l-time').replaceWith(timer(g.left, g.seconds, timers)); return; }
    sent = String(g.at);
    const options = h('div', { class: 'l-opts' }, g.question.options.map((o, k) => h('button', { type: 'button', class: 'l-opt', style: `--tone:${SHAPES[k][0]}`, 'aria-label': o.pics ? o.v : null, onclick: async () => {
      options.inert = true;
      try { await post(`/live/play/${token}`, { answer: o.v }); } catch (e) { options.inert = false; toast(e.message); }
    } }, shape(k), optionBody(o))));
    inner.replaceChildren(...[top, h('div', { class: 'l-q' }, h('h1', null, rich(g.question.prompt)), timer(g.left, g.seconds, timers)), g.question.pic && h('div', { class: 'l-pic' }, picture(g.question.pic)), sceneOf(g.question.scene), options].filter(Boolean));
  }, over);
  inner.append(big($('Приєднуюся…')));
  root.append(inner);
  return root;
}
