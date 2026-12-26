// Головна для гостя: аркуш у клітинку, де кожна клітинка – окремий світ. Далі можна зіграти, побачити три уроки, почути голос і зазирнути в журнал.
import { $, lang } from './i18n.js';
import { h, s, link, get, go, toast, TYPES, KID_TYPES, picture, categoryOf, pl } from './ui.js';
import { gradesIn, listPath } from './catalog.js';
import { shelves, shelfPath, shelfName } from './shelves.js';
import { TOOLS, toolPath } from './types.js';
import { practice, kidShelf } from './library.js';
import { BGS, bgStyle, residentOf } from './looks.js';
import { CHARS, ITEMS, PETS } from './heroes.js';
import { heroPic, petPic } from './game.js';
import { airOf } from './stage.js';
import { board } from './board.js';
import { shade } from './charts.js';
import { gradeText } from './ui.js';
import { speak } from './voice.js';
import { LINES } from './lines.js';
import { qr } from './qr.js';
import { foot } from './foot.js';

/** Світи на головній: у кожному своя вправа, яку можна пройти одразу. */
const WORLDS = [['meadow', 'count'], ['space', 'maze'], ['sea', 'memory'], ['forest', 'sort'], ['winter', 'pattern'], ['autumn', 'quiz'], ['rainbow', 'links'], ['farm', 'diff'], ['jungle', 'guess'], ['castle', 'twins'], ['desert', 'truefalse'], ['candy', 'dots'], ['city', 'shadow'], ['dino', 'labels'], ['mountains', 'rank'], ['toys', 'puzzle']];
/** Виконати, коли елемент майже на екрані: важке не вантажимо, доки до нього не догортали. */
const near = (el, fn, margin = '0px') => { const o = new IntersectionObserver(([x]) => { if (x.isIntersecting) { o.disconnect(); fn(); } }, { rootMargin: margin }); o.observe(el); return el; };
const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;

function demo(library) {
  const spot = h('div', { class: 'demo' }), world = h('div', { class: 'worldview' }), sky = h('div');
  const tabs = WORLDS.map(([bg], i) => h('button', { type: 'button', 'aria-pressed': 'false', onclick: () => open(i) }, h('img', { src: `/bg/tile-${bg}-s.webp`, alt: '', loading: 'lazy', width: 280, height: 280 }), h('span', null, BGS[bg])));
  let my = 0;
  const open = async (i) => {
    const turn = ++my, [bg, type] = WORLDS[i]; started = true;
    tabs.forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
    world.style.cssText = bgStyle(bg); world.dataset.bg = bg; sky.replaceChildren(airOf(bg) ?? '');
    try {
      const a = (await library).find((x) => x.type === type); if (!a || turn !== my) return;
      const { stage } = await practice(`/library/${a.id}`, { quiet: true, host: world, look: { bg: 'zoshyt', music: 'none', hero: residentOf({ ...a.look, hero: 'local', bg }), game: 'quest', fx: 'confetti', pace: 'auto' } });
      if (turn === my) spot.replaceChildren(stage);
    } catch (e) { if (turn === my) toast(e.message); }
  };
  let started = false;
  world.append(sky, spot); world.style.cssText = bgStyle('meadow'); near(world, () => { if (!started) open(0); }, '500px');
  const el = h('section', { class: 'h-demo', id: 'worlds' }, h('div', { class: 'in' }, h('div', { class: 'h-head' }, h('h2', null, $('Кожна клітинка – окремий світ')), h('p', { class: 'lead' }, $('Оберіть світ і зіграйте просто зараз. Саме так вправу побачать ваші учні.'))), h('div', { class: 'worldtabs', role: 'group', 'aria-label': $('Світ вправи') }, tabs)), h('div', { class: 'h-screen' }, world));
  return { el, pick: (bg) => { const i = WORLDS.findIndex(([b]) => b === bg); if (i < 0) return; open(i); el.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth' }); } };
}

/** Код гри можна ввести просто на головній: клас уже бачить його на екрані. */
const codeForm = () => {
  const input = h('input', { inputmode: 'numeric', autocomplete: 'off', maxlength: 7, placeholder: '000 000', 'aria-label': $('Код гри'), oninput: () => { const d = input.value.replace(/\D/g, '').slice(0, 6); input.value = d.length > 3 ? `${d.slice(0, 3)} ${d.slice(3)}` : d; } });
  return h('form', { class: 'h-code', onsubmit: (e) => { e.preventDefault(); const d = input.value.replace(/\D/g, ''); go(d.length === 6 ? `/g/${d}` : '/g'); } }, h('span', null, $('Маєте код гри?')), input, h('button', { class: 'btn' }, $('Приєднатися')));
};

const MARKS = ['M12 3 22 20H2z', 'M12 2 22 12 12 22 2 12z', 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20z', 'M3 3h18v18H3z'];
const lessons = () => {
  const answers = [[$('Меркурій'), '#1c7c3c'], [$('Венера'), '#d6284b'], [$('Марс'), '#1d5fd6'], [$('Земля'), '#9a6400']];
  const tv = h('div', { class: 'm-tv', 'aria-hidden': 'true' }, h('div', { class: 'm-top' }, h('span', null, $('Запитання 3 з 8')), h('span', null, $('Відповіли 21 з 24'))), h('div', { class: 'm-q' }, h('b', null, $('Яка планета найближча до Сонця?')), h('i', null, '12')),
    h('ul', null, answers.map(([t, c], k) => h('li', { style: `--tone:${c}` }, s('svg', { viewBox: '0 0 24 24' }, s('path', { d: MARKS[k] })), t))));
  const phone = h('div', { class: 'm-phone', 'aria-hidden': 'true' }, h('img', { src: '/bg/cell-forest.webp', alt: '', loading: 'lazy' }), h('b', null, $('Тварини нашого лісу')), h('span', { class: 'm-in' }, $('Марко Бойко')), h('span', { class: 'm-go' }, $('Почати')));
  const sheet = h('div', { class: 'm-paper', 'aria-hidden': 'true' }, h('b', null, $('Дії з дробами')), ['1/2 + 1/4 =', $('2/3 від 12 ='), '1/2 : 1/4 =', '3/5 − 1/5 ='].map((t) => h('span', null, t, h('i'))));
  return h('section', { class: 'h-ways' }, h('div', { class: 'in' }, h('h2', null, $('Одна вправа, три уроки')), h('div', { class: 'ways' },
    h('article', null, h('div', { class: 'm-box' }, tv), h('h3', null, $('Гра з усім класом')), h('p', null, $('Запитання на дошці, відповіді з телефонів. Учні вводять код, змагаються на швидкість, а наприкінці на них чекає п’єдестал.'))),
    h('article', null, h('div', { class: 'm-box' }, h('div', { class: 'm-qr' }, qr(`${location.origin}/training`), h('small', null, $('Код справжній: наведіть камеру'))), phone), h('h3', null, $('За посиланням')), h('p', null, $('Учень наводить камеру, пише ім’я і починає. Реєстрації немає, а результат бачите ви.'))),
    h('article', null, h('div', { class: 'm-box' }, h('div', { class: 'm-paper under', 'aria-hidden': 'true' }), sheet), h('h3', null, $('На папері')), h('p', null, $('Та сама вправа стає охайним аркушем, а ціла папка – робочим зошитом із відповідями в кінці.'))))));
};

const CREW = ['robot', 'owl', 'kozak', 'penguin', 'fox', 'kozachka', 'lion', 'dino', 'unicorn', 'elephant'];
const kids = (library) => {
  const L = LINES[lang()], say = [[L.yes[2], 'joy'], [L.no[0], 'soft'], [L.end3[0], 'joy']], shelf = h('div', { class: 'h-shelf' });
  const talk = say.map(([t]) => h('button', { type: 'button', onclick: async (e) => { const b = e.currentTarget; talk.forEach((x) => x.classList.toggle('on', x === b)); await speak(t, { lang: lang(), asked: true }); b.classList.remove('on'); } }, s('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, s('path', { d: 'M8 5.5v13l11-6.5z' })), t));
  library.then((all) => { const list = all.filter((a) => a.kid); if (list.length) shelf.append(kidShelf(list, (a) => ({ href: `/try/${a.id}` }), 12), h('p', { class: 'all' }, link($`Усі готові вправи (${all.length})`, '/training', 'btn big'), ' ', link($('Зошит для друку'), '/worksheets', 'btn big'))); }).catch(() => {});
  return h('section', { class: 'h-kids' }, h('div', { class: 'crew', 'aria-hidden': 'true' }, CREW.map((k) => h('img', { src: `/game/big-${k}.webp`, alt: '', loading: 'lazy' }))), h('div', { class: 'h-hill' }, h('div', { class: 'in' },
    h('div', { class: 'kids-top' }, h('div', null, h('h2', null, $('Готуємося до школи')), h('p', { class: 'lead' }, $('Завдання звучать уголос, наступне відкривається саме, а герой біжить уперед після кожної відповіді. Читати дитині ще не потрібно. Кожну вправу можна й надрукувати.'))),
      h('div', { class: 'talk', role: 'group', 'aria-label': $('Послухайте виховательку') }, h('h3', null, $('Послухайте виховательку')), talk)), shelf)));
};

/** Школа: клас або предмет одним натисканням. */
const school = (library) => {
  const el = h('section', { class: 'h-school', hidden: true });
  library.then((all) => {
    const list = all.filter((a) => !a.kid), grades = new Map(), subjects = new Map();
    for (const a of list) { const c = categoryOf(a); for (const g of gradesIn(a)) grades.set(g, (grades.get(g) ?? 0) + 1); subjects.set(c.key, { ...c, n: (subjects.get(c.key)?.n ?? 0) + 1 }); }
    if (!list.length) return;
    const own = shelves(all, lang()), pathOf = (kind, value) => { const x = own.find((y) => y.kind === kind && y.value === value); return x && shelfPath(x); };
    // Зимову добірку показуємо на головній лише тоді, коли вона потрібна: у грудні й січні.
    const feast = [11, 0].includes(new Date().getMonth()) && own.find((x) => x.kind === 'season');
    const nmt = list.filter((a) => a.title.startsWith('НМТ')).length;
    el.append(h('div', { class: 'in' }, h('div', { class: 'sch-top' }, h('h2', null, $('Готові вправи для школи')), h('p', { class: 'lead' }, grades.size ? $('Оберіть клас або предмет. Вправа відкривається одразу, без реєстрації.') : $('Оберіть предмет. Вправа відкривається одразу, без реєстрації.'))),
      grades.size > 0 && h('nav', { class: 'sch-grades', 'aria-label': $('Клас') }, [...grades].sort((a, b) => a[0] - b[0]).map(([g, n]) => h('a', { href: pathOf('grade', g) ?? listPath({ grade: g }), 'aria-label': `${$`${g} клас`}, ${pl(n, $('вправа'), $('вправи'), $('вправ'))}` }, h('b', null, String(g)), h('span', null, pl(n, $('вправа'), $('вправи'), $('вправ')))))),
      (nmt > 0 || feast) && h('div', { class: 'sch-two' },
        nmt > 0 && h('a', { class: 'sch-exam', href: pathOf('exam', 'НМТ') ?? listPath({ q: 'НМТ' }) }, picture('🎓', '', ''), h('span', null, h('b', null, $('Підготовка до НМТ')), h('small', null, $('Українська, математика, історія та англійська'))), h('i', null, pl(nmt, $('вправа'), $('вправи'), $('вправ')))),
        feast && h('a', { class: 'sch-exam feast', href: shelfPath(feast) }, picture('🎁', '', ''), h('span', null, h('b', null, shelfName(feast)), h('small', null, $('Традиції, загадки, задачі й англійські слова'))), h('i', null, pl(feast.items.length, $('вправа'), $('вправи'), $('вправ'))))),
      h('nav', { class: 'sch-subjects', 'aria-label': $('Шкільні предмети') }, [...subjects.values()].sort((a, b) => b.n - a.n).map((c) => h('a', { href: pathOf('subject', c.name) ?? listPath({ cat: c.key }) }, picture(c.icon, '', ''), h('span', null, c.name), h('b', null, String(c.n)))))));
    el.hidden = false;
  }).catch(() => {});
  return el;
};

/** Пам’ять як календар: клітинка – день, жовта – розминка. Колір показує, як знання блякне між повтореннями й щоразу тримається довше. */
const memo = () => {
  const STEPS = [[3, $('через 3 дні')], [7, $('ще за тиждень')], [21, $('ще за три тижні')], [60, $('ще за два місяці')]], asks = STEPS.map(((d) => ([w]) => (d += w))(0));
  const tick = () => s('svg', { viewBox: '0 0 24 24' }, s('path', { d: 'm5 12.5 4.6 4.6L19 7.4' })), last = (d) => Math.max(0, ...asks.filter((x) => x <= d));
  const cells = Array.from({ length: 98 }, (_, d) => { const from = last(d), wait = STEPS[asks.indexOf(from) + 1]?.[0] ?? 180, on = asks.includes(d);
    return h('i', { class: d ? on ? 'ask' : null : 'new', style: `--d:${d};--m:${(1 - 0.72 * Math.sqrt((d - from) / wait)).toFixed(2)}` }, on ? tick() : !d && picture('🎒', '', '')); });
  const box = h('figure', { class: 'mm-box' }, h('div', { class: 'mm-grid', 'aria-hidden': 'true' }, cells), h('figcaption', null, $('Так сайт повторює одне запитання. Клітинка – це день: що вона темніша, то краще дитина пам’ятає. Схема.')));
  return h('section', { class: 'h-memo' }, h('div', { class: 'in' }, h('div', null, h('h2', null, $('Щоб вивчене не забувалося')), h('p', { class: 'lead' }, $('Щодня на дитину чекає розминка з п’яти запитань. Сайт повертає те, що от-от забудеться, і питає дедалі рідше.')),
    h('ol', null, h('li', { class: 'new' }, h('i', null, picture('🎒', '', '')), $('вивчили на уроці')), STEPS.map(([, t]) => h('li', null, h('i', null, tick()), t))),
    h('p', null, $('Учитель бачить, що забувається в класі, і одним натисканням збирає з цього вікторину.'))), near(box, () => box.classList.add('go'), '-15% 0px')));
};

const teacher = () => {
  const names = [$('Марко Бойко'), $('Соломія Гнатюк'), $('Данило Кравець'), $('Злата Ткач'), $('Остап Мельник')], G = [[9, 10, 8, 11, 10], [11, 12, 11, 12, 12], [7, 6, 5, 4, 3], [8, 9, 11, 10, 11], [10, 8, 9, 7, 9]];
  const book = h('figure', { class: 'm-book' }, h('div', { class: 'scroll', tabindex: 0, role: 'region', 'aria-label': $('Приклад журналу') }, h('table', null, h('thead', null, h('tr', null, h('th', { scope: 'col' }, $('Журнал 5-А')), [$('Дроби'), $('Відсотки'), $('Кути'), $('Площа'), $('Рівняння')].map((t) => h('th', { scope: 'col' }, t)))),
    h('tbody', null, names.map((n, i) => h('tr', { class: i === 2 ? 'low' : '' }, h('th', { scope: 'row' }, n), G[i].map((g) => h('td', null, h('span', { style: shade(g) }, gradeText(g))))))))),
  h('div', { class: 'm-note' }, picture('💡', '', ''), h('p', null, h('b', null, $('Данило Кравець: помітне зниження оцінок')), $('Найважче запитання класу: «Скільки буде 25 % від 80?». Правильно відповіли 9 з 24.'))), h('figcaption', null, $('Приклад журналу')));
  return h('section', { class: 'h-teach' }, h('div', { class: 'in' }, h('div', null, h('h2', null, $('Учителю видно, кому потрібна допомога')), h('p', { class: 'lead' }, $('Вправи перевіряються самі: оцінки з’являються одразу після виконання, а сайт помічає, де клас помиляється.')),
    h('ul', null, [$('Чернетка вправи від ШІ за однією темою'), $('Одна вправа стає вікториною, грою чи кросвордом'), $('Список класу й картки з логінами одразу'), $('Кілька класів, термін і слово до завдання за раз'), $('Ціла папка вправ одним посиланням'), $('Звіт для батьків і грамоти для класу'), $('Журнал оцінок з експортом у CSV')].map((t) => h('li', null, t))), link($('Створити кабінет вчителя'), '/register/teacher', 'btn sun big')), book));
};

const kinds = () => {
  const cell = (k) => ([n, d, icon]) => h('li', { class: k }, picture(icon, '', ''), h('b', null, n), h('span', null, d)), all = { ...KID_TYPES, ...TYPES };
  return h('section', { class: 'h-kinds' }, h('div', { class: 'in' }, h('div', null, h('h2', null, $`${Object.keys(all).length} видів вправ`), h('p', null, h('i'), h('span', null, $('Для школи')), h('i', { class: 'k' }), h('span', null, $('Підготовка до школи')))),
    h('ul', { class: 'sheetgrid' }, Object.values(TYPES).map(cell('')), Object.values(KID_TYPES).map(cell('k')))));
};

const extras = () => h('section', { class: 'h-tools' }, h('div', { class: 'in' }, h('h2', null, $('Інструменти для уроку')), h('p', { class: 'lead' }, $('Відкрийте на дошці просто зараз: безкоштовно й без реєстрації.')),
  h('ul', null, Object.entries(TOOLS).map(([k, [n, d, pic]]) => h('li', null, h('a', { href: toolPath(k) }, picture(pic, '', ''), h('b', null, n), h('span', null, d)))))));

const last = () => h('section', { class: 'h-last' }, h('div', { class: 'in' }, h('div', null, h('h2', null, $('Перша вправа готова за кілька хвилин')), h('p', { class: 'lead' }, $('Почати можна безкоштовно. Учням не потрібна електронна пошта.')), h('div', { class: 'row' }, link($('Створити кабінет вчителя'), '/register/teacher', 'btn main big'), link($('Спершу подивитися вправи'), '/training', 'btn big'))),
  h('div', { class: 'h-tiles', 'aria-hidden': 'true' }, ['zoshyt', 'school'].map((n) => h('img', { src: `/bg/tile-${n}.webp`, alt: '', loading: 'lazy', width: 640, height: 640 })))));

/** Приміряльня: вигляд героя складають просто на головній, ще до реєстрації. */
function dress() {
  const any = (o) => { const k = Object.keys(o); return k[Math.floor(Math.random() * k.length)]; }, SCENES = ['castle', 'candy', 'jungle', 'sea', 'mountains', 'toys'];
  let look = { kind: 'dragon', wear: ['cowboy', 'starry'], pet: 'puppy' }, at = 0;
  const spot = h('div', { class: 'dr-spot' }), name = h('b'), scene = h('div', { class: 'dr-scene' }, spot, h('p', { role: 'status' }, name));
  const row = (label, cls, all, body, on, pick) => { const el = h('div', { class: `dr-row ${cls}`, role: 'group', 'aria-label': label }, Object.keys(all).map((id) => h('button', { type: 'button', 'data-id': id, 'aria-label': all[id][0], title: all[id][0], onclick: () => { pick(id); draw(); } }, body(id)))); return { el: h('div', null, h('h3', null, label), el), mark: () => { for (const b of el.children) b.setAttribute('aria-pressed', String(on(b.dataset.id))); } }; };
  const img = (src) => h('img', { src, alt: '', loading: 'lazy', width: 84, height: 84 });
  const rows = [
    row($('Герой'), 'who', CHARS, (id) => img(`/game/h-${id}.webp`), (id) => look.kind === id, (id) => { look = { ...look, kind: id }; }),
    row($('Речі'), 'what', ITEMS, (id) => h('span', null, img('/game/h-panda.webp'), img(`/game/w-panda-${id}.webp`)), (id) => look.wear.includes(id), (id) => { look = { ...look, wear: look.wear.includes(id) ? look.wear.filter((w) => w !== id) : [...look.wear.filter((w) => ITEMS[w][2] !== ITEMS[id][2]), id] }; }),
    row($('Улюбленець'), 'pal', PETS, (id) => img(`/game/pet-${id}.webp`), (id) => look.pet === id, (id) => { look = { ...look, pet: look.pet === id ? null : id }; })];
  const draw = () => { spot.replaceChildren(heroPic(look), petPic(look) ?? ''); name.textContent = [CHARS[look.kind][0], ...look.wear.map((w) => ITEMS[w][0]), ...(look.pet ? [PETS[look.pet][0]] : [])].join(' + '); rows.forEach((r) => r.mark()); };
  const lucky = () => { const wear = []; for (const slot of ['head', 'face', 'neck', 'back']) if (Math.random() < 0.6) wear.push(any(Object.fromEntries(Object.entries(ITEMS).filter(([, x]) => x[2] === slot)))); look = { kind: any(CHARS), wear, pet: any(PETS) }; at = (at + 1) % SCENES.length; scene.style.backgroundImage = `url(/bg/${SCENES[at]}.webp)`; draw(); };
  const el = h('section', { class: 'h-dress' }, h('div', { class: 'in' }, h('div', { class: 'dr-text' }, h('h2', null, $('Свій герой у кожного учня')), h('p', { class: 'lead' }, $`За виконані вправи дитина отримує монети й збирає свого героя. ${pl(Object.keys(CHARS).length, $('герой'), $('герої'), $('героїв'))}, ${pl(Object.keys(ITEMS).length, $('річ'), $('речі'), $('речей'))} і ${pl(Object.keys(PETS).length, $('улюбленець'), $('улюбленці'), $('улюбленців'))}. Приміряйте просто зараз.`)),
    h('div', { class: 'dr-stage' }, scene, h('button', { type: 'button', class: 'btn main big', onclick: lucky }, $('Випадковий образ'))), h('div', { class: 'dr-rows' }, rows.map((r) => r.el))));
  return near(el, () => { scene.style.backgroundImage = `url(/bg/${SCENES[0]}.webp)`; draw(); }, '600px');
}
export async function landing() {
  const library = get('/library'), play = demo(library); library.catch(() => {});
  return h('div', { class: 'landing' },
    h('section', { class: 'h-hero' }, h('div', { class: 'in' }, h('div', { class: 'h-pitch' }, h('h1', null, $('Вправи, у які діти хочуть гратися ще раз')),
      h('p', { class: 'lead' }, $('Створіть завдання за кілька хвилин, оберіть для нього світ і проведіть урок: на дошці, за посиланням або на папері.')),
      h('div', { class: 'row' }, link($('Створити кабінет вчителя'), '/register/teacher', 'btn main big'), link($('Я учень'), '/register/student', 'btn big')), codeForm())), board(play.pick)),
    play.el, lessons(), kids(library), dress(), school(library), memo(), teacher(), kinds(), extras(), last(), foot());
}
