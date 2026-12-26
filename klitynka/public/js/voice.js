// Голос вихователя. Спершу шукаємо готовий запис; якщо його немає, читає голос самого пристрою.
import { $ } from './i18n.js';
import { toast } from './ui.js';
import { decode, playClip, stopClip, duck, isMuted } from './audio.js';
import { lineId, cleanLine } from './lines.js';

const clips = new Map();
/** Записи вчителя для цієї вправи: відбиток фрази → файл. Вони важать більше за готовий голос. */
let own = {};
export const learnVoices = (v) => { own = v && typeof v === 'object' ? v : {}; };
export const voiceUrl = (v) => `/api/files/${v.slice(3)}`;
export const hasVoice = (lang, text) => Object.hasOwn(own, lineId(lang, text));
export const forget = (v) => clips.delete(voiceUrl(v));
/** Запис фрази або null, якщо його немає. Невдалу спробу не запам’ятовуємо: інтернет може повернутися. */
function clip(lang, text) {
  const id = lineId(lang, text), key = Object.hasOwn(own, id) ? voiceUrl(own[id]) : `/voice/${lang}/${id}.mp3?2`; // «?2» — другий набір записів: інакше пристрій ще грав би збережені старі
 
  if (!clips.has(key)) {
    if (clips.size > 80) clips.delete(clips.keys().next().value);
    clips.set(key, fetch(key).then(async (r) => (r.status === 200 ? decode(await r.arrayBuffer()) : null)).catch(() => { clips.delete(key); return null; }));
  }
  return clips.get(key);
}
/** Завантажити фрази наперед, щоб вони звучали без затримки. */
export async function prepare(lang, texts) { if (!isMuted()) for (const t of texts) await clip(lang, t); }

const TAG = { uk: 'uk-UA', en: 'en-GB' };
const device = (lang) => { const all = window.speechSynthesis?.getVoices().filter((v) => v.lang.toLowerCase().startsWith(lang)) ?? []; return all.find((v) => /female|natural|lesya|polina|samantha|serena|sonia/i.test(v.name)) ?? all[0]; };
window.speechSynthesis?.getVoices();
const readAloud = (lang, text) => new Promise((done) => {
  const u = new SpeechSynthesisUtterance(text);
  u.voice = device(lang); u.lang = TAG[lang]; u.rate = 0.95; u.pitch = 1.15;
  u.onstart = () => duck(true); u.onend = u.onerror = () => { duck(false); done(true); };
  speechSynthesis.cancel(); speechSynthesis.speak(u);
});

let turn = 0;
export const hush = () => { turn++; stopClip(); window.speechSynthesis?.cancel(); };
/** Вимовляє фразу. Обіцянка виконується, коли вона закінчилася або її перебили. asked — натиснули кнопку, тож звучить і без звуку. */
export async function speak(text, { lang = 'uk', asked = false } = {}) {
  const t = cleanLine(text);
  if (!t || (isMuted() && !asked)) return false;
  hush(); const my = turn, found = await clip(lang, t);
  if (my !== turn) return false;
  if (found) return playClip(found);
  if (device(lang)) return readAloud(lang, t);
  if (asked) toast($('Для цього тексту немає запису, а на пристрої немає відповідного голосу. Прочитайте завдання дитині вголос'));
  return false;
}
