import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

/** Монети за роботи, здані до появи монет: за найкращу спробу кожного завдання. */
export const payPast = (raw) => raw.exec(`UPDATE users SET coins = COALESCE((SELECT SUM(b) FROM (SELECT MAX(score) * 5 + 10 b FROM attempts
  WHERE user_id = users.id AND score > 0 GROUP BY assignment_id)), 0) WHERE role = 'student'`);

/** Для пошуку: великі літери, вигляд апострофа, ґ і ё значення не мають. Те саме робить plain у public/js/ui.js. */
export const fold = (v) => String(v ?? '').normalize('NFC').toLowerCase().replace(/[’'ʼ‘`´′]/g, '').replace(/ґ/g, 'г').replace(/ё/g, 'е');

export function openDb(file) {
  if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true });
  const raw = new DatabaseSync(file);
  raw.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    PRAGMA busy_timeout = 5000;
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY, role TEXT NOT NULL CHECK (role IN ('teacher','student')),
      name TEXT NOT NULL, login TEXT NOT NULL UNIQUE, pass TEXT NOT NULL, created INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS classes (
      id INTEGER PRIMARY KEY, teacher_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL, code TEXT NOT NULL UNIQUE, created INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS members (
      class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      joined INTEGER NOT NULL, PRIMARY KEY (class_id, user_id));
    CREATE TABLE IF NOT EXISTS activities (
      id INTEGER PRIMARY KEY, teacher_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL, subject TEXT NOT NULL, type TEXT NOT NULL, content TEXT NOT NULL, updated INTEGER NOT NULL);
    -- Завдання зберігає власну копію вмісту: редагування вправи не псує вже зібрану статистику.
    CREATE TABLE IF NOT EXISTS assignments (
      id INTEGER PRIMARY KEY, class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
      activity_id INTEGER REFERENCES activities(id) ON DELETE SET NULL,
      title TEXT NOT NULL, subject TEXT NOT NULL, type TEXT NOT NULL, content TEXT NOT NULL,
      due INTEGER, max_attempts INTEGER NOT NULL, time_limit INTEGER, show_answers INTEGER NOT NULL, created INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS attempts (
      id INTEGER PRIMARY KEY, assignment_id INTEGER NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      started INTEGER NOT NULL, finished INTEGER, score INTEGER, max INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS answers (
      attempt_id INTEGER NOT NULL REFERENCES attempts(id) ON DELETE CASCADE,
      item INTEGER NOT NULL, answer TEXT NOT NULL, correct INTEGER NOT NULL, PRIMARY KEY (attempt_id, item));
    CREATE TABLE IF NOT EXISTS files (
      id TEXT PRIMARY KEY, teacher_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      kind TEXT NOT NULL, name TEXT NOT NULL, mime TEXT NOT NULL, size INTEGER NOT NULL, created INTEGER NOT NULL, data BLOB NOT NULL);
    -- Проходження за посиланням, без облікового запису. Вміст скопійовано: правки вправи не зачіпають тих, хто вже почав.
    CREATE TABLE IF NOT EXISTS runs (
      token TEXT PRIMARY KEY, activity_id INTEGER NOT NULL REFERENCES activities(id) ON DELETE CASCADE,
      name TEXT NOT NULL, title TEXT NOT NULL, type TEXT NOT NULL, content TEXT NOT NULL, look TEXT NOT NULL,
      answers TEXT NOT NULL, started INTEGER NOT NULL, finished INTEGER, score INTEGER, max INTEGER NOT NULL);
    -- Звіт для батьків: сторінку відкриває той, хто має ключ, доки вчитель його не скасує.
    CREATE TABLE IF NOT EXISTS parents (
      token TEXT PRIMARY KEY, teacher_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, created INTEGER NOT NULL, UNIQUE (teacher_id, user_id));
    CREATE TABLE IF NOT EXISTS folders (
      id INTEGER PRIMARY KEY, teacher_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL, created INTEGER NOT NULL);
    -- Робота над помилками: скільки разів поспіль учень відповів правильно після помилки і коли востаннє.
    CREATE TABLE IF NOT EXISTS drills (
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      assignment_id INTEGER NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
      item INTEGER NOT NULL, streak INTEGER NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (user_id, assignment_id, item));
    -- Розминка дня: на якій сходинці запитання (що вища, то рідше питаємо) і скільки відповідей було того дня.
    CREATE TABLE IF NOT EXISTS recalls (
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      assignment_id INTEGER NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
      item INTEGER NOT NULL, step INTEGER NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (user_id, assignment_id, item));
    CREATE TABLE IF NOT EXISTS warmups (
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, day TEXT NOT NULL, n INTEGER NOT NULL, ok INTEGER NOT NULL, PRIMARY KEY (user_id, day));
    CREATE TABLE IF NOT EXISTS reports (
      activity_id INTEGER NOT NULL REFERENCES activities(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, reason TEXT NOT NULL, created INTEGER NOT NULL, PRIMARY KEY (activity_id, user_id));
    CREATE TABLE IF NOT EXISTS resets (
      token TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS badges (
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, id TEXT NOT NULL, at INTEGER NOT NULL,
      attempt_id INTEGER REFERENCES attempts(id) ON DELETE SET NULL, PRIMARY KEY (user_id, id));
    CREATE TABLE IF NOT EXISTS weeks (
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, week TEXT NOT NULL, at INTEGER NOT NULL,
      attempt_id INTEGER REFERENCES attempts(id) ON DELETE SET NULL, PRIMARY KEY (user_id, week));
    CREATE INDEX IF NOT EXISTS i_badges ON badges(attempt_id);
    CREATE INDEX IF NOT EXISTS i_weeks ON weeks(attempt_id);
    -- Слово вчителя учневі про його роботу; seen — коли учень його прочитав.
    CREATE TABLE IF NOT EXISTS comments (
      assignment_id INTEGER NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, text TEXT NOT NULL, at INTEGER NOT NULL, seen INTEGER, PRIMARY KEY (assignment_id, user_id));
    -- Мапа пригод: зірки за готові вправи, які учень пройшов сам. На оцінки не впливають.
    CREATE TABLE IF NOT EXISTS steps (
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, lib INTEGER NOT NULL, stars INTEGER NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (user_id, lib));
    CREATE TABLE IF NOT EXISTS problems (id TEXT PRIMARY KEY, kind TEXT NOT NULL, text TEXT NOT NULL, place TEXT NOT NULL, agent TEXT NOT NULL, n INTEGER NOT NULL, at INTEGER NOT NULL);
    -- Кошик: знімок видаленого з усіма результатами. people — чиї роботи всередині, щоб прибрати їх разом з обліковим записом.
    CREATE TABLE IF NOT EXISTS trash (
      id INTEGER PRIMARY KEY, teacher_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      kind TEXT NOT NULL, title TEXT NOT NULL, info TEXT NOT NULL, people TEXT NOT NULL, data TEXT NOT NULL, at INTEGER NOT NULL);
    CREATE INDEX IF NOT EXISTS i_trash ON trash(teacher_id, at);
    CREATE INDEX IF NOT EXISTS i_folders ON folders(teacher_id);
    CREATE INDEX IF NOT EXISTS i_sessions ON sessions(user_id);
    CREATE INDEX IF NOT EXISTS i_runs ON runs(activity_id);
    CREATE INDEX IF NOT EXISTS i_files_teacher ON files(teacher_id);
    CREATE INDEX IF NOT EXISTS i_members_user ON members(user_id);
    CREATE INDEX IF NOT EXISTS i_classes_teacher ON classes(teacher_id);
    CREATE INDEX IF NOT EXISTS i_activities_teacher ON activities(teacher_id);
    CREATE INDEX IF NOT EXISTS i_assignments_class ON assignments(class_id);
    CREATE INDEX IF NOT EXISTS i_attempts ON attempts(assignment_id, user_id);
    CREATE INDEX IF NOT EXISTS i_attempts_user ON attempts(user_id);
    -- Незавершені спроби шукаємо під час кожного запиту, тож їм потрібен свій покажчик.
    CREATE INDEX IF NOT EXISTS i_attempts_open ON attempts(assignment_id) WHERE finished IS NULL;
  `);
  // Ці стовпці з’явилися пізніше: додаємо їх до вже наявних баз.
  const add = (t, name, type = 'TEXT') => {
    if (raw.prepare(`PRAGMA table_info(${t})`).all().some((c) => c.name === name)) return false;
    raw.exec(`ALTER TABLE ${t} ADD COLUMN ${name} ${type}`); return true;
  };
  for (const [t, name] of [['activities', 'look'], ['assignments', 'look'], ['activities', 'share'], ['activities', 'variants'], ['assignments', 'variants'], ['assignments', 'levels'], ['attempts', 'level'], ['users', 'hero'], ['users', 'owned']]) add(t, name);
  add('attempts', 'coins', 'INTEGER');
  // opens — коли завдання стане доступним учням, note — слово вчителя до завдання.
  add('assignments', 'opens', 'INTEGER'); add('assignments', 'note');
  add('activities', 'folder', 'INTEGER REFERENCES folders(id) ON DELETE SET NULL');
  // code — посилання на всю папку («добірку»), ord — порядок вправ у ній. kit і visit — з якої добірки проходження та хто саме його робив.
  add('folders', 'code'); add('folders', 'ord'); add('runs', 'kit', 'INTEGER'); add('runs', 'visit');
  // published — коли вправу відкрито іншим учителям, taken — скільки разів її додали до своїх.
  add('activities', 'published', 'INTEGER');
  add('activities', 'taken', 'INTEGER NOT NULL DEFAULT 0');
  // Хто створив обліковий запис учня списком: цей учитель може виправити ім’я.
  // consent — коли підтверджено згоду батьків: сам учень під час реєстрації або вчитель, який додав його списком.
  add('users', 'consent', 'INTEGER');
  add('users', 'made_by', 'INTEGER REFERENCES users(id) ON DELETE SET NULL');
  for (const name of ['email', 'lang', 'scale', 'plan']) add('users', name);
  // plan_until — до якого дня діє повний тариф (порожньо — без кінця), wants — коли вчитель попросив його ввімкнути.
  for (const name of ['plan_until', 'wants']) add('users', name, 'INTEGER');
  for (const name of ['owner', 'blocked']) add('users', name, 'INTEGER NOT NULL DEFAULT 0');
  // lib — незмінена копія готової вправи, vetted — власник переглянув скарги й залишив, banned — прибрав із бібліотеки.
  // board — учні, які проходять вправу за посиланням, бачать таблицю результатів.
  for (const name of ['lib', 'vetted', 'banned', 'board']) add('activities', name, 'INTEGER NOT NULL DEFAULT 0');
  add('activities', 'lang', "TEXT NOT NULL DEFAULT 'uk'");
  // LIKE у SQLite не знає великих і малих кириличних літер, а апостроф пишуть по-різному.
  raw.function('fold', { deterministic: true }, fold);
  if (add('users', 'coins', 'INTEGER NOT NULL DEFAULT 0')) payPast(raw);
  raw.exec('CREATE UNIQUE INDEX IF NOT EXISTS i_share ON activities(share); CREATE UNIQUE INDEX IF NOT EXISTS i_code ON folders(code); CREATE INDEX IF NOT EXISTS i_kit ON runs(kit, visit) WHERE kit IS NOT NULL; CREATE INDEX IF NOT EXISTS i_published ON activities(published) WHERE published IS NOT NULL');
  const cache = new Map();
  const st = (sql) => cache.get(sql) ?? (cache.set(sql, raw.prepare(sql)), cache.get(sql));
  return {
    raw,
    all: (sql, ...p) => st(sql).all(...p),
    get: (sql, ...p) => st(sql).get(...p),
    run: (sql, ...p) => st(sql).run(...p),
    insert: (sql, ...p) => Number(st(sql).run(...p).lastInsertRowid),
    /** Усе або нічого: якщо fn впаде, зміни скасовуються. fn має бути без очікувань. */
    whole: (fn) => { raw.exec('BEGIN'); try { const r = fn(); raw.exec('COMMIT'); return r; } catch (e) { raw.exec('ROLLBACK'); throw e; } },
    payPast: () => payPast(raw),
    close: () => raw.close(),
  };
}
