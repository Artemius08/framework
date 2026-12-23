// Запуск на власному комп’ютері: готує демодані, запускає сайт і відкриває браузер.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { fileURLToPath } from 'node:url';

const [major, minor] = process.versions.node.split('.').map(Number);
if (major < 22 || (major === 22 && minor < 13)) {
  console.error(`Потрібен Node.js 22.13 або новіший, а встановлено ${process.versions.node}. Оновіть його: https://nodejs.org`);
  process.exit(1);
}
process.removeAllListeners('warning'); // node:sqlite попереджає, що модуль ще експериментальний
process.env.HOST ||= '127.0.0.1'; // демопаролі відомі всім, тож з інших пристроїв сайт недоступний

const openBrowser = (url) => {
  if (process.env.NO_OPEN) return;
  const [cmd, args] = process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]] : [process.platform === 'darwin' ? 'open' : 'xdg-open', [url]];
  spawn(cmd, args, { stdio: 'ignore', detached: true }).on('error', () => {}).unref();
};
const isFree = (port) => new Promise((ok) => {
  const s = createServer().once('error', () => ok(false)).once('listening', () => s.close(() => ok(true)));
  s.listen(port, process.env.HOST);
});
const isOurs = (port) => fetch(`http://localhost:${port}/`, { signal: AbortSignal.timeout(1500) }).then((r) => r.text()).then((t) => t.includes('Клітинка'), () => false);

let port = Number(process.env.PORT) || 3000;
while (!(await isFree(port))) {
  if (await isOurs(port)) { console.log(`Клітинка вже працює: http://localhost:${port}`); openBrowser(`http://localhost:${port}`); process.exit(0); }
  port++;
}
process.env.PORT = String(port);

const db = process.env.DB_FILE || fileURLToPath(new URL('./data/klitynka.db', import.meta.url));
if (!existsSync(db)) {
  console.log('Перший запуск: додаю демонстраційні дані…');
  const r = spawnSync(process.execPath, ['--disable-warning=ExperimentalWarning', fileURLToPath(new URL('./server/seed.js', import.meta.url))], { stdio: ['ignore', 'ignore', 'inherit'] });
  if (r.status !== 0) {
    for (const end of ['', '-wal', '-shm']) rmSync(db + end, { force: true });
    console.error('Не вдалося підготувати дані. Перевірте, чи теку розпаковано і чи дозволено в неї записувати.');
    process.exit(1);
  }
}
await import('./server/index.js');
console.log('\nВхід учителя: teacher     Вхід учня: student1     Вхід дошкільняти: student13\nПароль для всіх: demo123\n\nНе закривайте це вікно, поки користуєтеся сайтом. Щоб зупинити сайт, закрийте його.');
setTimeout(() => openBrowser(`http://localhost:${port}`), 500);
