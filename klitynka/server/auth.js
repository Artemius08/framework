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
export const randomCode = (n) => Array.from({ length: n }, () => ABC[randomInt(ABC.length)]).join('');
