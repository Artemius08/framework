// Командна гра на одній дошці: 2–4 команди відповідають по черзі. Телефони не потрібні, на сервері нічого не зберігається.
import { $ } from './i18n.js';
import { h, link, btn, get, post, field, toast, go, onLeave, picture, rich, pl, empty } from './ui.js';
import { speak, learnVoices, hasVoice } from './voice.js';
import { learnNames } from './pics.js';
import { shape, SHAPES, optionBody, sceneOf, backdrop, timer, leadOf, partsOf } from './live.js';
import { effect, toggleZen } from './stage.js';
import { heroPic } from './game.js';
import { sfx, playMusic, stopMusic } from './audio.js';
import { CHARS } from './heroes.js';
import { canTeams } from './types.js';

const COLORS = ['#d6284b', '#1d5fd6', '#1c7c3c', '#b45f00'], START = [[$('Лисички'), 'fox'], [$('Ведмеді'), 'bear'], [$('Панди'), 'panda'], [$('Дракончики'), 'dragon']], POINTS = 100;
/** Скільки стовпчиків у стіні: щоб рядки були повні, а форма — близька до екрана. */
const columns = (n) => [3, 4, 5, 6, 7, 8].map((c) => { const r = Math.ceil(n / c); return [(r * c - n) * 0.35 + Math.abs(c / r - 1.9), c]; }).sort((a, b) => a[0] - b[0])[0][1];
/** Як грають команди: назва, пояснення, картинка. */
const MODES = { race: [$('Перегони'), $('Запитання йдуть по черзі. Хто набрав більше балів, той попереду.'), 'kart-a'], boxes: [$('Скриньки-сюрпризи'), $('Команда обирає номер. Скільки балів усередині, видно лише після вибору.'), 'chest-1'], field: [$('Захопи поле'), $('Правильна відповідь фарбує клітинку. За кожну свою клітинку поруч ще 50 балів.'), 'field'] };
/** Що лежить у скриньках: бали або «забери у суперника». */
const LOOT = [100, 200, 300, 100, 'take', 200, 100, 500, 200, 300], mix = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

export async function teams(path, back) {
  const view = await get(`${path}/preview`), root = h('div', { class: 'live-host teams' }), inner = h('div', { class: 'l-in' });
  if (!canTeams(view.type)) return h('div', { class: 'page' }, empty($('Для цього шаблону командної гри немає'), $('Оберіть вікторину, правду чи неправду, пари, групи, картки або вправу з картинками й варіантами.'), link($('Назад'), back, 'btn main')));
  learnNames(view.names); learnVoices(view.voices);
  root.append(backdrop(root, view.look) ?? h('i'), inner);
  const timers = [], stopTimers = () => timers.splice(0).forEach(clearInterval);
  onLeave(() => { stopTimers(); stopMusic(); });
  let list = START.slice(0, 2).map(([name, kind]) => ({ name, kind })), seconds = 30, steal = true, mode = 'race';

  function setup() {
    stopTimers();
    const rows = h('div', { class: 't-setup' }), draw = () => {
      rows.replaceChildren(...list.map((t, i) => h('div', { class: 't-row', style: `--tone:${COLORS[i]}` },
        h('button', { type: 'button', class: 't-face', 'aria-label': $`Герой команди ${i + 1}: ${CHARS[t.kind][0]}. Змінити`, onclick: () => { const all = Object.keys(CHARS), used = list.map((x) => x.kind); let k = all.indexOf(t.kind); do k = (k + 1) % all.length; while (used.includes(all[k])); t.kind = all[k]; draw(); rows.querySelectorAll('.t-face')[i].focus(); } }, heroPic({ kind: t.kind, wear: [] })),
        h('input', { value: t.name, maxlength: 24, 'aria-label': $`Назва команди ${i + 1}`, oninput: (e) => { t.name = e.target.value; } }),
        list.length > 2 && btn($('Прибрати'), () => { list.splice(i, 1); draw(); }, 'quiet', { 'aria-label': $`Прибрати команду ${i + 1}` }))),
      ...(list.length < 4 ? [btn($('Додати команду'), () => { const [name, kind] = START.find(([, k]) => !list.some((t) => t.kind === k)) ?? [$`Команда ${list.length + 1}`, Object.keys(CHARS).find((k) => !list.some((t) => t.kind === k))]; list.push({ name, kind }); draw(); })] : []));
    };
    draw();
    const sec = h('select', { onchange: (e) => { seconds = Number(e.target.value); } }, [[0, $('Без обмеження')], [15, $('15 секунд')], [30, $('30 секунд')], [60, $('Хвилина')]].map(([v, t]) => h('option', { value: v, selected: v === seconds }, t)));
    const modes = h('fieldset', { class: 't-modes' }, h('legend', null, $('Як граємо')), Object.entries(MODES).map(([k, [name, text, pic]]) => h('label', { class: 't-mode' }, h('input', { type: 'radio', name: 't-mode', value: k, checked: k === mode, disabled: k !== 'race' && view.items.length < 4, onchange: () => { mode = k; } }), h('img', { src: `/game/${pic}.webp`, alt: '', width: 90, height: 90 }), h('span', null, h('b', null, name), h('small', null, text)))));
    const st = h('input', { type: 'checkbox', checked: steal, onchange: (e) => { steal = e.target.checked; } });
    inner.replaceChildren(h('div', { class: 't-card' }, h('h1', null, view.title), h('p', { class: 'soft' }, $`${pl(view.items.length, $('запитання'), $('запитання'), $('запитань'))}. Команди відповідають по черзі з однієї дошки, телефони не потрібні. Усім дістанеться порівну запитань.`), modes, rows,
      h('div', { class: 'two' }, field($('Час на відповідь'), sec), h('label', { class: 'check' }, st, $('Після помилки відповідає інша команда, за половину балів'))),
      h('div', { class: 'row' }, btn($('Почати гру'), () => { list = list.map((t, i) => ({ ...t, name: t.name.trim() || $`Команда ${i + 1}` })); play(); }, 'main big'), link($('Назад'), back, 'btn quiet'))));
  }

  function play() {
    const team = list.map((t) => ({ ...t, score: 0, right: 0 })), many = view.items.length;
    // Кожна команда має отримати порівну запитань, тож зайві наприкінці не ставимо.
    const total = Math.max(team.length, many - (many % team.length)) > many ? many : many - (many % team.length) || many;
    playMusic(view.look.music);
    const race = h('div', { class: 't-race', role: 'list' }), box = h('div', { class: 't-game' });
    let turn = 0;
    const loot = mix(Array.from({ length: total }, (_, k) => LOOT[k % LOOT.length])), owner = Array(total).fill(null), gone = new Set(), cols = total === 4 ? 2 : innerWidth < 700 ? 3 : columns(total);
    const near = (k) => [k % cols ? k - 1 : -1, (k + 1) % cols ? k + 1 : -1, k - cols, k + cols].filter((j) => j >= 0 && j < total);
    const drawRace = () => {
      const top = Math.max(POINTS * Math.ceil(total / team.length), ...team.map((t) => t.score));
      race.replaceChildren(...team.map((t, i) => h('div', { class: `t-lane ${i === turn ? 'now' : ''}`, role: 'listitem', style: `--tone:${COLORS[i]};--at:${Math.max(0, t.score) / top}` },
        h('b', null, t.name), h('div', { class: 't-road' }, h('span', { class: mode === 'race' ? 't-kart' : null }, heroPic({ kind: t.kind, wear: [] }), mode === 'race' && h('img', { class: 'body', src: `/game/kart-${'abcd'[i]}.webp`, alt: '' }))), h('span', { class: 't-score num', 'aria-label': $`Балів: ${t.score}` }, String(t.score)),
        h('span', { class: 't-fix' }, [['+', 50], ['−', -50]].map(([s, d]) => h('button', { type: 'button', title: $`${s}50 балів`, 'aria-label': $`${t.name}: ${s}50 балів`, onclick: () => { t.score = Math.max(0, t.score + d); drawRace(); } }, s))))));
    };
    // Стіна: команда сама обирає скриньку або клітинку поля.
    const wall = (n) => {
      stopTimers(); if (n >= total) { finale(team); return; }
      turn = n % team.length; drawRace();
      const say = h('p', { class: 't-turn', role: 'status', style: `--tone:${COLORS[turn]}` }, heroPic({ kind: team[turn].kind, wear: [] }), h('span', null, mode === 'field' ? $('Клітинку обирає команда ') : $('Скриньку обирає команда '), h('b', null, team[turn].name)));
      const tiles = Array.from({ length: total }, (_, k) => {
        const mine = owner[k], free = !gone.has(k);
        return h('button', { type: 'button', class: `t-tile ${free ? '' : 'used'} ${mine === null ? '' : 'mine'}`, disabled: !free, style: mine === null ? null : `--tone:${COLORS[mine]}`, 'aria-label': free ? String(k + 1) : mine === null ? $`${k + 1}: без відповіді` : `${k + 1}: ${team[mine].name}`, onclick: () => { sfx(mode === 'boxes' ? 'chest' : 'tap'); gone.add(k); step(n, k); } },
          mode === 'boxes' && h('img', { src: `/game/chest-${free ? 0 : 1}.webp`, alt: '' }), mine !== null && heroPic({ kind: team[mine].kind, wear: [] }), (mode === 'field' ? mine === null : free) && h('b', null, String(k + 1)));
      });
      box.replaceChildren(h('div', { class: 'l-top' }, h('span', null, $`${n + 1} з ${total}`), say, h('button', { type: 'button', class: 'btn quiet', onclick: toggleZen }, $('На весь екран'))), h('div', { class: 't-fit', style: `--cols:${cols};--rows:${Math.ceil(total / cols)}` }, h('div', { class: `t-wall ${mode}` }, tiles)), h('div', { class: 'l-bar' }, btn($('Завершити гру'), () => finale(team), 'quiet')));
      if (n) tiles.find((b) => !b.disabled)?.focus({ preventScroll: true });
    };
    const on = (n) => (mode === 'race' ? step(n) : wall(n));
    const step = (n, tile = n) => {
      stopTimers();
      if (n >= total) { finale(team); return; }
      const take = mode === 'boxes' && loot[tile] === 'take', worth = mode === 'boxes' && !take ? loot[tile] : POINTS;
      const q = view.items[tile], first = n % team.length, tried = [], options = ['groups', 'paint'].includes(view.type) ? view.groups.map((v) => ({ v })) : q.options?.map((o) => (typeof o === 'string' ? { v: o } : o));
      turn = first; drawRace();
      const say = h('p', { class: 't-turn', role: 'status' }), foot = h('div', { class: 'l-bar' }), clockBox = h('div');
      const turnText = () => { say.style.setProperty('--tone', COLORS[turn]); say.replaceChildren(heroPic({ kind: team[turn].kind, wear: [] }), h('span', null, tried.length ? $('Шанс для команди ') : $('Відповідає команда '), h('b', null, team[turn].name))); };
      const next = () => btn(n + 1 >= total ? $('Підсумки') : mode === 'race' ? $('Наступне запитання') : $('Далі'), () => on(n + 1), 'main big');
      const startClock = () => {
        stopTimers(); clockBox.replaceChildren(); if (!seconds) return;
        const at = turn; clockBox.append(timer(seconds * 1000, seconds, timers));
        const t = setTimeout(() => { if (turn === at) judge(false, null); }, seconds * 1000); timers.push(t);
      };
      let over = false, truth = null, won = 0, robbed = null;
      const reveal = async () => { if (!truth) truth = (await post(`${path}/check`, { item: q.i, answer: options?.[0]?.v ?? '?' })); return truth; };
      const end = async (ok) => {
        over = true; stopTimers(); clockBox.replaceChildren(); const t = await reveal();
        buttons?.forEach((b, k) => { b.disabled = true; b.classList.toggle('right', options[k].v === t.answer); }); grid?.classList.add('shown');
        say.replaceChildren(h('span', null, ok ? [h('b', null, team[turn].name), $`: +${won} балів`, robbed && h('small', null, $` Із них 100 забрано в команди ${robbed}`)] : $('Цього разу без балів')));
        const why = h('p', { class: 'l-why' }, !options && [h('b', null, rich(t.answer)), t.why && '. '], options && !ok && [$('Правильно: '), h('b', null, rich(t.answer)), t.why && '. '], t.why && rich(t.why));
        foot.replaceChildren(...[(why.childNodes.length > 0) && why, next()].filter(Boolean)); foot.querySelector('.btn').focus({ preventScroll: true });
      };
      const judge = async (ok) => {
        if (over) return;
        sfx(ok ? 'yes' : 'no');
        if (ok) {
          won = tried.length ? worth / 2 : worth;
          if (mode === 'field') { won += near(tile).filter((j) => owner[j] === turn).length * 50; owner[tile] = turn; }
          // «Забери в суперника»: сто балів переходять від того, хто попереду.
          if (take) { const top = team.filter((t, i) => i !== turn && t.score > 0).sort((a, b) => b.score - a.score)[0]; if (top) { const s = Math.min(100, top.score); top.score -= s; won += s; if (s === 100) robbed = top.name; } }
          team[turn].score += won; team[turn].right++; drawRace(); race.children[turn].classList.add('leap'); await end(true); return; }
        tried.push(turn);
        // Перехопити може лише одна команда: так черга не затягується.
        if (steal && tried.length === 1 && (!options || options.length > 2)) { turn = (turn + 1) % team.length; drawRace(); turnText(); if (!options) spoken(); startClock(); } else await end(false);
      };
      let busy = false;
      const buttons = options?.map((o, k) => h('button', { type: 'button', class: 'l-opt', style: `--tone:${SHAPES[k % SHAPES.length][0]}`, 'aria-label': o.pics ? o.v : null, onclick: async (e) => {
        if (busy || over) return; busy = true;
        const b = e.currentTarget;
        try { const r = await post(`${path}/check`, { item: q.i, answer: o.v }); if (!r.correct) { b.disabled = true; b.classList.add('miss'); } await judge(r.correct); } catch (x) { toast(x.message); } finally { busy = false; }
      } }, shape(k % SHAPES.length), optionBody(o)));
      const grid = buttons && h('div', { class: `l-opts ${buttons.length === 3 ? 'three' : ''}` }, buttons);
      const spoken = () => {
        const ans = h('p', { class: 'l-why', hidden: true });
        foot.replaceChildren(ans, btn($('Показати відповідь'), async (e) => { const b = e.currentTarget, t = await reveal(); stopTimers(); clockBox.replaceChildren(); ans.hidden = false; ans.replaceChildren(h('b', null, rich(t.answer))); b.remove(); }), btn($('Правильно'), () => judge(true), 'main big'), btn($('Неправильно'), () => judge(false), 'big'));
      };
      const lead = view.type === 'groups' ? $('До якої групи належить?') : view.type === 'typing' ? null : leadOf(view.type);
      box.replaceChildren(...[h('div', { class: 'l-top' }, h('span', null, $`${n + 1} з ${total}`), say, h('button', { type: 'button', class: 'btn quiet', onclick: toggleZen }, $('На весь екран'))),
        h('div', { class: 'l-q' }, h('div', null, lead && h('p', { class: 'l-lead' }, lead), mode === 'boxes' && h('p', { class: 't-prize' }, h('img', { src: '/game/coin.webp', alt: '' }), take ? $('100 балів і ще 100 у суперника') : $`${worth} балів`), h('h1', null, rich(q.prompt))), clockBox), q.pic && h('div', { class: 'l-pic' }, picture(q.pic)), sceneOf(q.scene),
        partsOf(q), grid, foot].filter(Boolean));
      foot.replaceChildren(btn($('Завершити гру'), () => finale(team), 'quiet'));
      turnText(); if (!options) spoken(); startClock(); if (view.kid || hasVoice(view.lang, q.prompt)) speak(q.prompt, { lang: view.lang });
    };
    inner.replaceChildren(race, box); on(0);
  }

  function finale(team) {
    stopTimers(); stopMusic(); sfx('end'); effect(root, 'confetti');
    const order = team.map((t, i) => ({ ...t, i })).sort((a, b) => b.score - a.score), place = (t) => order.filter((x) => x.score > t.score).length + 1, winners = order.filter((t) => place(t) === 1);
    inner.replaceChildren(h('h1', { class: 'l-title' }, winners.length > 1 ? $('Нічия! Перемогла дружба') : $`Перемогли ${winners[0].name}`),
      h('div', { class: 't-end' }, h('i', { class: 'rays', 'aria-hidden': 'true' }), ...[order[1], order[0], ...order.slice(2)].map((t) => h('div', { class: `t-win p${place(t)}`, style: `--tone:${COLORS[t.i]}` }, heroPic({ kind: t.kind, wear: place(t) === 1 ? ['crown'] : [] }), h('div', { class: 't-step' }, h('b', null, t.name), h('span', null, pl(t.score, $('бал'), $('бали'), $('балів'))))))),
      h('div', { class: 'l-bar' }, btn($('Зіграти ще раз'), async () => { Object.assign(view, await get(`${path}/preview`)); setup(); }, 'big'), btn($('До вправи'), () => go(back), 'main big')));
  }
  setup();
  return root;
}
