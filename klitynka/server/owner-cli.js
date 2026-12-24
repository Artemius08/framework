// Призначає власника сайту: npm run owner. Якщо такого логіна немає, створює новий кабінет учителя.
import { createInterface } from 'node:readline/promises';
import { fileURLToPath } from 'node:url';
import { openDb } from './db.js';
import { hashPassword } from './auth.js';

const db = openDb(process.env.DB_FILE || fileURLToPath(new URL('../data/klitynka.db', import.meta.url)));
const io = createInterface({ input: process.stdin, output: process.stdout }), lines = io[Symbol.asyncIterator]();
const ask = async (q) => { process.stdout.write(q); return ((await lines.next()).value ?? '').trim(); };
const stop = (m) => { console.error(m); process.exit(1); };
const login = (process.argv[2] || await ask('Логін власника (латинські літери й цифри): ')).trim().toLowerCase();
if (!/^[a-z0-9._@-]{3,60}$/.test(login)) stop('Логін: 3–60 латинських літер, цифр або знаків . _ - @');
let u = db.get('SELECT * FROM users WHERE login = ?', login);
if (u && u.role !== 'teacher') stop('Це кабінет учня. Оберіть логін учителя або новий.');
if (['teacher', 'teacher2'].includes(login)) stop('Пароль демонстраційного кабінету відомий усім. Оберіть інший логін.');
if (!u) {
  const name = (await ask('Такого кабінету ще немає, створюю. Ваше ім’я: ')) || login, pass = await ask('Пароль, щонайменше 8 символів: ');
  if (pass.length < 8 || pass.length > 100) stop('Пароль закороткий. Запустіть ще раз.');
  u = { id: db.insert("INSERT INTO users (role,name,login,pass,created) VALUES ('teacher',?,?,?,?)", name.slice(0, 80), login, await hashPassword(pass), Date.now()) };
}
db.run('UPDATE users SET owner = 1, blocked = 0 WHERE id = ?', u.id);
console.log(`Готово. Увійдіть на сайт як ${login}: у меню з’явиться сторінка «Сайт».`);
io.close(); db.close();
