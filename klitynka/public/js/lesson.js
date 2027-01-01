// Інструменти для уроку: колесо імен, поділ на групи, таймер, кубики. Реєстрація не потрібна.
import { $ } from './i18n.js';
import { h, s, get, btn, field, toast, picture, pl, clock, onLeave, here, link } from './ui.js';
import { TOOLS, toolPath } from './types.js';
import { dressed, WHEEL_BOX } from './boards.js';
import { stageOf, toggleZen, effect } from './stage.js';
import { sfx } from './audio.js';
import { foot } from './foot.js';

const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
const TONES = ['#2447d8', '#ffc531', '#e8456b', '#1fa37a', '#7440c9', '#ff8a3d', '#1791c8'];
const BG = { wheel: 'meadow', groups: 'school', timer: 'space', dice: 'forest' };
const shuffle = (a) => { const x = [...a]; for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; } return x; };

// ── Список імен. Свій зберігається в цьому браузері, список класу беремо з кабінету щоразу заново. ──
const KEY = 'klitynka-names', MOST = 60;
const names = { list: null, cls: '' };
const clean = (t) => String(t).split(/\n/).map((x) => x.replace(/\s+/g, ' ').trim().slice(0, 40)).filter(Boolean).slice(0, MOST);
const saved = () => { try { return clean(localStorage.getItem(KEY) ?? ''); } catch { return []; } };
const sample = () => $('Софія, Марко, Дарина, Артем, Анна, Назар, Єва, Тимофій').split(', ');
function namesBox(user, changed) {
  names.list ??= saved().length ? saved() : sample();
  const area = h('textarea', { rows: 9, spellcheck: 'false', maxlength: 3000, value: names.list.join('\n') }), count = h('span', { class: 'small soft', 'aria-live': 'polite' });
  const tell = () => { count.textContent = $`Імен: ${names.list.length}`; };
  const keep = (list, own) => { names.list = list; if (own) { names.cls = ''; if (pick.value) pick.value = ''; try { localStorage.setItem(KEY, list.join('\n')); } catch { /* сховище вимкнено */ } } tell(); changed(); };
  area.addEventListener('input', () => keep(clean(area.value), true));
  const pick = h('select', { onchange: async () => {
    names.cls = pick.value;
    if (!pick.value) { keep(saved().length ? saved() : sample()); area.value = names.list.join('\n'); return; }
    try { const r = await get(`/classes/${pick.value}`); if (!r.students.length) { toast($('У цьому класі ще немає учнів')); return; } keep(r.students.map((x) => x.name).slice(0, MOST)); area.value = names.list.join('\n'); } catch (e) { toast(e.message); }
  } }, h('option', { value: '' }, $('Свій список')));
  const mine = field($('Клас'), pick); mine.hidden = true;
  if (user?.role === 'teacher') get('/classes').then((r) => { const all = r.classes ?? r; if (!all.length) return; pick.append(...all.map((c) => h('option', { value: c.id, selected: String(c.id) === names.cls }, c.name))); mine.hidden = false; }).catch(() => {});
  tell();
  return [mine, field($('Імена, кожне з нового рядка'), area, $('Свій список зберігається лише в цьому браузері')), count];
}

// ── Колесо імен ──
function wheel(user) {
  const out = new Set(); let turn = 0, busy = false, list = [];
  const say = h('p', { class: 'ls-say', 'aria-live': 'assertive' }), box = h('div', { class: 'ls-disc' });
  const once = h('input', { type: 'checkbox', checked: true, onchange: () => { out.clear(); draw(); } });
  const at = (a, r) => { const t = ((a - 90) * Math.PI) / 180; return [r * Math.cos(t), r * Math.sin(t)].map((v) => v.toFixed(2)); };
  const spin = btn($('Крутити'), () => roll(), 'main big');
  function draw() {
    list = names.list.map((n, i) => [n, i]).filter(([, i]) => !out.has(i));
    const n = list.length, step = 360 / (n || 1);
    // Одне довге ім’я не зменшує решту більш ніж у півтора раза.
    const fit = (len) => Math.min(13, 420 / (n || 1) + 1.5, 118 / Math.max(5, Math.min(len, 18))), least = fit(Math.max(0, ...list.map(([x]) => x.length)));
    const disc = s('g', { class: 'disc' }, list.map(([name], k) => {
      const color = TONES[(k + (k === n - 1 && k % TONES.length === 0 && n > 1 ? 1 : 0)) % TONES.length], a = step * (k + 0.5), [x, y] = at(a, n > 1 ? 93 : 0);
      return s('g', null, n === 1 ? s('circle', { r: 98, fill: color }) : s('path', { d: `M0 0L${at(step * k, 98)}A98 98 0 ${step > 180 ? 1 : 0} 1 ${at(step * (k + 1), 98)}Z`, fill: color }),
        s('text', { x, y, 'font-size': Math.min(fit(name.length), least * 1.5).toFixed(1), style: `text-anchor:${n > 1 ? 'end' : 'middle'}`, transform: n > 1 ? `rotate(${a - 90} ${x} ${y})` : null, fill: color === '#ffc531' || color === '#ff8a3d' ? '#16224f' : '#fff' }, name.length > 18 ? `${name.slice(0, 17)}…` : name));
    }));
    turn = 0;
    box.replaceChildren(s('svg', { viewBox: WHEEL_BOX, class: 'wheel', role: 'img', 'aria-label': $`Колесо, імен: ${n}` }, dressed(disc)));
    spin.disabled = !n;
  }
  async function roll() {
    if (busy) return;
    if (once.checked && names.list.length && out.size >= names.list.length) out.clear();
    draw(); if (!list.length) return;
    busy = true; spin.disabled = true; say.classList.remove('on');
    const n = list.length, step = 360 / n, k = Math.floor(Math.random() * n), disc = box.querySelector('.disc');
    turn = 360 * 6 - step * (k + 0.5) + (Math.random() - 0.5) * step * 0.7;
    if (!calm()) {
      disc.getBoundingClientRect(); disc.style.transition = 'transform 4s cubic-bezier(.12,.7,.1,1)'; disc.style.transform = `rotate(${turn}deg)`;
      for (let t = 40, gap = 60; t < 3700; t += gap, gap *= 1.13) setTimeout(() => box.isConnected && sfx('tap'), t);
      await wait(4200);
    } else disc.style.transform = `rotate(${turn}deg)`;
    if (!box.isConnected) return;
    const [name, i] = list[k];
    if (once.checked) out.add(i);
    const rest = names.list.length - out.size;
    say.replaceChildren(h('b', null, name), once.checked ? h('small', null, rest ? $`Ще не відповідали: ${rest}` : $('Відповіли всі. Далі колесо почне спочатку')) : ''); say.classList.add('on');
    sfx('end'); effect(box.closest('.stage'), 'confetti');
    busy = false; spin.disabled = false; spin.textContent = $('Крутити ще');
  }
  box.addEventListener('click', () => roll());
  return { side: [...namesBox(user, () => { if (busy) return; out.clear(); say.classList.remove('on'); draw(); }), h('label', { class: 'check' }, once, $('Не повторювати: хто відповів, зникає з колеса, доки не відповідять усі'))], board: [h('div', { class: 'ls-wheel' }, box, h('div', { class: 'ls-talk' }, say, spin))], start: draw };
}

// ── Поділ на групи ──
const BEASTS = ['🦊', '🐻', '🐼', '🐸', '🦁', '🐰', '🐯', '🦉', '🐧', '🐢', '🐝', '🐬', '🦄', '🐙', '🦋', '🐞', '🐘', '🦒', '🐱', '🐶', '🐭', '🐮', '🐷', '🐔', '🐴', '🐳', '🐟', '🐌'];
/** Скільки буде груп, коли задано розмір: нікого не лишаємо наодинці. */
const howMany = (n, size) => { const up = Math.ceil(n / size); return Math.max(1, up > 1 && size > 1 && Math.floor(n / up) < 2 ? up - 1 : up); };
function stepper(label, value, min, max, set) {
  const out = h('output', { class: 'ls-num' }, String(value));
  const move = (d) => { value = Math.min(max, Math.max(min, value + d)); out.textContent = String(value); less.disabled = value <= min; plus.disabled = value >= max; set(value); };
  const less = h('button', { type: 'button', class: 'btn', 'aria-label': $('Менше'), disabled: value <= min, onclick: () => move(-1) }, '–'), plus = h('button', { type: 'button', class: 'btn', 'aria-label': $('Більше'), disabled: value >= max, onclick: () => move(1) }, '+');
  return h('div', { class: 'ls-count', role: 'group', 'aria-label': label }, less, out, plus);
}
const split = { by: 'count', count: 3, size: 4 };
function groups(user) {
  const table = h('ol', { class: 'ls-groups', 'aria-live': 'polite' }), steps = h('div'); let last = [];
  const seg = h('div', { class: 'seg', role: 'group', 'aria-label': $('Як ділити') }, [['count', $('Скільки груп')], ['size', $('Скільки в групі')]].map(([k, t]) => h('button', { type: 'button', 'aria-pressed': String(split.by === k), onclick: (e) => { split.by = k; for (const b of seg.children) b.setAttribute('aria-pressed', String(b === e.currentTarget)); draw(); deal(); } }, t)));
  const draw = () => steps.replaceChildren(split.by === 'count' ? stepper($('Скільки груп'), split.count, 2, 15, (v) => { split.count = v; deal(); }) : stepper($('Скільки в групі'), split.size, 2, 10, (v) => { split.size = v; deal(); }));
  function deal(loud) {
    const all = shuffle(names.list), n = Math.min(all.length, split.by === 'count' ? split.count : howMany(all.length, split.size)), beasts = shuffle(BEASTS);
    last = Array.from({ length: n }, (_, k) => all.filter((_, i) => i % n === k));
    table.style.setProperty('--n', String(Math.min(n, n > 8 ? 5 : n > 4 ? 4 : n === 4 ? 2 : 3)));
    table.classList.toggle('many', n > 6 || all.length > 24);
    table.replaceChildren(...last.map((g, k) => h('li', { style: `--k:${k};--c:${TONES[k % TONES.length]}` }, h('h2', null, picture(beasts[k % beasts.length], '', ''), $`Група ${k + 1}`), h('ul', null, g.map((x) => h('li', null, x))))));
    if (loud) sfx('boost');
  }
  const copy = btn($('Скопіювати'), async () => { try { await navigator.clipboard.writeText(last.map((g, k) => `${$`Група ${k + 1}`}: ${g.join(', ')}`).join('\n')); toast($('Скопійовано')); } catch { toast($('Не вдалося скопіювати')); } });
  return { side: [seg, steps, ...namesBox(user, () => deal())], board: [table, h('div', { class: 'ls-acts' }, btn($('Перемішати'), () => deal(true), 'main big'), copy)], start: () => { draw(); deal(); } };
}

// ── Таймер. Іде далі, навіть коли вчитель відкрив вправу: тоді залишок видно в кутку. ──
const time = { total: 300000, left: 300000, end: 0, beat: 0, over: false, draw: null, chip: null, lock: null };
const leftNow = () => (time.end ? Math.max(0, time.end - Date.now()) : time.left);
async function awake(on) {
  try { if (on) time.lock ??= await navigator.wakeLock?.request('screen'); else { await time.lock?.release(); time.lock = null; } } catch { time.lock = null; }
}
function chip() {
  const show = time.end && !here().startsWith('/tools/timer');
  if (!show) { time.chip?.remove(); time.chip = null; return; }
  if (!time.chip) { time.chip = link('', '/tools/timer', 'ls-chip'); time.chip.setAttribute('aria-label', $('Таймер')); document.body.append(time.chip); }
  time.chip.textContent = clock(leftNow()); time.chip.classList.toggle('ls-soon', leftNow() < 10500);
}
function beat() {
  const left = leftNow(), sec = Math.ceil(left / 1000);
  if (time.end && sec !== time.sec && sec > 0 && sec <= 5) sfx('tap');
  time.sec = sec;
  if (time.end && !left) {
    halt(0); time.over = true;
    for (const d of [0, 900, 1800]) setTimeout(() => sfx('end'), d);
    if (!time.draw) toast($('Час вийшов!'));
  }
  chip(); time.draw?.();
}
function halt(left) { clearInterval(time.beat); time.beat = 0; time.left = left; time.end = 0; awake(false); chip(); }
function run() { time.over = false; if (time.left <= 0) time.left = time.total; time.end = Date.now() + time.left; time.sec = null; clearInterval(time.beat); time.beat = setInterval(beat, 200); awake(true); beat(); }
const setTime = (ms) => { halt(ms); time.total = ms; time.over = false; time.draw?.(); };
function timer() {
  const R = 92, L = 2 * Math.PI * R, arc = s('circle', { r: R, class: 'on', 'stroke-dasharray': L, transform: 'rotate(-90)' }), text = h('b', { role: 'timer' }), note = h('span', { 'aria-live': 'assertive' });
  const face = h('div', { class: 'ls-clock' }, s('svg', { viewBox: '-122 -138 244 266', 'aria-hidden': 'true' },
    s('defs', null, s('linearGradient', { id: 'cl-rim', x1: 0, y1: 0, x2: 0, y2: 1 }, s('stop', { offset: 0, 'stop-color': '#ff8a9b' }), s('stop', { offset: 0.5, 'stop-color': '#e8354f' }), s('stop', { offset: 1, 'stop-color': '#a3142e' }))),
    s('g', { class: 'bells' }, s('path', { d: 'M-94 -84A34 34 0 0 1 -40 -118Z' }), s('path', { d: 'M94 -84A34 34 0 0 0 40 -118Z' })), s('path', { d: 'M-70 96L-88 122M70 96L88 122', class: 'legs' }), s('circle', { cy: 6, r: 116, fill: '#7a0f23' }), s('circle', { r: 116, fill: 'url(#cl-rim)' }),
    s('circle', { r: 103, class: 'plate' }), s('circle', { r: R, class: 'road' }), arc,
    s('g', { class: 'ticks' }, Array.from({ length: 12 }, (_, k) => s('path', { d: `M0 -80V${k % 3 ? -76 : -71}`, transform: `rotate(${k * 30})` })))), h('div', null, text, note));
  const go = btn('', () => { if (time.end) halt(leftNow()); else run(); draw(); }, 'main big'), again = btn($('Спочатку'), () => setTime(time.total));
  const add = btn($('+1 хвилина'), () => { if (time.end) { time.end += 60000; time.total = Math.max(time.total, leftNow()); } else { time.left += 60000; time.total = Math.max(time.total, time.left); time.over = false; } draw(); });
  const own = h('input', { type: 'number', min: 1, max: 180, inputmode: 'numeric', value: String(Math.round(time.total / 60000) || 1), oninput: () => { const v = Math.round(Number(own.value)); if (v >= 1 && v <= 180) setTime(v * 60000); mark(); } });
  const ready = [1, 2, 3, 5, 10, 15, 20, 45], chips = h('div', { class: 'ls-mins', role: 'group', 'aria-label': $('Скільки хвилин') }, ready.map((m) => h('button', { type: 'button', class: 'btn', onclick: () => { own.value = String(m); setTime(m * 60000); mark(); } }, String(m))));
  const mark = () => ready.forEach((m, k) => chips.children[k].setAttribute('aria-pressed', String(time.total === m * 60000)));
  function draw() {
    const left = leftNow();
    text.textContent = clock(Math.ceil(left / 1000) * 1000); text.classList.toggle('long', text.textContent.length > 5); arc.setAttribute('stroke-dashoffset', String(L * (1 - Math.min(1, left / time.total))));
    face.classList.toggle('ls-soon', !!time.end && left < 10500); face.classList.toggle('ls-over', time.over); note.textContent = time.over ? $('Час вийшов!') : '';
    go.textContent = time.end ? $('Пауза') : time.left < time.total && time.left > 0 ? $('Продовжити') : $('Почати');
  }
  onLeave(() => { time.draw = null; setTimeout(chip, 0); });
  return { side: [h('p', { class: 'f-name' }, $('Скільки хвилин')), chips, field($('Свій час, хвилин'), own), h('p', { class: 'small soft' }, $('Таймер іде далі, навіть якщо відкрити вправу: залишок буде видно в кутку.'))], board: [face, h('div', { class: 'ls-acts' }, go, add, again)], start: () => { time.draw = draw; mark(); draw(); chip(); } };
}

// ── Кубики ──
const PIPS = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] };
const SIDES = { 1: '', 2: 'rotateY(90deg)', 3: 'rotateX(90deg)', 4: 'rotateX(-90deg)', 5: 'rotateY(-90deg)', 6: 'rotateY(180deg)' };
const TURN = { 1: [0, 0], 2: [0, -90], 3: [-90, 0], 4: [90, 0], 5: [0, 90], 6: [0, 180] };
const cast = { n: 2 };
function dice() {
  const table = h('div', { class: 'ls-dice' }), sum = h('p', { class: 'ls-sum', 'aria-live': 'polite' }); let round = 0, busy = false;
  const cube = () => h('div', { class: 'ls-die' }, h('div', { class: 'cube' }, Object.entries(SIDES).map(([v, t]) => h('div', { class: 'pipside', style: `transform:${t} translateZ(calc(var(--d) / 2))` }, PIPS[v].map((p) => h('i', { style: `grid-area:${Math.ceil(p / 3)}/${((p - 1) % 3) + 1}` }))))));
  const put = () => { table.replaceChildren(...Array.from({ length: cast.n }, cube)); table.style.setProperty('--many', String(cast.n)); round = 0; };
  async function roll() {
    if (busy) return;
    busy = true; go.disabled = true; round++; sum.textContent = ''; sfx('moles');
    const got = Array.from({ length: cast.n }, () => 1 + Math.floor(Math.random() * 6));
    [...table.children].forEach((d, k) => { const [x, y] = TURN[got[k]], c = d.firstChild; c.style.transitionDuration = calm() ? '0s' : `${1 + k * 0.12}s`; c.style.transform = `rotateX(${x + 720 * round}deg) rotateY(${y + 720 * round}deg)`; d.classList.remove('jump'); void d.offsetWidth; d.classList.add('jump'); });
    await wait(calm() ? 60 : 1100 + cast.n * 120);
    if (!table.isConnected) return;
    const all = got.reduce((a, b) => a + b, 0);
    sum.replaceChildren(cast.n > 1 ? h('span', null, `${got.join(' + ')} = `) : '', h('b', null, String(all))); sfx('coin');
    busy = false; go.disabled = false;
  }
  const go = btn($('Кинути'), roll, 'main big');
  table.addEventListener('click', roll);
  return { side: [h('p', { class: 'f-name' }, $('Скільки кубиків')), stepper($('Скільки кубиків'), cast.n, 1, 6, (v) => { cast.n = v; sum.textContent = ''; put(); }), h('p', { class: 'small soft' }, $('Для усної лічби, настільних ігор і вибору номера завдання.'))], board: [table, sum, go], start: put };
}

const MAKE = { wheel, groups, timer, dice };
export function tools(user, kind = 'wheel') {
  const t = MAKE[kind](user), [title, text] = TOOLS[kind];
  const full = h('button', { type: 'button', class: 'tool ls-full', 'aria-label': $('На весь екран'), title: $('На весь екран'), onclick: toggleZen }, s('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, s('path', { d: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5' })));
  const stage = stageOf({ bg: BG[kind], motion: 'on' }, false, full, h('div', { class: `ls-board on-${kind}` }, t.board));
  stage.classList.add('ls-stage');
  const view = h('div', { class: 'lesson' }, h('div', { class: 'page' }, h('div', { class: 'head' }, h('div', null, h('h1', null, title), h('p', { class: 'soft' }, text))),
    h('nav', { class: 'ls-tabs', 'aria-label': $('Інструменти для уроку') }, Object.entries(TOOLS).map(([k, [n, , pic]]) => h('a', { href: toolPath(k), 'aria-current': k === kind ? 'page' : null }, picture(pic, '', ''), n))),
    h('div', { class: 'ls-cols' }, stage, h('section', { class: 'sheet ls-side', 'aria-label': $('Налаштування') }, t.side))), !user && foot());
  t.start();
  return view;
}
