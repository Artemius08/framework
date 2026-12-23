import { h, link, btn, get, post, api, field, modal, ask, toast, go, refresh, setGuard, head, empty, mark, pl, fmt, day, dateTime, clock, typeName, TYPES } from './ui.js';
import { player, resultView } from './player.js';
import { gradeLine, levelBars, shade } from './charts.js';
import { statBlocks } from './student.js';

const pct = (it) => (it.total ? Math.round((it.correct / it.total) * 100) : 0);
const reason = (r) => (r.kind === 'low' ? h('span', { class: 'tag bad' }, `Середня ${fmt(r.avg)}`)
  : r.kind === 'missed' ? h('span', { class: 'tag warn' }, `Не здано: ${r.missed}`) : h('span', { class: 'tag warn' }, `Оцінки знизилися на ${fmt(r.drop)}`));

// ── Огляд ──
export async function overview(q) {
  const cls = q.get('class') ?? '', days = q.get('days') ?? '30';
  const r = await get(`/overview?class=${encodeURIComponent(cls)}&days=${encodeURIComponent(days)}`);
  const nav = (k) => (e) => { const n = new URLSearchParams({ class: cls, days }); n.set(k, e.target.value); go(`/?${n}`); };
  const select = (label, k, val, opts) => h('select', { 'aria-label': label, style: 'width:auto', onchange: nav(k) }, opts.map(([v, t]) => h('option', { value: v, selected: String(v) === val }, t)));
  const kpi = (v, t) => h('div', null, h('b', { class: 'num' }, v), h('span', { class: 'soft small' }, t));
  if (!r.classes.length) {
    return h('div', { class: 'page' }, head('Огляд'), empty('Три кроки до першого результату',
      'Створіть клас і передайте учням код. Потім зробіть вправу та задайте її класу. Щойно учні здадуть роботи, тут з’явиться аналіз.',
      h('div', { class: 'row' }, link('Створити клас', '/classes', 'btn main'), link('Створити вправу', '/activities/new', 'btn'))));
  }
  return h('div', { class: 'page' },
    head('Огляд', null, select('Клас', 'class', cls, [['', 'Усі класи'], ...r.classes.map((c) => [c.id, c.name])]),
      select('Період', 'days', days, [[7, 'Останні 7 днів'], [30, 'Останні 30 днів'], [90, 'Останні 90 днів'], [0, 'Увесь час']])),
    h('div', { class: 'kpis' }, kpi(fmt(r.avg), 'середня оцінка'), kpi(String(r.submitted), 'зданих робіт'), kpi(String(r.active), 'активних завдань'), kpi(String(r.students), 'учнів')),
    !r.submitted ? empty('За цей період робіт немає', 'Оберіть довший період або задайте класу вправу.', link('До вправ', '/activities', 'btn main')) : [
      h('div', { class: 'two' },
        h('section', { class: 'sheet' }, h('h2', null, 'Середня оцінка за тижнями'), gradeLine(r.trend.map((p) => ({ ...p, title: `тиждень до ${day(p.t)}, ${pl(p.n, 'робота', 'роботи', 'робіт')}` })), { label: 'Середня оцінка за тижнями' })),
        h('section', { class: 'sheet' }, h('h2', null, 'Рівні досягнень'), h('p', { class: 'soft small' }, 'Скільки робіт на кожному рівні, за найкращою спробою'), levelBars(r.levels))),
      h('div', { class: 'two' },
        h('section', { class: 'sheet' }, h('h2', null, 'Кому потрібна увага'), h('p', { class: 'soft small' }, 'Середня нижча за 5,5, два й більше пропусків або помітне зниження оцінок'), r.attention.length
          ? h('ul', { class: 'list' }, r.attention.map((s) => h('li', null, h('div', null, link(s.name, `/students/${s.id}`, 't'), h('div', { class: 'small soft' }, s.class)), h('div', { class: 'row' }, s.reasons.map(reason)))))
          : h('p', { class: 'soft' }, 'Усі учні встигають.')),
        h('section', { class: 'sheet' }, h('h2', null, 'Найважчі запитання'), h('p', { class: 'soft small' }, 'Менше ніж 60% правильних відповідей з першої спроби'), r.hardest.length
          ? itemList(r.hardest, true) : h('p', { class: 'soft' }, 'Таких запитань немає.'))),
    ]);
}
const itemList = (items, withTitle) => h('ul', { class: 'items' }, items.map((it) => h('li', null,
  h('div', { class: 'row', style: 'justify-content:space-between;flex-wrap:nowrap;align-items:flex-start' }, h('span', { style: 'font-weight:550;overflow-wrap:anywhere' }, it.prompt), h('span', { class: 'num', style: 'white-space:nowrap' }, `${pct(it)}% (${it.correct} з ${it.total})`)),
  h('div', { class: 'meter' }, h('i', { style: `width:${pct(it)}%` })),
  h('div', { class: 'meta' }, h('span', null, `Правильно: ${it.answer}`), it.topWrong && h('span', null, `Часта помилка: ${it.topWrong.answer} (${it.topWrong.count})`), it.skipped > 0 && h('span', null, `Без відповіді: ${it.skipped}`),
    withTitle && link(`${it.title}, ${it.class}`, `/assignments/${it.assignment}`)))));

// ── Вправи ──
async function assignDialog(a) {
  const classes = await get('/classes');
  if (!classes.length) { modal('Спершу створіть клас', h('p', null, 'Вправу можна задати класу, у якому є учні.'), { ok: 'До класів', onok: () => go('/classes') }); return; }
  const cls = h('select', null, classes.map((c) => h('option', { value: c.id }, `${c.name} (${pl(c.students, 'учень', 'учні', 'учнів')})`)));
  const due = h('input', { type: 'datetime-local' });
  const tries = h('select', null, [[1, '1'], [2, '2'], [3, '3'], [0, 'Без обмежень']].map(([v, t]) => h('option', { value: v }, t)));
  const min = h('input', { type: 'number', min: 1, max: 180, inputmode: 'numeric' });
  const show = h('input', { type: 'checkbox', checked: true });
  modal(`Задати «${a.title}»`, h('div', { class: 'stack' }, field('Клас', cls), field('Здати до', due, 'Залиште порожнім, якщо терміну немає'), field('Кількість спроб', tries),
    field('Хвилин на виконання', min, 'Залиште порожнім, якщо час не обмежений'), h('label', { class: 'check' }, show, 'Показувати учням правильні відповіді')), {
    ok: 'Задати класу', onok: async () => {
      const r = await post('/assignments', { activity: a.id, class: Number(cls.value), due: due.value ? new Date(due.value).getTime() : null, attempts: Number(tries.value), minutes: min.value ? Number(min.value) : null, showAnswers: show.checked });
      toast('Завдання задано'); go(`/assignments/${r.id}`);
    },
  });
}
export async function activities() {
  const list = await get('/activities');
  const ul = h('ul', { class: 'list' });
  const search = h('input', { type: 'search', placeholder: 'Назва або предмет', 'aria-label': 'Пошук вправ', oninput: () => draw() });
  const draw = () => {
    const q = search.value.trim().toLowerCase();
    const found = list.filter((a) => `${a.title} ${a.subject}`.toLowerCase().includes(q));
    ul.replaceChildren(...(found.length ? found.map((a) => h('li', null,
      h('div', null, h('div', { class: 't' }, a.title), h('div', { class: 'meta' }, h('span', null, a.subject), h('span', null, typeName(a.type)), h('span', null, pl(a.items, 'пункт', 'пункти', 'пунктів')), a.used > 0 && h('span', null, `Задано: ${a.used}`))),
      h('div', { class: 'row' }, btn('Задати класу', () => assignDialog(a), 'main'), link('Переглянути', `/activities/${a.id}/preview`, 'btn'), link('Редагувати', `/activities/${a.id}/edit`, 'btn quiet'),
        btn('Копіювати', async () => { await post(`/activities/${a.id}/copy`); toast('Копію створено'); refresh(); }, 'quiet'),
        btn('Видалити', () => ask('Видалити вправу?', `«${a.title}» зникне зі списку. Уже задані завдання та їхні результати залишаться.`, 'Видалити', async () => { await api('DELETE', `/activities/${a.id}`); refresh(); }), 'quiet danger'))))
      : [h('li', { class: 'soft' }, 'Нічого не знайдено')]));
  };
  draw();
  return h('div', { class: 'page' }, head('Вправи', null, link('Створити вправу', '/activities/new', 'btn main')),
    list.length ? h('div', { class: 'stack' }, list.length > 5 && search, h('div', { class: 'sheet' }, ul))
      : empty('Створіть першу вправу', 'Оберіть шаблон, введіть слова або запитання й задайте вправу класу.', link('Створити вправу', '/activities/new', 'btn main big')));
}
export async function preview(id) {
  const v = await get(`/activities/${id}/preview`);
  const stage = h('div');
  stage.append(player(v, {
    check: (item, answer) => post(`/activities/${id}/check`, { item, answer }),
    finish: (res) => {
      const score = [...res.values()].filter((r) => r.correct).length;
      stage.replaceChildren(resultView({ grade: Math.max(1, Math.round((score / v.items.length) * 12)), score, max: v.items.length }, btn('Пройти ще раз', refresh)));
    },
  }));
  return h('div', { class: 'page' }, link('До вправ', '/activities', 'back'),
    head(v.title, 'Так вправу бачить учень. Результат перегляду не зберігається.', link('Редагувати', `/activities/${id}/edit`, 'btn'), btn('Задати класу', () => assignDialog({ id: Number(id), title: v.title }), 'main')), stage);
}

// ── Редактор ──
const blank = {
  quiz: () => ({ q: '', options: ['', '', '', ''], correct: 0 }), statement: () => ({ q: '', answer: true }), pair: () => ({ a: '', b: '' }), group: () => ({ name: '', words: [] }),
};
export async function editor(id) {
  const a = id ? await get(`/activities/${id}`) : { title: '', subject: '', type: 'quiz', content: {} };
  // Пари спільні для трьох шаблонів, тож при зміні шаблону введене не губиться.
  const c = { questions: [blank.quiz()], statements: [blank.statement()], pairs: [blank.pair(), blank.pair(), blank.pair()], groups: [blank.group(), blank.group()], text: '', ...a.content };
  let type = a.type, dirty = false;
  const title = h('input', { value: a.title, maxlength: 120 }), subject = h('input', { value: a.subject, maxlength: 60, list: 'subjects' });
  const err = h('span', { class: 'err', role: 'alert' });
  const area = h('section', { class: 'sheet' });
  const bind = (obj, k, props = {}) => h(props.area ? 'textarea' : 'input', { value: obj[k], ...props, area: null, oninput: (e) => { obj[k] = e.target.value; } });
  const del = (arr, i, min, label) => btn('Прибрати', () => { arr.splice(i, 1); dirty = true; draw(); }, 'quiet danger', { disabled: arr.length <= min, 'aria-label': `Прибрати ${label}` });
  const add = (label, arr, make) => btn(label, () => { arr.push(make()); dirty = true; draw(); const f = area.querySelectorAll('[data-first]'); f[f.length - 1]?.focus(); });

  function draw() {
    let kids;
    if (type === 'quiz') {
      kids = [h('h2', null, 'Запитання'), h('p', { class: 'soft small' }, 'Позначте кружечком правильний варіант. Порожні варіанти не враховуються, порядок для учня перемішується.'), h('div', { class: 'stack' }, c.questions.map((x, i) => h('div', { class: 'eq' },
        h('div', { class: 'row', style: 'flex-wrap:nowrap' }, bind(x, 'q', { placeholder: `Запитання ${i + 1}`, 'aria-label': `Запитання ${i + 1}`, 'data-first': true, maxlength: 300 }), del(c.questions, i, 1, `запитання ${i + 1}`)),
        x.options.map((_, k) => h('div', { class: 'o' }, h('input', { type: 'radio', name: `q${i}`, checked: x.correct === k, 'aria-label': `Варіант ${k + 1} правильний`, onchange: () => { x.correct = k; } }),
          bind(x.options, k, { placeholder: `Варіант ${k + 1}`, 'aria-label': `Запитання ${i + 1}, варіант ${k + 1}`, maxlength: 200 }), h('span'))),
        x.options.length < 6 && btn('Додати варіант', () => { x.options.push(''); draw(); }, 'quiet'))), h('div', null, add('Додати запитання', c.questions, blank.quiz)))];
    } else if (type === 'truefalse') {
      kids = [h('h2', null, 'Твердження'), h('div', { class: 'stack' }, c.statements.map((x, i) => h('div', { class: 'epair' }, bind(x, 'q', { placeholder: `Твердження ${i + 1}`, 'aria-label': `Твердження ${i + 1}`, 'data-first': true, maxlength: 300 }),
        h('select', { 'aria-label': `Твердження ${i + 1}: відповідь`, onchange: (e) => { x.answer = e.target.value === '1'; } }, h('option', { value: '1', selected: x.answer }, 'Правда'), h('option', { value: '0', selected: !x.answer }, 'Неправда')),
        del(c.statements, i, 1, `твердження ${i + 1}`))), h('div', null, add('Додати твердження', c.statements, blank.statement)))];
    } else if (type === 'groups') {
      kids = [h('h2', null, 'Групи'), h('div', { class: 'two' }, c.groups.map((g, i) => h('div', { class: 'stack' }, field(`Назва групи ${i + 1}`, bind(g, 'name', { 'data-first': true, maxlength: 60 })),
        field('Слова, кожне з нового рядка', h('textarea', { value: g.words.join('\n'), rows: 6, oninput: (e) => { g.words = e.target.value.split('\n'); } })), h('div', null, del(c.groups, i, 2, `групу ${i + 1}`))))),
      c.groups.length < 6 && add('Додати групу', c.groups, blank.group)];
    } else if (type === 'gaps') {
      const t = bind(c, 'text', { area: true, rows: 9, maxlength: 5000, 'aria-label': 'Текст із пропусками' });
      kids = [h('h2', null, 'Текст'), h('p', { class: 'soft small' }, 'Виділіть слово й натисніть «Зробити пропуском» або візьміть його у квадратні дужки: Столиця України [Київ].'), h('div', { class: 'stack' }, t, h('div', null, btn('Зробити пропуском', () => {
        const word = t.value.slice(t.selectionStart, t.selectionEnd);
        if (!word.trim() || /[[\]]/.test(word)) { toast('Виділіть слово в тексті'); return; }
        const core = word.trim();
        t.setRangeText(word.replace(core, () => `[${core}]`)); c.text = t.value; dirty = true; t.focus();
      })))];
    } else {
      kids = [h('h2', null, 'Слова та пояснення'), h('p', { class: 'soft small' }, { match: 'Учень добирає пояснення до слова.', anagram: 'Учень бачить пояснення й складає слово з літер.', typing: 'Учень бачить пояснення й пише слово. Великі літери та вид апострофа не важать.' }[type]),
        h('div', { class: 'stack' }, c.pairs.map((p, i) => h('div', { class: 'epair' }, bind(p, 'a', { placeholder: 'Слово', 'aria-label': `Рядок ${i + 1}, слово`, 'data-first': true, maxlength: 120 }), bind(p, 'b', { placeholder: 'Пояснення, переклад або підказка', 'aria-label': `Рядок ${i + 1}, пояснення`, maxlength: 300 }), del(c.pairs, i, 2, `рядок ${i + 1}`))),
          h('div', { class: 'row' }, add('Додати рядок', c.pairs, blank.pair), btn('Вставити список', paste)))];
    }
    area.replaceChildren(...kids.filter(Boolean));
  }
  function paste() {
    const t = h('textarea', { rows: 9, placeholder: 'apple - яблуко\npear - груша' });
    modal('Вставити список', field('Кожна пара з нового рядка', t, 'Між словом і поясненням: тире з пробілами, крапка з комою або табуляція. Можна копіювати два стовпці з таблиці.'), {
      ok: 'Додати пари', onok: () => {
        const rows = t.value.split('\n').filter((l) => l.trim()).map((l) => l.match(/^(.+?)(?:\t|\s*;\s*|\s+[-–—]\s+)(.+)$/));
        const bad = rows.findIndex((r) => !r);
        if (!rows.length || bad >= 0) throw new Error(rows.length ? `Рядок ${bad + 1}: не знайдено роздільник` : 'Список порожній');
        c.pairs = [...c.pairs.filter((p) => p.a.trim() || p.b.trim()), ...rows.map((r) => ({ a: r[1].trim(), b: r[2].trim() }))];
        dirty = true; draw();
      },
    });
  }
  function payload() {
    if (type === 'quiz') {
      return { questions: c.questions.filter((x) => x.q.trim() || x.options.some((o) => o.trim())).map((x) => {
        const keep = x.options.map((o, k) => [o, k]).filter(([o]) => o.trim());
        return { q: x.q, options: keep.map(([o]) => o), correct: keep.findIndex(([, k]) => k === x.correct) };
      }) };
    }
    if (type === 'truefalse') return { statements: c.statements.filter((x) => x.q.trim()) };
    if (type === 'groups') return { groups: c.groups.map((g) => ({ name: g.name, words: g.words.filter((w) => w.trim()) })) };
    if (type === 'gaps') return { text: c.text };
    return { pairs: c.pairs.filter((p) => p.a.trim() || p.b.trim()) };
  }
  const save = (then) => async () => {
    err.textContent = '';
    try {
      const r = await api(id ? 'PUT' : 'POST', id ? `/activities/${id}` : '/activities', { title: title.value, subject: subject.value, type, content: payload() });
      dirty = false; toast('Вправу збережено'); go(then(r.id));
    } catch (e) { err.textContent = e.message; }
  };
  draw();
  setGuard(() => dirty);
  return h('div', { class: 'page', oninput: () => { dirty = true; } }, link('До вправ', '/activities', 'back'), head(id ? 'Редагування вправи' : 'Нова вправа', id ? 'Зміни не вплинуть на завдання, які вже задані.' : null),
    h('div', { class: 'stack' },
      h('section', { class: 'sheet two', style: 'margin:0' }, field('Назва', title), field('Предмет', subject), h('datalist', { id: 'subjects' }, ['Українська мова', 'Українська література', 'Математика', 'Англійська мова', 'Історія України', 'Біологія', 'Географія', 'Фізика', 'Хімія', 'Інформатика', 'Я досліджую світ'].map((x) => h('option', { value: x })))),
      h('fieldset', { class: 'sheet' }, h('legend', { class: 'sr' }, 'Шаблон'), h('h2', null, 'Шаблон'), h('div', { class: 'types' }, Object.entries(TYPES).map(([k, [n, d]]) => h('label', null, h('input', { type: 'radio', name: 'type', checked: k === type, onchange: () => { type = k; draw(); } }), h('b', null, n), h('span', null, d))))),
      area,
      h('div', { class: 'sticky' }, btn('Зберегти', save(() => '/activities'), 'main'), btn('Зберегти й переглянути', save((x) => `/activities/${x}/preview`)), err)));
}

// ── Класи ──
export async function classes() {
  const list = await get('/classes');
  const create = () => { const n = h('input', { maxlength: 60, placeholder: '7-Б' }); modal('Новий клас', field('Назва', n), { ok: 'Створити клас', onok: async () => { const r = await post('/classes', { name: n.value }); go(`/classes/${r.id}`); } }); };
  return h('div', { class: 'page' }, head('Класи', null, btn('Створити клас', create, 'main')), list.length ? h('div', { class: 'sheet' }, h('ul', { class: 'list' }, list.map((c) => h('li', null,
    h('div', null, link(c.name, `/classes/${c.id}`, 't'), h('div', { class: 'meta' }, h('span', null, pl(c.students, 'учень', 'учні', 'учнів')), h('span', null, pl(c.assignments, 'завдання', 'завдання', 'завдань')))),
    h('div', { class: 'row' }, h('span', { class: 'soft small' }, 'Код'), h('span', { class: 'code' }, c.code))))))
    : empty('Створіть перший клас', 'Кожен клас отримує код. Учні вводять його у своєму кабінеті й одразу бачать ваші завдання.', btn('Створити клас', create, 'main big')));
}
function csv(r) {
  const cell = (v) => { let x = String(v ?? ''); if (/^[=+\-@\t\r]/.test(x)) x = `'${x}`; return `"${x.replace(/"/g, '""')}"`; };
  const rows = [['Учень', ...r.assignments.map((a) => a.title), 'Середня'], ...r.students.map((s) => [s.name, ...s.grades, fmt(s.avg).replace('–', '')])];
  const url = URL.createObjectURL(new Blob([`\ufeff${rows.map((x) => x.map(cell).join(';')).join('\r\n')}`], { type: 'text/csv' }));
  h('a', { href: url, download: `Журнал ${r.name}.csv` }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export async function classPage(id) {
  const r = await get(`/classes/${id}`);
  const manage = (s) => {
    const d = modal(s.name, h('div', { class: 'stack' }, h('p', { class: 'soft' }, `Логін: ${s.login}`),
      btn('Видати новий пароль', async () => {
        const p = await post(`/classes/${id}/students/${s.id}/password`);
        d.close(); modal('Новий пароль', h('div', { class: 'stack' }, h('p', null, `Передайте його учневі (${s.name}). Старий пароль більше не діє, і вдруге цей не показуватиметься.`), h('p', null, h('span', { class: 'code' }, p.password))), { ok: 'Готово', cancel: null });
      }),
      btn('Прибрати з класу', () => { d.close(); ask('Прибрати учня з класу?', `${s.name} більше не бачитиме завдань класу. Якщо приєднається знову, результати повернуться.`, 'Прибрати', async () => { await api('DELETE', `/classes/${id}/students/${s.id}`); refresh(); }); }, 'danger')), { ok: 'Закрити', cancel: null });
  };
  const rename = () => { const n = h('input', { value: r.name, maxlength: 60 }); modal('Перейменувати клас', field('Назва', n), { onok: async () => { await api('PATCH', `/classes/${id}`, { name: n.value }); refresh(); } }); };
  return h('div', { class: 'page' }, link('До класів', '/classes', 'back'),
    head(r.name, h('span', null, 'Код для учнів ', h('span', { class: 'code' }, r.code)),
      r.students.length > 0 && r.assignments.length > 0 && btn('Завантажити CSV', () => csv(r)), btn('Перейменувати', rename, 'quiet'),
      btn('Видалити клас', () => ask('Видалити клас?', `Разом із класом «${r.name}» назавжди зникнуть його завдання та всі результати.`, 'Видалити клас', async () => { await api('DELETE', `/classes/${id}`); go('/classes'); }), 'quiet danger')),
    !r.students.length ? empty('У класі ще немає учнів', `Попросіть учнів зареєструватися, натиснути «Приєднатися до класу» і ввести код ${r.code}.`)
      : h('section', { class: 'sheet' }, h('h2', null, 'Журнал'), h('p', { class: 'soft small' }, 'Найкраща оцінка за кожне завдання. Темніший колір означає вищу оцінку.'), h('div', { class: 'scroll' }, h('table', { class: 'grid' },
        h('thead', null, h('tr', null, h('th', null, 'Учень'), r.assignments.map((a) => h('th', { class: 'a' }, h('a', { href: `#/assignments/${a.id}`, title: a.title }, a.title))), h('th', { class: 'r' }, 'Середня'), h('th', null, h('span', { class: 'sr' }, 'Дії')))),
        h('tbody', null, r.students.map((s) => h('tr', null, h('td', null, link(s.name, `/students/${s.id}`)), s.grades.map((g, i) => h('td', { class: 'g num' }, g ? h('span', { style: shade(g) }, String(g))
          : h('span', { class: 'soft', title: r.assignments[i].due && r.assignments[i].due < Date.now() ? 'Не здано' : 'Ще не здано' }, '–'))), h('td', { class: 'r num' }, h('b', null, fmt(s.avg))), h('td', { class: 'r' }, btn('Керувати', () => manage(s), 'quiet', { 'aria-label': `Керувати: ${s.name}` })))))))));
}

// ── Завдання ──
const status = (a) => (a.due && a.due < Date.now() ? h('span', { class: 'tag' }, `Завершено ${day(a.due)}`) : h('span', { class: 'tag good' }, a.due ? `Триває до ${dateTime(a.due)}` : 'Без терміну'));
export async function assignments() {
  const list = await get('/assignments');
  return h('div', { class: 'page' }, head('Завдання', null, link('Задати вправу', '/activities', 'btn main')), list.length ? h('div', { class: 'sheet' }, h('ul', { class: 'list' }, list.map((a) => h('li', null,
    h('div', null, link(a.title, `/assignments/${a.id}`, 't'), h('div', { class: 'meta' }, h('span', null, a.class_name), h('span', null, typeName(a.type)), h('span', null, `Задано ${day(a.created)}`), status(a))),
    h('div', { style: 'min-width:130px' }, h('span', { class: 'small num' }, `Здали ${a.done} з ${a.students}`), h('div', { class: 'meter', style: 'margin-top:4px' }, h('i', { style: `width:${a.students ? (a.done / a.students) * 100 : 0}%` })))))))
    : empty('Ще нічого не задано', 'Відкрийте вправу й натисніть «Задати класу».', link('До вправ', '/activities', 'btn main big')));
}
export async function assignmentPage(id) {
  const r = await get(`/assignments/${id}`);
  const done = r.students.filter((s) => s.best);
  const kpi = (v, t) => h('div', null, h('b', { class: 'num' }, v), h('span', { class: 'soft small' }, t));
  const extend = () => {
    const local = r.due && new Date(r.due - new Date(r.due).getTimezoneOffset() * 6e4).toISOString().slice(0, 16);
    const d = h('input', { type: 'datetime-local', value: local ?? '' });
    modal('Термін здачі', field('Здати до', d, 'Залиште порожнім, щоб прибрати термін'), { onok: async () => { await api('PATCH', `/assignments/${id}`, { due: d.value ? new Date(d.value).getTime() : null }); refresh(); } });
  };
  return h('div', { class: 'page' }, link('До завдань', '/assignments', 'back'),
    head(r.title, h('span', { class: 'meta' }, h('span', null, r.class_name), h('span', null, typeName(r.type)), h('span', null, r.max_attempts ? pl(r.max_attempts, 'спроба', 'спроби', 'спроб') : 'Спроби без обмежень'), r.time_limit && h('span', null, `${r.time_limit / 60} хв`), status(r)),
      btn('Змінити термін', extend), btn('Видалити', () => ask('Видалити завдання?', 'Разом із ним назавжди зникнуть усі результати учнів.', 'Видалити завдання', async () => { await api('DELETE', `/assignments/${id}`); go('/assignments'); }), 'quiet danger')),
    h('div', { class: 'kpis' }, kpi(`${done.length} з ${r.students.length}`, 'учнів здали'), kpi(fmt(r.avg), 'середня оцінка'), kpi(r.duration === null ? '–' : clock(r.duration), 'середній час')),
    !done.length ? h('div', { style: 'margin-bottom:20px' }, empty('Робіт поки немає', 'Щойно хтось із учнів здасть завдання, тут з’явиться аналіз запитань.')) : h('div', { class: 'two' },
      h('section', { class: 'sheet' }, h('h2', null, 'Аналіз запитань'), h('p', { class: 'soft small' }, 'Від найважчого, за першою спробою кожного учня'), itemList([...r.items].sort((a, b) => a.correct / a.total - b.correct / b.total))),
      h('section', { class: 'sheet', style: 'align-self:start' }, h('h2', null, 'Рівні досягнень'), levelBars(r.levels))),
    r.students.length > 0 && h('section', { class: 'sheet' }, h('h2', null, 'Учні'), h('div', { class: 'scroll' }, h('table', null,
      h('thead', null, h('tr', null, h('th', null, 'Учень'), h('th', null, 'Здано'), h('th', { class: 'r' }, 'Правильно'), h('th', { class: 'r' }, 'Спроб'), h('th', { class: 'r' }, 'Час'), h('th', { class: 'r' }, 'Оцінка'))),
      h('tbody', null, r.students.map((s) => h('tr', null, h('td', null, link(s.name, `/students/${s.id}`)), s.best
        ? [h('td', null, dateTime(s.best.finished)), h('td', { class: 'r num' }, `${s.best.score} з ${s.best.max}`), h('td', { class: 'r num' }, String(s.best.count)), h('td', { class: 'r num' }, clock(s.best.duration)), h('td', { class: 'r' }, mark(s.best.grade))]
        : h('td', { colspan: 5 }, s.playing ? h('span', { class: 'tag' }, 'Виконує') : r.due && r.due < Date.now() ? h('span', { class: 'tag bad' }, 'Не здано') : h('span', { class: 'soft' }, 'Ще не почато')))))))));
}

export async function studentPage(id) {
  const r = await get(`/students/${id}`);
  return h('div', { class: 'page' }, h('a', { class: 'back', href: '#', onclick: (e) => { e.preventDefault(); history.back(); } }, 'Назад'),
    head(r.name, r.reasons.length ? h('span', { class: 'row' }, r.reasons.map(reason)) : 'Результати у ваших класах'),
    r.total ? statBlocks(r, { mistakesTitle: 'Останні помилки', resultHref: (x) => `/assignments/${x.id}` }) : empty('Завдань ще не було', 'Задайте вправу класу, у якому навчається учень.', link('До вправ', '/activities', 'btn main')));
}
