import { $, quoted } from './i18n.js';
import { h, s, btn, toast, clock, pl, picture, rich, packed, keyed, stars, starsOf, gradeText, listen, phone, pickOne, until, pinned } from './ui.js';
import { scale, levelOfGrade } from './scale.js';
import { speak, hush, prepare, learnVoices, hasVoice } from './voice.js';
import { line, LINES } from './lines.js';
import { cleanLook, FIELDS } from './looks.js';
import { playMusic, stopMusic, playAmbience, sfx, isMuted, setMuted } from './audio.js';
import { stageOf, track, effect, burst, toggleZen, zoom, unbroken } from './stage.js';
import { easy, easyTool } from './read.js';
import { live, strip, has3d } from './game.js';
import { arcade, dress } from './arcade.js';
import { gather } from './rain.js';
import { learnNames, isPic, isOwn, picsSpeak, nameOf, isLone, bare, named, hasOwn } from './pics.js';
import { wheel, flash, crossword, wordsearch } from './boards.js';
import { rank, phrase, ticks } from './arrange.js';
import { guess, twins } from './guess.js';
import { paint } from './paint.js';
import { draggable, handy, trace, maze, puzzle, dots, spot, peek, order, memory, sortBoard, linkBoard } from './kidplay.js';

const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
/** Замість відповіді, коли час на пункт вийшов. */
const LATE = $('Час вийшов');

/** Чи стануть усі варіанти вправи на таблички над дверима. Повертає найбільшу кількість дверей, найдовший напис і чи є картинки. */
export const WORLDS = ['doors', 'chest', 'eggs', 'moles', 'claw', 'goal', 'hoops', 'bowling', 'balloons', 'rocks', 'pads', 'circus', 'road'];
export function gateOf(view, look) {
  if (look.pick !== 'cards' ? !WORLDS.includes(look.pick) : look.game !== 'quest') return null;
  // Групування: кошики з назвами груп стоять у світі, а герой щоразу відносить туди картку.
  const names = view.type === 'groups' ? view.groups : view.type === 'sort' ? view.baskets : null;
  // На вузькому екрані кошики мають стати в один ряд під картками, інакше довелося б гортати: тоді лишаємо звичайні групи.
  const tight = names && innerWidth < 620 && (innerHeight < 700 || names.length > 3 || (names.length === 3 && names.some((g) => bare(g).split(/[\s-]+/).some((w) => w.length > 11))));
  if (names) return !tight && look.pick === 'cards' && names.length > 1 && names.length < 5 && names.every((g) => !hasOwn(g) && bare(g).length <= 22) ? { mode: 'baskets', stay: true, n: names.length, chars: Math.max(...names.map((g) => bare(g).length)), pic: names.some((g) => isLone(g)) } : null;
  let n = 0, chars = 0, pic = false;
  for (const x of view.items) {
    const o = x.options; if (!Array.isArray(o) || o.length < 2 || o.length > 4 || x.glyph || x.maze || x.puzzle || x.dots || x.diff || x.cards || x.slots || x.steps || x.ticks || x.words || x.scene?.peek || ['flash', 'anagram', 'typing'].includes(x.kind ?? view.type)) return null;
    for (const v of o) { if (v.pics || hasOwn(v.v ?? v)) return null; if (v.pic || isLone(v.v ?? v)) pic = true; else chars = Math.max(chars, bare(v.text ?? v.v ?? v).length); }
    n = Math.max(n, o.length);
  }
  return n && chars <= (n > 2 ? 32 : 44) ? { mode: look.pick === 'cards' ? 'gates' : look.pick, n, chars, pic } : null;
}

/**
 * Програвач вправи. check(item, answer) → {correct, answer?, why?}; hint(item, options) → {text} або {drop};
 * finish(results, game) викликається один раз, game — бали й серія, якщо їх увімкнено.
 * Однаково працює для демо, перегляду вчителем і спроби учня.
 */
export function player(view, { check, finish, hint = null, left = null, fresh = null, answered = [], finishLabel = $('Показати результат'), quiet = false, host = null }) {
  learnNames(view.names); learnVoices(view.voices);
  // Завдання, репліки й назви картинок звучать мовою вправи, кнопки лишаються мовою сайту.
  let tongue = view.lang ?? 'uk'; picsSpeak(tongue);
  const look = { ...cleanLook({ ...view.look, ...view.rules }, view.kid), ...(easy() && { motion: 'off' }) }, loud = view.kid || look.music !== 'none';
  const say = (t) => (quiet ? Promise.resolve(false) : speak(t, { lang: tongue }));
  const total = view.items.length;
  const results = new Map(answered.map((a) => [a.item, a]));
  const cells = h('div', { class: 'cells', role: 'img' });
  const timeEl = h('span', { class: 'num' });
  const body = h('div');
  // Гра у вправі одна: доріжка з героєм з’являється лише там, де іншої гри немає.
  const way = look.game === 'none' && look.pick === 'cards' ? track(look, total) : null, place = h('span', { class: 'place', hidden: true, 'aria-live': 'polite' });
  const mute = h('button', { type: 'button', class: 'tool', onclick: () => { setMuted(!isMuted()); if (isMuted()) hush(); drawMute(); } });
  const drawMute = () => { mute.replaceChildren(picture(isMuted() ? '🔇' : '🔊', '', '')); mute.setAttribute('aria-label', isMuted() ? $('Увімкнути звук') : $('Вимкнути звук')); };
  drawMute();
  const full = h('button', { type: 'button', class: 'tool', 'aria-label': $('На весь екран'), title: $('На весь екран'), onclick: toggleZen },
    s('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, s('path', { d: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5' })));

  // ── Ігрові режими: життя, бали й серії, час на запитання ──
  const game = { points: 0, streak: 0, best: 0, lives: look.lives === 'none' ? null : Math.max(0, Number(look.lives) - answered.filter((a) => a.correct === false).length) };
  // Після оновлення сторінки бали й серія лишаються: точні з пам’яті вкладки, а без неї пораховані з відповідей.
  const pouch = `klitynka-pts${location.pathname}`; let kept = null; try { kept = answered.length ? JSON.parse(sessionStorage.getItem(pouch)) : null; } catch {}
  if (kept?.[0] === answered.length) [, game.points, game.streak, game.best] = kept;
  else for (const a of answered) { if (a.correct) { game.streak++; game.points += 100 + Math.min(5, game.streak - 1) * 20; game.best = Math.max(game.best, game.streak); } else if (a.correct === false) game.streak = 0; }
  const scored = look.points === 'on', perItem = look.timer === 'none' ? 0 : Number(look.timer) * 1000;
  const hearts = h('span', { class: 'hearts', role: 'img' }), purse = h('span', { class: 'purse', 'aria-live': 'polite' }), ring = h('span', { class: 'ring', hidden: true, role: 'timer' }, h('b')), flame = h('span', { class: 'streak flame', hidden: true, 'aria-live': 'polite' });
  const drawGame = () => {
    // Три правильні поспіль: герой світиться й біжить швидше, а на панелі горить вогник. Помилка нічого не забирає.
    flame.hidden = game.streak < 3; flame.replaceChildren(...(game.streak < 3 ? [] : [picture('🔥', '', ''), h('b', { class: 'num' }, `×${game.streak}`), h('span', { class: 'sr' }, $`${game.streak} правильних поспіль`)]));
    if (game.lives !== null) { hearts.setAttribute('aria-label', $`Життів: ${game.lives}`); hearts.replaceChildren(...Array.from({ length: Number(look.lives) }, (_, k) => picture('❤', k < game.lives ? '' : 'off', ''))); }
    if (scored) purse.replaceChildren(...[h('b', { class: 'num' }, String(game.points)), game.streak > 1 && h('span', { class: 'streak' }, picture('🔥', '', ''), `${game.streak}`)].filter(Boolean));
  };
  let since = performance.now(), countdown = null;
  const stopClock = () => { clearInterval(countdown); countdown = null; ring.hidden = true; };
  const startClock = (out) => {
    since = performance.now();
    if (!perItem) return;
    stopClock(); ring.hidden = false;
    const step = () => {
      const ms = perItem - (performance.now() - since);
      if (!root.isConnected && ms < perItem - 2000) { clearInterval(countdown); return; }
      ring.style.setProperty('--p', String(Math.max(0, ms / perItem))); ring.firstChild.textContent = String(Math.max(0, Math.ceil(ms / 1000))); ring.classList.toggle('hot', ms < 5000);
      if (ms <= 0) { stopClock(); out(); }
    };
    countdown = setInterval(step, 100); step();
  };
  const reward = (ok) => {
    if (ok) {
      game.streak++; game.best = Math.max(game.best, game.streak);
      const share = Math.max(0, 1 - (performance.now() - since) / (perItem || 15000));
      game.points += 100 + Math.round(share * 10) * 10 + Math.min(5, game.streak - 1) * 20;
    } else { game.streak = 0; if (game.lives !== null) game.lives = Math.max(0, game.lives - 1); }
    since = performance.now(); drawGame(); try { sessionStorage.setItem(pouch, JSON.stringify([results.size, game.points, game.streak, game.best])); } catch {}
  };
  const dead = () => game.lives === 0;

  // Лічильник і кнопки стоять угорі екрана, окремо від завдання.
  const hud = h('div', { class: `hud airy ${view.kid ? 'kid' : ''} ${total > 12 ? 'many' : ''} ${total > 7 || scored || perItem || game.lives !== null || left !== null ? 'busy' : ''}` }, h('div', { class: 'pbar' }, way ?? cells, h('div', { class: 'tools' }, place, ring, game.lives !== null && hearts, scored ? purse : flame, timeEl, !view.kid && easyTool(), loud && mute, full)));
  // Таймер, п’ять життів і бали разом ширші за вузький телефон: тоді вся панель трохи меншає, і «На весь екран» не тікає за край.
  const bar = hud.firstChild, slim = () => { bar.style.zoom = ''; const need = bar.scrollWidth, has = bar.clientWidth; if (need > has + 1) bar.style.zoom = String(Math.max(0.6, Math.floor((has / need) * 100) / 100)); };
  const eye = new ResizeObserver(slim); eye.observe(hud); eye.observe(bar.lastChild);
  const paper = h('div', { class: `book play airy t-${view.type} ${view.kid ? 'kid' : ''}` }, way && h('div', { class: 'sr' }, cells), body);
  const root = stageOf(look, view.kid, hud, paper);
  if (!quiet) { playMusic(look.music); if (loud && look.game !== 'none') playAmbience(look.bg); }
  // Відповіді стоять у самому світі: двері з табличками. Лише там, де варіантів мало й вони короткі, тож таблички легко прочитати.
  const gate = !host && !view.wheel ? gateOf(view, look) : null, signs = gate && h('div', { class: `gates airy ${view.kid ? 'kid' : ''} ${gate.pic ? 'imaged' : ''}` });
  let plot = null, unhang = null;
  const flat = () => { host?.classList.remove('w3-soon', 'w3'); root.classList.remove('w3-soon', 'w3', 'gated', 'stay'); unhang?.(); signs?.remove(); plot = null; place.hidden = true; if (look.game === 'none') return; const land = host ?? root; land.querySelector(':scope > .strip')?.remove(); plot = strip(host ? { ...look, bg: host.dataset.bg } : look, total); plot.restore([...results.values()].filter((r) => !r.saved).map((r) => r.correct)); land.classList.add('landed'); land.append(plot.el); };
  if ((view.kid || look.game !== 'none' || gate) && has3d(look)) {
    host?.querySelector(':scope > .strip')?.remove(); host?.classList.remove('landed');
    if (gate) { root.classList.add('gated'); root.classList.toggle('stay', !!gate.stay); root.append(signs); }
    plot = live(host ?? root, { gate, span: ['order', 'rank', 'phrase'].includes(view.type), look: host ? { ...look, bg: host.dataset.bg } : look, total, fall: flat, cues: (n, v) => { if (n === 'place') { place.hidden = false; place.textContent = $`${v} місце`; } else if (loud && !quiet) sfx(n, v); } });
    plot.restore([...results.values()].filter((r) => !r.saved).map((r) => r.correct));
  } else flat();
  let over = false, current = null, auto;
  /** Групи як кошики у світі: таблички з назвами. Повертає null, коли світу немає і кошики треба малювати на сторінці. */
  const shelves = (names, place, redraw) => {
    if (!gate?.stay) return null;
    const buttons = names.map((g, n) => h('button', { type: 'button', class: 'opt', 'data-drop': g, 'aria-label': $`Група ${named(g)}`, onclick: () => place(g) }, !view.kid && h('kbd', null, String(n + 1)), isLone(g) ? picture(g) : h('span', null, rich(g))));
    if (!plot?.hang) return null;
    signs.replaceChildren(h('div', { class: 'opts' }, buttons)); plot.hang(signs, buttons); unhang = () => queueMicrotask(redraw);
    return { on: () => !!plot?.hang, pick: (g) => plot?.pick?.(names.indexOf(g)), back: () => plot?.back?.(), draw: (ready, all) => { signs.classList.toggle('armed', ready); buttons.forEach((b) => { b.disabled = all; }); } };
  };
  drawGame();

  const drawCells = () => {
    way?.move(results.size);
    cells.dataset.n = $`${results.size} з ${total}`;
    cells.setAttribute('aria-label', $`Виконано ${results.size} із ${total}`);
    cells.replaceChildren(...view.items.map(({ i }) => {
      const r = results.get(i);
      return h('i', { class: `${r ? (r.saved ? 's' : r.correct ? 'y' : 'n') : ''} ${i === current ? 'now' : ''}` }, r ? (r.saved ? '•' : r.correct ? '✓' : view.kid ? '' : '✗') : '');
    }));
  };
  const end = async () => {
    if (over) return;
    over = true; clearInterval(tick); clearTimeout(auto); auto = null; stopClock(); stopMusic();
    try { await finish(results, scored ? { points: game.points, best: game.best } : null); } catch (e) { over = false; toast(e.message); }
  };
  const send = async (item, answer, options) => {
    try {
      const r = { item, given: answer, ...(await check(item, answer)) };
      // Без інтернету відповідь збережено, але чи правильна вона, стане відомо пізніше.
      if (r.saved) { results.set(item, r); drawCells(); plot?.back?.(); return r; }
      results.set(item, r); reward(r.correct); drawCells(); plot?.answer(r.correct, options?.findIndex((o) => (o.v ?? o) === (r.correct ? answer : r.answer)) ?? -1);
      if (loud && !quiet) sfx(r.correct ? 'yes' : 'no');
      if (r.correct && look.fx !== 'none') burst(body);
      return r;
    } catch (e) {
      if (e.status === 409) { toast(left === null ? e.message : $('Час вийшов')); end(); } else toast(e.status === 404 ? $('Учитель прибрав це завдання. Поверніться до списку') : e.message);
      return null;
    }
  };
  const verdict = (r, prefix = '') => (r.saved ? h('p', null, $('Відповідь збережено')) : view.kid ? h('p', { class: r.correct ? 'good' : '' }, r.say ?? line(tongue, r.correct ? 'yes' : 'no')) : h('p', { class: r.correct ? 'good' : 'bad' },
    r.correct ? $`${prefix}Правильно. ` : r.given === LATE ? $`${prefix}Час вийшов. ` : $`${prefix}Неправильно. `, r.answer && !(r.correct && String(r.answer).length > 28) && h('span', { class: 'told' }, $('Відповідь: '), rich(r.answer))));

  /** Далі: сама за мить або після кнопки, як обрав учитель. Паузу після правильної відповіді й після помилки вчитель задає повзунками. */
  /** На телефоні кнопка «Далі» може опинитися під нижнім меню: під’їжджаємо до неї, лише коли її не видно. */
  const reach = (b) => { const nav = document.querySelector('#top nav'), edge = nav?.offsetHeight && !document.documentElement.classList.contains('zen') && getComputedStyle(nav).position === 'fixed' ? nav.getBoundingClientRect().top : innerHeight, low = b.getBoundingClientRect().bottom + 12 - edge; if (low > 0) scrollBy({ top: low, behavior: calm() ? 'auto' : 'smooth' }); };
  const onward = (fb, r, next, last, told = null) => {
    const why = r?.why && h('p', { class: 'why' }, picture('💡', 'inline', ''), rich(r.why)), out = dead() && !last;
    const go = () => { clearTimeout(auto); auto = null; if (last || out || calm()) { (last || out ? end : next)(); return; } body.classList.add('leave'); setTimeout(() => { body.classList.remove('leave'); next(); }, 170); };
    const note = out && h('p', { class: 'bad' }, $('Життя закінчилися. Подивимося результат'));
    if (look.pace === 'hand') {
      const b = btn(last || out ? finishLabel : $('Далі'), go, 'main big');
      fb.replaceChildren(...[r && verdict(r), note, why, b].filter(Boolean)); b.focus({ preventScroll: true }); reach(b);
      return;
    }
    const ms = Number(r?.correct ? look.wait : look.waitBad) * 1000;
    fb.replaceChildren(...[r && verdict(r), note, why, h('button', { type: 'button', class: 'soon', style: `--t:${ms}ms`, onclick: go, 'aria-label': $('Не чекати, далі') }, h('i'))].filter(Boolean));
    clearTimeout(auto);
    // Наступне завдання не перебиває вихователя: чекаємо, доки фраза закінчиться, але не довше кількох секунд.
    auto = setTimeout(async () => {
      const my = auto;
      await Promise.race([told, new Promise((ok) => setTimeout(ok, 5000))]);
      if (my === auto && root.isConnected) go();
    }, ms);
  };
  /** Кнопка підказки. item() — пункт, який зараз розв’язують. */
  const hintBtn = (item, options, ondrop) => {
    if (look.hint !== 'on' || !hint) return null;
    const out = h('p', { class: 'hinted', 'aria-live': 'polite' });
    const b = btn([picture('💡', '', ''), $('Підказка')], async () => {
      const x = await hint(item().i, options);
      if (x.drop?.length) { ondrop(x.drop); out.textContent = view.kid ? line(tongue, 'drop') : $('Зайві варіанти прибрано'); } else out.replaceChildren(...rich(view.kid && !x.own ? line(tongue, 'again') : x.text ?? ''));
      if (view.kid) say(out.textContent);
      if (options) b.hidden = true;
    }, 'hint');
    return h('div', { class: 'hintrow' }, b, out);
  };

  let tick;
  if (left !== null) {
    const began = performance.now(); let until = began + left;
    const step = () => {
      if (!root.isConnected && performance.now() > began + 2000) { clearInterval(tick); document.removeEventListener('visibilitychange', woke); return; }
      const ms = until - performance.now();
      timeEl.textContent = ms < 36e5 ? $`Залишилося ${clock(ms)}` : '';
      // Вправа закривається сама: кажемо чому, бо учень міг не дивитися на годинник.
      if (ms <= 0) { if (!over) toast($('Час вийшов')); end(); }
    };
    // Поки телефон спить, його годинник стоїть, а час завдання минає. Після пробудження питаємо залишок у сервера.
    const woke = async () => { if (document.hidden || over || !fresh) return; const ms = await fresh().catch(() => null); if (ms !== null && !over) { until = performance.now() + ms; step(); } };
    document.addEventListener('visibilitychange', woke);
    tick = setInterval(step, 500); step();
  }

  /** Запитання, у якому є лише картинка, показуємо великою картинкою, а не рядком тексту. */
  const lift = (x) => (!view.kid && x.prompt && !x.pic && isLone(x.prompt) && (x.kind ?? view.type) !== 'flash' ? { ...x, prompt: '', pic: x.prompt } : x);
  /** Картинка запитання. Своє фото можна збільшити: на ньому буває дрібний текст. */
  const shotOf = (p) => (isOwn(p) ? h('button', { type: 'button', class: 'qpic shot', 'aria-label': $`Збільшити: ${nameOf(p)}`, title: $('Збільшити'), onclick: () => zoom(p) }, picture(p)) : h('div', { class: 'qpic' }, picture(p)));

  // ── По одному запитанню ──
  function sequential(chosen) {
    const left = view.items.filter(({ i }) => !results.has(i));
    if (!left.length || dead()) { current = null; drawCells(); body.replaceChildren(h('p', { class: 'q' }, dead() ? $('Життя закінчилися') : $('Усі відповіді дано')), h('div', { class: 'fb' }, btn(finishLabel, end, 'main big'))); return; }
    if (view.wheel && !chosen) {
      current = null; drawCells();
      body.replaceChildren(h('p', { class: 'q mid-q' }, $`Залишилося ${pl(left.length, $('запитання'), $('запитання'), $('запитань'))}`), wheel(left, sequential, () => { if (loud && !quiet) sfx('tap'); }));
      return;
    }
    const next = lift(chosen ?? left[0]);
    // У роботі над помилками кожен пункт має власний вид.
    const kind = next.kind ?? view.type;
    current = next.i; drawCells(); tongue = next.lang ?? view.lang ?? 'uk'; picsSpeak(tongue);
    const fb = h('div', { class: 'fb', 'aria-live': 'polite' });
    // Запитання, яке вчитель начитав: його можна послухати, а в аудіюванні — лише почути.
    const voiced = !view.kid && !!next.prompt && hasVoice(tongue, next.prompt), ear = voiced && look.hear === 'ear' && kind !== 'flash', ask = h('p', { class: 'q' }, ear ? $('Послухайте й дайте відповідь') : rich(next.prompt ?? '')); ask.hidden = !ear && !next.prompt;
    let busy = false;
    let shown = null;
    const answer = async (value, paint) => {
      if (busy) return;
      busy = true; stopClock();
      const r = await send(next.i, value, next.options);
      if (!r) { busy = false; return; }
      paint(r); help?.remove(); shown?.reveal(); if (ear) ask.replaceChildren(...rich(next.prompt));
      let told = null;
      if (view.kid && !r.saved) { r.say = line(tongue, r.correct ? 'yes' : value === LATE ? 'late' : 'no'); told = say(r.say); }
      const last = results.size === total;
      if (kind === 'flash') { if (last || dead()) end(); else sequential(); return; }
      onward(fb, r, () => sequential(), last, told);
    };
    const area = kind === 'flash' ? flash(next, answer, () => { if (loud && !quiet) sfx('tap'); }) : kind === 'anagram' ? anagram(next, answer) : kind === 'typing' ? typing(answer) : next.glyph ? trace(next, answer) : next.maze ? maze(next, answer) : next.puzzle ? puzzle(next, answer, (n) => { if (loud && !quiet) sfx(n); }) : next.dots ? dots(next, answer, (n) => { if (loud && !quiet) sfx(n); }) : next.diff ? spot(next, answer, (n) => { if (loud && !quiet) sfx(n); }) : next.cards ? order(next, answer) : next.slots ? guess(next, answer, (n) => { if (loud && !quiet) sfx(n); }) : next.steps ? rank(next, answer) : next.ticks ? (FIELDS.includes(look.pick) ? gather(look.pick, { look, item: next, answer, kid: view.kid, faces: next.ticks.map((t) => (isLone(t) ? picture(t) : h('span', null, rich(t)))), wordy: next.ticks.some((t) => bare(t).length > 16), dress: (b) => dress(look.pick, look, b, next.i), sound: () => { if (loud && !quiet) sfx(look.pick); } }) : ticks(next, answer)) : next.words ? phrase(next, answer) : options(next, answer);
    const help = kind === 'flash' || next.glyph || next.maze || next.puzzle || next.dots || next.diff ? null : hintBtn(() => next, next.options?.map((o) => o.v ?? o), area.drop);
    // Поки картинки на виду, варіантів ще немає: інакше дитина дивилася б на них, а не запам’ятовувала.
    shown = next.scene?.peek ? peek(next.scene, (on) => { area.inert = !on; area.classList.toggle('pk-wait', !on); }, (n) => { if (loud && !quiet) sfx(n); }) : null;
    body.replaceChildren(...[...(view.kid ? [askRow(next.prompt), shown ?? scene(next.scene)] : [next.from && h('p', { class: 'from' }, next.from), kind === 'flash' ? voiced && h('div', { class: 'flash-say' }, sayBtn(next.prompt)) : voiced ? h('div', { class: 'askrow voiced' }, sayBtn(next.prompt), ask) : ask]), next.pic && shotOf(next.pic), !plot?.hang || !gate ? h('div', { class: 'enter' }, area) : null, help, fb].filter(Boolean));
    if (gate && plot?.hang) { const spot = h('div', { class: 'enter' }); signs.replaceChildren(area); signs.classList.remove('up'); plot.hang(signs, [...area.children]); unhang = () => { [...area.children].forEach((b) => { b.style.transform = ''; }); spot.append(area); fb.before(spot); }; }
    if (view.kid || voiced) say(next.prompt);
    // Коли час вийшов, пункт зараховується як помилка.
    if (!['flash'].includes(kind) && !next.glyph && !next.maze && !next.puzzle && !next.dots && !next.diff && !next.scene?.peek) startClock(() => answer(LATE, area.lock ?? (() => { area.inert = true; })));
    if (kind === 'typing' && root.isConnected) area.querySelector('input').focus();
  }
  const sayBtn = (t) => h('button', { type: 'button', class: 'say', 'aria-label': $('Послухати завдання'), onclick: () => speak(t, { lang: tongue, asked: true }) }, picture('🔊', '', ''));
  const askRow = (t) => h('div', { class: 'askrow' }, bare(t) && sayBtn(t), h('p', { class: 'q' }, keyed(t)));
  const scene = (x) => x && (x.sum ? sumScene(x.sum) : pictureScene(x));
  // Предмети стоять рівними рядами: шість — це три й три, а не п’ять та один самотній.
  const even = (n, alone) => ({ style: `--k:${n > 5 ? Math.ceil(n / 2) : alone ? n : n === 5 ? 3 : n === 4 ? 2 : n};--n:${n}` });
  const sumScene = ({ pic, a, b, op }) => h('div', { class: 'scene sum', role: 'img', 'aria-label': `${a} ${op === '-' ? $('мінус') : $('плюс')} ${b}` }, op === '-'
    ? h('div', even(a), Array.from({ length: a }, (_, k) => h('span', { class: k >= a - b ? 'gone' : '' }, picture(pic, '', ''))))
    : [h('div', even(a), Array.from({ length: a }, () => picture(pic, '', ''))), h('b', null, '+'), h('div', even(b), Array.from({ length: b }, () => picture(pic, '', '')))]);
  const pictureScene = (x) => h('div', { class: `scene ${x.row ? 'series' : ''}`, ...(!x.shadow && even((x.row ?? x.pics).length + (x.row ? 1 : 0), true)) }, x.shadow ? picture(x.shadow, 'shadow', $('Тінь'))
    : [(x.row ?? x.pics).map((p) => picture(p)), x.row && h('span', { class: 'next', 'aria-label': $('Що далі?') }, '?')]);
  function options(item, answer) {
    const opts = item.options.map((o) => (typeof o === 'string' ? { v: o } : o));
    const play = look.pick !== 'cards' && !(gate && plot?.hang), drawn = (o) => o.pic || isLone(o.v), words = (o) => bare(o.text ?? o.v);
    let game = null, going = false;
    const choose = async (o, n) => {
      if (going) return;
      going = true; let done = false;
      if (game && loud && !quiet) sfx(look.pick);
      if (gate) plot?.pick?.(n);
      await game?.go(n);
      await answer(o.v, (r) => {
        done = true;
        buttons.forEach((b, k) => {
          b.disabled = true;
          const state = opts[k].v === o.v ? (r.saved ? 's' : r.correct ? 'y' : 'n') : opts[k].v === r.answer ? 'y' : '';
          if (state) b.classList.add(state);
          if (state && state !== 's' && !view.kid) b.querySelector('kbd').textContent = state === 'y' ? '✓' : '✗';
        });
      });
      // Відповідь не дійшла: варіант можна обрати ще раз.
      if (!done) { going = false; game?.back(n); if (gate) plot?.back?.(); }
    };
    const buttons = opts.map((o, n) => {
      const face = [!view.kid && h('kbd', null, String(n + 1)), o.pics ? o.pics.map((p) => picture(p, '', '')) : drawn(o) ? picture(o.pic ?? o.v) : h('span', null, rich(o.text ?? o.v))];
      return h('button', { class: play ? 'aop' : `opt ${o.pics ? 'many' : ''}`, type: 'button', style: !play && view.kid && !o.pics && !drawn(o) ? `--w:${Math.max(...words(o).split(/\s+/).map((w) => [...w].length))}` : null, 'aria-label': o.pics ? o.v : null, onclick: () => choose(o, n) }, play ? h('span', { class: `lab ${o.pics ? 'many' : ''}` }, face) : face);
    });
    const size = (o) => (drawn(o) ? 0 : o.pics ? 99 : words(o).length + (hasOwn(o.v) ? 4 : 0));
    if (play) game = arcade(look.pick, { look, buttons, kid: view.kid, shift: item.i, short: opts.every((o) => size(o) <= 5), wordy: opts.some((o) => !o.pics && size(o) > 16), bulky: !view.kid && opts.some((o) => size(o) && size(o) < 99 && words(o).split(/[\s-]+/).some((w) => w.length > 9)), broad: !view.kid && opts.some((o) => size(o) < 99 && words(o).split(/[\s-]+/).some((w) => w.length > 5)), long: opts.some((o) => !o.pics && size(o) > 48) });
    const el = game?.el ?? h('div', { class: `opts ${opts.length === 4 ? 'four' : ''} ${!view.kid && opts.some((o) => isPic(o.v) || hasOwn(o.v)) ? 'pictured' : ''}` }, buttons);
    el.drop = (gone) => buttons.forEach((b, k) => { if (gone.includes(opts[k].v)) { b.disabled = true; b.classList.add('gone-opt'); } });
    el.lock = (r) => buttons.forEach((b, k) => { b.disabled = true; if (opts[k].v === r.answer) b.classList.add('y'); });
    return el;
  }
  root.tabIndex = -1;
  if (!view.kid && !quiet && view.voices) setTimeout(() => { if (root.isConnected) prepare(tongue, view.items.map((x) => x.prompt).filter((t) => t && hasVoice(tongue, t)).slice(0, 12)); }, 600);
  if (view.kid && !quiet) setTimeout(() => { if (root.isConnected) prepare(tongue, [...view.items.slice(0, 4).map((x) => x.prompt), ...LINES[tongue].yes, ...LINES[tongue].no]); }, 1200);
  const onKey = (e) => {
    if (!root.isConnected) return;
    if (e.target.matches?.('input,textarea,select') || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return;
    if (/^[1-8]$/.test(e.key)) root.querySelectorAll('.opt,.aop,.tick')[e.key - 1]?.click();
  };
  listen(root, 'keydown', onKey);

  function anagram(item, answer) {
    const picked = [];
    const word = h('div', { class: 'letters', role: 'group', 'aria-label': $('Ваше слово') }), src = h('div', { class: 'letters src' });
    let locked = false;
    const draw = () => {
      word.replaceChildren(...item.letters.map((_, k) => (k < picked.length
        ? h('button', { type: 'button', disabled: locked, 'aria-label': $`Прибрати ${item.letters[picked[k]]}`, onclick: () => { picked.splice(k, 1); draw(); } }, item.letters[picked[k]].toUpperCase())
        : h('span'))));
      src.replaceChildren(...item.letters.map((c, k) => h('button', { type: 'button', disabled: locked || picked.includes(k), onclick: () => {
        picked.push(k); draw();
        if (picked.length === item.letters.length) submit.focus(); else src.querySelector('button:not(:disabled)')?.focus();
      } }, c.toUpperCase())));
      submit.disabled = locked || picked.length < item.letters.length;
    };
    const submit = h('button', { type: 'button', class: 'btn main', onclick: () => answer(picked.map((k) => item.letters[k]).join(''), () => { locked = true; draw(); }) }, $('Перевірити'));
    draw();
    return h('div', null, word, src, submit);
  }
  function typing(answer) {
    const input = h('input', { 'aria-label': $('Ваша відповідь'), inputmode: view.pad ?? 'text', enterkeyhint: 'done', autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', maxlength: 200 });
    const b = h('button', { class: 'btn main' }, $('Перевірити'));
    return h('form', { class: 'typeform', onsubmit: (e) => {
      e.preventDefault();
      if (input.value.trim()) answer(input.value, () => { input.disabled = true; b.disabled = true; });
    } }, input, b);
  }

  // ── Усе на одному полі: обрати картку, потім місце (або перетягнути) ──
  function board() {
    const isGroups = view.type === 'groups', isLabels = view.type === 'labels';
    let pool = isGroups ? view.items.map((x) => ({ text: x.prompt, item: x.i })) : view.pool.map((text) => ({ text }));
    const drop = (text) => { const k = pool.findIndex((t) => t.text === text); if (k >= 0) pool.splice(k, 1); };
    const settle = (r) => {
      if (isGroups) pool = pool.filter((t) => t.item !== r.item);
      else if (r.correct || r.saved) drop(r.given);
      else if (r.answer) drop(r.answer);
    };
    results.forEach(settle);
    let picked = null, busy = false, last = null, world = null, rack = null, ground = null, shown = null;
    // Картку, яку саме тягне друга дитина біля дошки, перемалювання не забирає з-під пальця.
    const made = new Map();
    // Картки лишилися далеко за краєм екрана: тоді вони самі приходять до порожнього місця.
    const far = () => { const b = rack?.getBoundingClientRect(); return !!b && Math.min(b.bottom, innerHeight) - Math.max(b.top, 0) < Math.min(b.height, 120) * 0.6; };
    const place = async (target) => {
      if (busy) return;
      if (!picked && !isGroups && far()) { pickOne(view.type === 'match' ? named(view.items.find((x) => x.i === target).prompt) : $('Що сюди підходить?'), pool.map((t) => h('button', { type: 'button', class: 'tile', 'aria-label': hasOwn(t.text) ? named(t.text) : null, onclick: () => { picked = t; place(target); } }, rich(t.text)))); return; }
      if (!picked) { toast($('Спершу оберіть картку')); return; }
      busy = true;
      const tile = picked;
      world?.pick(target);
      const r = await send(isGroups ? tile.item : target, isGroups ? target : tile.text, isGroups ? view.groups : undefined);
      busy = false;
      if (!r) { world?.back(); if (rack && !rack.querySelector('[aria-pressed=true]')) picked = null; return; }
      picked = null; last = isGroups ? `${bare(tile.text) ? quoted(bare(tile.text)) : $('Фото')}: ` : ''; settle(r); draw(r);
    };
    const fb = h('div', { class: 'fb', 'aria-live': 'polite' });
    const slot = (i) => {
      const r = results.get(i);
      if (!r) return h('button', { type: 'button', class: 'slot', 'aria-label': $('Порожнє місце'), 'data-drop': i, onclick: () => place(i) });
      return h('button', { type: 'button', class: `slot ${r.saved ? 's' : r.correct ? 'y' : 'n'}`, disabled: true },
        r.saved ? rich(r.given) : r.correct ? ['✓ ', rich(r.given)] : ['✗ ', h('s', null, rich(r.given)), r.answer && [' ', h('b', null, rich(r.answer))]]);
    };
    // Картки для груп виходять потроху, щоб кошики лишалися на екрані: порядок тут однаково не важливий.
    const most = () => {
      if (!isGroups) return pool.length;
      if (world?.on()) return innerWidth < 620 ? 3 : 6;
      const long = pool.reduce((n, t) => n + bare(t.text).length, 0) / pool.length, row = long > 40 ? 0 : long > 18 ? 1 : 2, n = (phone() ? [3, 4, 8] : [6, 12, 20])[row];
      return pool.length > n + 1 ? n : pool.length;
    };
    function draw(r) {
      drawCells(); shown = r;
      const tiles = h('div', { class: 'tiles', 'aria-label': $('Картки') }, pool.slice(0, most()).map((t) => { if (made.get(t)?.matches('.dragging')) return made.get(t); const b = h('button', {
        type: 'button', class: 'tile', 'aria-pressed': String(picked === t),
        onclick: () => { picked = picked === t ? null : t; draw(shown); body.querySelector('.tile[aria-pressed=true]')?.focus(); },
        'aria-label': hasOwn(t.text) ? named(t.text) : null,
      }, rich(t.text));
        // Тягнути можна й пальцем: вбудоване перетягування браузера на телефонах не працює.
        draggable(b, { pick: () => { picked = t; for (const x of rack.children) x.setAttribute('aria-pressed', String(x === b)); ground.classList.add('armed'); world?.draw(true, false); }, miss: () => draw(shown),
          drop: async (at) => { await until(() => busy); if (!pool.includes(t) || dead()) return; picked = t; place(isGroups ? at : Number(at)); } }); made.set(t, b); return b; }));
      if (tiles.childElementCount < pool.length) tiles.append(h('span', { class: 'more-tiles' }, `+${pool.length - tiles.childElementCount}`));
      rack = tiles;
      const field = isLabels
        ? h('div', { class: 'labelled' }, h('div', { class: 'on-pic' }, pinned(view.pic), view.items.map((x, k) => {
          const g = results.get(x.i);
          return h('button', { type: 'button', class: `pin ${g ? (g.saved ? 's' : g.correct ? 'y' : 'n') : ''}`, style: `left:${x.x}%;top:${x.y}%`, disabled: !!g, 'aria-label': g ? `${x.prompt}: ${named(g.answer ?? g.given)}` : $`${x.prompt}, порожня`, 'data-drop': g ? null : x.i, onclick: () => place(x.i) }, g ? rich(g.answer ?? g.given) : String(k + 1));
        })))
        : view.type === 'match'
        ? h('ul', { class: 'slots' }, view.items.map((x) => h('li', null, h('span', { class: `p ${hasOwn(x.prompt) ? 'shot' : ''}` }, packed(x.prompt)), slot(x.i))))
        : isGroups ? h('div', { class: 'groups' }, view.groups.map((g) => h('div', {
          class: 'group', role: 'button', tabindex: 0, 'aria-label': $`Група ${named(g)}`, 'data-drop': g, onclick: () => place(g),
          onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); place(g); } },
        }, h('h3', null, rich(g)), view.items.filter((x) => results.get(x.i)?.given === g).map((x) => {
          const ok = results.get(x.i).correct;
          if (results.get(x.i).saved) return h('span', { class: 'done' }, rich(x.prompt));
          return h('span', { class: `done ${ok ? 'y' : 'n'}` }, ok ? ['✓ ', rich(x.prompt)] : ['✗ ', h('s', null, rich(x.prompt))]);
        }))))
          : h('div', { class: 'gaptext' }, view.parts.map((p) => (typeof p === 'string' ? rich(p) : slot(p.gap))));
      ground = field; field.classList.toggle('armed', !!picked);
      if (view.type === 'match') unbroken(field, '.p'); else if (isGroups) unbroken(field, 'h3');
      const all = results.size === total;
      // Поки картки розносить герой, назви груп висять над кошиками; наприкінці показуємо, що куди потрапило.
      const away = isGroups && world?.on() && !all; if (isGroups) world?.draw(!!picked, all || dead());
      body.replaceChildren(
        h('p', { class: 'q' }, all ? $('Усе на місцях') : dead() ? $('Життя закінчилися') : isGroups ? $('Розкладіть картки за групами') : view.type === 'match' ? $('Доберіть кожній картці пару') : isLabels ? $('Поставте підписи на малюнок') : $('Вставте слова в текст')),
        ...(isGroups ? [all ? null : handy(tiles), away ? null : field] : [field, all ? null : handy(tiles)]).filter(Boolean),
        fb);
      if (all || (r && dead())) onward(fb, r, end, all);
      else fb.replaceChildren(...(r ? [verdict(r, last), r.why && h('p', { class: 'why' }, rich(r.why))].filter(Boolean) : [h('p', { class: 'soft small' }, $('Натисніть картку, а потім місце для неї, або перетягніть'))]));
    }
    if (isGroups) world = shelves(view.groups, place, () => draw(null));
    draw(null);
  }

  /** Поле, де все відбувається одразу: пари, кошики, кросворд, пошук слів. */
  function wholeBoard(make, title) {
    const fb = h('div', { class: 'fb', 'aria-live': 'polite' });
    const after = (r) => {
      const all = results.size === total, done = all || dead();
      let told = null;
      if (r && !r.saved && view.kid) { r.say = line(tongue, r.correct ? (done ? 'yes' : 'step') : done ? 'no' : 'miss'); told = say(r.say); }
      if (done) onward(fb, r, end, all, told);
      else fb.replaceChildren(...[r && verdict(r), !view.kid && btn($('Завершити раніше'), end, 'quiet')].filter(Boolean));
    };
    drawCells();
    const area = make(view, { shelves, send, results, after, tap: () => { if (!quiet) sfx('tap'); }, hint: look.hint === 'on' && hint ? (item) => hintBtn(item) : null });
    body.replaceChildren(view.kid ? askRow(view.ask) : h('p', { class: 'q' }, title), h('div', { class: 'enter' }, area), fb);
    after(null); if (view.kid) say(view.ask);
  }
  const whole = { memory: [memory], paint: [paint, $('Розв’яжіть і зафарбуйте малюнок')], twins: [twins, $('Знайдіть усі пари')], sort: [sortBoard], links: [linkBoard], crossword: [crossword, $('Розгадайте кросворд')], wordsearch: [wordsearch, $('Знайдіть усі слова')] };
  if (whole[view.type]) wholeBoard(...whole[view.type]); else if (['match', 'groups', 'gaps', 'labels'].includes(view.type)) board(); else sequential();
  return root;
}

export const bigMark = (g) => h('div', { class: `bigmark ${gradeText(g).length > 2 ? 'long' : ''}`, role: 'img', 'aria-label': scale() === '12' ? $`Оцінка ${g} з 12` : $`Оцінка ${gradeText(g)}` }, gradeText(g),
  s('svg', { viewBox: '0 0 170 150', 'aria-hidden': 'true' }, s('path', { pathLength: 1, d: 'M112 12C62 -6 12 26 9 76c-3 46 46 68 90 61 42-7 66-40 61-75C155 26 112 4 66 16' })));

/** r.fresh — щойно завершена спроба: святкуємо. Під час перегляду старої сторінка мовчить. */
export function resultView(r, ...actions) {
  learnNames(r.names); picsSpeak(r.lang ?? 'uk');
  const praise = r.kid ? line(r.lang ?? 'uk', `end${starsOf(r.grade)}`) : '';
  const look = cleanLook(r.look, r.kid), root = stageOf(look, r.kid, sheet(r, actions, praise)), list = Array.from({ length: r.max }, (_, k) => k < r.score);
  const flat = () => { root.classList.remove('w3-soon', 'w3'); if (look.game === 'none' || !r.fresh) return; const g = strip(look, r.max); g.restore(list); root.classList.add('landed'); root.append(g.el); setTimeout(g.finish, 300); };
  if ((!r.kid && (look.game === 'none' || !r.fresh)) || !has3d(look)) flat();
  else {
    const g = live(root, { look, total: r.max, fall: flat, cues: (n) => { if (n === 'coin') sfx(n); } });
    g.restore(list); if (r.fresh) g.finish();
  }
  if (r.fresh && r.grade >= 4) {
    if (r.kid || look.music !== 'none') sfx('end');
    effect(root, look.fx);
  }
  if (r.fresh && r.kid) speak(praise, { lang: r.lang ?? 'uk' });
  return root;
}
const gameLine = (r) => r.game && h('p', { class: 'gameline' }, h('b', null, pl(r.game.points, $('бал'), $('бали'), $('балів'))), r.game.best > 1 && [picture('🔥', 'inline', ''), $`найдовша серія ${r.game.best}`]);
function sheet(r, actions, praise) {
  if (r.kid) {
    return h('div', { class: 'book play airy kid final' }, h('i', { class: 'rays', 'aria-hidden': 'true' }), stars(r.grade, 'huge'), h('h1', null, praise), r.prize, gameLine(r), h('div', { class: 'row' }, ...actions));
  }
  const level = levelOfGrade(r.grade);
  return h('div', { class: `book play airy sheeted lv${level}` }, level > 1 && h('i', { class: 'rays', 'aria-hidden': 'true' }),
    h('div', { class: 'res' }, h('div', { class: 'medal', 'aria-hidden': 'true' }, picture(['🌱', '🚀', '🥇', '🏆'][level], '', '')), !r.title && bigMark(r.grade), h('div', { class: 'txt' },
      h('h1', null, r.title ?? [$('Варто повторити тему'), $('Є над чим попрацювати'), $('Гарний результат'), $('Чудова робота')][level]),
      h('p', { class: 'soft' }, $`${pl(r.score, $('правильна відповідь'), $('правильні відповіді'), $('правильних відповідей'))} з ${r.max}${r.duration ? $`, час ${clock(r.duration)}` : ''}`), r.max > 1 && r.max <= 30 && h('div', { class: 'res-cells', 'aria-hidden': 'true' }, Array.from({ length: r.max }, (_, i) => h('i', { class: (r.review ? r.review[i]?.correct : i < r.score) ? 'y' : 'n', style: `--i:${i}` }))), r.prize, gameLine(r),
      h('div', { class: 'row' }, ...actions))),
    r.review && h('ol', { class: 'review' }, r.review.map((x) => h('li', null,
      h('b', { class: x.correct ? '' : 'err', style: x.correct ? 'color:var(--ok)' : '', 'aria-label': x.correct ? $('Правильно') : $('Неправильно') }, x.correct ? '✓' : '✗'),
      h('div', null, h('div', { style: 'font-weight:550' }, rich(x.prompt)),
        h('div', { class: 'small soft' }, x.given === null ? $('Без відповіді') : [$('Ваша відповідь: '), rich(x.given)], !x.correct && x.answer ? [$('. Правильно: '), rich(x.answer)] : ''), x.why && h('p', { class: 'why' }, picture('💡', 'inline', ''), rich(x.why)))))));
}
