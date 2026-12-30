// Відкриває зашифровану копію зі сховища: npm run backup-open -- klitynka-den-1.enc
import { createInterface } from 'node:readline/promises';
import { existsSync } from 'node:fs';
import { unseal } from './offsite.js';

const from = process.argv[2], to = process.argv[3] || from?.replace(/\.enc$/, '') + '.db';
const stop = (m) => { console.error(m); process.exit(1); };
if (!from || !existsSync(from)) stop('Вкажіть файл копії: npm run backup-open -- klitynka-den-1.enc');
if (existsSync(to)) stop(`Файл ${to} уже є. Перейменуйте його або вкажіть іншу назву другим словом.`);
const io = createInterface({ input: process.stdin, output: process.stdout }), pass = (process.env.BACKUP_S3_PASS || await io.question('Пароль копій (BACKUP_S3_PASS): ')).trim(); io.close();
try { await unseal(from, to, pass); } catch (e) { stop(e.message); }
console.log(`Готово: ${to}. Покладіть цей файл на місце бази під назвою klitynka.db і запустіть сайт.`);
