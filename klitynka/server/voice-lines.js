// Що треба озвучити: завдання дошкільних вправ і репліки. Звідси беруть перелік і готовий набір записів, і записувач на сервері.
import { isKid, viewOf } from './content.js';
import { drillItem } from './drill.js';
import { LIBRARY } from './library.js';
import { PICS } from '../public/js/pics.js';
import { DOTS_BY } from '../public/js/dots-by.js';
import { LINES, moodOf, cleanLine, lineId } from '../public/js/lines.js';

/** Назви літер: саму літеру синтезатор читає як звук або зовсім пропускає. */
const NAMES = { Б: 'бе', В: 'ве', Г: 'ге', Ґ: 'ґе', Д: 'де', Ж: 'же', З: 'зе', Й: 'йот', К: 'ка', Л: 'ел', М: 'ем', Н: 'ен', П: 'пе', Р: 'ер', С: 'ес', Т: 'те', Ф: 'еф', Х: 'ха', Ц: 'це', Ч: 'че', Ш: 'ша', Щ: 'ща' };
const DIGITS = { uk: 'нуль один два три чотири п’ять шість сім вісім дев’ять'.split(' '), en: 'zero one two three four five six seven eight nine'.split(' ') };
/** Слова, які синтез читає неправильно, і написання, за якого вони звучать правильно. */
const SAY = { bear: 'bare', pear: 'pair', lion: 'lyon' };
export function forVoice(lang, text) {
  let t = cleanLine(text).replace(/^(Обведи цифру|Trace the number) (\d)$/, (_, w, d) => `${w} ${DIGITS[lang][d]}`);
  if (lang === 'uk') t = t.replace(/^Обведи літеру Ь$/, 'Обведи м’який знак').replace(/^Обведи літеру (\p{Lu})$/u, (_, c) => `Обведи літеру ${NAMES[c] ?? c.toLowerCase()}`);
  t = t.replace(/(\d)\s*[×·]\s*(\d)/g, lang === 'uk' ? '$1 помножити на $2' : '$1 times $2').replace(/(\d)\s*\+\s*(\d)/g, lang === 'uk' ? '$1 плюс $2' : '$1 plus $2').replace(/(\d)\s*[−-]\s*(\d)/g, lang === 'uk' ? '$1 мінус $2' : '$1 minus $2').replace(/_{2,}/g, '…').replace(/[«»“”]/g, '"');
  if (lang === 'en') t = t.replace(/"(\w+)"/g, (q, w) => (Object.hasOwn(SAY, w) ? `"${SAY[w]}"` : q));
  return /[.!?…]"?$/.test(t) ? t : `${t}.`;
}
/** Завдання, які дитина почує в цій вправі. */
export function linesOf(type, content) {
  if (!isKid(type)) return [];
  const v = viewOf(type, content, 1), lang = v.lang;
  // Кошики в роботі над помилками запитують інакше, ніж у самій вправі.
  const again = type === 'sort' ? drillItem(type, content, 0, 1).prompt : null;
  return [...new Set([v.ask, ...v.items.map((x) => x.prompt), again].filter(Boolean).map(cleanLine))].map((text) => ({ lang, text }));
}
/** Шкільні види, де запитання показують по одному: його можна начитати вголос. */
const HEARD = ['quiz', 'wheel', 'truefalse', 'typing', 'anagram', 'rank', 'phrase', 'multi', 'guess', 'flash'];
/** Фрази, які вчитель може записати своїм голосом. */
export function voicedOf(type, content) {
  const lines = isKid(type) ? linesOf(type, content) : HEARD.includes(type) ? [...new Set(viewOf(type, content, 1).items.map((x) => cleanLine(x.prompt ?? '')).filter((t) => /[\p{L}\d]/u.test(t)))].map((text) => ({ lang: content.lang ?? 'uk', text })) : [];
  return lines.map(({ lang, text }) => ({ id: lineId(lang, text), text }));
}
/** Готовий набір: репліки, усі готові вправи, усі літери та назви всіх картинок. */
export function pack() {
  const out = new Map(), put = (lang, text, mood = 'ask') => { const id = lineId(lang, text); if (!out.has(id)) out.set(id, { id, lang, text: forVoice(lang, text), mood }); };
  for (const [lang, set] of Object.entries(LINES)) for (const [kind, all] of Object.entries(set)) for (const t of all) put(lang, t, moodOf(kind));
  const ABC = { uk: 'АБВГҐДЕЄЖЗИІЇЙКЛМНОПРСТУФХЦЧШЩЬЮЯ', en: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ' }, two = Object.keys(PICS).slice(0, 2);
  for (const lang of ['uk', 'en']) {
    const kinds = [['trace', { glyphs: [...ABC[lang], ...'0123456789'] }], ['letter', { words: Object.keys(PICS) }], ['sums', { sums: [{ pic: two[0], a: 2, b: 1, op: '+' }, { pic: two[0], a: 2, b: 1, op: '-' }] }], ['puzzle', { puzzles: [{ pic: two[0], bg: 'meadow', size: 4 }] }], ['dots', { dots: Object.keys(DOTS_BY).map((by) => ({ pic: '🐟', n: 8, by })) }], ['peek', { peeks: [{ pics: Object.keys(PICS).slice(0, 3), out: 0 }] }], ['diff', { scenes: [{ bg: 'sea', n: 3 }] }], ['maze', { mazes: [{ hero: two[0], goal: two[1], size: 4 }] }],
      ['memory', { memory: two }], ['links', { q: '', links: [{ a: two[0], b: two[1] }, { a: two[1], b: two[0] }] }], ['count', { counts: [{ pic: two[0], n: 2 }] }], ['compare', { compares: [{ pic: two[0], a: 2, b: 1 }] }], ['pattern', { rows: [{ seq: [...two, ...two], next: two[0] }] }], ['shadow', { shadows: Object.keys(PICS).slice(0, 3) }]];
    for (const [type, c] of kinds) for (const x of linesOf(type, { ...c, lang })) put(lang, x.text);
  }
  for (const a of LIBRARY) for (const x of linesOf(a.type, a.content)) put(x.lang, x.text);
  return [...out.values()];
}
