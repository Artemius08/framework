// Резервні копії бази: щодня сама, на вимогу власника або перед відновленням.
import { mkdirSync, readdirSync, statSync, rmSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import * as sqlite from 'node:sqlite';
import { freeIn, spare } from './space.js';

const NAME = /^klitynka-\d{4}-\d\d-\d\d-\d{6}\.db$/;
export const isBackup = (n) => NAME.test(n);
const DAY = 864e5;

export function createBackups(db, dir, { keep = Number(process.env.BACKUP_KEEP) || 14, free = () => freeIn(dir), offsite = null } = {}) {
  mkdirSync(dir, { recursive: true });
  const list = () => readdirSync(dir).filter(isBackup).sort().reverse().map((name) => { const s = statSync(join(dir, name)); return { name, size: s.size, at: s.mtimeMs }; });
  let busy = null, broken = false;
  /** Скільки місця треба для ще однієї копії, щоб після неї базі було куди рости. Малій базі вистачає малого запасу, великій лишаємо до 1 ГБ. */
  const need = () => { const size = db.raw.prepare('PRAGMA page_count').get().page_count * db.raw.prepare('PRAGMA page_size').get().page_size; return size * 1.1 + Math.min(spare(), size * 10); };
  /** Місця мало: спершу прибираємо найстаріші копії, але найновіша лишається завжди. Якщо й це не допоможе, не чіпаємо нічого. */
  const makeRoom = () => {
    const want = need(), old = list().slice(1).reverse();
    if (free() + old.reduce((n, x) => n + x.size, 0) < want) throw new Error('На диску мало місця для копії');
    for (const x of old) { if (free() >= want) break; rmSync(join(dir, x.name), { force: true }); }
  };
  const make = () => (busy ??= (async () => {
    const t = new Date(), two = (n) => String(n).padStart(2, '0');
    const name = `klitynka-${t.getFullYear()}-${two(t.getMonth() + 1)}-${two(t.getDate())}-${two(t.getHours())}${two(t.getMinutes())}${two(t.getSeconds())}.db`, part = join(dir, `${name}.part`);
    rmSync(part, { force: true });
    try {
      makeRoom();
      // backup() копіює частинами й не зупиняє сайт. У старіших версіях Node.js його ще немає.
      if (sqlite.backup) await sqlite.backup(db.raw, part); else db.raw.prepare('VACUUM INTO ?').run(part);
      const copy = new sqlite.DatabaseSync(part);
      try { const r = copy.prepare('PRAGMA quick_check').get(); if (Object.values(r)[0] !== 'ok') throw new Error('Копія пошкоджена'); copy.exec('PRAGMA journal_mode = DELETE'); } finally { copy.close(); }
      renameSync(part, join(dir, name));
    } catch (e) { rmSync(part, { force: true }); broken = true; throw e; }
    broken = false;
    for (const old of list().slice(keep)) rmSync(join(dir, old.name), { force: true });
    return list().find((x) => x.name === name);
  })().finally(() => { busy = null; }));
  /** Найновішу копію надсилаємо в окреме сховище. Не вийшло — спробуємо знову за годину. */
  const share = async () => { const [x] = list(); if (offsite && x && offsite.state.last !== x.name) await offsite.send(join(dir, x.name), x.name).catch((e) => console.error('Копію поза сервер не надіслано:', e.message)); };
  /** Раз на годину дивимося, чи не минула доба від останньої копії. */
  const daily = () => {
    const look = async () => {
      if (Date.now() - (list()[0]?.at ?? 0) > DAY) await make().catch((e) => console.error('Резервна копія не вдалася:', e.message));
      await share();
    };
    look(); const timer = setInterval(look, 36e5); timer.unref(); return () => clearInterval(timer);
  };
  return { list, make, daily, share, offsite: offsite?.state ?? null, failed: () => broken, /** Наступній копії доведеться витіснити старішу раніше часу. */ short: () => list().length < keep && free() < need(), path: (name) => join(dir, name) };
}
