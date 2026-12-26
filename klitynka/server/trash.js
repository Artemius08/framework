// Кошик: видалена вправа, клас чи завдання 30 днів чекає на повернення разом з усіма результатами.
// Перед видаленням складаємо в один знімок рядки, які зникнуть разом із ним. Зв’язки читаємо із самої бази, тож нова таблиця потрапить сюди сама.
import { $ } from '../public/js/i18n.js';
import { isMine } from '../public/js/looks.js';

export const KEEP = 30 * 864e5;
const ROOTS = { activity: 'activities', assignment: 'assignments', class: 'classes' };

const models = new WeakMap();
const model = (db) => models.get(db) ?? models.set(db, Object.fromEntries(db.raw.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'").all().map(({ name }) => {
  const cols = db.raw.prepare(`PRAGMA table_info(${name})`).all();
  return [name, { cols: new Set(cols.map((c) => c.name)), key: cols.filter((c) => c.pk).map((c) => c.name), refs: db.raw.prepare(`PRAGMA foreign_key_list(${name})`).all().map((f) => ({ col: f.from, to: f.table, keep: f.on_delete !== 'CASCADE' })) }];
}))).get(db);

/** Усі рядки, які зникнуть разом із кореневим: батьківські стоять перед дочірніми. */
export function snapshot(db, root, id) {
  const m = model(db), rows = {}, links = [], seen = {};
  const take = (table, list) => {
    if (!list.length) return;
    (rows[table] ??= []).push(...list);
    if (!m[table].cols.has('id')) return;
    for (const [child, { refs, key, cols }] of Object.entries(m)) for (const r of refs) if (r.to === table) {
      const found = list.flatMap((x) => db.all(`SELECT * FROM ${child} WHERE ${r.col} = ?`, x.id));
      if (!r.keep) take(child, found);
      // Рядок лишиться, лише забуде про видалене. Запам’ятовуємо, як його знову зв’язати.
      else for (const x of found) links.push({ table: child, col: r.col, to: table, id: x[r.col], key: Object.fromEntries([...key, ...(cols.has('created') ? ['created'] : [])].map((k) => [k, x[k]])) });
    }
  };
  take(root, db.all(`SELECT * FROM ${root} WHERE id = ?`, id));
  // На кого спираються ці рядки поза знімком. Номер згодом може дістатися комусь іншому, тому запам’ятовуємо й час створення.
  for (const [table, list] of Object.entries(rows)) for (const { col, to } of m[table].refs) if (!rows[to] && m[to].cols.has('created')) for (const x of list) if (x[col] !== null) seen[`${to}:${x[col]}`] ??= db.get(`SELECT created FROM ${to} WHERE id = ?`, x[col])?.created;
  return { root, id, rows, links, seen };
}

/** Повертає рядки на місце. Зайняті номери замінює новими, а рядки людей, яких уже немає на сайті, пропускає. */
export function putBack(db, snap, me, { newCode }) {
  const m = model(db), map = {};
  const stands = (table, id) => {
    const r = db.get(`SELECT * FROM ${table} WHERE id = ?`, id), at = snap.seen[`${table}:${id}`];
    return !!r && (!('teacher_id' in r) || r.teacher_id === me) && (at === undefined || at === null || r.created === at);
  };
  for (const [table, list] of Object.entries(snap.rows)) {
    if (!m[table]) continue;
    map[table] ??= new Map();
    row: for (const old of list) {
      const x = Object.fromEntries(Object.entries(old).filter(([k]) => m[table].cols.has(k)));
      for (const { col, to, keep } of m[table].refs) {
        if (x[col] === null || x[col] === undefined) continue;
        const now = snap.rows[to] ? map[to]?.get(x[col]) : stands(to, x[col]) ? x[col] : undefined;
        if (now === undefined && !keep) continue row;
        x[col] = now ?? null;
      }
      if (typeof x.id === 'number' && db.get(`SELECT 1 FROM ${table} WHERE id = ?`, x.id)) delete x.id;
      if (table === 'classes' && db.get('SELECT 1 FROM classes WHERE code = ?', x.code)) x.code = newCode();
      if (table === 'activities' && x.share && db.get('SELECT 1 FROM activities WHERE share = ?', x.share)) x.share = null;
      if (x.look) x.look = withoutLost(db, x.look, me);
      const cols = Object.keys(x), id = db.insert(`INSERT OR IGNORE INTO ${table} (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`, ...cols.map((c) => x[c]));
      if (old.id !== undefined) map[table].set(old.id, x.id ?? id);
    }
  }
  for (const l of snap.links) {
    const now = map[l.to]?.get(l.id), keys = Object.keys(l.key);
    if (now !== undefined && m[l.table]) db.run(`UPDATE ${l.table} SET ${l.col} = ? WHERE ${l.col} IS NULL AND ${keys.map((k) => `${k} = ?`).join(' AND ')}`, now, ...keys.map((k) => l.key[k]));
  }
  return map[snap.root]?.get(snap.id);
}
/** Фон чи музику могли видалити, доки вправа лежала в кошику: тоді вона повертається зі звичайним оформленням. */
function withoutLost(db, look, me) {
  const o = JSON.parse(look);
  for (const k of ['bg', 'music']) if (isMine(o[k]) && !db.get('SELECT 1 FROM files WHERE id = ? AND teacher_id = ?', o[k].slice(3), me)) delete o[k];
  return JSON.stringify(o);
}

/** Людину видалено із сайту: її робіт не має бути й у кошиках. Викликати всередині спільної зміни бази. */
export function forget(db, userId) {
  const m = model(db);
  for (const t of db.all("SELECT id, data FROM trash WHERE people LIKE ?", `%,${userId},%`)) {
    const snap = JSON.parse(t.data), gone = {};
    for (const [table, list] of Object.entries(snap.rows)) {
      const { refs } = m[table] ?? { refs: [] };
      snap.rows[table] = list.filter((x) => { const out = refs.some(({ col, to, keep }) => !keep && (to === 'users' ? x[col] === userId : gone[to]?.has(x[col]))); if (out && x.id !== undefined) (gone[table] ??= new Set()).add(x.id); return !out; });
    }
    snap.links = snap.links.filter((l) => l.key.user_id !== userId && !gone[l.to]?.has(l.id));
    db.run('UPDATE trash SET data = ?, people = ? WHERE id = ?', JSON.stringify(snap), peopleOf(snap), t.id);
  }
}
const peopleOf = (snap) => `,${[...new Set([...Object.values(snap.rows).flat(), ...snap.links.map((l) => l.key)].map((x) => x.user_id).filter(Number.isInteger))].join(',')},`;

export const sweep = (db) => db.run('DELETE FROM trash WHERE at < ?', Date.now() - KEEP);

export function mountTrash({ on, db, fail, missing, room, newCode }) {
  const own = (ctx, id) => db.get('SELECT * FROM trash WHERE id = ? AND teacher_id = ?', Number(id), ctx.user.id) ?? missing();
  on('teacher', 'GET', '/api/trash', (ctx) => {
    sweep(db);
    return db.all('SELECT id, kind, title, info, at FROM trash WHERE teacher_id = ? ORDER BY at DESC, id DESC', ctx.user.id).map((t) => ({ ...t, info: JSON.parse(t.info), until: t.at + KEEP }));
  });
  on('teacher', 'POST', '/api/trash/:id', (ctx, id) => {
    const t = own(ctx, id), snap = JSON.parse(t.data), top = snap.rows[snap.root][0];
    if (t.kind === 'class') room(ctx, 'classes'); else if (t.kind === 'activity' && !top.lib) room(ctx, 'activities');
    return db.whole(() => {
      const back = putBack(db, snap, ctx.user.id, { newCode });
      if (back === undefined) fail(409, $('Клас цього завдання видалено. Спершу поверніть клас'));
      db.run('DELETE FROM trash WHERE id = ?', t.id);
      return { kind: t.kind, id: back };
    });
  });
  on('teacher', 'DELETE', '/api/trash/:id', (ctx, id) => { db.run('DELETE FROM trash WHERE id = ?', own(ctx, id).id); return {}; });
  on('teacher', 'DELETE', '/api/trash', (ctx) => { db.run('DELETE FROM trash WHERE teacher_id = ?', ctx.user.id); return {}; });

  /** Видалити з можливістю повернути. info — що показати в кошику. */
  return (ctx, kind, row, info) => db.whole(() => {
    sweep(db);
    const snap = snapshot(db, ROOTS[kind], row.id), works = (snap.rows.attempts ?? []).filter((a) => a.finished).length;
    const id = db.insert('INSERT INTO trash (teacher_id,kind,title,info,people,data,at) VALUES (?,?,?,?,?,?,?)', ctx.user.id, kind, row.title ?? row.name, JSON.stringify({ ...info, ...(works && { works }) }), peopleOf(snap), JSON.stringify(snap), Date.now());
    db.run(`DELETE FROM ${ROOTS[kind]} WHERE id = ?`, row.id);
    return { trash: id };
  });
}
