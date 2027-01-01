// node:sqlite поверх SQLite, зібраного для браузера.
import init from '@sqlite.org/sqlite-wasm';
let S;
export const ready = async (wasmBinary) => { S = await init({ instantiateWasm: (im, ok) => { WebAssembly.instantiate(wasmBinary, im).then((r) => ok(r.instance, r.module)); return {}; }, print: () => {}, printErr: console.warn }); };
export const first = { bytes: null, db: null };
class Statement {
  constructor(db, sql) { this.db = db; this.s = db.prepare(sql); }
  open(p) { this.s.reset(true); if (p.length) this.s.bind(p.map((x) => (x === undefined ? null : x))); return this.s; }
  all(...p) { const s = this.open(p), out = []; try { while (s.step()) out.push(s.get({})); } finally { s.reset(true); } return out; }
  get(...p) { const s = this.open(p); try { return s.step() ? s.get({}) : undefined; } finally { s.reset(true); } }
  run(...p) { const s = this.open(p); try { while (s.step()); } finally { s.reset(true); } return { changes: this.db.changes(), lastInsertRowid: Number(S.capi.sqlite3_last_insert_rowid(this.db)) }; }
}
export class DatabaseSync {
  constructor() {
    const db = this.db = first.db = new S.oo1.DB(':memory:'), b = first.bytes, C = S.capi;
    if (b) { const p = S.wasm.allocFromTypedArray(b); db.checkRc(C.sqlite3_deserialize(db.pointer, 'main', p, b.length, b.length, C.SQLITE_DESERIALIZE_FREEONCLOSE | C.SQLITE_DESERIALIZE_RESIZEABLE)); }
  }
  exec(sql) { this.db.exec(sql); }
  prepare(sql) { return new Statement(this.db, sql); }
  function(name, o, fn) { this.db.createFunction({ name, arity: fn.length, deterministic: !!o.deterministic, xFunc: (_, ...a) => fn(...a) }); }
  close() { this.db.close(); }
}
export const save = () => S.capi.sqlite3_js_db_export(first.db);
