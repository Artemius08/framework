/* Звук гри: власна мелодія й голоси природи, зіграні синтезатором браузера. Жодних аудіофайлів. */
(function () {
'use strict';
const BPM = 96, E = 30 / BPM, BAR = E * 8, N = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const hz = s => 440 * 2 ** ((N[s[0]] + (s[1] === '#' ? 1 : 0) + (+s.at(-1) + 1) * 12 - 69) / 12);
/* рядок = такт із восьми вісімок; «-» тягне ноту, «.» пауза */
const A = ['D5 . G5 A5 B5 - A5 G5', 'A5 - F#5 D5 - . D5 E5', 'G5 - E5 G5 B5 - G5 E5', 'E5 - G5 - C6 - B5 A5', 'B5 - G5 B5 D6 - B5 G5', 'A5 - B5 A5 F#5 - D5 -', 'C5 E5 G5 - A5 G5 E5 C5', 'D5 - F#5 A5 G5 - - .'];
const B = ['B5 - - A5 G5 - E5 -', 'G5 - - E5 G5 A5 G5 -', 'D5 - G5 - B5 - D6 -', 'A5 - - . F#5 G5 A5 -', 'C6 - B5 A5 C6 - A5 -', 'G5 - A5 B5 C6 - E5 -', 'F#5 - A5 - D6 - C6 -', 'B5 A5 F#5 A5 D5 - - .'];
const CH = { G: ['G2', 'D4', 'G4', 'B4'], D: ['D2', 'D4', 'F#4', 'A4'], Em: ['E2', 'E4', 'G4', 'B4'], C: ['C2', 'E4', 'G4', 'C5'], Am: ['A2', 'E4', 'A4', 'C5'], Bm: ['B2', 'D4', 'F#4', 'B4'] };
const HA = 'G D Em C G D C D/G'.split(' '), HB = 'Em C G D Am C D D'.split(' '), HC = 'C G Am Em C G C D'.split(' ');
/* частини пісні: акорди, мелодія, голос */
const SONG = [[HA.slice(0, 4), null], [HA, A, 'mar'], [HB, B, 'mar'], [HA, A, 'flu'], [HC, null], [HB, B, 'flu'], [HA, A, 'both'], [HC.slice(0, 4), null]];

function band(ac, out) {
  const comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4; comp.connect(out);
  const bus = ac.createGain(), echo = ac.createDelay(1), fb = ac.createGain(), wet = ac.createGain(), soft = ac.createBiquadFilter(); bus.connect(comp); echo.delayTime.value = E * 1.5; fb.gain.value = .3; soft.type = 'lowpass'; soft.frequency.value = 2200; wet.gain.value = .55; echo.connect(soft); soft.connect(fb); fb.connect(echo); soft.connect(wet); wet.connect(bus);
  const buf = ac.createBuffer(1, ac.sampleRate * .2, ac.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const note = (type, f, t, len, v, atk, to, send) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + atk); g.gain.exponentialRampToValueAtTime(.0006, t + len); o.connect(g); g.connect(to || bus); if (send) g.connect(echo); o.start(t); o.stop(t + len + .03); return o; };
  const I = {
    mar(f, t, len, v) { note('sine', f, t, .75, v, .004, null, true); note('sine', f * 3.98, t, .13, v * .3, .002); note('triangle', f / 2, t, .4, v * .22, .004); },
    flu(f, t, len, v) { const o = note('triangle', f, t, len + .22, v * .8, .05, null, true), l = ac.createOscillator(), g = ac.createGain(); note('sine', f * 2, t, len + .1, v * .14, .05); l.frequency.value = 5.2; g.gain.value = f * .006; l.connect(g); g.connect(o.frequency); l.start(t + .12); l.stop(t + len + .3); },
    pick(f, t, v) { note('triangle', f, t, .5, v, .005); note('sine', f * 2, t, .2, v * .35, .003); },
    pad(c, t, len, v) { for (const n of c.slice(1)) { const f = hz(n); for (const k of [.997, 1.003]) { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; o.frequency.value = f * k; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + len * .35); g.gain.linearRampToValueAtTime(0, t + len * 1.15); o.connect(g); g.connect(bus); o.start(t); o.stop(t + len * 1.2); } } },
    bass(f, t, len, v) { note('sine', f, t, len, v, .01); note('triangle', f * 2, t, len * .7, v * .2, .01); },
    shake(t, v) { const s = ac.createBufferSource(), h = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = buf; h.type = 'highpass'; h.frequency.value = 6500; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0006, t + .06); s.connect(h); h.connect(g); g.connect(bus); s.start(t, Math.random() * .1); s.stop(t + .08); },
    kick(t, v) { const o = note('sine', 95, t, .2, v, .003); o.frequency.exponentialRampToValueAtTime(44, t + .13); }
  };
  /* один такт: q — частина пісні, i — номер такту в ній */
  return (q, i, t, night) => {
    const [H, M, voice] = SONG[q], halves = H[i].split('/');
    for (let e = 0; e < 8; e++) {
      const c = CH[halves[halves.length > 1 && e > 3 ? 1 : 0]], at = t + e * E + (e % 2 ? E * .1 : 0);
      if (e === 0 || e === 4) I.bass(hz(c[0]) * (e && halves.length < 2 && !night ? 1.5 : 1), at, E * 3.4, .2); if (e % 2 || !M) I.pick(hz(c[1 + [0, 1, 2, 1, 0, 2, 1, 2][e] % 3]), at, night ? .03 : .042);
      if (!night) { I.shake(at, e % 2 ? .035 : .016); if (e === 0 || e === 4) I.kick(at, .15); }
    }
    if (halves.length > 1) halves.forEach((h, k) => I.pad(CH[h], t + k * BAR / 2, BAR / 2, .013)); else I.pad(CH[H[i]], t, BAR, .016);
    if (M && !(night && q % 2)) M[i].split(' ').forEach((n, e, all) => { if (n === '-' || n === '.') return; let len = 1; while (all[e + len] === '-') len++; const at = t + e * E + (e % 2 ? E * .1 : 0), v = night ? .075 : .11; if (voice !== 'flu') I.mar(hz(n), at, len * E, v * (e % 4 ? .85 : 1)); if (voice !== 'mar') I.flu(hz(n) / (voice === 'both' ? 2 : 1), at, len * E, v * .72); });
  };
}

let ac, master, music, nature, play, timer, q = 0, i = 0, next = 0, chirp = 0, rainG, on = { sound: true, music: true }, env = { night: false, rain: false };
function boot() {
  if (ac) return; const C = window.AudioContext || window.webkitAudioContext; if (!C) return; ac = new C(); master = ac.createGain(); master.connect(ac.destination); music = ac.createGain(); music.gain.value = 0; music.connect(master); nature = ac.createGain(); nature.gain.value = .5; nature.connect(master); play = band(ac, music);
  const b = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = b.getChannelData(0); for (let k = 0; k < d.length; k++) d[k] = Math.random() * 2 - 1; const s = ac.createBufferSource(), f = ac.createBiquadFilter(); rainG = ac.createGain(); rainG.gain.value = 0; s.buffer = b; s.loop = true; f.type = 'bandpass'; f.frequency.value = 1500; f.Q.value = .4; s.connect(f); f.connect(rainG); rainG.connect(nature); s.start();
  timer = setInterval(tick, 250); tick();
}
/* пташки вдень, цвіркуни вночі */
function wild(t) {
  const n = env.night, base = n ? 4100 : 2300 + Math.random() * 1500, c = n ? 7 : 2 + Math.random() * 4 | 0;
  for (let k = 0; k < c; k++) { const o = ac.createOscillator(), g = ac.createGain(), a = t + k * (n ? .06 : .13 + Math.random() * .05), L = n ? .035 : .09; o.frequency.setValueAtTime(base, a); if (!n) o.frequency.exponentialRampToValueAtTime(base * (1.15 + Math.random() * .4), a + L); g.gain.setValueAtTime(0, a); g.gain.linearRampToValueAtTime(n ? .012 : .028, a + L * .3); g.gain.linearRampToValueAtTime(0, a + L); o.connect(g); g.connect(nature); o.start(a); o.stop(a + L + .02); }
}
function tick() {
  if (!ac || ac.state !== 'running') return; const t = ac.currentTime;
  music.gain.setTargetAtTime(on.music ? 1.1 : 0, t, .6); rainG.gain.setTargetAtTime(on.sound && env.rain ? .1 : 0, t, .8);
  if (on.sound && !env.rain && t > chirp) { wild(t + .05); chirp = t + (env.night ? 1.4 + Math.random() * 2 : 4 + Math.random() * 8); }
  if (!on.music) { next = 0; return; } if (next < t) next = t + .15;
  while (next < t + 1.3) { play(q, i, next, env.night); next += BAR; if (++i >= SONG[q][0].length) { i = 0; q = (q + 1) % SONG.length; if (q === 0) q = 1; } }
}
/* короткі ефекти: ноти, coin — дзвін монет */
function beep(...f) { if (!on.sound || !ac || ac.state !== 'running') return; f.forEach((h, k) => tone('triangle', h, k * .08, .2, .09)); }
function tone(type, h, dt, len, v) { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + dt; o.type = type; o.frequency.value = h; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + len); o.connect(g); g.connect(master); o.start(t); o.stop(t + len + .02); }
function coin() { if (!on.sound || !ac || ac.state !== 'running') return; [1568, 2093, 2637].forEach((h, k) => { tone('sine', h, k * .07, .28, .05); tone('square', h * 2, k * .07, .06, .006); }); }
/* браузер дозволяє звук лише після дотику; після дзвінка чи згортання контекст треба розбудити */
function wake() { boot(); if (ac && ac.state !== 'running' && !document.hidden) ac.resume().then(tick).catch(() => {}); }
for (const e of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(e, wake, { passive: true });
document.addEventListener('visibilitychange', () => { if (!ac) return; if (document.hidden) ac.suspend().catch(() => {}); else ac.resume().then(() => { next = 0; }).catch(() => {}); });
window.Music = { set: p => { on = { sound: p.sound, music: p.music }; tick(); }, mood: (night, rain) => { env.night = night; env.rain = rain; }, beep, coin, band, SONG, BAR, get state() { return ac ? ac.state : 'ще не торкалися'; } };
})();
