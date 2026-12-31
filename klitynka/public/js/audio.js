// Музику й звуки синтезує браузер, тому окремих аудіофайлів і чужих прав на музику немає.
import { isMine, fileUrl } from './looks.js';

const KEY = 'klitynka-mute';
let ctx, master, music, loop, song = null, playing = null;
let muted = false;
try { muted = localStorage.getItem(KEY) === '1'; } catch { /* сховище вимкнено */ }

// Числа — півтони від «до» першої октави, null — пауза. Мелодії написані для цього сайту.
const TRACKS = {
  happy: { bpm: 126, wave: 'triangle', decay: 0.28, lead: [12, null, 16, 19, 16, null, 12, null, 14, null, 17, 21, 17, null, 14, null, 19, null, 16, 12, 16, 19, 24, null, 23, 19, 17, 14, 12, null, null, null], bass: [0, 7, 0, 7, 5, 9, 5, 9, 0, 7, 0, 4, 7, 5, 0, 0] },
  calm: { bpm: 72, wave: 'sine', decay: 0.9, lead: [12, null, 19, null, 16, null, null, 14, 12, null, 9, null, 7, null, null, null, 9, null, 12, null, 14, null, 16, null, 14, null, 12, null, 12, null, null, null], bass: [0, 0, 9, 9, 5, 5, 7, 7, 5, 5, 0, 0, 7, 7, 0, 0] },
  march: { bpm: 112, wave: 'square', decay: 0.16, lead: [7, null, 12, 12, 12, null, 14, null, 16, null, 16, 14, 12, null, 7, null, 9, null, 14, 14, 14, null, 16, null, 17, 16, 14, 11, 12, null, null, null], bass: [0, 7, 0, 7, 0, 7, 0, 7, 2, 9, 2, 9, 7, 7, 0, 0] },
  dream: { bpm: 92, wave: 'sine', decay: 0.7, lead: [0, 7, 12, 16, 19, 16, 12, 7, 9, 12, 16, 21, 24, 21, 16, 12, 5, 9, 12, 17, 21, 17, 12, 9, 7, 11, 14, 19, 23, 19, 14, 11], bass: [0, null, null, null, 9, null, null, null, 5, null, null, null, 7, null, null, null] },
};
const hz = (n) => 261.63 * 2 ** (n / 12);

function init() {
  if (ctx) return true;
  const AC = window.AudioContext;
  if (!AC) return false;
  ctx = new AC();
  master = ctx.createGain(); master.gain.value = muted ? 0 : 1; master.connect(ctx.destination);
  music = ctx.createGain(); music.gain.value = 1; music.connect(master);
  // Після перезавантаження сторінки браузер дозволяє звук лише після дотику.
  const wake = () => { if (document.hidden) return; if (ctx.state === 'suspended') ctx.resume(); if (song?.paused) song.play().catch(() => {}); };
  document.addEventListener('pointerdown', wake); document.addEventListener('keydown', wake);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { ctx.suspend(); song?.pause(); } else wake(); });
  return true;
}
function note(freq, at, decay, vol, wave, out) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = wave; o.frequency.value = freq;
  g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, at + decay + 0.05);
  o.connect(g).connect(out); o.start(at); o.stop(at + decay + 0.1);
}
// ── Шум ── З нього складаються кроки, вітер і хвилі: один короткий запис на весь сайт.
let hiss = null;
function noise() {
  if (!hiss) { hiss = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const n = ctx.createBufferSource(); n.buffer = hiss; n.loop = true; return n;
}
function puff(freq, at, decay, vol, q = 0.8) {
  const n = noise(), f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
  g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, at + decay);
  n.connect(f).connect(g).connect(master); n.start(at, Math.random() * 1.5); n.stop(at + decay + 0.05);
}
function slide(from, to, at, sec, vol, wave = 'sine', out = master) {
  const o = ctx.createOscillator(), g = ctx.createGain(); o.type = wave; o.frequency.setValueAtTime(from, at); o.frequency.exponentialRampToValueAtTime(to, at + sec);
  g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + sec * 0.25); g.gain.exponentialRampToValueAtTime(0.0001, at + sec); o.connect(g).connect(out); o.start(at); o.stop(at + sec + 0.03);
}
/** По чому ступає герой: від цього залежить звук кроку. */
const GROUND = { sea: 'sand', desert: 'sand', winter: 'snow', autumn: 'leaves', city: 'hard', space: 'hard', toys: 'hard', zoshyt: 'hard', castle: 'hard', candy: 'snow' };
const STEPS = { grass: [1500, 0.07, 0.085], sand: [820, 0.1, 0.1], snow: [2500, 0.09, 0.075], leaves: [3300, 0.1, 0.07], hard: [560, 0.05, 0.12] };
let foot = 0;
const MOVES = {
  step(bg) { const [f, d, v] = STEPS[GROUND[bg] ?? 'grass'], t = ctx.currentTime, k = (foot ^= 1) ? 1 : 0.86; puff(f * k * (0.94 + Math.random() * 0.12), t, d, v); if (GROUND[bg] === 'snow') puff(f * 1.4, t + 0.035, 0.05, v * 0.6); },
  land(bg) { const [f, d, v] = STEPS[GROUND[bg] ?? 'grass'], t = ctx.currentTime; slide(150, 55, t, 0.14, 0.16); puff(f * 0.8, t, d * 1.6, v * 1.2); },
  door(ok) { const t = ctx.currentTime; slide(170, 330, t, 0.26, 0.03, 'sawtooth'); puff(420, t, 0.07, 0.16, 1.4); if (ok) [16, 21, 28].forEach((n, i) => note(hz(n), t + 0.16 + i * 0.06, 0.4, 0.04, 'sine', master)); else puff(190, t + 0.26, 0.16, 0.24, 1); },
  // Монети дзвенять щоразу вище: серію відповідей чути.
  coin(v) { const t = ctx.currentTime, n = 28 + Math.min(9, Number(v) || 0) * 1; note(hz(n), t, 0.07, 0.05, 'triangle', master); note(hz(n + 5), t + 0.05, 0.16, 0.05, 'triangle', master); },
};
// ── Голос світу: вітер, хвилі, пташки. Дуже тихо, щоб не заважати читати. ──
const AIRS = {
  meadow: { wind: [520, 0.012], bird: 5 }, farm: { wind: [480, 0.011], bird: 5 }, school: { wind: [520, 0.01], bird: 7 }, rainbow: { wind: [700, 0.01], bird: 6 }, castle: { wind: [420, 0.013], bird: 9 }, forest: { wind: [380, 0.016], bird: 3 }, jungle: { wind: [620, 0.012], bird: 2.4 }, dino: { wind: [330, 0.018], bird: 8 },
  autumn: { wind: [700, 0.022] }, winter: { wind: [900, 0.024] }, mountains: { wind: [560, 0.024], bird: 11 }, desert: { wind: [430, 0.02] }, sea: { wind: [300, 0.045], drop: 1.7 }, space: { hum: [65, 98] }, city: { wind: [180, 0.03] },
};
let airy = null;
export function stopAmbience() { if (!airy) return; const a = airy; airy = null; clearTimeout(a.timer); a.out.gain.setTargetAtTime(0, ctx.currentTime, 0.25); setTimeout(() => { a.nodes.forEach((n) => { try { n.stop(); } catch { /* уже зупинено */ } }); a.out.disconnect(); }, 1200); }
export function playAmbience(bg) {
  stopAmbience(); const A = AIRS[bg]; if (!A || !init()) return;
  const out = ctx.createGain(), nodes = [], me = airy = { out, nodes, timer: 0 }; out.gain.value = 0; out.gain.setTargetAtTime(1, ctx.currentTime, 1.2); out.connect(master);
  if (A.wind) {
    const [f, v] = A.wind, n = noise(), b = ctx.createBiquadFilter(), g = ctx.createGain(), o = ctx.createOscillator(), k = ctx.createGain(); b.type = 'lowpass'; b.frequency.value = f; g.gain.value = v; o.frequency.value = bg === 'sea' ? 0.13 : 0.09; k.gain.value = v * 0.6;
    o.connect(k).connect(g.gain); n.connect(b).connect(g).connect(out); n.start(); o.start(); nodes.push(n, o);
  }
  if (A.hum) A.hum.forEach((f, i) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f; g.gain.value = 0.02 / (i + 1); o.connect(g).connect(out); o.start(); nodes.push(o); });
  const gap = A.bird ?? A.drop; if (!gap) return;
  const call = () => {
    if (airy !== me) return;
    if (ctx.state === 'running' && !muted) { let t = ctx.currentTime + 0.05; if (A.bird) { const base = 2300 + Math.random() * 1500, n = 2 + Math.floor(Math.random() * 4), up = Math.random() < 0.5; for (let i = 0; i < n; i++) { slide(base * (up ? 0.9 : 1.15), base * (up ? 1.2 : 0.92), t, 0.09, 0.011, 'sine', out); t += 0.12 + Math.random() * 0.05; } } else slide(420 + Math.random() * 300, 900 + Math.random() * 500, t, 0.11, 0.014, 'sine', out); }
    me.timer = setTimeout(call, gap * 1000 * (0.5 + Math.random()));
  };
  me.timer = setTimeout(call, 1500);
}
export function playMusic(id) {
  stopMusic();
  if (isMine(id)) {
    if (!init()) return;
    if (ctx.state === 'suspended') ctx.resume();
    playing = id;
    song = new Audio(fileUrl(id));
    song.loop = true; song.volume = 0.5;
    // Через спільний вузол діють і кнопка звуку, і стишення під час озвучення.
    ctx.createMediaElementSource(song).connect(music);
    song.play().catch(() => {}); // без дотику браузер не дозволить; почнеться після першого натискання
    return;
  }
  const t = TRACKS[id];
  if (!t || !init()) return;
  if (ctx.state === 'suspended') ctx.resume();
  playing = id;
  const step = 30 / t.bpm;
  let i = 0, at = ctx.currentTime + 0.1;
  const plan = () => {
    // Поки контекст призупинено, час стоїть, і ноти не накопичуються.
    while (at < ctx.currentTime + 0.4) {
      const n = t.lead[i % t.lead.length], b = i % 2 ? null : t.bass[(i / 2) % t.bass.length];
      if (n !== null) note(hz(n), at, t.decay, t.wave === 'square' ? 0.022 : 0.07, t.wave, music);
      if (b !== null && b !== undefined) note(hz(b - 12), at, 0.35, 0.06, 'triangle', music);
      at += step; i++;
    }
  };
  plan(); loop = setInterval(plan, 120);
}
export function stopMusic() {
  clearInterval(loop); playing = null; stopAmbience();
  if (song) { song.pause(); song.removeAttribute('src'); song.load(); song = null; }
  if (!ctx) return;
  // Уже заплановані ноти глушимо разом зі старим вузлом.
  music.disconnect();
  music = ctx.createGain(); music.connect(master);
}
export const nowPlaying = () => playing;
// ── Записи голосу ── Йдуть повз загальну гучність: кнопка «послухати» має звучати, навіть коли звук вимкнено.
let clip = null;
export const decode = async (bytes) => (init() ? ctx.decodeAudioData(bytes) : null);
export function stopClip() { if (!clip) return; const c = clip; clip = null; c.node.onended = null; try { c.node.stop(); } catch { /* ще не почався */ } duck(false); c.done(false); }
export function playClip(buffer) {
  stopClip();
  if (!init()) return Promise.resolve(false);
  if (ctx.state === 'suspended') ctx.resume();
  return new Promise((done) => {
    const node = ctx.createBufferSource(); node.buffer = buffer; node.connect(ctx.destination);
    clip = { node, done }; duck(true);
    node.onended = () => { if (clip?.node === node) clip = null; duck(false); done(true); };
    node.start();
  });
}
export const duck = (on) => { if (ctx) music.gain.setTargetAtTime(on ? 0.25 : 1, ctx.currentTime, 0.1); };
export const isMuted = () => muted;
export function setMuted(v) {
  muted = v;
  try { localStorage.setItem(KEY, v ? '1' : '0'); } catch { /* сховище вимкнено */ }
  if (ctx) master.gain.setTargetAtTime(v ? 0 : 1, ctx.currentTime, 0.02);
}
const SFX = {
  yes: [[12, 0], [16, 0.08], [19, 0.16]], no: [[7, 0], [4, 0.14]], tap: [[19, 0]], jump: [[9, 0], [16, 0.07]], bump: [[-5, 0], [-9, 0.09]], hit: [[2, 0], [-3, 0.05]], balloons: [[31, 0], [12, 0.02], [0, 0.04]], fish: [[7, 0], [14, 0.05], [21, 0.1], [12, 0.17]], plane: [[0, 0], [5, 0.09], [9, 0.18], [14, 0.27]], moles: [[16, 0], [23, 0.06]], chest: [[-3, 0], [2, 0.08], [4, 0.14], [9, 0.2]], hoops: [[-6, 0], [4, 0.1], [9, 0.28], [21, 0.6]], pads: [[4, 0], [11, 0.08], [16, 0.16], [7, 0.55]], bowling: [[-12, 0], [-11, 0.14], [-10, 0.28], [-9, 0.42], [14, 0.62]], circus: [[-14, 0], [2, 0.05], [9, 0.16], [16, 0.28], [21, 0.4]], wagons: [[16, 0], [16, 0.14], [-7, 0.34], [-5, 0.46], [-3, 0.58]], goal: [[-8, 0], [3, 0.05], [10, 0.16], [17, 0.27]], doors: [[-1, 0], [6, 0.09], [11, 0.2]], claw: [[14, 0], [12, 0.08], [9, 0.16], [2, 0.3]], feed: [[5, 0], [12, 0.05], [3, 0.16], [3, 0.26]], chase: [[12, 0], [16, 0.05], [19, 0.1], [24, 0.15]], road: [[-10, 0], [-5, 0.09], [0, 0.18], [5, 0.27], [10, 0.36]], catch: [[7, 0], [12, 0.06], [19, 0.13]], shoot: [[28, 0], [16, 0.05], [2, 0.24], [21, 0.27]], collect: [[14, 0], [19, 0.05], [26, 0.11]], slice: [[36, 0], [29, 0.03], [22, 0.06], [9, 0.12]], snake: [[4, 0], [7, 0.07], [4, 0.14], [12, 0.22]], eggs: [[24, 0], [20, 0.06], [26, 0.13], [14, 0.2]], rocks: [[33, 0], [26, 0.04], [19, 0.08], [12, 0.12], [-6, 0.2]], potion: [[2, 0], [6, 0.09], [4, 0.18], [9, 0.27], [7, 0.36], [12, 0.45]], boost: [[4, 0], [9, 0.08], [14, 0.16]], end: [[12, 0], [16, 0.12], [19, 0.24], [24, 0.38], [19, 0.5], [24, 0.62]],
};
export function sfx(kind, v) {
  if (muted || !init()) return;
  if (Object.hasOwn(MOVES, kind)) { if (ctx.state === 'running' || kind !== 'step') MOVES[kind](v); return; }
  // Число — окрема нота: так крапки, які з’єднує дитина, складаються в мелодію.
  if (typeof kind === 'number') { note(hz(kind), ctx.currentTime, 0.22, 0.09, 'triangle', master); return; }
  if (!SFX[kind]) return;
  const soft = { jump: 0.05, bump: 0.07, hit: 0.09, boost: 0.05, no: 0.06, balloons: 0.09, fish: 0.05, plane: 0.05, moles: 0.05, chest: 0.05, hoops: 0.06, pads: 0.05, bowling: 0.07, circus: 0.06, wagons: 0.05, goal: 0.07, eggs: 0.05, rocks: 0.05, potion: 0.05, doors: 0.05, claw: 0.05, feed: 0.05, chase: 0.05, road: 0.05, catch: 0.06, shoot: 0.06, collect: 0.05, slice: 0.05, snake: 0.06 }[kind];
  for (const [n, d] of SFX[kind]) note(hz(n), ctx.currentTime + d, kind === 'tap' ? 0.07 : 0.25, soft ?? 0.12, 'triangle', master);
}
