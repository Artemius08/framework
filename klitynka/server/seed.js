// Демонстраційні дані. Лише для порожньої бази: паролі тут загальновідомі.
import { openDb } from './db.js';
import { hashPassword } from './auth.js';
import { cleanContent, itemsOf, seeded } from './content.js';
import { fileURLToPath } from 'node:url';

const db = openDb(process.env.DB_FILE || fileURLToPath(new URL('../data/klitynka.db', import.meta.url)));
if (db.get('SELECT 1 FROM users')) { console.error('У базі вже є користувачі. Демодані додаються лише в порожню базу.'); process.exit(1); }

const rnd = seeded(7), DAY = 864e5, now = Date.now(), pass = await hashPassword('demo123');
const user = (role, name, login) => db.insert('INSERT INTO users (role,name,login,pass,created) VALUES (?,?,?,?,?)', role, name, login, pass, now - 60 * DAY);
const teacher = user('teacher', 'Демо Вчитель', 'teacher');
const cls = ['7-А', '7-Б'].map((n, i) => db.insert('INSERT INTO classes (teacher_id,name,code,created) VALUES (?,?,?,?)', teacher, n, ['DEM7AA', 'DEM7BB'][i], now - 60 * DAY));
// Рівень підготовки 0…1 і зміна з часом.
const kids = [['Бондар Софія', .93, 0], ['Гнатюк Марко', .72, 0], ['Іванчук Дарина', .85, 0], ['Коваль Артем', .33, 0], ['Лисенко Анна', .95, -.5], ['Мельник Тимофій', .6, .1], ['Савчук Єва', .78, 0], ['Ткач Назар', .5, 0],
  ['Шевчук Поліна', .88, 0], ['Яценко Ілля', .65, 0], ['Гриценко Уляна', .8, 0], ['Дячук Максим', .4, .1]]
  .map(([name, skill, drift], i) => {
    const c = cls[i < 8 ? 0 : 1], id = user('student', name, `student${i + 1}`);
    db.run('INSERT INTO members VALUES (?,?,?)', c, id, now - 58 * DAY);
    return { id, c, skill, drift, lazy: i === 7 };
  });

const P = (...rows) => ({ pairs: rows.map(([a, b]) => ({ a, b })) });
const Q = (...rows) => ({ questions: rows.map(([q, ...options]) => ({ q, options, correct: 0 })) });
const acts = [
  ['Частини мови', 'Українська мова', 'groups', { groups: [{ name: 'Іменник', words: ['річка', 'дружба', 'біг'] }, { name: 'Дієслово', words: ['біжить', 'читати', 'співаймо'] }, { name: 'Прикметник', words: ['зелений', 'мамин', 'швидкий'] }] }],
  ['Animals', 'Англійська мова', 'match', P(['hedgehog', 'їжак'], ['squirrel', 'білка'], ['deer', 'олень'], ['owl', 'сова'], ['badger', 'борсук'], ['beaver', 'бобер'])],
  ['Дії з дробами', 'Математика', 'quiz', Q(['1/2 + 1/4 = ?', '3/4', '2/6', '1/6', '2/4'], ['2/3 від 12 — це', '8', '4', '6', '9'], ['Скоротіть дріб 6/8', '3/4', '2/3', '4/6', '1/2'], ['1/2 : 1/4 = ?', '2', '1/8', '1/2', '4'], ['Який дріб більший за 1/2?', '5/8', '3/7', '2/5', '4/9'])],
  ['Козацька доба', 'Історія України', 'truefalse', { statements: [{ q: 'Богдан Хмельницький став гетьманом у 1648 році', answer: true }, { q: 'Запорозька Січ була лише одна й ніколи не змінювала місця', answer: false }, { q: 'Пилип Орлик написав Конституцію 1710 року', answer: true }, { q: 'Битва під Берестечком відбулася 1651 року', answer: true }, { q: 'Іван Мазепа був першим гетьманом Війська Запорозького', answer: false }] }],
  ['Апостроф', 'Українська мова', 'typing', P(['п’ять', 'Число між 4 і 6'], ['сім’я', 'Батьки й діти разом'], ['м’яч', 'Ним грають у футбол'], ['подвір’я', 'Місце біля будинку'], ['комп’ютер', 'Машина для обчислень'])],
  ['Географія України', 'Географія', 'gaps', { text: 'Столиця України — [Київ]. Найдовша річка, що тече Україною, — [Дніпро]. Найвища гора Українських Карпат — [Говерла]. На півдні країну омивають [Чорне] та Азовське моря.' }],
  ['Клітина', 'Біологія', 'anagram', P(['ядро', 'Містить ДНК клітини'], ['мембрана', 'Відмежовує клітину від середовища'], ['рибосома', 'Тут синтезуються білки'], ['вакуоля', 'Порожнина з клітинним соком'])],
].map(([title, subject, type, raw], i) => {
  const content = JSON.stringify(cleanContent(type, raw));
  return { title, subject, type, content, id: db.insert('INSERT INTO activities (title,subject,type,content,teacher_id,updated) VALUES (?,?,?,?,?,?)', title, subject, type, content, teacher, now - (40 - i) * DAY) };
});

function wrong(type, items, i) {
  if (type === 'truefalse') return items[i].answer === 'Правда' ? 'Неправда' : 'Правда';
  if (type === 'typing') return items[i].answer.replace(/[’']/, '');
  if (type === 'anagram') return [...items[i].answer].reverse().join('');
  if (type === 'quiz') return JSON.parse(acts[2].content).questions[i].options[rnd() < .7 ? 1 : 2];
  const others = items.map((x) => x.answer).filter((x) => x !== items[i].answer);
  return others[Math.floor(rnd() * others.length)];
}
acts.forEach((a, n) => cls.forEach((c) => {
  const created = now - (36 - n * 5.5) * DAY, due = created + 6 * DAY;
  const asg = db.insert(`INSERT INTO assignments (class_id,activity_id,title,subject,type,content,due,max_attempts,time_limit,show_answers,created) VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
    c, a.id, a.title, a.subject, a.type, a.content, due, 2, null, 1, created);
  const items = itemsOf(a.type, JSON.parse(a.content));
  for (const k of kids.filter((x) => x.c === c)) {
    if (k.id === kids[0].id && n === 6) continue;
    if (rnd() < (k.lazy ? .55 : n === 6 ? .5 : .06)) continue;
    const start = Math.floor(Math.min(created + (.2 + rnd() * 5) * DAY, now - 36e5));
    const t = db.insert('INSERT INTO attempts (assignment_id,user_id,started,finished,score,max) VALUES (?,?,?,?,?,?)', asg, k.id, start, start + Math.floor(6e4 + rnd() * 24e4), 0, items.length);
    let score = 0;
    items.forEach((it, i) => {
      const ok = rnd() < k.skill + (k.drift * n) / 6 - (i === items.length - 2 ? .3 : 0);
      if (ok) score++;
      db.run('INSERT INTO answers VALUES (?,?,?,?)', t, i, ok ? it.answer : wrong(a.type, items, i), ok ? 1 : 0);
    });
    db.run('UPDATE attempts SET score = ? WHERE id = ?', score, t);
  }
}));
db.close();
console.log('Демодані додано. Логіни: teacher, student1 … student12. Пароль для всіх: demo123');
