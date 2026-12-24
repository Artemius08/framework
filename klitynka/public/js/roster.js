// Список класу: рядки, вставлені з Excel, Word або журналу, стають іменами. Спільний код для сервера й браузера.
export const ROSTER = { once: 60, total: 200, name: 80 };

/** Прибирає номери, порожні рядки й зайві пробіли. Повтори лишає: у класі можуть бути тезки. */
export const parseNames = (text) => String(text ?? '').split(/\r?\n/).map((x) => x.normalize('NFC').replace(/[\t;]+/g, ' ').replace(/^\s*\d+\s*[.)]?\s+|^\s*\d+[.)]/, '').replace(/^[\s•*–—-]+/, '').replace(/[,\s]+$/, '').replace(/\s+/g, ' ').trim()).filter((x) => /\p{L}/u.test(x));

const FIRST = { є: 'ye', ї: 'yi', й: 'y', ю: 'yu', я: 'ya' };
const LAT = { а: 'a', б: 'b', в: 'v', г: 'h', ґ: 'g', д: 'd', е: 'e', є: 'ie', ж: 'zh', з: 'z', и: 'y', і: 'i', ї: 'i', й: 'i', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'kh', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'shch', ь: '', ю: 'iu', я: 'ia' };
/** Офіційна українська транслітерація: Згурський → zghurskyi. */
const latin = (w) => [...w.toLowerCase().replace(/зг/g, 'zgh')].map((c, i) => (i === 0 && FIRST[c]) || (LAT[c] ?? (/[a-z0-9]/.test(c) ? c : ''))).join('');
/** Основа логіна: прізвище та перша літера імені. Бондар Софія → bondar.s */
export function loginBase(name) {
  const [a, b] = name.split(' ').map(latin).filter(Boolean);
  const out = `${(a ?? 'uchen').slice(0, 14)}${b ? `.${b[0]}` : ''}`;
  return out.length < 3 ? `${out}.uchen` : out;
}
