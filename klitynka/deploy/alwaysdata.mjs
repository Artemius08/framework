// Запуск на безкоштовному хостингу Alwaysdata: 256 МБ пам’яті, 1 ГБ диска. Інструкція: ALWAYSDATA.md.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, join } from 'node:path';

const home = homedir(), data = join(home, 'klitynka-data'), file = join(data, 'settings.env');
mkdirSync(data, { recursive: true, mode: 0o700 });
if (existsSync(file)) process.loadEnvFile(file);
const set = {
  HOST: process.env.IP, DB_FILE: join(data, 'klitynka.db'), PUBLIC_URL: `https://${basename(home)}.alwaysdata.net`, TRUST_PROXY: '1', HOSTED_BY: 'Alwaysdata, Франція',
  // Із 1 ГБ до 200 МБ займає код, решта для даних. Копії хостинг щоночі забирає в інший дата-центр сам.
  DISK_LIMIT_MB: '750', FILES_LIMIT_MB: '250', BACKUP_KEEP: '3', PACK_DIR: join(data, 'pack'), STATIC_CACHE_MB: '8',
};
for (const [k, v] of Object.entries(set)) if (v) process.env[k] ||= v;
const { hasOwner } = await import('../server/index.js');
// Пароль потрібен був один раз, щоб створити кабінет. Далі тримати його у файлі немає сенсу.
if (hasOwner && existsSync(file)) { const text = readFileSync(file, 'utf8'), rest = text.replace(/^OWNER_PASSWORD=.*\n?/gm, ''); if (rest !== text) writeFileSync(file, rest, { mode: 0o600 }); }
