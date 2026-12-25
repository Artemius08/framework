// Літера слова під печаткою: сторінка впізнає правильну літеру, але слова у відповіді сервера не видно.
export function seal(salt, place, letter) {
  let n = 0x811c9dc5;
  for (const c of `${salt}/${place}/${letter}`) n = Math.imul(n ^ c.codePointAt(0), 0x01000193) >>> 0;
  return n.toString(36);
}
/** Скільки разів можна схибити у «Вгадай слово». */
export const BALLOONS = 6;
