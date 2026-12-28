// Репліки вихователька каже мовою вправи, а не мовою сайту. Файл спільний: браузер їх вимовляє, сервер записує голос наперед.
export const LINES = {
  uk: {
    yes: ['Молодець!', 'Так, правильно!', 'Ура! Вийшло!', 'Супер!', 'Оце так! Чудово!', 'Правильно! Так тримати!'],
    no: ['Майже! Нічого страшного.', 'Ой, не зовсім. Нічого страшного!', 'Буває! Спробуймо далі.', 'Майже вийшло! Ходімо далі.'],
    step: ['Так!', 'Є!', 'Чудово!', 'Вийшло!'], miss: ['Ой, майже!', 'Ой, не туди!'],
    late: ['Час вийшов. Нічого страшного!'], drop: ['Я прибрала зайве.'], again: ['Послухай завдання ще раз і не поспішай.'],
    end1: ['Гарний початок! Наступного разу вийде ще краще.'], end2: ['Дуже добре! Ти молодець!'], end3: ['Ура! Усе вийшло! Ти просто диво!'],
  },
  en: {
    yes: ['Well done!', 'Yes, that’s right!', 'Hooray! You did it!', 'Super!', 'Wow! Brilliant!', 'Correct! Keep it up!'],
    no: ['Almost! Never mind.', 'Oh, not quite. That’s all right!', 'It happens! Let’s try the next one.', 'So close! Let’s go on.'],
    step: ['Yes!', 'Got it!', 'Great!', 'That’s it!'], miss: ['Oops, almost!', 'Oh, not there!'],
    late: ['Time’s up. Never mind!'], drop: ['I took away some wrong ones.'], again: ['Listen to the question again and take your time.'],
    end1: ['A good start! Next time it will be even better.'], end2: ['Very good! Well done!'], end3: ['Hooray! You did everything! You are amazing!'],
  },
};
const tone = { yes: 'joy', step: 'joy', end2: 'joy', end3: 'joy', no: 'soft', miss: 'soft', late: 'soft', end1: 'soft' };
/** Настрій репліки: радість, м’яка підтримка або звичайне завдання. */
export const moodOf = (kind) => tone[kind] ?? 'ask';
/** Випадкова репліка, але не та сама двічі поспіль. */
const last = {};
export function line(lang, kind) {
  const all = (LINES[lang] ?? LINES.uk)[kind], left = all.length > 1 ? all.filter((x) => x !== last[kind]) : all;
  return (last[kind] = left[Math.floor(Math.random() * left.length)]);
}

export const cleanLine = (t) => String(t ?? '').replace(/my:[a-f0-9]{32}/g, ' ').normalize('NFC').replace(/\s+/g, ' ').trim();
/** Ім’я файлу із записом: короткий відбиток тексту. crypto.subtle у класній мережі без https не працює, тому рахуємо самі. */
export function lineId(lang, text) {
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (const c of `${lang}|${cleanLine(text)}`) { const n = c.codePointAt(0); a = Math.imul(a ^ n, 2654435761); b = Math.imul(b ^ n, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (b >>> 0).toString(16).padStart(8, '0') + (a >>> 0).toString(16).padStart(8, '0');
}
