// Резервні копії бази: щодня сама, на вимогу власника або перед відновленням.
import { mkdirSync, readdirSync, statSync, rmSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import * as sqlite from 'node:sqlite';

const NAME = /^klitynka-\d{4}-\d\d-\d\d-\d{6}\.db$/;
export const isBackup = (n) => NAME.test(n);
const DAY = 864e5;

export function createBackups(db, dir, { keep = Number(process.env.BACKUP_KEEP) || 14 } = {}) {
  mkdirSync(dir, { recursive: true });
  const list = () => readdirSync(dir).filter(isBackup).sort().reverse().map((name) => { const s = statSync(join(dir, name)); return { name, size: s.size, at: s.mtimeMs }; });
  let busy = null;
  const make = () => (busy ??= (async () => {
    const t = new Date(), two = (n) => String(n).padStart(2, '0');
    const name = `klitynka-${t.getFullYear()}-${two(t.getMonth() + 1)}-${two(t.getDate())}-${two(t.getHours())}${two(t.getMinutes())}${two(t.getSeconds())}.db`, part = join(dir, `${name}.part`);
    rmSync(part, { force: true });
    try {
      // backup() копіює частинами й не зупиняє сайт. У старіших версіях Node.js його ще немає.
      if (sqlite.backup) await sqlite.backup(db.raw, part); else db.raw.prepare('VACUUM INTO ?').run(part);
      const copy = new sqlite.DatabaseSync(part);
      try { const r = copy.prepare('PRAGMA quick_check').get(); if (Object.values(r)[0] !== 'ok') throw new Error('Копія пошкоджена'); copy.exec('PRAGMA journal_mode = DELETE'); } finally { copy.close(); }
      renameSync(part, join(dir, name));
    } catch (e) { rmSync(part, { force: true }); throw e; }
    for (const old of list().slice(keep)) rmSync(join(dir, old.name), { force: true });
    return list().find((x) => x.name === name);
  })().finally(() => { busy = null; }));
  /** Раз на годину дивимося, чи не минула доба від останньої копії. */
  const daily = () => {
    const look = () => { if (Date.now() - (list()[0]?.at ?? 0) > DAY) make().catch((e) => console.error('Резервна копія не вдалася:', e.message)); };
    look(); const timer = setInterval(look, 36e5); timer.unref(); return () => clearInterval(timer);
  };
  return { list, make, daily, path: (name) => join(dir, name) };
}
