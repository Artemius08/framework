// Перший власник без термінала: логін і пароль беруться з налаштувань хостингу, один раз і лише доки власника ще немає.
import { hashPassword, isWeak } from './auth.js';

export async function firstOwner(db, { OWNER_LOGIN, OWNER_PASSWORD } = process.env) {
  if (!OWNER_LOGIN || !OWNER_PASSWORD || db.get('SELECT 1 FROM users WHERE owner = 1')) return null;
  const login = OWNER_LOGIN.trim().toLowerCase(), no = (m) => { console.error(`Кабінет власника не створено: ${m}`); return null; };
  if (!/^[a-z0-9._@-]{3,60}$/.test(login)) return no('OWNER_LOGIN має містити 3–60 латинських літер, цифр або знаків . _ - @');
  if (OWNER_PASSWORD.length < 8 || OWNER_PASSWORD.length > 100 || isWeak(OWNER_PASSWORD, login)) return no('OWNER_PASSWORD має бути від 8 символів і не з найпростіших');
  // Чужий кабінет із таким самим логіном власником не робимо.
  if (db.get('SELECT 1 FROM users WHERE login = ?', login)) return no(`логін ${login} уже зайнятий, оберіть інший`);
  const id = db.insert("INSERT INTO users (role,name,login,pass,created,owner) VALUES ('teacher',?,?,?,?,1)", login, login, await hashPassword(OWNER_PASSWORD), Date.now());
  console.log(`Створено кабінет власника: ${login}`); return id;
}
