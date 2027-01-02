// Список класу: рядки, вставлені з Excel, Word або журналу, стають іменами. Спільний код для сервера й браузера.
export const ROSTER = { once: 60, total: 200, name: 80 };

// Рядок лише з таких слів є заголовком: «№ ПІБ Дата народження», «Список учнів 5-А класу», «Разом 25».
const HEADER = new Set('п пп піб прізвище прізвища імя імена по батькові та і й дата народження рік учня учениці учень учениця учнів учні список клас класу стать телефон адреса пошта логін пароль примітка примітки номер разом всього усього хлопців дівчат name names full first last middle surname student students pupil pupils class list date of birth and email phone total login password'.split(' '));
const BOSS = /^(?:клас\p{L}*\s+керівни\p{L}+|[ву]читель(?:ка)?|викладач(?:ка)?|(?:class\s+)?teacher)(?!\p{L})/iu;
const EXTRA = /\S+@\S+|\+?\d[\d()\s-]{7,}\d|\d{1,4}[./-]\d{1,2}[./-]\d{1,4}| (?:19|20)\d\d(?=[\s,.)]|$)(?:\s*р\.?(?:\s*н\.?)?)?/g, GRADE = /^(?:\d{1,2}\s*[-–—]?\s*\p{L}?(?:\s+клас\p{L}?)?|[чж])$/u, SECOND = /(?:вна|вич|ьич|ліч|міч)$/i, TWO = /\S\s\S/;
const tidy = (x) => x.replace(/\s+/g, ' ').replace(/^\s*\d+\s*[.)]?\s+|^\s*\d+[.)]/, '').replace(EXTRA, ' ').replace(/\(\s*[чж]?\s*\)/gi, '').replace(/^[\s•*–—-]+/, '').replace(/[,;\s–—-]+$/, '').replace(/\s+/g, ' ').trim();
const title = (w) => w.toLowerCase().replace(/(^|-)([од]['’ʼ])?(\p{L})/gu, (_, a, b = '', c) => a + b.toUpperCase() + c.toUpperCase());
/** Один рядок списку. Дату народження, телефон, пошту, клас і батьків із сусідніх стовпців не беремо: сайту вони не потрібні. */
function rowNames(row) {
  if (BOSS.test(tidy(row))) return [];
  const cells = row.split(/[\t;,]+/).map(tidy).filter((x) => /\p{L}/u.test(x) && !GRADE.test(x)), [a, b, c = ''] = cells;
  if (!a) return [];
  // «Бондар Софія, Гнатюк Марко» та «Оля, Петро, Іван» одним рядком це кілька учнів, а «Бондар, Софія» один.
  const apart = !row.includes('\t') && cells.length > 1 && (cells.every((x) => TWO.test(x)) || (!row.includes(';') && (cells.every((x) => GIVEN.has(x.toLowerCase())) || (cells.length > 2 && !TWO.test(a) && !SECOND.test(c)))));
  if (apart) return cells;
  return [TWO.test(a) ? a : [a, b, SECOND.test(c) && c].filter(Boolean).join(' ')];
}
/** Вставлений список стає іменами: без номерів, заголовків і порожніх рядків. Повтори лишає: у класі можуть бути тезки. */
export const parseNames = (text) => String(text ?? '').normalize('NFC').replace(/[\u200b\u00ad\u2060\ufeff]/g, '').split(/\r\n?|[\n\v\f\u2028\u2029]/).flatMap(rowNames)
  .filter((x) => /^(?:учень|учениця|дитина|student|pupil)\s*№?\s*\d+$/i.test(x) || !x.toLowerCase().replace(/['’ʼ`]/g, '').replace(/\d+\s*[-–]?\s*\p{L}?(?!\p{L})/gu, ' ').split(/[^\p{L}]+/u).filter(Boolean).every((w) => HEADER.has(w)))
  // «КОВАЛЬ ПЕТРО» з журналу стає «Коваль Петро», ініціали лишаються.
  .map((x) => x.split(' ').map((w) => (/^[\p{Lu}'’ʼ-]{3,}$/u.test(w) ? title(w) : w)).join(' '));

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

const GIVEN = new Set(`Адам Аліна Аліса Анастасія Анатолій Ангеліна Андрій Аня Анна Антон Аріна Арсен Арсеній Артем Артур Богдан Богдана Борис Валентина Валерія Варвара Василина Василь Вероніка Віка Вікторія Віктор Віталій Віталіна Влад Влада Владислав Владислава Володимир Вячеслав Галина Ганна Гліб Григорій Давид Данило Дар’я Дарина Даша Денис Діана Дмитро Ева Евеліна Едуард Еліна Емілія Емма Єва Євген Євгенія Єгор Єлизавета Жанна Захар Злата Зоряна Іван Іванна Ігор Ілля Інна Ірина Калина Камілла Карина Катерина Катя Кирило Кіра Христина Костянтин Ксенія Лев Леся Ліза Лілія Любов Людмила Макар Максим Маргарита Маріанна Марина Марічка Марія Марко Мар’ян Мар’яна Марта Матвій Меланія Микита Микола Мирон Мирослав Мирослава Михайло Мілана Надія Назар Наталія Настя Нестор Ніка Нікіта Ніна Оксана Олег Олександр Олександра Олексій Олена Олеся Олесь Ольга Оля Орест Остап Павло Петро Платон Поліна Роман Романа Ростислав Руслан Руслана Світлана Святослав Сергій Соломія Софія Соня Станіслав Стефанія Степан Таїсія Тарас Тетяна Таня Тимофій Тимур Уляна Федір Юліана Юлія Юля Юрій Яна Ян Яким Яків Ярина Ярослав Ярослава`.toLowerCase().split(' '));
const SURNAME = /(енко|чук|щук|[сцз]ьк(ий|а|ої)|ович|евич|ишин|[оеє]в[а]?)$/;
/** Як звертатися до дитини. Просимо «Прізвище та ім’я», але дехто пише навпаки або додає по батькові. */
export function firstName(name) {
  const all = String(name).trim().split(/\s+/), low = (w) => w.toLowerCase().replace(/['`ʼ‘]/g, '’');
  if (!/[а-яіїєґ]/i.test(name)) return all[0]; // англійська форма просить спершу ім’я
  const w = all.length > 2 ? all.filter((x, i) => !i || !/(івна|ївна|ович|йович)$/.test(low(x))) : all, a = low(w[0]), z = low(w.at(-1));
  if (GIVEN.has(z)) return w.at(-1);
  return GIVEN.has(a) || (SURNAME.test(z) && !SURNAME.test(a)) ? w[0] : w.at(-1);
}
