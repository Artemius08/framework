import { networkInterfaces } from 'node:os';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { openDb } from './db.js';
import { createApp } from './app.js';
import { createBackups } from './backup.js';
import { createVoice } from './voice.js';
import { warm } from './assets.js';
import { freeIn } from './space.js';
import { createOffsite } from './offsite.js';
import { firstOwner } from './first-owner.js';

export const DB_FILE = process.env.DB_FILE || fileURLToPath(new URL('../data/klitynka.db', import.meta.url));
const port = Number(process.env.PORT) || 3000;
/** Адреса цього комп’ютера в локальній мережі: її відкривають телефони учнів. */
export const lanBase = (p) => {
  const all = Object.values(networkInterfaces()).flat().filter((x) => x.family === 'IPv4' && !x.internal).map((x) => x.address);
  const ip = all.find((x) => x.startsWith('192.168.')) ?? all.find((x) => /^10\.|^172\.(1[6-9]|2\d|3[01])\./.test(x));
  return ip ? `http://${ip}:${p}` : null;
};
// Render сам каже адресу, яку дав сайту. Власний домен вказують у PUBLIC_URL.
const address = process.env.PUBLIC_URL || process.env.RENDER_EXTERNAL_URL;
// Адресу мережі показуємо лише тоді, коли сайт справді відкрито для неї. PUBLIC_URL — адреса на хостингу.
const base = address?.replace(/\/$/, '') || (process.env.HOST === '0.0.0.0' ? lanBase(port) : null);
const db = openDb(DB_FILE), data = dirname(DB_FILE);
const backups = createBackups(db, process.env.BACKUP_DIR || join(data, 'backups'), { offsite: createOffsite(), free: () => freeIn(data) }), voice = createVoice(join(data, 'voice'));
await firstOwner(db);
backups.daily(); voice.catchUp(db);
/** Чи є вже власник: файл запуску на хостингу після цього прибирає пароль зі своїх налаштувань. */
export const hasOwner = !!db.get('SELECT 1 FROM users WHERE owner = 1');
const server = createApp(db, { trustProxy: process.env.TRUST_PROXY === '1', base, backups, voice, hosted: !!address || process.env.TRUST_PROXY === '1', free: () => freeIn(data) });
server.listen(port, process.env.HOST || undefined, () => { console.log(`Клітинка працює: http://localhost:${port}`); warm().catch(() => {}); });
// Хостинг зупиняє сайт перед оновленням: даємо запитам завершитися й охайно закриваємо базу.
const stop = () => { server.close(() => { db.close(); process.exit(0); }); server.closeIdleConnections(); setTimeout(() => server.closeAllConnections(), 3000).unref(); };
for (const s of ['SIGTERM', 'SIGINT']) process.once(s, stop);
// Забута обіцянка не має зупиняти сайт посеред уроку: записуємо її в журнал.
process.on('unhandledRejection', (e) => { console.error(e); server.problems.note('server', e?.stack ?? e); });
