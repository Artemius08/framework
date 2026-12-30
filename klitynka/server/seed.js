// Демонстраційні дані. Лише для порожньої бази: паролі тут загальновідомі.
import { openDb } from './db.js';
import { hashPassword, DEMO_PASS } from './auth.js';
import { itemsOf, viewOf, seeded, isKid } from './content.js';
import { LIBRARY } from './library.js';
import { warmupOf, recalled } from './recall.js';
import { fileURLToPath } from 'node:url';

const db = openDb(process.env.DB_FILE || fileURLToPath(new URL('../data/klitynka.db', import.meta.url)));
if (db.get('SELECT 1 FROM users')) { console.error('У базі вже є користувачі. Демодані додаються лише в порожню базу.'); process.exit(1); }

const rnd = seeded(7), DAY = 864e5, now = Date.now(), pass = await hashPassword(DEMO_PASS);
/** Герої демо-учнів: кожен уже щось обрав за свої монети. */
const HEROES = ['cat crown +parrot', 'dino cap', 'panda +butterfly', 'robot scarf +drone', 'unicorn +star', 'bear glasses', 'bunny bow +chick', 'fox shades', 'bee', 'turtle cap +snail', 'fox wizard +wyrm', 'panda phones', 'bunny party +ladybug', 'dino', 'unicorn bow +cloud', 'cat cape'];
const user = (role, name, login) => db.insert('INSERT INTO users (role,name,login,pass,created) VALUES (?,?,?,?,?)', role, name, login, pass, now - 60 * DAY);
const teacher = user('teacher', 'Демо Вчитель', 'teacher');
const cls = ['7-А', '7-Б', 'Підготовча група'].map((n, i) => db.insert('INSERT INTO classes (teacher_id,name,code,created) VALUES (?,?,?,?)', teacher, n, ['DEM7AA', 'DEM7BB', 'DEMKDS'][i], now - 60 * DAY));
// Рівень підготовки 0…1 і зміна з часом.
const kids = [['Бондар Софія', .93, 0], ['Гнатюк Марко', .72, 0], ['Іванчук Дарина', .85, 0], ['Коваль Артем', .33, 0], ['Лисенко Анна', .95, -.5], ['Мельник Тимофій', .6, .1], ['Савчук Єва', .78, 0], ['Ткач Назар', .5, 0],
  ['Шевчук Поліна', .88, 0], ['Яценко Ілля', .65, 0], ['Гриценко Уляна', .8, 0], ['Дячук Максим', .4, .1],
  ['Кравець Соломія', .95, 0], ['Олійник Матвій', .8, 0], ['Поліщук Злата', .7, .1], ['Романюк Данило', .85, 0]]
  .map(([name, skill, drift], i) => {
    const c = cls[i < 8 ? 0 : i < 12 ? 1 : 2], id = user('student', name, `student${i + 1}`);
    db.run('INSERT INTO members VALUES (?,?,?)', c, id, now - 58 * DAY);
    const [kind, ...more] = HEROES[i].split(' '), wear = more.filter((w) => w[0] !== '+'), pet = more.find((w) => w[0] === '+')?.slice(1); db.run('UPDATE users SET hero = ?, owned = ? WHERE id = ?', JSON.stringify({ kind, wear, pet }), JSON.stringify([kind, ...wear, ...(pet ? [pet] : [])]), id);
    return { id, c, skill, drift, lazy: i === 7 };
  });

// У кабінеті має бути стільки вправ, скільки їх буває насправді: перші з добірки, нові види, вправи для 7 класу, кілька англійських і дошкільні.
const school = LIBRARY.filter((a) => !isKid(a.type)), NEW = ['Події історії України', 'Склади прислів’я', 'Вгадай тварину', 'Множення на картках'];
const mine = [...new Set([...school.slice(0, 12), ...school.filter((a) => NEW.includes(a.title)), ...school.filter((a) => a.lang === 'uk' && /7 клас/.test(a.title)).slice(0, 9), ...school.filter((a) => a.lang === 'en').slice(0, 3)])];
const acts = [...mine.map((a) => ({ ...a, school: true })), ...LIBRARY.filter((a) => isKid(a.type)).slice(0, 5), LIBRARY.find((a) => a.type === 'puzzle')].map(({ title, subject, type, content: c, look: l, lang, school }, i) => {
  const content = JSON.stringify(c), look = l ? JSON.stringify(l) : null;
  return { title, subject, type, content, look, school, id: db.insert('INSERT INTO activities (title,subject,type,content,look,lang,lib,teacher_id,updated) VALUES (?,?,?,?,?,?,1,?,?)', title, subject, type, content, look, lang, teacher, now - (40 - i) * DAY) };
});

function wrong(type, items, i, content) {
  if (isKid(type)) return viewOf(type, JSON.parse(content), 1).items.find((x) => x.i === i).options.find((o) => o.v !== items[i].answer).v;
  if (type === 'truefalse') return items[i].answer === 'Правда' ? 'Неправда' : 'Правда';
  if (type === 'typing') return items[i].answer.replace(/[’']/, '');
  if (type === 'anagram') return [...items[i].answer].reverse().join('');
  if (type === 'quiz') return JSON.parse(acts[2].content).questions[i].options[rnd() < .7 ? 1 : 2];
  const others = items.map((x) => x.answer).filter((x) => x !== items[i].answer);
  return others[Math.floor(rnd() * others.length)];
}
const SAID = { 0: 'Софіє, чудово! Дніпро й Карпати вже знаєш напевно.', 1: 'Марку, переглянь ще раз річки на карті. Вийде!', 3: 'Артеме, підійди завтра, розберемо разом.' };
for (const [n, a] of [...acts.filter((x) => x.school).slice(0, 7).entries(), ...acts.filter((x) => !x.school && x.type !== 'puzzle').map((a, i) => [i + 2, a])]) for (const c of a.school ? cls.slice(0, 2) : cls.slice(2)) {
  const created = now - (36 - n * 5.5) * DAY, due = created + 6 * DAY;
  const asg = db.insert(`INSERT INTO assignments (class_id,activity_id,title,subject,type,content,due,max_attempts,time_limit,show_answers,created,look) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
    c, a.id, a.title, a.subject, a.type, a.content, due, 2, null, 1, created, a.look);
  if (a.school && n === 6) db.run('UPDATE assignments SET note = ? WHERE id = ?', 'Повторіть будову клітини: на уроці зіграємо командами.', asg);
  const items = itemsOf(a.type, JSON.parse(a.content));
  for (const k of kids.filter((x) => x.c === c)) {
    if (k.id === kids[0].id && n === 6) continue;
    if (c === cls[2] && n === 6 && k.id !== kids[13].id) continue;
    if (rnd() < (k.lazy ? .55 : n === 6 ? .5 : .06)) continue;
    const start = Math.floor(Math.min(created + (.2 + rnd() * 5) * DAY, now - 36e5));
    const t = db.insert('INSERT INTO attempts (assignment_id,user_id,started,finished,score,max) VALUES (?,?,?,?,?,?)', asg, k.id, start, start + Math.floor(6e4 + rnd() * 24e4), 0, items.length);
    let score = 0;
    items.forEach((it, i) => {
      const ok = rnd() < k.skill + (k.drift * n) / 6 - (i === items.length - 2 ? .3 : 0);
      if (ok) score++;
      db.run('INSERT INTO answers VALUES (?,?,?,?)', t, i, ok ? it.answer : wrong(a.type, items, i, a.content), ok ? 1 : 0);
    });
    db.run('UPDATE attempts SET score = ? WHERE id = ?', score, t);
    if (n === 5 && SAID[k.id - kids[0].id]) db.run('INSERT INTO comments (assignment_id,user_id,text,at) VALUES (?,?,?,?)', asg, k.id, SAID[k.id - kids[0].id], now - DAY);
  }
}
// Папки та вправи, якими поділилася інша вчителька.
for (const [name, fits] of [['Українська та англійська', /мова/i], ['Завдання з картинками', null]]) {
  const f = db.insert('INSERT INTO folders (teacher_id,name,created) VALUES (?,?,?)', teacher, name, now);
  for (const x of acts) if (fits ? x.school && fits.test(x.subject) : !x.school) db.run('UPDATE activities SET folder = ? WHERE id = ?', f, x.id);
}
// Добірка: кілька вправ одним посиланням, її вже проходили троє без кабінету.
const kit = db.insert('INSERT INTO folders (teacher_id,name,code,created) VALUES (?,?,?,?)', teacher, 'Повторення перед канікулами', 'DEMKIT77', now - 9 * DAY), pack = acts.filter((x) => ['Дії з дробами', 'Козацька доба', 'Клітина', 'Події історії України'].includes(x.title));
for (const x of pack) db.run('UPDATE activities SET folder = ? WHERE id = ?', kit, x.id);
[['Олена К.', [.9, .8, 1, 1]], ['Дмитро', [.6, 1, .7]], ['Настя П.', [1, .8]]].forEach(([name, marks], v) => {
  const visit = String(v + 1).repeat(32), start = now - (6 - v) * DAY;
  marks.forEach((m, i) => { const x = pack[i], max = itemsOf(x.type, JSON.parse(x.content)).length, score = Math.round(m * max);
    db.run('INSERT INTO runs (token,activity_id,name,title,type,content,look,answers,started,finished,score,max,kit,visit) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)', `${v}${i}`.repeat(16), x.id, name, x.title, x.type, x.content, x.look ?? '{}', '{}', start + i * 4e5, start + i * 4e5 + 2e5, score, max, kit, visit); });
});
const colleague = user('teacher', 'Демо Колега', 'teacher2');
[['Дні тижня англійською', 'Англійська мова', 'match', { pairs: [['Monday', 'понеділок'], ['Tuesday', 'вівторок'], ['Wednesday', 'середа'], ['Thursday', 'четвер'], ['Friday', 'п’ятниця']].map(([a, b]) => ({ a, b })) }, 'meadow'],
  ['Одиниці довжини', 'Математика', 'quiz', { questions: [['Скільки сантиметрів у метрі?', '100', '10', '1000'], ['Скільки метрів у кілометрі?', '1000', '100', '10'], ['Скільки міліметрів у сантиметрі?', '10', '100', '1']].map(([q, ...options]) => ({ q, options, correct: 0 })) }, 'space'],
  ['Живе чи неживе', 'Я досліджую світ', 'groups', { groups: [{ name: 'Жива природа', words: ['дуб', 'їжак', 'гриб'] }, { name: 'Нежива природа', words: ['камінь', 'вітер', 'сонце'] }] }, 'forest']]
  .forEach(([title, subject, type, c, bg], i) => db.run('INSERT INTO activities (title,subject,type,content,look,teacher_id,updated,published,taken) VALUES (?,?,?,?,?,?,?,?,?)', title, subject, type, JSON.stringify(c), JSON.stringify({ bg }), colleague, now, now - i * DAY, 5 - i));
db.payPast();
// Розминки за останні два тижні: хтось займається щодня, хтось зрідка, дещо вже призабулося.
for (const k of kids) for (let d = 14; d > 0; d--) {
  if (rnd() > (k.lazy ? .1 : .3 + k.skill * .3)) continue;
  const at = now - d * DAY;
  for (const x of warmupOf(db, k.id, at).list) { const w = warmupOf(db, k.id, at); recalled(db, k.id, w, x, rnd() < .45 + k.skill * .5, at); }
}
db.close();
console.log('Демодані додано. Логіни: teacher, teacher2, student1 … student12 (7 клас), student13 … student16 (дошкільнята). Пароль для всіх: demo123');
