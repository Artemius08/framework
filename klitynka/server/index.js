import { fileURLToPath } from 'node:url';
import { openDb } from './db.js';
import { createApp } from './app.js';

export const DB_FILE = process.env.DB_FILE || fileURLToPath(new URL('../data/klitynka.db', import.meta.url));
const port = Number(process.env.PORT) || 3000;
createApp(openDb(DB_FILE), { trustProxy: process.env.TRUST_PROXY === '1' })
  .listen(port, process.env.HOST || undefined, () => console.log(`Клітинка працює: http://localhost:${port}`));
