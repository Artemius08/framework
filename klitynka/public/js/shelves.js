// Добірки готових вправ із власною адресою: клас, предмет, підготовка до школи, НМТ.
// Їх знаходять через пошук в інтернеті, тож список один і той самий для сервера й браузера.
import { $ } from './i18n.js';
import { KID_TYPES } from './types.js';

/** Клас указано в самій назві: «Відсотки, 6 клас» або «Жанри, 5–7 клас». */
export const gradesIn = (a) => { const m = /(\d{1,2})(?:\s?[–-]\s?(\d{1,2}))?[ -]?(?:й )?клас/i.exec(a.title), from = Number(m?.[1]), to = Number(m?.[2] ?? from); return m && to - from < 12 ? Array.from({ length: Math.max(1, to - from + 1) }, (_, i) => from + i) : []; };

// Передавання українських літер латиницею за чинними правилами: на початку слова й усередині деякі літери різняться.
const FIRST = { є: 'ye', ї: 'yi', й: 'y', ю: 'yu', я: 'ya' };
const REST = { а: 'a', б: 'b', в: 'v', г: 'h', ґ: 'g', д: 'd', е: 'e', є: 'ie', ж: 'zh', з: 'z', и: 'y', і: 'i', ї: 'i', й: 'i', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'kh', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'shch', ь: '', ю: 'iu', я: 'ia' };
export const slugOf = (t) => t.toLowerCase().replace(/[’'ʼ]/g, '').split(/[^\p{L}\d]+/u).filter(Boolean).map((w) => [...w.replace(/зг/g, 'zgh')].map((c, i) => (i ? REST[c] : FIRST[c] ?? REST[c]) ?? c).join('')).join('-');

/** Менші добірки не показуємо: сторінка з двох вправ нікому не допоможе. */
const LEAST = 4;
/** list — готові вправи однією мовою, lang — ця мова. */
export function shelves(list, lang) {
  const uk = lang === 'uk', out = [], school = list.filter((a) => !KID_TYPES[a.type]), subjects = new Map();
  const put = (slug, kind, value, items) => { if (items.length >= LEAST) out.push({ slug, kind, value, lang, items }); };
  put(uk ? 'pidhotovka-do-shkoly' : 'preschool', 'kid', '', list.filter((a) => KID_TYPES[a.type]));
  put(uk ? 'zymovi-sviata' : 'winter-holidays', 'season', uk ? 'Зимові свята' : 'Winter holidays', school.filter((a) => a.title.startsWith(uk ? 'Зимові свята' : 'Winter holidays')));
  if (uk) { for (let g = 1; g < 12; g++) put(`${g}-klas`, 'grade', g, school.filter((a) => gradesIn(a).includes(g))); put('nmt', 'exam', 'НМТ', school.filter((a) => a.title.startsWith('НМТ'))); }
  for (const a of school) (subjects.get(a.subject) ?? subjects.set(a.subject, []).get(a.subject)).push(a);
  for (const [name, items] of [...subjects].sort((a, b) => b[1].length - a[1].length)) put(slugOf(name), 'subject', name, items);
  return out;
}
export const shelfPath = (x) => `/training/${x.slug}`;
/** Коротка назва для посилання. */
export const shelfName = (x) => ({ kid: () => $('Підготовка до школи'), grade: () => $`${x.value} клас`, exam: () => $('НМТ'), season: () => x.value, subject: () => x.value })[x.kind]();
/** Заголовок сторінки. */
export const shelfTitle = (x) => ({ kid: () => $('Ігри й вправи для підготовки до школи'), grade: () => $`Інтерактивні вправи для ${x.value} класу`, exam: () => $('Підготовка до НМТ: вправи онлайн'), season: () => $`${x.value}: інтерактивні вправи онлайн`, subject: () => $`${x.value}: інтерактивні вправи онлайн` })[x.kind]();
