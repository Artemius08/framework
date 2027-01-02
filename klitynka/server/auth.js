import { randomBytes, scrypt, timingSafeEqual, createHash, randomInt } from 'node:crypto';
import { promisify } from 'node:util';
const kdf = promisify(scrypt);

export async function hashPassword(p) {
  const salt = randomBytes(16);
  return `${salt.toString('hex')}:${(await kdf(p, salt, 32)).toString('hex')}`;
}
export async function checkPassword(p, stored) {
  const [salt, hash] = (stored ?? `${'0'.repeat(32)}:${'0'.repeat(64)}`).split(':');
  return timingSafeEqual(await kdf(p, Buffer.from(salt, 'hex'), 32), Buffer.from(hash, 'hex')) && !!stored;
}
export const newToken = () => randomBytes(32).toString('base64url');
export const tokenHash = (t) => createHash('sha256').update(t).digest('hex');
// Без схожих символів: 0/O, 1/I/L.
const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
/** Код із дошки набирають і українською клавіатурою: А, В, Е, І, К на вигляд такі самі, як латинські. */
const TWINS = { А: 'A', В: 'B', Е: 'E', І: 'I', К: 'K', М: 'M', Н: 'H', О: 'O', Р: 'P', С: 'C', Т: 'T', Х: 'X', У: 'Y' };
export const readCode = (v) => String(v ?? '').toUpperCase().replace(/[АВЕІКМНОРСТХУ]/g, (c) => TWINS[c]).replace(/[^A-Z\d]/g, '');
export const randomCode = (n) => Array.from({ length: n }, () => ABC[randomInt(ABC.length)]).join('');

/** Пароль демокабінетів із npm run seed. На хостингу з ним не ввійти. */
export const DEMO_PASS = 'demo123';
const ROWS = ['01234567890', 'abcdefghijklmnopqrstuvwxyz', 'qwertyuiop', 'asdfghjkl', 'zxcvbnm', 'йцукенгшщзхї', 'фівапролджє', 'абвгґдеєжзиіїйклмнопрстуфхцчшщьюя'].flatMap((r) => [r, [...r].reverse().join('')]);
const COMMON = new Set(['1q2w3e4r', '1q2w3e4r5t', '1qaz2wsx', 'q1w2e3r4', '12341234', '11223344', '12344321', '123123123', 'qweasdzxc', 'iloveyou', 'abcd1234', 'asdf1234']);
const STEMS = new Set(['password', 'passw0rd', 'parol', 'пароль', 'qwerty', 'qwertyuiop', 'йцукен', 'admin', 'teacher', 'vchytel', 'вчитель', 'uchytel', 'klitynka', 'клітинка', 'demo', 'welcome', 'school', 'shkola', 'школа', 'ukraine', 'ukraina', 'україна']);
/** Паролі, які перебирають найпершими: ряди клавіш, повтори, поширені слова з кількома цифрами, власний логін. */
export function isWeak(p, login = '') {
  const v = p.toLowerCase(), l = login.toLowerCase(), stem = v.replace(/[\d!@#$%^&*._-]{0,6}$/, '');
  return v === DEMO_PASS || new Set(v).size < 3 || COMMON.has(v) || ROWS.some((r) => r.includes(v)) || STEMS.has(stem) || (l && (v === l || stem === l));
}
