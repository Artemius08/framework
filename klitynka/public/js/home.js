// Головна для гостя, п’ять кроків: аркуш у клітинку, гра, три уроки, готові завдання, журнал учителя. Решта має власні сторінки, тож тут її немає.
import { $, lang } from './i18n.js';
import { h, s, link, get, go, toast, TYPES, KID_TYPES, picture, categoryOf, pl } from './ui.js';
import { gradesIn, listPath } from './catalog.js';
import { shelves, shelfPath, shelfName } from './shelves.js';
import { practice } from './library.js';
import { BGS, bgStyle, residentOf } from './looks.js';
import { airOf } from './stage.js';
import { board } from './board.js';
import { shade } from './charts.js';
import { gradeText } from './ui.js';
import { qr } from './qr.js';
import { foot } from './foot.js';

/** Світи на головній: у кожному своя вправа, яку можна пройти одразу. Кнопки мають перші вісім, решту відкриває аркуш угорі. */
const WORLDS = [['meadow', 'count'], ['space', 'maze'], ['sea', 'memory'], ['forest', 'sort'], ['winter', 'pattern'], ['jungle', 'guess'], ['castle', 'twins'], ['autumn', 'quiz'], ['rainbow', 'links'], ['farm', 'diff'], ['desert', 'truefalse'], ['candy', 'dots'], ['city', 'shadow'], ['dino', 'labels'], ['mountains', 'rank'], ['toys', 'puzzle']];
/** Виконати, коли елемент майже на екрані: важке не вантажимо, доки до нього не догортали. */
const near = (el, fn, margin = '0px') => { const o = new IntersectionObserver(([x]) => { if (x.isIntersecting) { o.disconnect(); fn(); } }, { rootMargin: margin }); o.observe(el); return el; };
const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;

function demo(library) {
  const spot = h('div', { class: 'demo' }), world = h('div', { class: 'worldview' }), sky = h('div');
  const tabs = WORLDS.slice(0, 8).map(([bg], i) => h('button', { type: 'button', 'aria-pressed': 'false', onclick: () => open(i) }, h('img', { src: `/bg/tile-${bg}-s.webp`, alt: '', loading: 'lazy', width: 280, height: 280 }), h('span', null, BGS[bg])));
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
  const el = h('section', { class: 'h-demo', id: 'worlds' }, h('div', { class: 'in' }, h('div', { class: 'h-head' }, h('h2', null, $('Зіграйте просто зараз')), h('p', { class: 'lead' }, $('Оберіть світ. Саме так вправу побачать ваші учні.'))), h('div', { class: 'worldtabs', role: 'group', 'aria-label': $('Світ вправи') }, tabs)), h('div', { class: 'h-screen' }, world));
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
    h('article', null, h('div', { class: 'm-box' }, tv), h('h3', null, $('Гра з усім класом')), h('p', null, $('Запитання на дошці, відповіді з телефонів, наприкінці п’єдестал.'))),
    h('article', null, h('div', { class: 'm-box' }, h('div', { class: 'm-qr' }, qr(`${location.origin}/training`), h('small', null, $('Код справжній: наведіть камеру'))), phone), h('h3', null, $('За посиланням')), h('p', null, $('Учень пише ім’я і починає. Реєстрації немає, результат бачите ви.'))),
    h('article', null, h('div', { class: 'm-box' }, h('div', { class: 'm-paper under', 'aria-hidden': 'true' }), sheet), h('h3', null, $('На папері')), h('p', null, $('Та сама вправа стає аркушем або цілим зошитом із відповідями.'))))));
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
    const small = own.find((x) => x.kind === 'kid');
    const nmt = list.filter((a) => a.title.startsWith('НМТ')).length;
    el.append(h('div', { class: 'in' }, h('div', { class: 'sch-top' }, h('h2', null, $('Готові завдання')), h('p', { class: 'lead' }, grades.size ? $('Оберіть клас або предмет. Вправа відкривається одразу, без реєстрації.') : $('Оберіть предмет. Вправа відкривається одразу, без реєстрації.'))),
      grades.size > 0 && h('nav', { class: 'sch-grades', 'aria-label': $('Клас') }, [...grades].sort((a, b) => a[0] - b[0]).map(([g, n]) => h('a', { href: pathOf('grade', g) ?? listPath({ grade: g }), 'aria-label': `${$`${g} клас`}, ${pl(n, $('вправа'), $('вправи'), $('вправ'))}` }, h('b', null, String(g)), h('span', null, pl(n, $('вправа'), $('вправи'), $('вправ')))))),
      (nmt > 0 || feast || small) && h('div', { class: 'sch-two' },
        small && h('a', { class: 'sch-exam tots', href: shelfPath(small) }, picture('🧸', '', ''), h('span', null, h('b', null, $('Дошкільнятам')), h('small', null, $('Завдання звучать уголос, читати ще не треба'))), h('i', null, pl(small.items.length, $('вправа'), $('вправи'), $('вправ')))),
        nmt > 0 && h('a', { class: 'sch-exam', href: pathOf('exam', 'НМТ') ?? listPath({ q: 'НМТ' }) }, picture('🎓', '', ''), h('span', null, h('b', null, $('Підготовка до НМТ')), h('small', null, $('Українська, математика, історія та англійська'))), h('i', null, pl(nmt, $('вправа'), $('вправи'), $('вправ')))),
        feast && h('a', { class: 'sch-exam feast', href: shelfPath(feast) }, picture('🎁', '', ''), h('span', null, h('b', null, shelfName(feast)), h('small', null, $('Традиції, загадки, задачі й англійські слова'))), h('i', null, pl(feast.items.length, $('вправа'), $('вправи'), $('вправ'))))),
      h('nav', { class: 'sch-subjects', 'aria-label': $('Предмети') }, [...subjects.values()].sort((a, b) => b.n - a.n).slice(0, 7).map((c) => h('a', { href: pathOf('subject', c.name) ?? listPath({ cat: c.key }) }, picture(c.icon, '', ''), h('span', null, c.name), h('b', null, String(c.n)))), h('a', { class: 'every', href: '/training' }, picture('📚', '', ''), h('span', null, $('Усі вправи')), h('b', null, String(all.length))))));
    el.hidden = false;
  }).catch(() => {});
  return el;
};

const teacher = () => {
  const names = [$('Марко Бойко'), $('Соломія Гнатюк'), $('Данило Кравець'), $('Злата Ткач'), $('Остап Мельник')], G = [[9, 10, 8, 11, 10], [11, 12, 11, 12, 12], [7, 6, 5, 4, 3], [8, 9, 11, 10, 11], [10, 8, 9, 7, 9]];
  const book = h('figure', { class: 'm-book' }, h('div', { class: 'scroll', tabindex: 0, role: 'region', 'aria-label': $('Приклад журналу') }, h('table', null, h('thead', null, h('tr', null, h('th', { scope: 'col' }, $('Журнал 5-А')), [$('Дроби'), $('Відсотки'), $('Кути'), $('Площа'), $('Рівняння')].map((t) => h('th', { scope: 'col' }, t)))),
    h('tbody', null, names.map((n, i) => h('tr', { class: i === 2 ? 'low' : '' }, h('th', { scope: 'row' }, n), G[i].map((g) => h('td', null, h('span', { style: shade(g) }, gradeText(g))))))))),
  h('div', { class: 'm-note' }, picture('💡', '', ''), h('p', null, h('b', null, $('Данило Кравець: помітне зниження оцінок')), $('Найважче запитання класу: «Скільки буде 25 % від 80?». Правильно відповіли 9 з 24.'))), h('figcaption', null, $('Приклад журналу')));
  return h('section', { class: 'h-teach' }, h('div', { class: 'in' }, h('div', null, h('h2', null, $('Учителю видно, кому потрібна допомога')), h('p', { class: 'lead' }, $('Вправи перевіряються самі: оцінки з’являються одразу після виконання, а сайт помічає, де клас помиляється.')),
    h('ul', null, [$('Чернетка вправи від ШІ за однією темою'), $`${Object.keys({ ...KID_TYPES, ...TYPES }).length} видів вправ: від вікторини до кросворда`, $('Щоденна розминка повертає те, що от-от забудеться'), $('Звіт для батьків, грамоти й журнал оцінок у CSV')].map((t) => h('li', null, t))), link($('Створити кабінет вчителя'), '/register/teacher', 'btn sun big'), h('p', { class: 'free' }, $('Почати можна безкоштовно. Учням не потрібна електронна пошта.'))), book));
};

export async function landing() {
  const library = get('/library'), play = demo(library); library.catch(() => {});
  return h('div', { class: 'landing' },
    h('section', { class: 'h-hero' }, h('div', { class: 'in' }, h('div', { class: 'h-pitch' }, h('h1', null, $('Вправи, у які діти хочуть гратися ще раз')),
      h('p', { class: 'lead' }, $('Створіть завдання за кілька хвилин, оберіть для нього світ і проведіть урок: на дошці, за посиланням або на папері.')),
      h('div', { class: 'row' }, link($('Створити кабінет вчителя'), '/register/teacher', 'btn main big'), link($('Я учень'), '/register/student', 'btn big')), codeForm())), board(play.pick)),
    play.el, lessons(), school(library), teacher(), foot());
}
