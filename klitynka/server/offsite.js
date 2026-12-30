// Копії поза сервером: щоденна копія зашифровується тут і йде в окреме сховище з інтерфейсом S3 (Backblaze B2, Cloudflare R2 та інші).
// Сховище бачить лише шифр: без пароля BACKUP_S3_PASS його не відкрити нікому, зокрема й вам.
import { createReadStream, createWriteStream, openSync, readSync, closeSync, statSync, renameSync, rmSync } from 'node:fs';
import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, scryptSync } from 'node:crypto';
import { pipeline } from 'node:stream/promises';
import { Transform } from 'node:stream';
import * as http from 'node:http';
import * as https from 'node:https';

const MAGIC = Buffer.from('KLT1'), HEAD = 32, TAG = 16;
const keyOf = (pass, salt) => scryptSync(pass.normalize('NFC'), salt, 32);

/** Шифр файлу: KLT1, сіль, випадковий початок, зашифроване, контрольна мітка. Однакові сіль і початок дають однаковий потік, тож його можна спершу порахувати, а потім надіслати. */
function sealed(file, key, head) {
  const c = createCipheriv('aes-256-gcm', key, head.subarray(20)); let first = true;
  const t = new Transform({
    transform(b, _, ok) { if (first) { first = false; this.push(head); } ok(null, c.update(b)); },
    flush(ok) { this.push(c.final()); this.push(c.getAuthTag()); ok(); },
  });
  createReadStream(file).on('error', (e) => t.destroy(e)).pipe(t);
  return t;
}
/** Відкриває зашифровану копію. Неправильний пароль або пошкоджений файл дають помилку, а не зіпсовану базу. */
export async function unseal(from, to, pass) {
  const size = statSync(from).size, head = Buffer.alloc(HEAD), tag = Buffer.alloc(TAG), bad = () => new Error('Файл не відкрився: пароль неправильний або копію пошкоджено');
  if (size <= HEAD + TAG) throw bad();
  const fd = openSync(from, 'r'); try { readSync(fd, head, 0, HEAD, 0); readSync(fd, tag, 0, TAG, size - TAG); } finally { closeSync(fd); }
  if (!head.subarray(0, 4).equals(MAGIC)) throw new Error('Це не зашифрована копія «Клітинки»');
  const d = createDecipheriv('aes-256-gcm', keyOf(pass, head.subarray(4, 20)), head.subarray(20)); d.setAuthTag(tag);
  const part = `${to}.part`;
  try { await pipeline(createReadStream(from, { start: HEAD, end: size - TAG - 1 }), d, createWriteStream(part, { mode: 0o600 })); renameSync(part, to); } catch (e) { rmSync(part, { force: true }); throw /authenticate/.test(e.message) ? bad() : e; }
}

/** Підпис AWS Signature V4 для запису одного файлу. */
export function sign({ host, path, key, secret, region, hash, at }) {
  const stamp = at.toISOString().replace(/[-:]|\.\d{3}/g, ''), day = stamp.slice(0, 8), scope = `${day}/${region}/s3/aws4_request`, names = 'host;x-amz-content-sha256;x-amz-date';
  const ask = ['PUT', path, '', `host:${host}`, `x-amz-content-sha256:${hash}`, `x-amz-date:${stamp}`, '', names, hash].join('\n');
  const hmac = (k, v) => createHmac('sha256', k).update(v).digest(), text = ['AWS4-HMAC-SHA256', stamp, scope, createHash('sha256').update(ask).digest('hex')].join('\n');
  const mark = createHmac('sha256', [day, region, 's3', 'aws4_request'].reduce(hmac, `AWS4${secret}`)).update(text).digest('hex');
  return { host, 'x-amz-content-sha256': hash, 'x-amz-date': stamp, authorization: `AWS4-HMAC-SHA256 Credential=${key}/${scope}, SignedHeaders=${names}, Signature=${mark}` };
}

/** null, якщо сховище не налаштовано. */
export function createOffsite(env = process.env) {
  const { BACKUP_S3_ENDPOINT: end, BACKUP_S3_BUCKET: bucket, BACKUP_S3_KEY: key, BACKUP_S3_SECRET: secret, BACKUP_S3_PASS: pass } = env, given = [end, bucket, key, secret, pass].map((v) => v?.trim());
  if (!given.some(Boolean)) return null;
  const state = { at: null, error: null, last: null };
  let url = null; try { url = new URL(/^https?:\/\//.test(given[0]) ? given[0] : `https://${given[0]}`); } catch { /* нижче */ }
  const wrong = !given.every(Boolean) ? 'задано не всі налаштування BACKUP_S3_…' : !url || !/^[\w.-]+$/.test(given[1]) ? 'перевірте BACKUP_S3_ENDPOINT і BACKUP_S3_BUCKET' : given[4].length < 12 ? 'BACKUP_S3_PASS має бути від 12 символів' : null;
  if (wrong) { state.error = wrong; console.error(`Копії поза сервером не працюють: ${wrong}`); return { state, send: async () => { throw new Error(wrong); } }; }
  const region = env.BACKUP_S3_REGION?.trim() || /^s3[.-]([a-z\d-]+)\./.exec(url.hostname)?.[1] || 'auto';

  /** Сім місць за днями тижня: нова копія замінює ту, що була тиждень тому, тож сховище не росте. */
  async function put(file, name) {
    const [y, m, d] = /(\d{4})-(\d\d)-(\d\d)/.exec(name).slice(1).map(Number), slot = new Date(Date.UTC(y, m - 1, d)).getUTCDay() || 7;
    const head = Buffer.concat([MAGIC, randomBytes(28)]), aes = keyOf(given[4], head.subarray(4, 20)), sum = createHash('sha256'); let length = 0;
    for await (const b of sealed(file, aes, head)) { sum.update(b); length += b.length; }
    const path = `/${given[1]}/klitynka-den-${slot}.enc`, headers = { ...sign({ host: url.host, path, key: given[2], secret: given[3], region, hash: sum.digest('hex'), at: new Date() }), 'content-length': length, 'content-type': 'application/octet-stream' };
    await new Promise((ok, no) => {
      const req = (url.protocol === 'http:' ? http : https).request({ hostname: url.hostname, port: url.port || undefined, path, method: 'PUT', headers, timeout: 60_000 }, (res) => {
        let text = ''; res.setEncoding('utf8').on('data', (b) => { if (text.length < 2000) text += b; }).on('end', () => (res.statusCode === 200 ? ok() : no(new Error(`сховище відповіло ${res.statusCode} ${/<Code>(\w+)/.exec(text)?.[1] ?? ''}`.trim())))).on('error', no);
      });
      req.on('timeout', () => req.destroy(new Error('сховище не відповідає'))).on('error', no);
      pipeline(sealed(file, aes, head), req).catch(no);
    });
  }
  let busy = null;
  const send = (file, name) => (busy ??= put(file, name).then(() => { Object.assign(state, { at: Date.now(), error: null, last: name }); }, (e) => { state.error = e.message; throw e; }).finally(() => { busy = null; }));
  return { state, send };
}
