// Демокабінети з npm run seed. Їхній пароль відомий усім, тож на хостингу їм не місце.
import { checkPassword, DEMO_PASS } from './auth.js';
import { dropUser } from './account.js';

const LOGINS = ['teacher', 'teacher2', ...Array.from({ length: 16 }, (_, i) => `student${i + 1}`)];
/** Лише ті, де пароль досі демонстраційний: якщо людина його змінила, це вже її кабінет. */
export async function demoUsers(db) {
  const found = [];
  for (const login of LOGINS) { const u = db.get('SELECT * FROM users WHERE login = ? AND owner = 0', login); if (u && await checkPassword(DEMO_PASS, u.pass)) found.push(u); }
  return found;
}
/** Чужі учні в класах демовчителів: їхні результати в цих класах зникнуть разом із класами. */
export const guests = (db, demo) => {
  const ids = new Set(demo.map((u) => u.id)), names = new Map();
  for (const t of demo) for (const s of db.all('SELECT u.id, u.name FROM members m JOIN classes c ON c.id = m.class_id JOIN users u ON u.id = m.user_id WHERE c.teacher_id = ?', t.id)) if (!ids.has(s.id)) names.set(s.id, s.name);
  return [...names.values()];
};
export const dropDemo = (db, demo) => { for (const u of demo) if (db.get('SELECT 1 FROM users WHERE id = ?', u.id)) dropUser(db, u); };
