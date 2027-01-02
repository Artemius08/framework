// Запис голосу вчителя: мікрофон або готовий файл перетворюється на короткий моно WAV, який відтворює кожен браузер.
import { $ } from './i18n.js';
import { h, s, ask, toast, picture, stranger } from './ui.js';
import { decode, playClip, stopClip, stopMusic } from './audio.js';
import { voiceUrl, forget } from './voice.js';
import { RATE, polish, wav } from './record-wav.js';

const MAX = 15;
async function ready(blob) {
  const heard = await decode(await blob.arrayBuffer()).catch(() => null); if (!heard) throw new Error($('Не вдалося відкрити запис. Підходять MP3, M4A, OGG або WAV'));
  if (heard.duration > MAX + 1) throw new Error($`Запис задовгий: найбільше ${MAX} секунд`);
  const c = new OfflineAudioContext(1, Math.max(1, Math.ceil(heard.duration * RATE)), RATE), n = c.createBufferSource(); n.buffer = heard; n.connect(c.destination); n.start();
  const x = polish((await c.startRendering()).getChannelData(0)); if (!x) throw new Error($('Нічого не чути. Перевірте мікрофон і скажіть голосніше'));
  return wav(x);
}
const MIC_ON = () => navigator.mediaDevices?.getUserMedia && window.MediaRecorder;
const icon = (d) => s('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, s('path', { d }));
const MIC = 'M12 3a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM6 11v1a6 6 0 0 0 12 0v-1M12 18v3', PLAY = 'M8 5l11 7-11 7z', AGAIN = 'M5 12a7 7 0 1 0 2.2-5.1M5 4v4h4', OFF = 'M6 6l12 12M18 6L6 18';
/** Перелік фраз із кнопками запису. voices — спільний об’єкт { відбиток фрази: 'my:файл' }. */
export function recorder(voices, changed) {
  const can = !!MIC_ON(), box = h('div', { class: 'recs' }), count = h('span', { class: 'small soft', role: 'status' }), says = h('p', { class: 'small err', role: 'alert' });
  let lines = [], live = null; const big = h('div', { class: 'rec-big' });
  const told = () => { const n = lines.filter((x) => voices[x.id]).length; count.textContent = lines.length ? $`Записано ${n} із ${lines.length}` : '';
    const on = lines.find((x) => x.id === live?.id), next = lines.find((x) => !voices[x.id]);
    big.replaceChildren(...(!can || !lines.length ? [] : [h('button', { type: 'button', class: `rec-go ${on ? 'on' : ''}`, onclick: () => (on ? stop() : start(next ?? lines[0])) }, on ? h('i') : icon(MIC), on ? $('Зупинити запис') : !n ? $('Записати голос') : next ? $('Записати наступне') : $('Перезаписати спочатку')), h('p', null, on ? on.text : next ? h('span', null, h('small', null, $('Прочитайте вголос:')), next.text) : $('Усе записано вашим голосом'))])); };
  const store = async (x, blob) => {
    const body = await ready(blob), old = voices[x.id];
    const f = await fetch(`/api/files?${new URLSearchParams({ kind: 'voice', name: x.text.slice(0, 80) })}`, { method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body }).then(async (r) => { const v = await r.json().catch(() => ({})); if (!r.ok) { stranger(r.status); throw new Error(v.error ?? $('Не вдалося завантажити файл')); } return v; });
    voices[x.id] = `my:${f.id}`; if (old) forget(old); changed(); draw();
  };
  const stop = () => live?.rec.state === 'recording' && live.rec.stop();
  async function start(x) {
    says.textContent = ''; stop(); stopClip(); stopMusic();
    let mic; try { mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 } }); } catch (e) { says.textContent = e.name === 'NotFoundError' ? $('Мікрофона не знайдено. Під’єднайте його або оберіть готовий файл') : $('Браузер не дає доступу до мікрофона. Дозвольте його в налаштуваннях сайту, це значок ліворуч від адреси'); return; }
    if (!box.isConnected) { mic.getTracks().forEach((t) => t.stop()); return; }
    const rec = new MediaRecorder(mic), parts = [], began = performance.now(), ac = new AudioContext(), eye = ac.createAnalyser(), data = new Uint8Array(512); ac.createMediaStreamSource(mic).connect(eye); eye.fftSize = 512;
    const me = live = { rec, id: x.id };
    rec.ondataavailable = (e) => parts.push(e.data);
    rec.onstop = async () => { clearInterval(tick); mic.getTracks().forEach((t) => t.stop()); ac.close(); if (live === me) live = null; if (!box.isConnected) return; draw(); try { await store(x, new Blob(parts, { type: rec.mimeType })); toNext(x); } catch (e) { says.textContent = e.message; } };
    const tick = setInterval(() => { const t = (performance.now() - began) / 1000; if (t >= MAX || !box.isConnected) { stop(); return; } eye.getByteTimeDomainData(data); const v = Math.max(...data.map((n) => Math.abs(n - 128))) / 128, li = box.querySelector('.rec-on'); if (li) { li.style.setProperty('--v', Math.min(1, v * 2.2).toFixed(2)); li.querySelector('.rec-t').textContent = `0:${String(Math.floor(t)).padStart(2, '0')}`; } }, 80);
    rec.start(); draw(); box.querySelector('.rec-on .rec-b')?.focus();
  }
  /** Після запису фокус переходить до наступної незаписаної фрази: так можна начитати все поспіль. */
  const toNext = (x) => { const i = lines.findIndex((l) => l.id === x.id), k = [...lines.keys()].slice(i + 1).find((n) => !voices[lines[n].id]); (box.children[k ?? i]?.querySelector('.rec-b') ?? box.querySelector('.rec-b'))?.focus({ preventScroll: true }); };
  const listen = async (x) => { try { const r = await fetch(voiceUrl(voices[x.id])); if (!r.ok) throw 0; await playClip(await decode(await r.arrayBuffer())); } catch { says.textContent = $('Не вдалося відтворити запис'); } };
  function draw() {
    told();
    box.replaceChildren(...lines.map((x) => {
      const on = live?.id === x.id, has = !!voices[x.id], file = h('input', { type: 'file', class: 'sr', accept: 'audio/*,.mp3,.m4a,.ogg,.wav', 'aria-label': $`Обрати файл: ${x.text}`, onchange: async (e) => { e.stopPropagation(); const f = file.files[0]; if (!f) return; says.textContent = ''; try { await store(x, f); toast($('Запис додано')); } catch (z) { says.textContent = z.message; file.value = ''; } } });
      return h('div', { class: `rec ${on ? 'rec-on' : has ? 'rec-has' : ''}` },
        can && h('button', { type: 'button', class: 'rec-b', 'aria-label': on ? $`Зупинити запис: ${x.text}` : has ? $`Записати ще раз: ${x.text}` : $`Записати: ${x.text}`, onclick: () => (on ? stop() : start(x)) }, on ? h('i') : icon(has ? AGAIN : MIC), h('span', null, on ? $('Зупинити') : has ? $('Ще раз') : $('Записати'))),
        h('span', { class: 'rec-w' }, x.text, h('small', null, on ? h('b', { class: 'rec-t num' }, '0:00') : null, on ? $(' Говоріть, а потім зупиніть запис') : has ? $('Звучить ваш голос') : x.kid ? $('Звучить голос вихователя') : $('Без звуку'))),
        !on && has && h('button', { type: 'button', class: 'rec-s go', 'aria-label': $`Послухати: ${x.text}`, onclick: () => listen(x) }, icon(PLAY)),
        !on && has && h('button', { type: 'button', class: 'rec-s', 'aria-label': $`Прибрати запис: ${x.text}`, onclick: () => ask($('Прибрати запис?'), $`«${x.text}» знову звучатиме як раніше.`, $('Прибрати'), async () => { delete voices[x.id]; changed(); draw(); }) }, icon(OFF)),
        !on && !has && h('label', { class: 'rec-f' }, file, $('З файлу')));
    }));
  }
  const head = h('div', { class: 'rec-h' }, picture('🎙', '', ''), h('div', null, h('h2', null, $('Озвучити своїм голосом')), count));
  const about = h('p', { class: 'soft small' }), sheet = h('section', { class: 'sheet recbox' }, head, about, !can && h('p', { class: 'small' }, $('Записати з мікрофона можна, коли сайт відкрито через https або на цьому самому комп’ютері. Готовий звуковий файл можна додати завжди.')), big, says, box);
  return { el: sheet, set: (list, kid) => { if (!list) { if (live) return; lines = []; about.textContent = $('Щойно заповните завдання вище, тут з’явиться кнопка запису: говорите в мікрофон прямо на сайті, файл не потрібен.'); draw(); return; } const same = JSON.stringify(list) === JSON.stringify(lines.map(({ id, text }) => ({ id, text }))) && lines[0]?.kid === kid; if (same || live) return; lines = list.map((x) => ({ ...x, kid })); about.textContent = !lines.length ? $('У цьому виді вправи немає завдань, які читають уголос.') : kid ? $('Дитина почує завдання вашим голосом. Чого не запишете, те прочитає вихователька.') : $('Запишіть запитання, і біля нього з’явиться кнопка «Послухати». Підходить для аудіювання, диктанту й дітей, яким важко читати.'); draw(); } };
}
