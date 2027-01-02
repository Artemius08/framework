// Розкладка клавіатури. Логін і пароль на картці латинські, а на шкільному комп’ютері частіше увімкнено українську: ті самі клавіші дають інші літери.
const UA = 'йцукенгшщзхїфівапролджєячсмитьбюґыэъ', EN = "qwertyuiop[]asdfghjkl;'zxcvbnm,.\\s']";
export const cyrillic = (t) => /[а-яёґєії]/i.test(t);
/** Ті самі клавіші в англійській розкладці: «лщмфдю» стає «koval.». */
export const latin = (t) => [...String(t)].map((c) => { const low = c.toLowerCase(), k = UA.indexOf(low); return k < 0 ? c : c === low ? EN[k] : EN[k].toUpperCase(); }).join('');
