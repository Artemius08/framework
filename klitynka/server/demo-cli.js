// Видаляє демокабінети: npm run demo-off. Запускайте, коли сайт зупинено.
import { createInterface } from 'node:readline/promises';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { openDb } from './db.js';
import { demoUsers, guests, dropDemo } from './demo.js';

const file = process.env.DB_FILE || fileURLToPath(new URL('../data/klitynka.db', import.meta.url));
if (!existsSync(file)) { console.error(`Бази немає: ${file}`); process.exit(1); }
const db = openDb(file), demo = await demoUsers(db);
if (!demo.length) { console.log('Демокабінетів з відомим паролем немає.'); db.close(); process.exit(0); }
const others = guests(db, demo);
console.log(`Буде видалено назавжди: ${demo.map((u) => u.login).join(', ')}.\nРазом із ними зникнуть їхні вправи, класи, завдання й результати.`);
if (others.length) console.log(`Увага: у демокласах є й інші учні (${others.length}): ${others.slice(0, 10).join(', ')}${others.length > 10 ? '…' : ''}. Їхні результати в цих класах теж зникнуть.`);
const io = createInterface({ input: process.stdin, output: process.stdout });
const yes = (await io.question('Щоб видалити, напишіть «так»: ')).trim().toLowerCase() === 'так'; io.close();
if (yes) dropDemo(db, demo);
console.log(yes ? 'Готово, демокабінети видалено.' : 'Нічого не змінено.');
db.close();
