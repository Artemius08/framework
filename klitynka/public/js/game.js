// Гра навколо вправи: живий 3D-герой біжить перед намальованим світом. Де пристрій не встигає, лишається смужка з картинок. Сюжет однаковий, оцінка від нього не залежить.
import { h, picture } from './ui.js';
import { isMine, bgUrl, BOSSES, TASTE, cook, secretOf, residentOf } from './looks.js';
import { CHARS, ITEMS, PETS } from './heroes.js';

const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
let mine = null;
/** Власний герой учня; для гостя та вчителя його немає. */
export const setMine = (hero) => { mine = hero; };
export const heroOf = (look) => mine ?? { kind: residentOf(look), wear: [] };

/** Герой із картинок: речі лежать шарами. */
export const heroPic = (x, cls = '') => h('span', { class: `h-pic ${cls}`, 'aria-hidden': 'true' }, h('img', { src: `/game/h-${x.kind}.webp`, alt: '' }), (x.wear ?? []).filter((w) => ITEMS[w]).map((w) => h('img', { src: `/game/w-${x.kind}-${w}.webp`, alt: '' })));
/** Улюбленець поруч із героєм. */
export const petPic = (x) => PETS[x?.pet] && h('img', { src: `/game/pet-${x.pet}.webp`, alt: '', class: `s-pet ${PETS[x.pet][2] ? 'air' : ''}`, 'aria-hidden': 'true' });
/** Хто сидить за кермом у «Польоті». */
export const pilot = (look) => heroPic(heroOf(look));
const img = (n, cls = '') => h('img', { src: `/game/${n}.webp`, alt: '', class: cls });

// ── Якість: спершу повна з сяйвом і глибиною різкості, далі без них, далі без тіней, а якщо й так повільно — звичайна картинка. ──
const NEXT = { high: 'mid', mid: 'low', low: 'off' }, SLOW = { high: 27, mid: 42, low: 75 };
const LEVEL = 'klitynka-3d';
// Сховище називаємо словом: коли пам’ять браузера заборонено, помилку дає вже саме звернення до нього.
const read = (at) => { try { return window[at].getItem(LEVEL); } catch { return null; } }, write = (at, v) => { try { if (v) window[at].setItem(LEVEL, v); else window[at].removeItem(LEVEL); } catch { /* сховище вимкнено */ } };
export const graphics = () => read('localStorage') ?? 'auto';
export function setGraphics(v) { write('localStorage', v === 'auto' ? null : v); write('sessionStorage', null); drop(); }
let level = null;
const levelNow = () => { const g = graphics(); return g !== 'auto' ? g : level ?? read('sessionStorage') ?? ((navigator.hardwareConcurrency ?? 8) <= 2 || (navigator.deviceMemory ?? 8) <= 2 ? 'low' : (navigator.hardwareConcurrency ?? 8) <= 4 && matchMedia('(pointer:coarse)').matches ? 'mid' : 'high'); };
export const has3d = (look) => look.motion !== 'off' && !calm() && levelNow() !== 'off' && !!window.WebGLRenderingContext;

/** Чи варто оживляти сцени сторінок: лише коли пристрій тягне щонайменше середню якість. */
export const rich3d = () => !calm() && ['high', 'mid'].includes(levelNow()) && !!window.WebGLRenderingContext;

// ── Одна відеокарта на весь сайт: полотно переїжджає з однієї сцени до іншої. ──
let lib = null, gl = null, world = null, key = '', home = null, loop = 0, seen = null;
const load = () => (lib ??= Promise.all([import('./world/world.js'), import('./world/kit.js'), import('./world/post.js')]).catch((e) => { lib = null; throw e; }));
function drop() { cancelAnimationFrame(loop); loop = 0; world?.dispose(); world = null; key = ''; home?.box.classList.remove('w3'); gl?.r.domElement.remove(); }
function screen(T, low) {
  if (!gl) {
    const r = new T.WebGLRenderer({ antialias: !low, alpha: true, powerPreference: 'high-performance' });
    r.setClearColor(0, 0); r.toneMapping = T.NeutralToneMapping; r.toneMappingExposure = 1.02; r.shadowMap.type = T.PCFShadowMap; r.domElement.className = 'w3-canvas'; r.domElement.setAttribute('aria-hidden', 'true');
    r.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); level = 'off'; const x = home; drop(); gl = null; x?.fall(); });
    gl = { r, post: null };
  }
  gl.r.shadowMap.enabled = !low; return gl.r;
}
function size() {
  const b = home?.box; if (!b || !world) return;
  const w = b.clientWidth, hh = b.clientHeight; if (!w || !hh) return;
  gl.r.setPixelRatio(world.low ? 1 : Math.min(devicePixelRatio, 1.75));
  // Розмір точний, а не «100%»: старіші Safari рахують відсоток без відступів сцени, і на повному екрані світ сплющувався.
  gl.r.setSize(w, hh); gl.post?.size(w, hh);
  world.resize(w, hh, Math.max(96, (parseFloat(getComputedStyle(b).paddingBottom) || 200) - 14));
}
function play() {
  let last = 0, odd = false, n = 0, sum = 0;
  const frame = (now) => {
    loop = 0; if (!world || !home) return;
    if (!home.box.isConnected) { if ((home.gone ??= now) + 3000 < now) { drop(); home = null; return; } loop = requestAnimationFrame(frame); last = 0; return; }
    home.gone = undefined; loop = requestAnimationFrame(frame);
    const gap = last ? now - last : 16; last = now;
    if (document.hidden || gap > 1500) return;
    // Перші кадри збирають шейдери, тож у вимір вони не входять.
    if (graphics() === 'auto' && level !== 'off' && ++n > 10) { sum += gap; if (n === 18 || n === 60) { const avg = sum / (n - 10); if (avg > SLOW[levelNow()] * (n === 18 ? 2.2 : 1)) { slower(avg); return; } } }
    if ((odd = !odd) && !world.busy && !world.tweens.length) { home.lag = (home.lag ?? 0) + gap; return; }
    const r = home.box.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return;
    world.tick((gap + (home.lag ?? 0)) / 1000); home.lag = 0; paint(); home.hang?.();
  };
  cancelAnimationFrame(loop); loop = requestAnimationFrame(frame);
}
/** Повна якість іде через обробку кадру; власний фон учителя прозорий, тому малюється напряму. */
function paint() { const paint = !!world.th.paint; if (gl.post && (paint || !world.th.own)) gl.post.render(world.scene, world.cam, { focus: world.dist * world.zoom, range: paint ? 999 : world.focus ?? 11, shaft: world.shaft, full: paint ? 0.35 : 1 }); else gl.r.render(world.scene, world.cam); }
/** Пристрій не встигає: переходимо на простіший варіант, не втрачаючи пройденого. Дуже повільний одразу пропускає сходинку. */
function slower(ms) {
  const x = home, now = levelNow(); level = ms > SLOW[now] * 5 ? NEXT[NEXT[now]] ?? 'off' : NEXT[now]; write('sessionStorage', level);
  if (level === 'off') { drop(); x.fall(); return; }
  const kept = x.log.slice(); drop(); x.log = kept; x.start(kept);
}
/** Оселяє світ у box. Повертає {answer, restore, finish} одразу, а сам світ з’являється, щойно завантажиться. */
export function live(box, { look, total, seed = 7, cues = () => {}, fall = () => {}, gate = null, span = false }) {
  const me = { box, log: [], over: false, fall, signs: null };
  const spec = () => ({ bg: isMine(look.bg) ? 'my' : look.bg, game: gate ? 'gates' : span && look.game === 'quest' ? 'bridge' : look.game, gate, hero: !gate && (look.pick !== 'cards' || (look.game === 'none' && look.hero === 'none' && !mine)) ? null : heroOf(look), ride: gate?.mode === 'road' ? 'kart' : null, total, low: levelNow() === 'low', seed, paint: isMine(look.bg) || look.game === 'none' && look.bg === 'zoshyt' ? null : bgUrl(look.bg) });
  const fancy = () => levelNow() === 'high';
  /** Спершу картинки самої гри: побудова світу займає пристрій, і діти бачили б порожні місця. Довше ніж 1,5 с не чекаємо. */
  const drawn = async () => {
    await new Promise((r) => setTimeout(r, 60));
    const all = [...(box.closest('.stage') ?? box).querySelectorAll('.arc img')];
    await Promise.race([Promise.allSettled(all.map((i) => i.decode())), new Promise((r) => setTimeout(r, 1500))]);
  };
  me.start = async (log) => {
    let mods; try { [mods] = await Promise.all([load(), drawn()]); } catch { fall(); return; }
    if (home !== me) return;
    const [{ World, quality }, { T }, { Post }] = mods, s = spec(), k = JSON.stringify(s);
    try {
      const r = screen(T, s.low), fits = world && key === k && !world.over && (world.n === 0 || (me.over && world.n === total));
      if (fancy() !== !!gl.post) { gl.post?.dispose(); gl.post = fancy() ? new Post(r) : null; }
      if (!fits) { world?.dispose(); quality.plush = !s.low; world = new World({ ...s, gl: r }); if (!world.n && !(log ?? me.log).length && !box.closest('.maker')) world.fly = 1; key = k; }
      world.cues = (n, v) => { if (home === me) cues(n, v); };
      // Без картини під ногами героя була б порожнеча: чекаємо, доки вона розпакується.
      await world.painted; if (home !== me || !world) return;
      if (!world.n) world.restore(log ?? me.log);
      box.prepend(r.domElement); size(); seen?.disconnect(); seen = new ResizeObserver(() => { if (home === me && world) { size(); if (!world.gone) paint(); if (me.signs) me.signs.w = null; me.hang(); } }); seen.observe(box);
      hang(); box.classList.add('w3'); if (me.over) world.finish(); play();
    } catch (e) { console.error(e); level = 'off'; drop(); fall(); }
  };
  /** Таблички з відповідями тримаються верхівок дверей, хоч куди їде камера. */
  const hang = () => {
    const s = me.signs; if (!s || !world?.station || home !== me) return; if (s.world !== world) { s.world = world; world.station(s.k, s.buttons.length); paint(); }
    const W = box.clientWidth, H = box.clientHeight; if (!s.w) { s.layer.style.setProperty('--slot', `${Math.max(64, Math.floor((world.slot / world.W / 2) * W) - 6)}px`); s.w = s.buttons.map((b) => b.offsetWidth / 2); } const half = s.w;
    world.signs(s.k).forEach(([x, y], i) => { const b = s.buttons[i], q = x * W, edge = q > -40 && q < W + 40 ? Math.max(half[i] + 6, Math.min(W - half[i] - 6, q)) : q; b.style.transform = `translate(${Math.round(edge - half[i])}px,${Math.round(y * H)}px) translateY(-100%)`; });
    // Поки камера підлітає, таблички налазили б одна на одну: показуємо їх, коли вона майже на місці.
    s.layer.classList.toggle('up', !(world.fly > 0.2));
  };
  me.hang = hang; home = me; box.classList.add('w3-soon');
  me.start();
  return {
    answer: (ok, right) => { me.log.push(ok); if (home === me && world && box.classList.contains('w3') && world.n < me.log.length) world.answer(ok, right); },
    /** Двері: нові таблички, вибір і повернення, коли відповідь не дійшла. */
    hang: (layer, buttons) => { me.signs = { layer, buttons, k: gate?.stay ? 0 : me.log.length }; hang(); },
    pick: (i) => { if (home === me) world?.pickDoor?.(i); }, back: () => { if (home === me) world?.giveUp?.(); },
    restore: (list) => { me.log.push(...list); },
    finish: () => { me.over = true; if (home === me && world && box.classList.contains('w3')) world.finish(); },
  };
}

/** Друзі, що чекають на станціях: у випадковому, але сталому для вправи порядку. */
/** Земля й трава на зрізі для кожного світу. */
export const EARTH = { meadow: ['#a8693f', '#7fce4f'], school: ['#a8693f', '#7fce4f'], farm: ['#a8693f', '#8fce4a'], forest: ['#8f5f3c', '#5fb557'], jungle: ['#8f5a35', '#4faf4a'], autumn: ['#9c6238', '#e8a23c'], castle: ['#8d7f8f', '#7cc95a'], winter: ['#7f93b8', '#ffffff'], space: ['#5b45b0', '#9d86ef'], city: ['#6d5a86', '#5b7a86'], candy: ['#a05a35', '#ffb7d6'], desert: ['#c98a4a', '#ffdf8f'], sea: ['#c79a5e', '#f3dda4'], rainbow: ['#d18ab8', '#ffffff'], zoshyt: ['#b58a58', '#ffd257'], dino: ['#a8694a', '#8fc24e'], mountains: ['#8f6a4a', '#74bd4c'], toys: ['#c98d55', '#74c9b8'] };
const palsFor = (me, n, seed) => { const l = Object.keys(CHARS).filter((k) => k !== me), out = []; let a = seed * 7 + 3; while (out.length < n) { if (out.length && out.length % l.length === 0) a++; const rest = l.filter((k) => !out.slice(-l.length + 1).includes(k)); a = (a * 31 + 17) % 9973; out.push(rest[a % rest.length]); } return out; };
// ── Смужка гри для школи (і запасний варіант для дошкільнят) ──
const RACERS = ['panda', 'dino', 'cat', 'penguin', 'monkey', 'lion', 'frog', 'hedgehog', 'koala', 'dragon'];
const rivalsFor = (me, seed) => { const l = RACERS.filter((k) => k !== me), a = (seed * 7) % l.length; return [l[a], l[(a + 3) % l.length]]; };
/** Яка споруда стоїть на фініші: та сама, що й у тривимірному світі. */
export const HOUSE = { meadow: 'mill', school: 'school', forest: 'tree', sea: 'pearl', space: 'rocket', winter: 'ice', autumn: 'pumpkin', rainbow: 'dream', zoshyt: 'books', jungle: 'temple', desert: 'pyramid', candy: 'ginger', city: 'high', farm: 'barn', castle: 'castle', dino: 'fossil', mountains: 'hut', toys: 'fort' };
export function strip(look, total) {
  const game = look.game, who = heroOf(look), el = h('div', { class: `strip g-${game}`, 'aria-hidden': 'true' });
  const hero = h('span', { class: 's-hero' }, petPic(who), heroPic(who)), kart = (x, c) => h('span', { class: `s-kart k-${c}` }, heroPic(x), img(`kart-${c}`, 'body'), petPic(x));
  const again = (e, cls) => { e.classList.remove('jump', 'trip', 'win', 'shake', 'laugh', 'stir'); void e.offsetWidth; e.classList.add(cls); };
  const fly = (k, cls = '') => { const s = h('i', { class: `s-fly ${cls}` }, picture(k, '', '')); el.append(s); setTimeout(() => s.remove(), 900); };
  // Смужка землі під героєм має колір самого світу.
  const soil = { space: '#8a5fd0', winter: '#eef6ff', autumn: '#d99a3c', sea: '#f0d58f', rainbow: '#e8a9d8', jungle: '#a8794a', desert: '#e0a45c', candy: '#a5643a', city: '#5f6490', farm: '#cf9d5e', castle: '#d9b98a', dino: '#c99a62', mountains: '#cbb27e', toys: '#f3dcae' }[look.bg]; if (soil) el.style.setProperty('--soil', soil);
  const build = HOUSE[isMine(look.bg) ? 'meadow' : look.bg] ?? 'castle';
  let n = 0, right = 0, draw = () => {}, react = () => {}, end = () => {};
  if (game === 'quest') {
    const way = h('div', { class: 's-way' }, Array.from({ length: total }, (_, k) => [h('span', { style: `left:${k * 170 + 95}px` }, img(isMine(look.bg) ? `ob-${k % 3}` : `ob-${look.bg}-${k % 3}`)), h('b', { style: `left:${k * 170 + 95}px` })]), h('span', { class: 's-goal', style: `left:${total * 170 + 40}px` }, img(`build-${build}`)));
    el.append(way, hero);
    draw = () => { way.style.transform = `translateX(${-n * 170}px)`; };
    react = (ok) => { again(hero, ok ? 'jump' : 'trip'); if (ok) way.querySelectorAll('b')[n - 1]?.classList.add('got'); };
    end = () => { way.style.transform = `translateX(${-total * 170 + 60}px)`; again(hero, 'win'); };
  } else if (game === 'race') {
    const rivals = [['b', 0.8], ['c', 0.62]].map(([c, rate], i) => ({ rate, el: kart({ kind: rivalsFor(who.kind, total)[i] }, c) })), me = kart(who, 'a');
    let p = 0; el.append(h('i', { class: 's-road' }), h('i', { class: 's-line' }), rivals[0].el, me, rivals[1].el);
    const at = (e, v) => { e.style.left = `calc(${Math.min(1, v / total) * 100}% * .82)`; };
    draw = () => { at(me, p); rivals.forEach((r, i) => at(r.el, n * r.rate + (n ? Math.sin(n * 2.1 + i * 2) * 0.16 : 0))); };
    react = (ok) => { p += ok ? 1 : 0.42; again(me, ok ? 'jump' : 'trip'); };
    end = () => { again(me, 'win'); };
  } else if (game === 'climb') {
    // Острівці йдуть угору праворуч; доріжка з’їжджає під героя після кожної правильної відповіді.
    const bg = isMine(look.bg) ? 'meadow' : look.bg, X = 104, Y = 26, up = (k) => `left:${k * X}px;bottom:${k * Y}px`;
    const spots = Array.from({ length: total }, (_, k) => h('span', { style: up(k + 1) }, img(`isle-${bg}`), h('b'))), way = h('div', { class: 's-way' }, h('i', { class: 's-soil' }), spots, h('span', { class: 's-top', style: up(total + 0.86) }, img(`isle-${bg}`), img(`build-${build}`, 'b'))), lift = img('lift', 's-lift');
    el.append(way, hero); let p = 0;
    draw = () => { way.style.transform = `translate(${-p * X}px,${p * Y}px)`; [...spots, way.lastChild].forEach((s, k) => s.classList.toggle('far', k > p + 2 || k < p - 3)); };
    react = (ok) => { if (ok) spots[p++]?.classList.add('got'); again(hero, ok ? 'jump' : 'trip'); };
    end = () => { if (p < total) { hero.append(lift); setTimeout(() => lift.remove(), 1500); } p = total; spots.forEach((s) => s.classList.add('got')); draw(); again(hero, 'win'); };
  } else if (game === 'garden') {
    const bg = isMine(look.bg) || look.bg === 'zoshyt' ? 'meadow' : look.bg, soilOf = { candy: '-candy', space: '-space', winter: '-winter' }[bg] ?? '', S = 104;
    const beds = Array.from({ length: total }, (_, k) => h('span', { style: `left:${k * S}px` }, img(`bed${soilOf}`, 'soil'), img('sprout', 'young'), img(`grow-${bg}-${k % 4}`, 'plant'))), way = h('div', { class: 's-way' }, beds);
    el.append(way, hero); hero.append(img('can', 's-can'));
    draw = () => { way.style.transform = `translateX(${-Math.min(n, total - 1) * S}px)`; };
    react = (ok) => { beds[n - 1]?.classList.add(ok ? 'bloom' : 'weak'); again(hero, ok ? 'pour' : 'trip'); };
    end = () => { beds.forEach((b, i) => setTimeout(() => { b.classList.remove('weak'); b.classList.add('bloom'); }, i * 70)); way.style.transform = `translateX(${-(total - 1) * S * 0.5}px)`; el.style.setProperty('--fit', String(Math.min(1, 6 / total))); again(hero, 'win'); };
  } else if (game === 'band') {
    // Оркестр: місць на сцені стільки, скільки вміщає екран, а лампочок — скільки пунктів.
    const S = Math.min(total, innerWidth < 640 ? 5 : 8), crew = palsFor(who.kind, S, total + 5), share = (k) => Math.floor((k * S) / total);
    const men = crew.map((k, i) => h('span', { class: 's-mus' }, heroPic({ kind: k }), img(`band-${i % 8}`, 'tune'))), lamps = Array.from({ length: total }, () => h('b')), note = (m) => { const x = img(`note-${Math.floor(Math.random() * 3)}`, 's-note'); m.append(x); setTimeout(() => x.remove(), 1500); };
    el.append(h('span', { class: 's-stage' }, h('i', { class: 's-lamps' }, lamps), men), hero); hero.append(img('mic', 's-mic'));
    react = (ok) => { const m = men[share(n - 1)]; lamps[n - 1]?.classList.add(ok ? 'lit' : 'out'); if (ok) { m.classList.add('on'); men.filter((x) => x.classList.contains('on')).forEach(note); } again(hero, ok ? 'jump' : 'trip'); };
    end = () => { lamps.forEach((b) => { b.className = 'lit'; }); men.forEach((m, i) => setTimeout(() => { m.classList.add('on'); note(m); }, i * 110)); again(hero, 'win'); };
  } else if (game === 'cake') {
    // Торт: шари намальовано окремо в одній рамці, тож вони складаються один на одного.
    const taste = TASTE[look.bg] ?? 'berry', L = Array.from({ length: 8 }, (_, k) => img(`cake-${taste}-${k}`, 'lay')), upto = (r) => Math.floor((r * L.length) / total), chef = h('span', { class: 's-hero' }, petPic(who), heroPic(cook(who)));
    const cake = h('span', { class: 's-cake' }, img('cake-table', 'lay on'), L, img('cake-fire', 'fire')), guests = palsFor(who.kind, 4, total + 3).map((kind) => h('span', { class: 's-guest' }, heroPic({ kind, wear: ['party'] })));
    el.append(...guests, cake, chef); chef.append(img('whisk', 's-whisk')); let p = 0;
    const grow = () => L.slice(0, upto(p)).filter((x) => !x.classList.contains('on')).forEach((x, i) => { x.style.animationDelay = `${0.35 + i * 0.22}s`; x.classList.add('on'); });
    react = (ok) => { if (ok) { p++; grow(); } else again(cake, 'shake'); again(chef, ok ? 'stir' : 'trip'); };
    end = () => { p = total; grow(); again(chef, 'win'); };
  } else if (game === 'art') {
    const secret = secretOf(look.bg, who.kind, total), tiles = Array.from({ length: 24 }, () => h('i')), upto = (r) => Math.floor((r * 24) / total), painter = h('span', { class: 's-hero' }, petPic(who), heroPic(who)), pal = h('span', { class: 's-out' }, heroPic({ kind: secret.kind, wear: [] }));
    const board = h('span', { class: 's-board' }, h('span', { class: 's-canvas', style: `background-image:url(/bg/${secret.bg}-s.webp)` }, h('img', { src: `/game/big-${secret.kind}.webp`, alt: '' }), h('span', { class: 's-tiles' }, tiles)));
    el.append(board, pal, painter); painter.append(img('brush', 's-brush')); let p = 0;
    const open = () => secret.order.slice(0, upto(p)).map((k) => tiles[k]).filter((x) => !x.classList.contains('on')).forEach((x, i) => { x.style.transitionDelay = `${0.3 + i * 0.07}s`; x.classList.add('on'); });
    react = (ok) => { if (ok) { p++; open(); } else again(board, 'shake'); again(painter, ok ? 'stir' : 'trip'); };
    end = () => { p = total; open(); again(painter, 'win'); };
  } else if (game === 'dig') {
    // Зріз землі: герой у тунелі, скарби попереду під’їжджають до нього.
    const X = 104, [earth, turf] = EARTH[look.bg] ?? EARTH.meadow, spots = Array.from({ length: total }, (_, k) => h('span', { style: `left:${k * X}px` }, img(`dig-${k % 6}`))), way = h('div', { class: 's-way' }, h('i', { class: 's-rock' }), spots, h('span', { class: 's-goal', style: `left:${total * X + 4}px` }, img('chest-1')));
    el.style.setProperty('--e', earth); el.style.setProperty('--t', turf); el.append(h('i', { class: 's-earth' }), way, h('i', { class: 's-hole' }), hero); hero.append(img('spade', 's-spade'), img('worm', 's-worm')); let p = 0;
    draw = () => { way.style.transform = `translateX(${-p * X}px)`; };
    react = (ok) => { if (ok) spots[p++]?.classList.add('got'); again(hero, ok ? 'dig' : 'trip'); };
    end = () => { p = total; spots.forEach((s) => s.classList.add('got')); draw(); again(hero, 'win'); };
  } else if (game === 'flight') {
    // Що вище, то темніше небо: спершу хмаринки, далі планети, наприкінці місяць.
    const X = 128, Y = 15, up = (k) => `left:${k * X}px;bottom:${k * Y}px`, spots = Array.from({ length: total }, (_, k) => h('span', { style: up(k + 1), class: k < total * 0.4 ? 'cl' : '' }, img(k < total * 0.4 ? 'cloud-0' : `planet-${k % 6}`), h('b'))), way = h('div', { class: 's-way' }, spots, h('span', { class: 's-moon', style: up(total + 1) }, img('moon')));
    const ship = h('span', { class: 's-craft' }, heroPic(who), img('craft', 'body'), petPic(who)); let p = 0; el.append(h('i', { class: 's-night' }), way, ship);
    draw = () => { way.style.transform = `translate(${-p * X}px,${p * Y}px)`; el.style.setProperty('--high', String(Math.min(1, p / total))); [...spots, way.lastChild].forEach((s, k) => s.classList.toggle('far', k > p + 2 || k < p - 2)); };
    react = (ok) => { if (ok) spots[p++]?.classList.add('got'); again(ship, ok ? 'jump' : 'trip'); };
    end = () => { p = total + 1; spots.forEach((s) => s.classList.add('got')); draw(); again(ship, 'win'); };
  } else if (game === 'train') {
    const S = 190, crew = palsFor(who.kind, total, total), cars = h('span', { class: 's-train' }, h('span', { class: 's-loco' }, heroPic(who), img('loco', 'body'), petPic(who))), stops = crew.map((k, i) => h('span', { style: `left:${i * S}px` }, heroPic({ kind: k }))), way = h('div', { class: 's-way' }, stops, h('span', { class: 's-goal', style: `left:${total * S - 40}px` }, img(`build-${build}`)));
    const hook = (k) => cars.append(h('span', { class: 's-wagon' }, heroPic({ kind: crew[k] }), img(`wagon-${(cars.children.length - 1) % 6}`, 'body')));
    el.append(way, cars);
    draw = () => { way.style.transform = `translateX(${-n * S}px)`; el.style.setProperty('--go', String(-n * S)); };
    react = (ok) => { if (ok) { stops[n - 1]?.classList.add('gone'); hook(n - 1); } again(cars, ok ? 'jump' : 'trip'); };
    end = () => { again(cars, 'win'); };
  } else if (game === 'boss') {
    const bossBg = isMine(look.bg) ? 'meadow' : look.bg, boss = h('span', { class: 's-boss' }, img(`boss-${bossBg}`)), bar = h('i'), hud = h('span', { class: 's-hp' }, h('b', null, BOSSES[bossBg]), bar);
    el.append(hero, boss, hud); draw = () => { bar.style.width = `${(1 - right / total) * 100}%`; boss.style.setProperty('--k', String(0.72 + 0.28 * (1 - right / total))); };
    react = (ok) => { if (ok) { again(hero, 'jump'); fly('⭐'); setTimeout(() => again(boss, 'shake'), 420); } else { again(boss, 'laugh'); again(hero, 'trip'); } };
    end = () => { hud.remove(); boss.classList.add('friend'); again(hero, 'win'); };
  } else {
    const real = img(`build-${build}`, 'real'); el.append(hero, h('span', { class: 's-site' }, img(`build-${build}`, 'ghost'), real));
    draw = () => { real.style.clipPath = `inset(${(1 - right / total) * 88 + (right === total ? -5 : 0)}% 0 0 0)`; };
    react = (ok) => { again(hero, ok ? 'jump' : 'trip'); };
    end = () => { real.style.clipPath = 'inset(0)'; again(hero, 'win'); };
  }
  draw();
  return { el, answer: (ok) => { n++; if (ok) right++; react(ok); draw(); }, restore: (list) => { for (const ok of list) { n++; if (ok) { right++; } if (['race', 'quest', 'climb', 'garden', 'train', 'band', 'flight', 'dig', 'cake', 'art'].includes(game)) react(ok); } draw(); }, finish: () => { if (game !== 'race') el.classList.add('over'); end(); } };
}
