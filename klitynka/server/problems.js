// Журнал збоїв для власника: помилки сервера й помилки в браузерах відвідувачів. Імен, відповідей і ключів тут немає.
import { createHash } from 'node:crypto';

const KEEP = 200;
/** Прибирає з адреси все, за чим можна відкрити чужу сторінку: ключі, коди, параметри. */
const plain = (v, n) => String(v ?? '').replace(/[?#].*$/s, '').replace(/[a-f0-9]{32}|\/s\/[A-Z2-9]{8}/g, (x) => (x.startsWith('/s/') ? '/s/…' : '…')).slice(0, n);
export function createProblems(db) {
  return {
    note(kind, text, place = '', agent = '') {
      const t = String(text ?? '').replace(/https?:\/\/[^\s/)]+/g, '').replace(/\/v\/[a-f0-9]{10}/g, '').replace(/[a-f0-9]{32}/g, '…').slice(0, 1200).trim(); if (!t) return;
      const at = plain(place, 120), id = createHash('sha1').update(`${kind}|${t.split('\n').slice(0, 2).join('|')}`).digest('hex').slice(0, 16);
      try {
        db.run('INSERT INTO problems VALUES (?,?,?,?,?,1,?) ON CONFLICT(id) DO UPDATE SET n = n + 1, at = excluded.at, place = excluded.place, agent = excluded.agent', id, kind, t, at, String(agent ?? '').slice(0, 200), Date.now());
        db.run(`DELETE FROM problems WHERE id NOT IN (SELECT id FROM problems ORDER BY at DESC LIMIT ${KEEP})`);
      } catch (e) { console.error(e); }
    },
    list: () => db.all('SELECT kind, text, place, agent, n, at FROM problems ORDER BY at DESC LIMIT 50'),
    clear: () => db.run('DELETE FROM problems'),
  };
}
