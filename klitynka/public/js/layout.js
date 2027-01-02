// Розкладка клавіатури. Логін і пароль на картці латинські, а на шкільному комп’ютері частіше увімкнено українську: ті самі клавіші дають інші літери.
const UA = 'йцукенгшщзхїфівапролджєячсмитьбюґыэъ', EN = "qwertyuiop[]asdfghjkl;'zxcvbnm,.\\s']";
export const cyrillic = (t) => /[а-яёґєії]/i.test(t);
/** Ті самі клавіші в англійській розкладці: «лщмфдю» стає «koval.». */
export const latin = (t) => [...String(t)].map((c) => { const low = c.toLowerCase(), k = UA.indexOf(low); return k < 0 ? c : c === low ? EN[k] : EN[k].toUpperCase(); }).join('');
const CODES = { BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Backslash: '\\' };
/** Слово може бути лише українським («uk») або лише англійським («en»), а розкладку не перемкнули: беремо літеру потрібної абетки з тієї самої клавіші. На телефоні клавіш немає, там це не діє. */
export function byKey(e, abc) {
  if (!abc || e.ctrlKey || e.metaKey || e.altKey || e.key?.length !== 1 || !(globalThis.matchMedia?.('(any-pointer: fine)').matches ?? true)) return '';
  const en = CODES[e.code] ?? (/^Key[A-Z]$/.test(e.code ?? '') ? e.code[3].toLowerCase() : '');
  if (abc === 'en') return cyrillic(e.key) && /^[a-z]$/.test(en) ? en : '';
  return en && !/[а-щьюяґєії]/i.test(e.key) ? UA[EN.indexOf(en)] ?? '' : '';
}
const LOOK = ['abeikmhopctyx', 'авеікмнорстух'];
/** Літера іншої абетки, але така сама на вигляд: латинське «c» у слові «сон». */
export const twin = (c, abc) => { const [from, to] = abc === 'uk' ? LOOK : abc === 'en' ? [LOOK[1], LOOK[0]] : ['', ''], k = from.indexOf(c.toLowerCase()); return k < 0 ? c : to[k]; };
