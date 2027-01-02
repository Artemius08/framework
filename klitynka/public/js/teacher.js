import { $, lang, LANGS, locale } from './i18n.js';
import { h, link, btn, get, post, api, field, modal, ask, toast, go, refresh, setGuard, head, vacant, mark, gradeText, pl, plain, fmt, day, dateTime, clock, typeName, TYPES, KID_TYPES, isKid, stars, picture, rich, more, SKILLS, skillOf, starsOf, kindOf, cell, s, saveCsv, lazy, rows, folded, serverNow, pinned } from './ui.js';
import { whatsNew } from './whatsnew.js';
import { startPage } from './start.js';
import { draftOf, draftBar, rowsOf } from './draft.js';
import { player } from './player.js';
import { typeList } from './templates.js';
import { levelOf, PICKY, OPTS, RULED } from './levels.js';
import { BGS, PUZZLE_BGS, MUSIC, HEROES, residentOf, playsOf, playOf, asPlay, suit, FX, MOTION, PACE, WAIT, TIMER, LIVES, POINTS, HINT, HEAR, ORDER, canOrder, cleanLook, isMine, thumbStyle } from './looks.js';
import { upload, seeThrough } from './upload.js';
import { playMusic, stopMusic, nowPlaying, isMuted, setMuted } from './audio.js';
import { effect } from './stage.js';
import { practice } from './library.js';
import { scale, gapView } from './scale.js';
import { PICS, PICS_EN, nameOf, learnNames, picsSpeak, isOwn, isText, textOf, textPic, TEXT_MAX, splitPic, joinPic, isLone, hasOwn } from './pics.js';
import { heroPic } from './game.js';
import { shareDialog } from './share.js';
import { liveDialog } from './live.js';
import { gradeLine, levelBars, shade, bars, daysBoard } from './charts.js';
import { IMPORTS, parseList, readFile } from './import.js';
import { canTeams } from './types.js';
import { toBin, binLine } from './trash.js';
import { SPANS, spanQuery } from './terms.js';
import { DOTS_BY, SHAPES, sizesOf } from './dots-by.js';
import { SCENES, DIFFS } from './scenes-by.js';
import { toolStrip } from './foot.js';
import { statBlocks, mistakesList } from './student.js';
import { withFolders, moveDialog, openFolder } from './folders.js';
import { publishDialog, publishTag } from './shared.js';
import { rosterDialog, cardsDialog } from './classlist.js';
import { convert } from './convert.js';
import { recorder } from './record.js';
import { assignDialog, termDialog, remindDialog, commentDialog, levelTable, LEVELS, opensTag, said } from './assign.js';
import { remakeDialog } from './remake.js';
import { examDialog, canExam } from './exam.js';
import { answerTable } from './answers.js';
import { ARTS, PAINTS, artFor, shares } from './arts.js';

const maths = lazy(() => import('./maths.js'));

const pct = (it) => (it.total ? Math.round((it.correct / it.total) * 100) : 0);
const reason = (r) => (r.kind === 'low' ? h('span', { class: 'tag bad' }, $`Середня ${gradeText(r.avg, true)}`)
  : r.kind === 'missed' ? h('span', { class: 'tag warn' }, $`Не здано: ${r.missed}`) : h('span', { class: 'tag warn' }, $`Оцінки знизилися на ${typeof gapView(r.drop) === 'number' ? fmt(gapView(r.drop)) : gapView(r.drop)}`));

// ── Огляд ──
export async function overview(q, user) {
  const [page, live] = await Promise.all([desk(q, user), get('/live').catch(() => null)]);
  if (live) page.querySelector('.head').after(h('div', { class: 'live-now' }, picture('🎮', '', ''), h('p', null, $`Гра з класом «${live.title}» ще триває`), link($('Повернутися до гри'), `/live/${live.code}`, 'btn main')));
  return page;
}
/** Кому потрібна увага. У вчителя з вісьмома класами тут десятки імен, тож спершу показуємо перших. */
function troubled(list) {
  const f = folded(h('ul', { class: 'list flagged' }), list.map((s) => h('li', null, h('div', null, link(s.name, `/students/${s.id}`, 't'), h('div', { class: 'small soft' }, s.class)), h('div', { class: 'row' }, s.reasons.map(reason)))));
  return [f.into, f.more];
}
async function desk(q, user) {
  const cls = q.get('class') ?? '', days = q.get('days') ?? '30';
  const [r, given] = await Promise.all([get(`/overview?class=${encodeURIComponent(cls)}&days=${encodeURIComponent(days)}`), get('/assignments')]);
  const running = given.filter((a) => (!a.due || a.due > serverNow()) && (!cls || a.class_name === r.classes.find((c) => String(c.id) === cls)?.name));
  const nav = (k) => (e) => { const n = new URLSearchParams({ class: cls, days }); n.set(k, e.target.value); go(`/?${n}`); };
  const select = (label, k, val, opts) => h('select', { 'aria-label': label, style: 'width:auto', onchange: nav(k) }, opts.map(([v, t]) => h('option', { value: v, selected: String(v) === val }, t)));
  const kpi = (v, t, pic) => h('div', null, pic && picture(pic, '', ''), h('b', { class: 'num' }, v), h('span', { class: 'small' }, t));
  const collect = (from) => h('p', { class: 'unfold' }, btn($('Зібрати вікторину для повторення'), async () => { const x = await post('/overview/collect', { from, class: cls, days }); toast($`Вікторину створено: ${pl(x.n, $('запитання'), $('запитання'), $('запитань'))}`); go(`/activities/${x.id}/edit`); }));
  // Немає ні учнів, ні завдань: класу людина ще не веде, тож показуємо найкоротший шлях до учнів.
  if (!r.start.results && !r.start.assignments && !r.start.students) return startPage(r, user, firstSteps(r));
  if (!r.start.results) return h('div', { class: 'page' }, head($`Вітаємо, ${user.name}`, $('Чотири кроки, і тут з’явиться аналіз робіт'), link($('Готові вправи'), '/library', 'btn'), link($('Створити вправу'), '/activities/new', 'btn')), firstSteps(r), toolStrip());
  return h('div', { class: 'page' },
    head($`Вітаємо, ${user.name}`, r.active ? $`Зараз триває ${pl(r.active, $('завдання'), $('завдання'), $('завдань'))}` : $('Активних завдань немає'), link($('Готові вправи'), '/library', 'btn'), link($('Створити вправу'), '/activities/new', 'btn main')),
    whatsNew(),
    running.length > 0 && h('section', { class: 'ongoing', 'aria-label': $('Активні завдання') }, h('ul', null, running.slice(0, 3).map(runCard)), running.length > 3 && link($`Усі активні: ${running.length}`, '/assignments')),
    toolStrip(),
    h('div', { class: 'head sub' }, h('h2', null, $('Огляд')), h('div', { class: 'row' }, select($('Клас'), 'class', cls, [['', $('Усі класи')], ...r.classes.map((c) => [c.id, c.name])]),
      select($('Період'), 'days', days, [[7, $('Останні 7 днів')], [30, $('Останні 30 днів')], [90, $('Останні 90 днів')], [0, $('Увесь час')]]))),
    h('div', { class: 'kpis' }, kpi(gradeText(r.avg, true), $('середня оцінка'), '⭐'), kpi(String(r.submitted), $('зданих робіт'), '📝'), kpi(String(r.active), $('активних завдань'), '🎯'), kpi(String(r.students), $('учнів'), '🎓')),
    !r.submitted ? vacant('desert', '⛵', $('За цей період робіт немає'), $('Оберіть довший період або задайте класу вправу.'), link($('До вправ'), '/activities', 'btn main')) : [
      h('div', { class: 'two' },
        h('section', { class: 'sheet' }, h('h2', null, $('Середня оцінка за тижнями')), gradeLine(r.trend.map((p) => ({ ...p, title: $`тиждень до ${day(p.t)}, ${pl(p.n, $('робота'), $('роботи'), $('робіт'))}` })), { label: $('Середня оцінка за тижнями') })),
        h('section', { class: 'sheet' }, h('h2', null, $('Рівні досягнень')), h('p', { class: 'soft small' }, $('Скільки робіт на кожному рівні, за найкращою спробою')), levelBars(r.levels))),
      h('div', { class: 'two' },
        h('section', { class: 'sheet' }, h('h2', null, $('Кому потрібна увага')), h('p', { class: 'soft small' }, $`Середня нижча за ${{ 12: fmt(5.5), 5: fmt(2.3) }[scale()] ?? '46%'}, два й більше пропусків або помітне зниження оцінок`), r.attention.length
          ? troubled(r.attention)
          : h('p', { class: 'soft' }, $('Усі учні встигають.'))),
        h('section', { class: 'sheet' }, h('h2', null, $('Найважчі запитання')), h('p', { class: 'soft small' }, $('Менше ніж 60% правильних відповідей з першої спроби')), r.hardest.length
          ? [itemList(r.hardest, true), r.collect.hardest && collect('hardest')] : h('p', { class: 'soft' }, $('Таких запитань немає.')))),
      r.fading.length > 0 && h('section', { class: 'sheet' }, h('h2', null, $('Що забувається')), h('p', { class: 'soft small' }, $('Раніше на це відповідали правильно, а в розминці дня вже ні. Варто згадати на уроці')), itemList(r.fading, true), r.collect.fading && collect('fading')),
    ]);
}
/** Шлях нового вчителя. Зроблене позначається саме, наступний крок виділено. */
function firstSteps(r) {
  const one = r.classes[0]?.id;
  const steps = [[!!r.classes.length, 'school', '🏫', $('Створіть клас'), $('Наприклад, 5-А або «Старша група»'), $('Створити клас'), '/classes'],
    [r.start.students, 'meadow', '🎒', $('Додайте учнів'), $('Вставте список прізвищ і роздрукуйте картки з логінами або дайте код класу'), $('Додати учнів'), one ? `/classes/${one}` : '/classes'],
    [r.start.activities, 'autumn', '📚', $('Візьміть вправу'), $('Оберіть готову або зробіть свою в конструкторі'), $('До готових вправ'), '/library'],
    [r.start.assignments, 'space', '🚀', $('Задайте її класу'), $('Натисніть «Задати класу» біля вправи. Учні побачать її у своєму кабінеті'), $('До моїх вправ'), '/activities']];
  const now = steps.findIndex(([done]) => !done);
  return [h('ol', { class: 'steps4' }, steps.map(([done, bg, pic, name, about, act, to], i) => h('li', { class: done ? 'done' : i === now ? 'now' : '' }, h('div', { class: 'step-art' }, cell(bg, pic), h('i', { 'aria-hidden': 'true' }, done ? '✓' : String(i + 1))),
      h('div', null, h('h2', null, name, done && h('span', { class: 'sr' }, $(' (зроблено)'))), h('p', { class: 'soft small' }, about)), !done && link(act, to, i === now ? 'btn main' : 'btn quiet')))),
    now < 0 && h('div', { class: 'done-all' }, picture('🎈', '', ''), h('p', null, h('b', null, $('Усе готово.')), $(' Щойно перший учень здасть роботу, тут з’являться оцінки, графік і найважчі запитання.'))),
    h('p', { class: 'soft small tryit' }, $('Без реєстрації учнів теж можна:'), ' ', $('біля вправи відкрийте «Ще» й оберіть «Посилання й QR-код» або «Гра з класом».'))];
}
/** Завдання, яке триває: його світ і те, скільки учнів уже здали. */
const runCard = (a) => h('li', null, h('a', { href: `/assignments/${a.id}`, class: `run w-${isMine(a.look.bg) ? 'zoshyt' : a.look.bg}`, style: `--cov:${kindOf(a.type)[3]}` }, cell(a.look.bg, a.pic ?? kindOf(a.type)[2]),
  h('span', { class: 'run-text' }, h('b', null, a.title), h('span', { class: 'small' }, `${a.class_name}. ${a.due ? $`До ${dateTime(a.due)}` : $('Без терміну')}`),
    h('span', { class: 'dots', 'aria-hidden': 'true' }, Array.from({ length: Math.min(a.students, 24) }, (_, i) => h('i', { class: i < Math.round((a.done / Math.max(a.students, 1)) * Math.min(a.students, 24)) ? 'on' : '' }))),
    h('span', { class: 'small num' }, $`Здали ${a.done} з ${a.students}`))));
const itemList = (items, withTitle) => h('ul', { class: 'items' }, items.map((it) => h('li', null,
  h('div', { class: 'row', style: 'justify-content:space-between;flex-wrap:nowrap;align-items:flex-start' }, h('span', { style: 'font-weight:550;overflow-wrap:anywhere' }, rich(it.prompt)), h('span', { class: 'num', style: 'white-space:nowrap' }, $`${pct(it)}% (${it.correct} з ${it.total})`)),
  h('div', { class: 'meter' }, h('i', { style: `width:${pct(it)}%` })),
  h('div', { class: 'meta' }, it.level && h('span', { class: 'tag' }, LEVELS[it.level]), h('span', null, $('Правильно: '), rich(it.answer)), it.topWrong && h('span', null, $('Часта помилка: '), rich(it.topWrong.answer), ` (${it.topWrong.count})`), it.skipped > 0 && h('span', null, $`Без відповіді: ${it.skipped}`),
    withTitle && link(`${it.title}, ${it.class}`, `/assignments/${it.assignment}`)))));

// ── Вправи ──
/** Рівень кожного учня. picks заповнюється вибором: {номер: easy | hard}. */
export async function activities() {
  const [list, folders, { tariff }] = await Promise.all([get('/activities'), get('/folders'), get('/account')]);
  const card = (a) => ({
    href: `/activities/${a.id}/preview`, note: [(a.used > 0 || a.levels.length > 0) && h('p', { class: 'small soft' }, [a.used > 0 && $`Задано: ${a.used}`, a.levels.length > 0 && $`Рівнів: ${a.levels.length + 1}`].filter(Boolean).join('. ')), publishTag(a)],
    actions: [btn($('Задати класу'), () => assignDialog(a), 'main'), more($`Інші дії: ${a.title}`, a.live && btn($('Гра з класом'), () => { liveDialog(a); }, 'quiet'), canTeams(a.type) && link($('Командна гра на дошці'), `/activities/${a.id}/teams`, 'btn quiet'), btn($('Посилання й QR-код'), () => shareDialog(a), 'quiet'), link($('Хто пройшов'), `/activities/${a.id}/runs`, 'btn quiet'), link($('Друкувати'), `/activities/${a.id}/print`, 'btn quiet'), link($('Переглянути'), `/activities/${a.id}/preview`, 'btn quiet'), link($('Редагувати'), `/activities/${a.id}/edit`, 'btn quiet'),
      btn($('Перемістити в папку'), () => moveDialog(a, folders), 'quiet'), btn(a.published ? $('Прибрати зі спільної') : $('Поділитися з учителями'), () => publishDialog(a), 'quiet'),
      btn($('Інший вид вправи'), () => remakeDialog(a), 'quiet'),
      btn($('Копіювати'), async () => { await post(`/activities/${a.id}/copy`); toast($('Копію створено')); refresh(); }, 'quiet'),
      btn($('Видалити'), () => ask($('Видалити вправу?'), $`«${a.title}» 30 днів чекатиме в кошику. Уже задані завдання та їхні результати залишаться.`, $('Видалити'), () => toBin(`/activities/${a.id}`, $('Вправу видалено'), refresh)), 'quiet danger'))],
  });
  return h('div', { class: 'page wide' }, head($('Мої вправи'), tariff.limited ? $`Безкоштовний тариф: ${tariff.used.activities} з ${tariff.free.activities} власних вправ` : null, canExam(list) && btn($('Скласти контрольну'), () => examDialog(list)), list.length > 0 && link($('Створити вправу'), '/activities/new', 'btn main')),
    list.length ? withFolders(list, folders, card)
      : vacant('autumn', '📚', $('Тут будуть ваші вправи'), $('Візьміть готову або створіть свою: вручну чи за допомогою ШІ.'), h('div', { class: 'row' }, link($('Обрати готову'), '/library', 'btn main big'), link($('Створити вправу'), '/activities/new', 'btn big'))), binLine());
}
export async function preview(id) {
  // Вправу показано в іншому виді: пропонуємо зберегти її такою. Сама вона поки не змінилася.
  const saver = (box, kind, v) => {
    box.hidden = !kind; if (!kind) return;
    const name = typeName(kind), save = async (replace) => { const r = await post(`/activities/${id}/recast`, { to: kind, replace, title: `${v.title.slice(0, 90)} (${name.toLowerCase()})` }); toast(replace ? $('Вид вправи змінено') : $('Нову вправу збережено')); if (replace) refresh(); else go(`/activities/${r.id}/preview`); };
    box.replaceChildren(h('p', null, $`Так це завдання виглядає у виді «${name}». Ваша вправа поки не змінилася.`), btn($('Зберегти як нову'), () => save(false), 'main'), btn($('Замінити вправу'), () => ask($('Замінити вид вправи?'), $`«${v.title}» стане вправою виду «${name}». Уже задані завдання не зміняться, а рівні складності, якщо вони були, зникнуть.`, $('Замінити'), () => save(true))));
  };
  const [{ title, stage, switcher, keep }, { live, type }] = await Promise.all([practice(`/activities/${id}`, { saver }), get(`/activities/${id}/runs`)]);
  // На вузькому екрані все, крім головної кнопки, ховається в меню «Ще»: вправі потрібне місце.
  const edit = (c) => link($('Редагувати'), `/activities/${id}/edit`, `btn ${c}`), share = (c) => btn($('Посилання'), () => shareDialog({ id, title }), c), play = (c) => live && btn($('Гра з класом'), () => { liveDialog({ id: Number(id), title }); }, c);
  return h('div', { class: 'page slim mine' }, link($('До вправ'), '/activities', 'back'),
    head(title, null, edit('quiet lg'), more($('Інші дії з вправою'), edit('quiet sm'), share('quiet sm'), play('quiet sm'), link($('Друкувати'), `/activities/${id}/print`, 'btn quiet'), btn($('Інший вид'), () => remakeDialog({ id }), 'quiet'), canTeams(type) && link($('Командна гра'), `/activities/${id}/teams`, 'btn quiet')), share('lg'), play('lg'), btn($('Задати класу'), () => assignDialog({ id: Number(id), title }), 'main')), switcher, keep, stage);
}

// ── Редактор ──
const blank = {
  quiz: () => ({ q: '', options: ['', '', '', ''], correct: 0 }), statement: () => ({ q: '', answer: true }), pair: () => ({ a: '', b: '' }), group: () => ({ name: '', words: [] }),
  sum: () => ({ pic: '🍎', a: 2, b: 1, op: '+' }), order: () => ({ q: '', seq: [null, null, null] }), maze: () => ({ hero: '🐝', goal: '🌻', size: 5 }), puzzle: () => ({ pic: '🐱', bg: 'meadow', size: 4 }), dot: () => ({ pic: '🐟', n: 10, by: 'one' }), scene: () => ({ bg: 'farm', n: 4 }), peek: () => ({ pics: [null, null, null, null], out: 0 }), basket: () => ({ name: '', pics: [] }), link: () => ({ a: null, b: null }),
  mark: (x, y) => ({ x, y, name: '' }), rank: () => ({ q: '', seq: ['', '', '', ''] }), multi: () => ({ q: '', options: ['', '', '', ''], right: [] }), phrase: () => ({ q: '', text: '', also: '' }),
  count: () => ({ pic: '🍎', n: 3 }), compare: () => ({ pic: '🍎', a: 2, b: 4 }), card: () => ({ q: '', options: [null, null, null], correct: 0 }), row: () => ({ seq: [null, null, null, null], next: null }),
};
const PAINT_EX = [['5', '2 + 3', '4 + 1'], ['6', '3 + 3', '5 + 1'], ['7', '3 + 4', '6 + 1'], ['8', '4 + 4', '6 + 2'], ['9', '5 + 4', '8 + 1'], ['10', '5 + 5', '7 + 3'], ['11', '6 + 5', '9 + 2'], ['12', '6 + 6', '8 + 4']];
/** Вибір картинки: з набору або власної. */
/** only — перелік картинок, якщо підходять не всі; власні фото тоді теж не пропонуємо. */
function pickPicture(onpick, store, only) {
  let kind = 'pic';
  const KINDS = { pic: $('Картинки'), abc: $('Літери'), num: $('Цифри'), own: $('Свій текст') }, tabs = h('div', { class: 'seg', role: 'group', 'aria-label': $('Що поставити') });
  const words = h('input', { maxlength: TEXT_MAX, placeholder: $('Наприклад: кіт'), 'aria-label': $('Свій текст'), oninput: () => draw(), onkeydown: (e) => { if (e.key === 'Enter' && textPic(words.value)) { e.preventDefault(); onpick(textPic(words.value)); d.close(); } } });
  const mine = h('div', { class: 'picker mine' }), grid = h('div', { class: 'picker' }), search = h('input', { type: 'search', placeholder: only ? $('Знайти: кіт, яблуко…') : $('Знайти: кіт, яблуко, А, 5…'), 'aria-label': $('Пошук картинки'), oninput: () => draw() });
  const one = (p, n) => h('button', { type: 'button', title: n, onclick: () => { onpick(p); d.close(); } }, picture(p));
  const draw = () => {
    const q = plain(search.value).trim(), fits = (n) => plain(n).includes(q), found = (only ?? Object.keys(PICS)).filter((p) => fits(PICS[p]) || fits(PICS_EN[p] ?? '')).map((p) => [p, nameOf(p)]);
    const own = only ? [] : store.files.filter((f) => f.kind === 'pic' && fits(f.name));
    tabs.replaceChildren(...Object.entries(KINDS).map(([k, n]) => h('button', { type: 'button', 'aria-pressed': String(kind === k), onclick: () => { kind = k; draw(); (k === 'own' ? words : tabs.children[Object.keys(KINDS).indexOf(k)]).focus(); } }, n)));
    search.hidden = kind !== 'pic'; words.parentElement.hidden = kind !== 'own'; adder.hidden = !!only || kind !== 'pic'; mine.hidden = !own.length || kind !== 'pic';
    const sign = (t) => one(textPic(t), t);
    if (kind === 'num') { grid.replaceChildren(...Array.from({ length: 21 }, (_, i) => sign(String(i))), ...['+', '−', '=', '>', '<', '?'].map(sign)); return; }
    if (kind === 'abc') { const abc = (all) => [...all].flatMap((x) => (x === 'Ь' ? ['ь'] : [x, x.toLowerCase()])).map(sign); grid.replaceChildren(...abc('АБВГҐДЕЄЖЗИІЇЙКЛМНОПРСТУФХЦЧШЩЬЮЯ'), h('hr'), ...abc('ABCDEFGHIJKLMNOPQRSTUVWXYZ')); return; }
    if (kind === 'own') { const t = textPic(words.value); grid.replaceChildren(t ? h('div', { class: 'own-word' }, picture(t), btn($('Поставити'), () => { onpick(t); d.close(); }, 'main')) : h('p', { class: 'soft small' }, $`Впишіть слово, літеру або число, до ${TEXT_MAX} символів. Воно стане карткою замість картинки.`)); return; }
    mine.replaceChildren(...own.map((f) => h('div', { class: 'mypic' }, one(`my:${f.id}`, f.name), h('button', { type: 'button', class: 'cross', 'aria-label': $`Видалити: ${f.name}`, onclick: () => ask($('Видалити файл?'), f.name, $('Видалити'), async () => {
      await api('DELETE', `/files/${f.id}`); store.files = store.files.filter((x) => x !== f); draw();
    }) }, '×'))));
    // Одна літера чи цифра в пошуку — це сама літера чи цифра, а вже потім картинки.
    const typed = only || !q ? [] : [...new Set([...q].length === 1 ? [q.toUpperCase(), q] : /^\d+$/.test(q) || !found.length ? [search.value.trim()] : [])].map(sign);
    grid.replaceChildren(...typed, ...(found.length ? found.map(([p, n]) => one(p, n)) : own.length || typed.length ? [] : [h('p', { class: 'soft' }, $('Такої картинки немає'))]));
  };
  const status = h('span', { class: 'small', role: 'status' }), input = h('input', { type: 'file', class: 'sr', accept: 'image/jpeg,image/png,image/webp', onchange: async () => {
    if (!input.files[0]) return;
    status.className = 'small'; status.textContent = $('Завантажую…');
    try {
      const f = await upload('pic', input.files[0], store.limits.pic, (p) => { status.textContent = $`Завантажую… ${p}%`; });
      store.files.unshift(f); learnNames({ [`my:${f.id}`]: f.name }); onpick(`my:${f.id}`); d.close();
    } catch (e) { status.className = 'small err'; status.textContent = e.message; input.value = ''; }
  } });
  const adder = h('div', { class: 'row adder' }, h('label', { class: 'btn main' }, input, $('Завантажити фото')), h('span', { class: 'small soft' }, $('Назва файлу стане підписом для озвучення')), status), own = h('div', null, words);
  draw();
  const d = modal(only ? $('Оберіть картинку') : $('Картинка або текст'), h('div', { class: 'stack' }, !only && tabs, adder, search, own, h('div', { class: 'pickscroll' }, mine, grid)), { ok: $('Закрити'), cls: 'quiet', cancel: null });
  d.classList.add('picks');
}
export async function editor(id, user, query) {
  const [{ enabled: aiOn }, samples, store] = await Promise.all([get('/ai'), get('/library'), get('/files')]);
  const a = id ? await get(`/activities/${id}`) : { title: '', subject: '', type: Object.hasOwn({ ...TYPES, ...KID_TYPES }, query?.get('t') ?? '') ? query.get('t') : 'quiz', content: {}, lang: lang() };
  // Мова вправи: нею звучать завдання й похвала, нею ж підписано картинки та кнопки «Правда» й «Неправда».
  let speech = a.lang; picsSpeak(speech);
  const tongue = h('select', { onchange: () => { speech = tongue.value; picsSpeak(speech); dirty = true; draw(); show(); } }, Object.entries(LANGS).map(([k, n]) => h('option', { value: k, selected: k === speech }, n)));
  // Пари спільні для трьох шаблонів, тож при зміні шаблону введене не губиться.
  const fresh = (from) => lift({ questions: [blank.quiz()], statements: [blank.statement()], pairs: [blank.pair(), blank.pair(), blank.pair()], groups: [blank.group(), blank.group()], mix: false, ranks: [blank.rank()], choices: [blank.multi()], text: '', find: [], marks: [], pic: null,
    counts: [blank.count()], compares: [blank.compare()], cards: [blank.card()], rows: [blank.row()], shadows: [], words: [],
    glyphs: [], sums: [blank.sum()], orders: [blank.order()], mazes: [blank.maze()], puzzles: [blank.puzzle()], dots: [blank.dot()], scenes: [blank.scene()], peeks: [blank.peek()], memory: [], baskets: [blank.basket(), blank.basket()], links: [blank.link(), blank.link(), blank.link()], q: '', ...from, phrases: from.phrases?.map((x) => ({ q: '', ...x, also: rowsOf(x.also) })) ?? [blank.phrase()] });
  /** Запитання, що складається лише з фото, у редакторі лежить як картинка з порожнім текстом. */
  const lift = (v) => { for (const k of ['questions', 'choices', 'statements', 'ranks', 'phrases']) for (const x of v[k]) if (!x.pic && (isLone(x.q) || hasOwn(x.q))) { const { text, pic } = splitPic(x.q); x.q = text; x.pic = pic; } return v; };
  // Рівні складності: у кожного свій вміст, решта вправи спільна.
  const levels = { base: fresh(a.content), ...Object.fromEntries(Object.entries(a.variants ?? {}).map(([l, v]) => [l, fresh(v)])) };
  let at = 'base', c = levels.base;
  /** Рівні, які сайт склав сам і вчитель не правив: вони щоразу складаються наново з основного. */
  const made = {}, told = {};
  // Записи вчителя спільні для всіх рівнів: їх упізнають за текстом фрази.
  const voices = Object.assign({}, a.content.voices, ...Object.values(a.variants ?? {}).map((v) => v.voices)), rec = recorder(voices, () => { dirty = true; drawLook(); show(); });
  learnNames(a.content.names); for (const v of Object.values(a.variants ?? {})) learnNames(v.names); learnNames(Object.fromEntries(store.files.map((f) => [`my:${f.id}`, f.name])));
  /** Рядок «Першої літери»: картинка, слово й, за бажання, свої відповіді. */
  function wordRow(x) { return typeof x === 'string' ? { pic: x, word: '', ask: '', right: '', wrong: '' } : { pic: x?.pic ?? null, word: x?.word ?? '', ask: x?.ask ?? '', right: x?.right ?? '', wrong: Array.isArray(x?.wrong) ? x.wrong.join(', ') : x?.wrong ?? '' }; }
  let look = a.look ?? cleanLook(null, isKid(a.type)), styled = !!id;
  let type = a.type, dirty = false;
  const title = h('input', { value: a.title, maxlength: 120 }), subject = h('input', { value: a.subject, maxlength: 60, list: 'subjects' });
  const draft = draftOf(user.id, id), kept = h('span', { class: 'small soft kept', role: 'status' });
  const err = h('span', { class: 'err', role: 'alert' });
  const area = h('section', { class: 'sheet' });
  const bind = (obj, k, props = {}) => h(props.area ? 'textarea' : 'input', { value: obj[k], ...props, area: null, oninput: (e) => { obj[k] = e.target.value; } });
  /** Вище, нижче, прибрати. Після перестановки фокус лишається на кнопці того самого рядка. */
  const del = (arr, i, min, label) => {
    const nth = arr.length > 1 && (area.moves = (area.moves ?? 0) + 1), swap = (d) => () => { const from = tops(); [arr[i], arr[i + d]] = [arr[i + d], arr[i]]; dirty = true; draw(); slide(from, nth, d); };
    const b = (name, icon, fn, off, cls = '') => h('button', { type: 'button', class: `mini ${cls}`, title: name, 'aria-label': `${name}: ${label}`, disabled: off, onclick: fn }, s('svg', { viewBox: '0 0 20 20', 'aria-hidden': 'true' }, s('path', { d: icon })));
    return h('span', { class: 'minis' }, arr.length > 1 && [b($('Вище'), 'M10 16V4M5 9l5-5 5 5', swap(-1), i === 0, 'up'), b($('Нижче'), 'M10 4v12M5 11l5 5 5-5', swap(1), i === arr.length - 1, 'down')],
      b($('Прибрати'), 'M5 5l10 10M15 5L5 15', () => { arr.splice(i, 1); dirty = true; draw(); }, arr.length <= min, 'off'));
  };
  const lines = () => [...area.querySelectorAll('.minis')].map((m) => m.closest('.eq, .epair, .kline, .stack > *') ?? m), tops = () => lines().map((l) => l.getBoundingClientRect().top);
  function slide(from, nth, d) {
    const all = lines(), k = nth - 1 + d;
    if (!matchMedia('(prefers-reduced-motion:reduce)').matches) for (const [now, was] of [[k, nth - 1], [nth - 1, k]]) if (all[now]) { const y = from[was] - all[now].getBoundingClientRect().top; if (y) all[now].animate([{ transform: `translateY(${y}px)` }, { transform: 'none' }], { duration: 220, easing: 'cubic-bezier(.3,1,.4,1)' }); }
    const row = area.querySelectorAll('.minis')[k], b = row?.querySelector(d < 0 ? '.up' : '.down'); (b?.disabled ? row.querySelector(d < 0 ? '.down' : '.up') : b)?.focus({ preventScroll: true }); row?.scrollIntoView({ block: 'nearest' });
  }
  const choose = (fn) => pickPicture(fn, store);
  const CAMERA = 'M4 8h3l1.600-2.500h6.800L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1zM12 16.500a3.300 3.300 0 1 0 0-6.600 3.300 3.300 0 0 0 0 6.600z';
  /** Фото просто з буфера обміну або перетягнуте на поле. */
  const takePhoto = async (file, put) => {
    toast($('Завантажую фото…'));
    try { const f = await upload('pic', file, store.limits.pic, () => {}); store.files.unshift(f); learnNames({ [`my:${f.id}`]: f.name }); put(`my:${f.id}`); toast($('Фото додано')); } catch (e) { toast(e.message); }
  };
  const photoIn = (data) => [...(data?.files ?? [])].find((f) => f.type.startsWith('image/'));
  /**
   * Поле, де може бути текст, фото або те й інше. Разом вони лежать одним рядком: «підпис my:номер».
   * side — окреме поле для картинки (так у запитань), off — нове фото сюди не поставити, бо відповідь пишуть по літерах.
   */
  const photoField = (obj, k, props = {}, { side = null, off = false } = {}) => {
    const now = side ? { text: obj[k] ?? '', pic: obj[side] ?? null } : splitPic(obj[k]); let { text, pic } = now;
    const write = () => { if (!side) obj[k] = joinPic(text, pic); else { obj[k] = text; if (pic) obj[side] = pic; else delete obj[side]; } };
    const put = (p) => { if (isText(p)) text = [text.trim(), textOf(p)].filter(Boolean).join(' '); else pic = p; write(); dirty = true; draw(); };
    const { oninput, onpaste, ...rest } = props, name = props['aria-label'] ?? $('Поле');
    const input = h('input', { ...rest, value: text, placeholder: pic ? $('Підпис, якщо потрібен') : props.placeholder, oninput: (e) => { text = e.target.value; write(); oninput?.(e); }, onpaste: (e) => { const f = !off && photoIn(e.clipboardData); if (f) { e.preventDefault(); takePhoto(f, put); } else onpaste?.(e); } });
    return h('div', { class: `pf ${pic ? 'has' : ''}`, ...(!off && { ondragover: (e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); e.currentTarget.classList.add('over'); } }, ondragleave: (e) => e.currentTarget.classList.remove('over'), ondrop: (e) => { const f = photoIn(e.dataTransfer); if (f) { e.preventDefault(); takePhoto(f, put); } } }) },
      pic && h('span', { class: 'pf-pic' }, h('button', { type: 'button', class: 'pf-th', title: $('Замінити картинку'), 'aria-label': $`${name}: замінити картинку (${nameOf(pic)})`, onclick: () => choose(put) }, picture(pic, '', '')), h('button', { type: 'button', class: 'cross', title: $('Прибрати картинку'), 'aria-label': $`${name}: прибрати картинку`, onclick: () => { pic = null; write(); dirty = true; draw(); } }, '×')),
      input, !off && !pic && h('button', { type: 'button', class: 'pf-add', title: $('Фото або картинка замість тексту'), 'aria-label': $`${name}: поставити фото або картинку`, onclick: () => choose(put) }, s('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, s('path', { d: CAMERA }))));
  };
  const boxed = (label, el) => h('div', { class: 'f' }, h('span', null, label), el);
  const photoTip = () => h('p', { class: 'small soft pf-tip' }, s('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, s('path', { d: CAMERA })), matchMedia('(hover:none)').matches ? $('Замість тексту можна поставити фото: натисніть на камеру біля поля.') : $('Замість тексту можна поставити фото: натисніть на камеру біля поля, перетягніть файл або вставте знімок екрана (Ctrl+V).'));
  /** Перелік слів або завдань: по одному в рядку, нове поле з’являється саме. Вставлений список розкладається на рядки. */
  const wordRows = (arr, { max, len = 80, label, hints = [], changed = () => {} }) => {
    const box = h('div', { class: 'wrows' });
    const spare = () => { if (!arr.length || (arr.at(-1).trim() && arr.length < max)) arr.push(''); };
    const at = (i) => box.children[i]?.querySelector('input');
    const row = (i) => h('div', { class: 'wrow1' }, h('i', { class: 'num' }, String(i + 1)), photoField(arr, i, { placeholder: hints[i] ?? '', 'aria-label': `${label} ${i + 1}`, maxlength: len,
      oninput: () => { if (i === arr.length - 1 && arr[i].trim() && arr.length < max) { arr.push(''); box.append(row(i + 1)); } changed(); },
      onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); at(i + 1)?.focus(); } else if (e.key === 'Backspace' && !e.target.value && !splitPic(arr[i]).pic && i) { e.preventDefault(); drop(i); at(i - 1)?.focus(); } },
      onpaste: (e) => { const t = e.clipboardData.getData('text'), all = t.split(/\r?\n/).map((x) => x.trim()).filter(Boolean); if (all.length < 2) return; e.preventDefault(); arr.splice(i, arr[i].trim() ? 0 : 1, ...all); arr.length = Math.min(arr.length, max); dirty = true; fill(); changed(); later(); at(Math.min(arr.length, i + all.length + 1) - 1)?.focus(); } }),
      h('button', { type: 'button', class: 'mini off', title: $('Прибрати'), 'aria-label': $`Прибрати: ${label} ${i + 1}`, onclick: () => { drop(i); changed(); later(); } }, s('svg', { viewBox: '0 0 20 20', 'aria-hidden': 'true' }, s('path', { d: 'M5 5l10 10M15 5L5 15' }))));
    const drop = (i) => { arr.splice(i, 1); dirty = true; fill(); };
    const fill = () => { spare(); box.replaceChildren(...arr.map((_, i) => row(i))); };
    fill(); return box;
  };
  /** Підказка й пояснення до запитання: необов’язкові, тому сховані. */
  const extras = (x, label) => {
    const n = [x.hint?.trim(), x.why?.trim()].filter(Boolean).length;
    return h('details', { class: 'extras', open: x.opened, ontoggle: (e) => { x.opened = e.target.open; } }, h('summary', null, $`Підказка й пояснення${n ? $` (додано ${n})` : ''}`), h('div', { class: 'stack extra-row1' },
      photoField(x, 'hint', { maxlength: 300, placeholder: $('Підказка: її видно, коли учень попросить'), 'aria-label': $`${label}, підказка` }),
      photoField(x, 'why', { maxlength: 600, placeholder: $('Пояснення: з’явиться після відповіді'), 'aria-label': $`${label}, пояснення` })));
  };
  /** Варіант відповіді: текст, фото або картинка. */
  const optionInput = (x, k, i) => photoField(x.options, k, { placeholder: $`Варіант ${k + 1}`, 'aria-label': $`Запитання ${i + 1}, варіант ${k + 1}`, maxlength: 200 });
  /** Запитання: картинка лежить окремо від тексту. */
  const askInput = (x, props) => photoField(x, 'q', { 'data-first': true, maxlength: 300, ...props }, { side: 'pic' });
  /** Набір різних картинок із кнопкою додавання. */
  const picSet = (arr, fits) => h('div', { class: 'kline' }, arr.map((p, i) => h('button', { type: 'button', class: 'pslot', title: $`${nameOf(p)}: прибрати`, 'aria-label': $`Прибрати: ${nameOf(p)}`, onclick: () => { arr.splice(i, 1); dirty = true; draw(); } }, picture(p))),
    btn($('Додати картинку'), () => choose(async (p) => { if (arr.includes(p)) { toast($('Ця картинка вже є')); return; } if (fits && !(await fits(p))) return; arr.push(p); dirty = true; draw(); })));
  const add = (label, arr, make) => btn(label, () => { arr.push(make()); dirty = true; draw(); const f = area.querySelectorAll('[data-first]'); f[f.length - 1]?.focus(); });

  const slotPic = (obj, k) => h('button', { type: 'button', class: 'pslot', 'aria-label': obj[k] ? $`Картинка: ${nameOf(obj[k])}. Змінити` : $('Обрати картинку'), onclick: () => choose((p) => { obj[k] = p; dirty = true; draw(); }) }, obj[k] ? picture(obj[k]) : '+');
  const number = (obj, k, label) => h('input', { type: 'number', min: 1, max: 10, class: 'n', value: obj[k], 'aria-label': label, inputmode: 'numeric', oninput: (e) => { obj[k] = Number(e.target.value); } });

  /** Види, де фото може стояти замість тексту. */
  const PHOTOS = ['quiz', 'wheel', 'multi', 'truefalse', 'groups', 'paint', 'rank', 'phrase', 'labels', 'match', 'twins', 'flash', 'anagram', 'typing', 'guess', 'crossword', 'pics', 'order', 'sort', 'links'];
  function draw() {
    let kids; area.moves = 0;
    if (type === 'quiz' || type === 'wheel') {
      kids = [h('h2', null, $('Запитання')), h('p', { class: 'soft small' }, $('Позначте кружечком правильний варіант. Порожні варіанти не враховуються, порядок для учня перемішується.')), h('div', { class: 'stack' }, c.questions.map((x, i) => h('div', { class: 'eq' },
        h('div', { class: 'row', style: 'flex-wrap:nowrap' }, askInput(x, { placeholder: $`Запитання ${i + 1}`, 'aria-label': $`Запитання ${i + 1}` }), del(c.questions, i, 1, $`запитання ${i + 1}`)),
        x.options.map((_, k) => h('div', { class: 'o' }, h('input', { type: 'radio', name: `q${i}`, checked: x.correct === k, 'aria-label': $`Варіант ${k + 1} правильний`, onchange: () => { x.correct = k; } }),
          optionInput(x, k, i))),
        x.options.length < 6 && btn($('Додати варіант'), () => { x.options.push(''); draw(); }, 'quiet'), extras(x, $`Запитання ${i + 1}`))), h('div', null, add($('Додати запитання'), c.questions, blank.quiz)))];
    } else if (type === 'multi') {
      kids = [h('h2', null, $('Запитання')), h('p', { class: 'soft small' }, $('Позначте галочками всі правильні варіанти. Відповідь зарахується, коли учень знайде їх усі й не позначить зайвого.')), h('div', { class: 'stack' }, c.choices.map((x, i) => h('div', { class: 'eq' },
        h('div', { class: 'row', style: 'flex-wrap:nowrap' }, askInput(x, { placeholder: $('Наприклад: Які з цих річок течуть Україною?'), 'aria-label': $`Запитання ${i + 1}` }), del(c.choices, i, 1, $`запитання ${i + 1}`)),
        x.options.map((_, k) => h('div', { class: 'o' }, h('input', { type: 'checkbox', checked: x.right.includes(k), 'aria-label': $`Варіант ${k + 1} правильний`, onchange: (e) => { x.right = e.target.checked ? [...x.right, k] : x.right.filter((n) => n !== k); dirty = true; } }),
          optionInput(x, k, i))),
        x.options.length < 8 && btn($('Додати варіант'), () => { x.options.push(''); draw(); }, 'quiet'), extras(x, $`Запитання ${i + 1}`))), h('div', null, add($('Додати запитання'), c.choices, blank.multi)))];
    } else if (type === 'truefalse') {
      kids = [h('h2', null, $('Твердження')), h('div', { class: 'stack' }, c.statements.map((x, i) => h('div', { class: 'epair' }, askInput(x, { placeholder: $`Твердження ${i + 1}`, 'aria-label': $`Твердження ${i + 1}` }),
        h('select', { 'aria-label': $`Твердження ${i + 1}: відповідь`, onchange: (e) => { x.answer = e.target.value === '1'; } }, h('option', { value: '1', selected: x.answer }, $('Правда')), h('option', { value: '0', selected: !x.answer }, $('Неправда'))),
        del(c.statements, i, 1, $`твердження ${i + 1}`), extras(x, $`Твердження ${i + 1}`))), h('div', null, add($('Додати твердження'), c.statements, blank.statement)))];
    } else if (type === 'groups') {
      kids = [h('h2', null, $('Групи')), h('div', { class: 'two' }, c.groups.map((g, i) => h('div', { class: 'stack' }, boxed($`Назва групи ${i + 1}`, photoField(g, 'name', { 'data-first': true, 'aria-label': $`Назва групи ${i + 1}`, maxlength: 60 })),
        boxed($('Слова'), wordRows(g.words, { max: 20, label: $`Група ${i + 1}, слово` })), h('div', null, del(c.groups, i, 2, $`групу ${i + 1}`))))),
      c.groups.length < 6 && add($('Додати групу'), c.groups, blank.group)];
    } else if (type === 'paint') {
      const n = () => c.groups.reduce((q, g) => q + g.words.filter((w) => w.trim()).length, 0), all = h('p', { class: 'small soft', role: 'status' }), count = () => { all.textContent = $`Завдань: ${n()} із 24`; }, LOTS = 8;
      const tones = shares(artFor(c.art), c.groups.map((g) => Math.max(1, g.words.filter((w) => w.trim()).length))).paints, tone = (i) => PAINTS[tones[i]];
      kids = [h('h2', null, $('Малюнок')), h('div', { class: 'artpick', role: 'group', 'aria-label': $('Малюнок') }, Object.entries(ARTS).map(([k, x]) => h('button', { type: 'button', 'aria-pressed': String(artFor(c.art) === k), onclick: () => { c.art = k; dirty = true; draw(); } }, h('img', { src: `/game/art-${k}.webp`, alt: '', loading: 'lazy', width: 320, height: 240 }), x.name))),
        h('h2', null, $('Завдання та відповіді')), h('p', { class: 'soft small' }, c.mix ? $('Завдання йдуть упереміш, тож порядок не підказує, яка відповідь правильна.') : $('Завдання йдуть у тому самому порядку, що й відповіді. На екрані номерів немає: потрібна частина малюнка підсвічується. Номери є лише на папері.')),
        h('div', { class: 'two paint-rows' }, c.groups.map((g, i) => h('div', { class: 'stack' }, h('h3', { style: `--tone:${tone(i)[1]}` }, h('i', null, c.mix ? '' : String(i + 1)), $`Пункт ${i + 1}`, h('small', null, $`фарба ${tone(i)[0]}`)),
          boxed($`Завдання ${i + 1}`, wordRows(g.words, { max: 20, label: $`Пункт ${i + 1}, завдання`, hints: PAINT_EX[i].slice(1), changed: count })),
          boxed($`Відповідь ${i + 1}`, photoField(g, 'name', { 'data-first': true, 'aria-label': $`Відповідь ${i + 1}`, maxlength: 60, placeholder: PAINT_EX[i][0] })), h('div', null, del(c.groups, i, 2, $`пункт ${i + 1}`))))),
        c.groups.length < LOTS && add($('Додати пункт'), c.groups, blank.group), all,
        h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: c.mix, onchange: (e) => { c.mix = e.target.checked; dirty = true; draw(); } }), $('Перемішати завдання, щоб порядок не підказував відповідь'))]; count();
    } else if (type === 'rank') {
      kids = [h('h2', null, $('Що розставити')), h('p', { class: 'soft small' }, $('Впишіть рядки в правильному порядку, від першого до останнього. Учень побачить їх перемішаними.')), h('div', { class: 'stack' }, c.ranks.map((x, i) => h('div', { class: 'eq' },
        h('div', { class: 'row', style: 'flex-wrap:nowrap' }, askInput(x, { placeholder: $('Наприклад: Розставте події від найдавнішої'), 'aria-label': $`Завдання ${i + 1}` }), del(c.ranks, i, 1, $`завдання ${i + 1}`)),
        x.seq.map((_, k) => h('div', { class: 'o' }, h('b', { class: 'num' }, `${k + 1}.`), photoField(x.seq, k, { placeholder: k ? $('Далі') : $('Перше'), 'aria-label': $`Завдання ${i + 1}, рядок ${k + 1}`, maxlength: 120 }), x.seq.length > 3 && btn('−', () => { x.seq.splice(k, 1); dirty = true; draw(); }, 'quiet', { 'aria-label': $`Прибрати рядок ${k + 1}` }))),
        x.seq.length < 8 && btn($('Додати рядок'), () => { x.seq.push(''); draw(); }, 'quiet'), extras(x, $`Завдання ${i + 1}`))), h('div', null, add($('Додати завдання'), c.ranks, blank.rank)))];
    } else if (type === 'phrase') {
      kids = [h('h2', null, $('Речення')), h('p', { class: 'soft small' }, $('Від 3 до 16 слів. Крапку, знак питання чи оклику наприкінці сайт поставить сам, щоб не видати останнє слово.')), h('div', { class: 'stack' }, c.phrases.map((x, i) => h('div', { class: 'eq' },
        h('div', { class: 'row', style: 'flex-wrap:nowrap' }, bind(x, 'text', { placeholder: $('Речення в правильному порядку'), 'aria-label': $`Речення ${i + 1}`, 'data-first': true, maxlength: 200 }), del(c.phrases, i, 1, $`речення ${i + 1}`)),
        h('div', { class: 'two-in' }, boxed($('Переклад або завдання'), photoField(x, 'q', { placeholder: $('Необов’язково'), 'aria-label': $`Речення ${i + 1}, завдання`, maxlength: 200 }, { side: 'pic' })), field($('Інший правильний порядок'), bind(x, 'also', { area: true, rows: 1, placeholder: $('Необов’язково, кожен з нового рядка') }))),
        extras(x, $`Речення ${i + 1}`))), h('div', null, add($('Додати речення'), c.phrases, blank.phrase)))];
    } else if (type === 'wordsearch') {
      kids = [h('h2', null, $('Слова')), h('p', { class: 'soft small' }, $('Від 2 до 14 слів, у кожному від 3 до 12 літер. Сітка складається сама. Якщо додати до слова фото, учень побачить у списку фото замість слова.')), wordRows(c.find, { max: 14, len: 40, label: $('Слово'), hints: $('Київ\nЛьвів\nОдеса').split('\n') })];
    } else if (type === 'labels') {
      const inside = (v) => Math.min(100, Math.max(0, v));
      // Позначку, поставлену не туди, можна перетягнути пальцем або мишею.
      const slide = (e, m) => {
        if (e.button) return;
        const b = e.currentTarget, box = pins.getBoundingClientRect(), id = e.pointerId, dx = e.clientX - (m.x / 100) * box.width, dy = e.clientY - (m.y / 100) * box.height; let moved = false;
        b.setPointerCapture(id);
        const go = (v) => {
          if (v.pointerId !== id || (!moved && Math.hypot(v.clientX - e.clientX, v.clientY - e.clientY) < 6)) return;
          moved = true; m.x = inside(((v.clientX - dx) / box.width) * 100); m.y = inside(((v.clientY - dy) / box.height) * 100); b.style.left = `${m.x}%`; b.style.top = `${m.y}%`;
        };
        const stop = (v) => {
          if (v.pointerId !== id) return;
          for (const t of ['pointermove', 'pointerup', 'pointercancel']) b.removeEventListener(t, t === 'pointermove' ? go : stop);
          if (!moved) return;
          dirty = true; later(); const hush = (k) => k.stopImmediatePropagation(); b.addEventListener('click', hush, true); setTimeout(() => b.removeEventListener('click', hush, true), 80);
        };
        b.addEventListener('pointermove', go); b.addEventListener('pointerup', stop); b.addEventListener('pointercancel', stop);
      };
      const pins = c.pic && h('div', { class: 'on-pic edit', onclick: (e) => {
        if (e.target.closest('button') || c.marks.length >= 12) return;
        const b = pins.getBoundingClientRect(); c.marks.push(blank.mark(((e.clientX - b.left) / b.width) * 100, ((e.clientY - b.top) / b.height) * 100)); dirty = true; draw(); [...area.querySelectorAll('[data-first]')].at(-1)?.focus();
      } }, pinned(c.pic), c.marks.map((m, i) => h('button', { type: 'button', class: 'pin', style: `left:${m.x}%;top:${m.y}%`, 'aria-label': $`Позначка ${i + 1}. Рухайте стрілками`, onpointerdown: (e) => slide(e, m), onclick: () => area.querySelectorAll('[data-first]')[i]?.focus(), onkeydown: (e) => {
        const d = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[e.key];
        if (d) { e.preventDefault(); m.x = Math.min(100, Math.max(0, m.x + d[0])); m.y = Math.min(100, Math.max(0, m.y + d[1])); e.target.style.left = `${m.x}%`; e.target.style.top = `${m.y}%`; dirty = true; later(); }
      } }, String(i + 1))));
      kids = [h('h2', null, $('Малюнок і підписи')), h('p', { class: 'soft small' }, c.pic ? $('Натисніть на малюнок там, де має бути підпис, і впишіть назву. Позначку можна перетягнути.') : $('Оберіть картинку з набору або завантажте свою: схему, карту, фото.')), h('div', { class: 'row' }, btn(c.pic ? $('Змінити картинку') : $('Обрати картинку'), () => choose((p) => { c.pic = p; dirty = true; draw(); }), c.pic ? '' : 'main'), c.pic && btn($('Позначка посередині'), () => { if (c.marks.length < 12) { c.marks.push(blank.mark(50, 50)); dirty = true; draw(); } }, 'quiet')), pins,
        h('div', { class: 'stack' }, c.marks.map((m, i) => h('div', { class: 'row', style: 'flex-wrap:nowrap' }, h('b', { class: 'num' }, `${i + 1}.`), photoField(m, 'name', { placeholder: $('Назва'), 'aria-label': $`Підпис ${i + 1}`, 'data-first': true, maxlength: 60 }), del(c.marks, i, 0, $`позначку ${i + 1}`))))];
    } else if (type === 'gaps') {
      // Фото в тексті видно як {фото 1}: сам номер файлу вчителеві ні до чого.
      const word = $('фото'), shots = [...new Set(c.text.match(/my:[a-f0-9]{32}/g) ?? [])], seen = (v) => v.replace(/my:[a-f0-9]{32}/g, (x) => `{${word} ${shots.indexOf(x) + 1}}`), kept = (v) => v.replace(/\{[^{}\d]*(\d+)\}/g, (x, n) => shots[n - 1] ?? x);
      const t = h('textarea', { value: seen(c.text), rows: 9, maxlength: 6000, 'aria-label': $('Текст із пропусками'), oninput: () => { c.text = kept(t.value); }, onpaste: (e) => { const f = photoIn(e.clipboardData); if (f) { e.preventDefault(); const at = t.selectionStart; takePhoto(f, (p) => insert(p, at)); } } });
      const insert = (p, at, gap) => { const v = isText(p) ? textOf(p) : p; if (!shots.includes(p) && !isText(p) && isOwn(p)) shots.push(p); const now = t.value, put = gap ? `[${v}]` : v; c.text = kept(now.slice(0, at)) + put + kept(now.slice(at)); dirty = true; draw(); };
      kids = [h('h2', null, $('Текст')), h('p', { class: 'soft small' }, $('Виділіть слово й натисніть «Зробити пропуском» або візьміть його у квадратні дужки: Столиця України [Київ].')), h('div', { class: 'stack' }, t, h('div', { class: 'row' }, btn($('Зробити пропуском'), () => {
        const word = t.value.slice(t.selectionStart, t.selectionEnd);
        if (!word.trim() || /[[\]]/.test(word)) { toast($('Виділіть слово в тексті')); return; }
        const core = word.trim();
        t.setRangeText(word.replace(core, () => `[${core}]`)); c.text = kept(t.value); dirty = true; t.focus(); later();
      }), btn($('Фото в текст'), () => { const at = t.selectionStart; choose((p) => insert(p, at)); }, 'quiet'), btn($('Фото як відповідь'), () => { const at = t.selectionStart; choose((p) => insert(p, at, true)); }, 'quiet')),
      shots.length > 0 && h('ul', { class: 'shots' }, shots.map((p, i) => h('li', null, picture(p, '', ''), h('span', null, `{${word} ${i + 1}}`)))))];
    } else if (type === 'count') {
      kids = [h('h2', null, $('Що порахувати')), h('div', { class: 'stack' }, c.counts.map((x, i) => h('div', { class: 'kline' }, slotPic(x, 'pic'), number(x, 'n', $`Завдання ${i + 1}, кількість`), del(c.counts, i, 1, $`завдання ${i + 1}`))), h('div', null, add($('Додати завдання'), c.counts, blank.count)))];
    } else if (type === 'compare') {
      kids = [h('h2', null, $('Що порівняти')), h('p', { class: 'soft small' }, $('Скільки предметів буде ліворуч і праворуч')), h('div', { class: 'stack' }, c.compares.map((x, i) => h('div', { class: 'kline' }, slotPic(x, 'pic'), number(x, 'a', $`Завдання ${i + 1}, ліворуч`), h('span', null, $('і')), number(x, 'b', $`Завдання ${i + 1}, праворуч`), del(c.compares, i, 1, $`завдання ${i + 1}`))), h('div', null, add($('Додати завдання'), c.compares, blank.compare)))];
    } else if (type === 'pics') {
      kids = [h('h2', null, $('Запитання')), h('p', { class: 'soft small' }, $('Дитина почує запитання й обере відповідь. На картці може бути картинка, літера, число або ваше слово. Позначте кружечком правильну.')), h('div', { class: 'stack' }, c.cards.map((x, i) => h('div', { class: 'eq' },
        h('div', { class: 'row', style: 'flex-wrap:nowrap' }, photoField(x, 'q', { placeholder: $('Наприклад: Хто живе в лісі?'), 'aria-label': $`Запитання ${i + 1}`, 'data-first': true, maxlength: 150 }), del(c.cards, i, 1, $`запитання ${i + 1}`)),
        h('div', { class: 'kline', style: 'margin-top:10px' }, x.options.map((_, k) => h('div', { class: 'kopt' }, slotPic(x.options, k), h('input', { type: 'radio', name: `k${i}`, checked: x.correct === k, 'aria-label': $`Картинка ${k + 1} правильна`, onchange: () => { x.correct = k; } }))),
          x.options.length < 6 && btn($('Ще варіант'), () => { x.options.push(null); draw(); }, 'quiet')))), h('div', null, add($('Додати запитання'), c.cards, blank.card)))];
    } else if (type === 'pattern') {
      kids = [h('h2', null, $('Ряди')), h('p', { class: 'soft small' }, $('Складіть ряд із закономірністю, а після знака «далі» поставте правильне продовження.')), h('div', { class: 'stack' }, c.rows.map((x, i) => h('div', { class: 'kline eq' }, x.seq.map((_, k) => slotPic(x.seq, k)),
        x.seq.length < 8 && btn('+', () => { x.seq.push(null); draw(); }, 'quiet', { 'aria-label': $('Подовжити ряд') }), x.seq.length > 3 && btn('−', () => { x.seq.pop(); draw(); }, 'quiet', { 'aria-label': $('Скоротити ряд') }), h('span', null, $('далі')), slotPic(x, 'next'), del(c.rows, i, 1, $`ряд ${i + 1}`))), h('div', null, add($('Додати ряд'), c.rows, blank.row)))];
    } else if (type === 'trace') {
      kids = [h('h2', null, $('Літери й цифри')), field($('Що обводити'), h('input', { value: c.glyphs.join(' '), maxlength: 60, placeholder: $('А О М 1 2 3'), oninput: (e) => { c.glyphs = [...e.target.value.toUpperCase().replace(/[\s,;]/g, '')]; } }), $('До 20 знаків, кожен стане окремим завданням'))];
    } else if (type === 'sums') {
      kids = [h('h2', null, $('Приклади')), h('p', { class: 'soft small' }, $('Усі числа в межах 10')), h('div', { class: 'stack' }, c.sums.map((x, i) => h('div', { class: 'kline' }, slotPic(x, 'pic'), number(x, 'a', $`Приклад ${i + 1}, перше число`),
        h('select', { class: 'n', 'aria-label': $`Приклад ${i + 1}, дія`, onchange: (e) => { x.op = e.target.value; } }, h('option', { value: '+', selected: x.op === '+' }, '+'), h('option', { value: '-', selected: x.op === '-' }, '−')), number(x, 'b', $`Приклад ${i + 1}, друге число`), del(c.sums, i, 1, $`приклад ${i + 1}`))), h('div', null, add($('Додати приклад'), c.sums, blank.sum)))];
    } else if (type === 'order') {
      kids = [h('h2', null, $('Послідовності')), h('p', { class: 'soft small' }, $('Поставте картинки у правильному порядку. Дитина побачить їх перемішаними.')), h('div', { class: 'stack' }, c.orders.map((x, i) => h('div', { class: 'eq' },
        h('div', { class: 'row', style: 'flex-wrap:nowrap' }, photoField(x, 'q', { placeholder: $('Наприклад: Як росте дерево?'), 'aria-label': $`Завдання ${i + 1}`, 'data-first': true, maxlength: 150 }), del(c.orders, i, 1, $`завдання ${i + 1}`)),
        h('div', { class: 'kline', style: 'margin-top:10px' }, x.seq.map((_, k) => slotPic(x.seq, k)), x.seq.length < 5 && btn('+', () => { x.seq.push(null); draw(); }, 'quiet', { 'aria-label': $('Додати крок') }), x.seq.length > 3 && btn('−', () => { x.seq.pop(); draw(); }, 'quiet', { 'aria-label': $('Прибрати крок') })))), h('div', null, add($('Додати завдання'), c.orders, blank.order)))];
    } else if (type === 'maze') {
      kids = [h('h2', null, $('Лабіринти')), h('p', { class: 'soft small' }, $('Хто йде, куди йде і наскільки складний шлях. Щоразу лабіринт новий.')), h('div', { class: 'stack' }, c.mazes.map((x, i) => h('div', { class: 'kline' }, slotPic(x, 'hero'), h('span', null, $('до')), slotPic(x, 'goal'),
        h('select', { style: 'width:auto', 'aria-label': $`Лабіринт ${i + 1}, складність`, onchange: (e) => { x.size = Number(e.target.value); } }, [[4, $('Легкий')], [5, $('Середній')], [7, $('Складний')], [9, $('Дуже складний')]].map(([v, l], k, all) => h('option', { value: v, selected: x.size <= v && !(all[k - 1]?.[0] >= x.size) }, l))), del(c.mazes, i, 1, $`лабіринт ${i + 1}`))), c.mazes.length < 10 && h('div', null, add($('Додати лабіринт'), c.mazes, blank.maze)))];
    } else if (type === 'puzzle') {
      const pick = (x, k, label, list) => h('select', { style: 'width:auto', 'aria-label': label, onchange: (e) => { x[k] = k === 'size' ? Number(e.target.value) : e.target.value; } }, list.map(([v, l]) => h('option', { value: v, selected: x[k] === v }, l)));
      kids = [h('h2', null, $('Пазли')), h('p', { class: 'soft small' }, $('Оберіть картинку або власне фото, тло й скільки буде частин.')), h('div', { class: 'stack' }, c.puzzles.map((x, i) => h('div', { class: 'kline' }, slotPic(x, 'pic'),
        pick(x, 'size', $`Пазл ${i + 1}, частин`, [4, 6, 9].map((n) => [n, pl(n, $('частина'), $('частини'), $('частин'))])), !isOwn(x.pic) && pick(x, 'bg', $`Пазл ${i + 1}, тло`, PUZZLE_BGS.map((b) => [b, BGS[b]])), del(c.puzzles, i, 1, $`пазл ${i + 1}`))), c.puzzles.length < 10 && h('div', null, add($('Додати пазл'), c.puzzles, blank.puzzle)))];
    } else if (type === 'peek') {
      kids = [h('h2', null, $('Набори картинок')), h('p', { class: 'soft small' }, $('Від трьох до шести картинок у наборі. Позначте ту, що зникне.')), h('div', { class: 'stack' }, c.peeks.map((x, i) => h('div', { class: 'kline eq' }, x.pics.map((p, k) => h('span', { class: 'pk-slot' }, slotPic(x.pics, k), h('label', null, h('input', { type: 'radio', name: `out${i}`, checked: x.out === k, 'aria-label': $`Набір ${i + 1}: зникне картинка ${k + 1}`, onchange: () => { x.out = k; dirty = true; } }), $('зникне')))),
        x.pics.length < 6 && btn('+', () => { x.pics.push(null); dirty = true; draw(); }, 'quiet', { 'aria-label': $('Додати картинку') }), x.pics.length > 3 && btn('−', () => { x.pics.pop(); x.out = Math.min(x.out, x.pics.length - 1); dirty = true; draw(); }, 'quiet', { 'aria-label': $('Прибрати останню картинку') }), del(c.peeks, i, 1, $`набір ${i + 1}`))), h('div', null, add($('Додати набір'), c.peeks, blank.peek)))];
    } else if (type === 'diff') {
      const pick = (x, k, label, list) => h('select', { style: 'width:auto', 'aria-label': label, onchange: (e) => { x[k] = k === 'n' ? Number(e.target.value) : e.target.value; dirty = true; draw(); } }, list.map(([v, l]) => h('option', { value: v, selected: x[k] === v }, l)));
      kids = [h('h2', null, $('Дві картинки')), h('p', { class: 'soft small' }, $('Оберіть місце й скільки відмінностей шукати. Картинки складаються самі, щоразу по-новому.')), h('div', { class: 'stack' }, c.scenes.map((x, i) => h('div', { class: 'kline' }, h('i', { class: 'scene-th', style: thumbStyle(x.bg) }),
        pick(x, 'bg', $`Сцена ${i + 1}, місце`, Object.keys(SCENES).map((b) => [b, BGS[b]])), pick(x, 'n', $`Сцена ${i + 1}, скільки відмінностей`, DIFFS.map((n) => [n, pl(n, $('відмінність'), $('відмінності'), $('відмінностей'))])), del(c.scenes, i, 1, $`сцену ${i + 1}`))), c.scenes.length < 10 && h('div', null, add($('Додати сцену'), c.scenes, () => ({ bg: Object.keys(SCENES).find((b) => !c.scenes.some((x) => x.bg === b)) ?? 'sea', n: 4 }))))];
    } else if (type === 'dots') {
      const pick = (x, k, label, list) => h('select', { style: 'width:auto', 'aria-label': label, onchange: (e) => { x[k] = k === 'n' ? Number(e.target.value) : e.target.value; dirty = true; } }, list.map(([v, l]) => h('option', { value: v, selected: x[k] === v }, l)));
      // Не кожен силует удається обвести крапками, тож пропонуємо лише ті картинки, де це видно.
      kids = [h('h2', null, $('Картинки з крапок')), h('p', { class: 'soft small' }, $('Оберіть картинку, скільки буде крапок і як рахувати. Дитина побачить картинку, коли з’єднає всі крапки.')), h('div', { class: 'stack' }, c.dots.map((x, i) => { const sizes = sizesOf(x.pic); if (!sizes.includes(x.n)) x.n = sizes.findLast((n) => n <= x.n) ?? sizes[0]; return h('div', { class: 'kline' },
        h('button', { type: 'button', class: 'pslot', 'aria-label': $`Картинка: ${nameOf(x.pic)}. Змінити`, onclick: () => pickPicture((p) => { x.pic = p; dirty = true; draw(); }, store, Object.keys(SHAPES)) }, picture(x.pic)),
        pick(x, 'n', $`Картинка ${i + 1}, скільки крапок`, sizes.map((n) => [n, pl(n, $('крапка'), $('крапки'), $('крапок'))])), pick(x, 'by', $`Картинка ${i + 1}, як рахувати`, Object.entries(DOTS_BY).map(([v, b]) => [v, b.name])), del(c.dots, i, 1, $`картинку ${i + 1}`)); }), c.dots.length < 10 && h('div', null, add($('Додати картинку'), c.dots, blank.dot)))];
    } else if (type === 'memory') {
      kids = [h('h2', null, $('Картинки для пар')), h('p', { class: 'soft small' }, $('Від 2 до 10. Кожна картинка з’явиться на двох картках.')), picSet(c.memory)];
    } else if (type === 'sort') {
      kids = [h('h2', null, $('Кошики')), h('p', { class: 'soft small' }, $('Назви прозвучать уголос. Кожна картинка має належати лише до одного кошика.')), h('div', { class: 'stack' }, c.baskets.map((b, i) => h('div', { class: 'eq' }, h('div', { class: 'row', style: 'flex-wrap:nowrap;margin-bottom:10px' }, photoField(b, 'name', { placeholder: i ? $('Наприклад: Овочі') : $('Наприклад: Фрукти'), 'aria-label': $`Кошик ${i + 1}, назва`, 'data-first': true, maxlength: 40 }), del(c.baskets, i, 2, $`кошик ${i + 1}`)), picSet(b.pics))),
        c.baskets.length < 3 && h('div', null, add($('Додати кошик'), c.baskets, blank.basket)))];
    } else if (type === 'links') {
      kids = [h('h2', null, $('Пари картинок')), h('div', { class: 'stack' }, boxed($('Запитання'), photoField(c, 'q', { 'aria-label': $('Запитання'), placeholder: $('Наприклад: Хто що любить їсти?'), maxlength: 150 })), c.links.map((x, i) => h('div', { class: 'kline' }, slotPic(x, 'a'), h('span', null, $('і')), slotPic(x, 'b'), del(c.links, i, 2, $`пару ${i + 1}`))), c.links.length < 6 && h('div', null, add($('Додати пару'), c.links, blank.link)))];
    } else if (type === 'letter') {
      c.words = c.words.map(wordRow);
      const cell = (x, k, label, props) => h('label', { class: 'wcell' }, h('span', null, label), bind(x, k, { maxlength: 24, ...props }));
      kids = [h('h2', null, $('Слова')), h('p', { class: 'soft small' }, $('Оберіть картинку, впишіть своє слово або поєднайте обидва. Правильну відповідь і варіанти сайт добере сам, а за бажання впишіть свої: літеру, склад чи слово.')),
        h('div', { class: 'stack' }, c.words.map((x, i) => { const n = x.word.trim() || (x.pic ? nameOf(x.pic) : ''), first = ([...n].find((q) => /\p{L}/u.test(q)) ?? '').toUpperCase(); return h('div', { class: 'eq wrow' }, h('div', { class: 'wpic' }, slotPic(x, 'pic'), x.pic && btn($('Прибрати'), () => { x.pic = null; dirty = true; draw(); }, 'quiet')),
          h('div', { class: 'wcells' }, cell(x, 'word', $('Слово'), { placeholder: x.pic ? nameOf(x.pic) : $('Наприклад: лис'), 'data-first': true, 'aria-label': $`Завдання ${i + 1}, слово` }), cell(x, 'right', $('Правильна відповідь'), { placeholder: first || $('перша літера'), 'aria-label': $`Завдання ${i + 1}, правильна відповідь` }), cell(x, 'wrong', $('Неправильні через кому'), { placeholder: $('добере сайт'), maxlength: 130, 'aria-label': $`Завдання ${i + 1}, неправильні відповіді` }),
            cell(x, 'ask', $('Своє запитання'), { placeholder: $`З якої літери починається слово «${n || '…'}»?`, maxlength: 150, 'aria-label': $`Завдання ${i + 1}, запитання` })), del(c.words, i, 1, $`завдання ${i + 1}`)); }),
        h('div', { class: 'row' }, add($('Додати слово'), c.words, () => wordRow({})), btn($('Додати картинку'), () => choose((p) => { c.words.push(wordRow(isText(p) ? { word: textOf(p) } : p)); dirty = true; draw(); }))))];
    } else if (type === 'shadow') {
      const arr = c.shadows;
      // Від звичайного фото лишається чорний прямокутник: упізнати його не можна.
      const casts = async (p) => {
        if (!isOwn(p)) return true;
        const i = picture(p); await i.decode().catch(() => {});
        if (!i.naturalWidth || seeThrough(i)) return true;
        modal($('Тінь із цього фото не вийде'), h('p', null, $('Від звичайного фото лишається чорний прямокутник. Для тіні підходять готові картинки або картинка на прозорому тлі (PNG чи WebP).')), { ok: $('Закрити'), cls: 'main', cancel: null }); return false;
      };
      kids = [h('h2', null, $('Картинки')), h('p', { class: 'soft small' }, $('Щонайменше три. Дитина бачить силует і шукає, чий він.')),
        picSet(arr, casts), arr.length > 0 && h('p', { class: 'soft small', style: 'margin-top:10px' }, $('Натисніть картинку, щоб прибрати її.'))];
    } else {
      kids = [h('h2', null, $('Слова та пояснення')), h('p', { class: 'soft small' }, { match: $('Учень добирає пояснення до слова.'), guess: $('Учень бачить пояснення й відкриває слово по літерах. Шість помилок, і кульки скінчилися.'), twins: $('Слово й пояснення лежать на різних картках донизу написом. До 10 пар, до 60 символів на картці.'), anagram: $('Учень бачить пояснення й складає слово з літер.'), typing: $('Учень бачить пояснення й пише слово. Великі літери та вид апострофа не важать.'), flash: $('Ліворуч лицьова сторона, праворуч зворотна. Учень сам каже, чи знав відповідь, тож результат показує його власну оцінку.'), crossword: $('Слово вписують у сітку за поясненням. Від 2 до 14 літер у слові, до 20 слів. Сітка складається сама.') }[type]),
        h('div', { class: 'stack' }, c.pairs.map((p, i) => h('div', { class: 'epair two' }, photoField(p, 'a', { placeholder: $('Слово'), 'aria-label': $`Рядок ${i + 1}, слово`, 'data-first': true, maxlength: 120 }, { off: !['match', 'twins', 'flash'].includes(type) }), photoField(p, 'b', { placeholder: $('Пояснення, переклад або підказка'), 'aria-label': $`Рядок ${i + 1}, пояснення`, maxlength: 300 }), del(c.pairs, i, 2, $`рядок ${i + 1}`))),
          h('div', { class: 'row' }, add($('Додати рядок'), c.pairs, blank.pair)))];
    }
    if (PICKY.includes(type)) kids.push(h('label', { class: 'opts-n' }, h('span', null, $('Скільки варіантів відповіді пропонувати')), h('select', { class: 'n', onchange: (e) => { c.opts = Number(e.target.value); dirty = true; drawLevels(); show(); } }, [2, 3, 4, 5, 6].map((n) => h('option', { value: n, selected: (c.opts ?? OPTS.usual) === n }, String(n))))));
    if (PHOTOS.includes(type)) kids.splice(1, 0, photoTip());
    area.replaceChildren(...kids.filter(Boolean));
    later();
  }
  /** Число варіантів і правила рівня є в кожного виду, решта поля — свої. */
  const payload = () => ({ ...bodyOf(), ...(type === 'wordsearch' && c.veil && { veil: true }), ...(PICKY.includes(type) && c.opts && { opts: c.opts }), ...(c.rules && { rules: c.rules }) });
  function bodyOf() {
    const plus = (x) => ({ pic: x.pic, hint: x.hint, why: x.why });
    if (type === 'wordsearch') return { find: c.find.filter((w) => w.trim()) };
    if (type === 'labels') return { pic: c.pic, marks: c.marks };
    if (type === 'quiz' || type === 'wheel') {
      return { questions: c.questions.filter((x) => x.pic || x.q.trim() || x.options.some((o) => o.trim())).map((x) => {
        const keep = x.options.map((o, k) => [o, k]).filter(([o]) => o.trim());
        return { q: x.q, options: keep.map(([o]) => o), correct: keep.findIndex(([, k]) => k === x.correct), ...plus(x) };
      }) };
    }
    if (type === 'multi') return { choices: c.choices.filter((x) => x.pic || x.q.trim() || x.options.some((o) => o.trim())).map((x) => { const keep = x.options.map((o, k) => [o, k]).filter(([o]) => o.trim()); return { q: x.q, options: keep.map(([o]) => o), right: keep.flatMap(([, k], n) => (x.right.includes(k) ? [n] : [])), ...plus(x) }; }) };
    if (type === 'rank') return { ranks: c.ranks.filter((x) => x.pic || x.q.trim() || x.seq.some((t) => t.trim())).map((x) => ({ q: x.q, seq: x.seq.filter((t) => t.trim()), ...plus(x) })) };
    if (type === 'phrase') return { phrases: c.phrases.filter((x) => x.pic || x.q.trim() || x.text.trim()).map((x) => ({ q: x.q, text: x.text, also: x.also.split('\n').filter((t) => t.trim()), ...plus(x) })) };
    if (type === 'count') return { counts: c.counts };
    if (type === 'compare') return { compares: c.compares };
    if (['trace', 'sums', 'order', 'maze', 'puzzle', 'dots', 'diff', 'memory', 'sort'].includes(type)) { const k = { dots: 'dots', diff: 'scenes', trace: 'glyphs', sums: 'sums', order: 'orders', maze: 'mazes', puzzle: 'puzzles', memory: 'memory', sort: 'baskets' }[type]; return { [k]: c[k] }; }
    if (type === 'links') return { q: c.q, links: c.links.filter((x) => x.a || x.b) };
    if (type === 'pattern') return { rows: c.rows };
    if (type === 'peek') return { peeks: c.peeks };
    if (type === 'shadow') return { shadows: c.shadows };
    if (type === 'letter') return { words: c.words.map(wordRow).filter((x) => x.pic || x.word.trim() || x.right.trim()).map(({ pic, word, ask, right, wrong }) => (pic && ![word, ask, right, wrong].some((t) => t.trim()) ? pic : { ...(pic && { pic }), word, ask, right, wrong: wrong.split(/[,;]/).map((t) => t.trim()).filter(Boolean) })) };
    if (type === 'pics') {
      return { cards: c.cards.filter((x) => x.q.trim() || x.options.some(Boolean)).map((x) => {
        const keep = x.options.map((o, k) => [o, k]).filter(([o]) => o);
        return { q: x.q, options: keep.map(([o]) => o), correct: keep.findIndex(([, k]) => k === x.correct) };
      }) };
    }
    if (type === 'truefalse') return { statements: c.statements.filter((x) => x.pic || x.q.trim()).map((x) => ({ q: x.q, answer: x.answer, ...plus(x) })) };
    if (type === 'groups') return { groups: c.groups.map((g) => ({ name: g.name, words: g.words.filter((w) => w.trim()) })) };
    if (type === 'paint') return { art: artFor(c.art), groups: c.groups.map((g) => ({ name: g.name, words: g.words.filter((w) => w.trim()) })), mix: c.mix === true };
    if (type === 'gaps') return { text: c.text };
    return { pairs: c.pairs.filter((p) => p.a.trim() || p.b.trim()) };
  }
  const payloadOf = (l) => { const now = c; c = levels[l]; try { return payload(); } finally { c = now; } };
  const print = (l) => JSON.stringify(payloadOf(l));
  function derive(l) {
    const r = levelOf(type, payloadOf('base'), l, isKid(type)); levels[l] = fresh(r.content); made[l] = print(l); told[l] = r.notes;
  }
  /** Основний рівень змінився — автоматичні рівні йдуть за ним. Правлені вручну лишаємо як є. */
  const follow = () => { for (const l of Object.keys(LEVELS)) if (levels[l] && made[l] && print(l) === made[l]) derive(l); c = levels[at]; };
  const levelBox = h('section', { class: 'sheet levelbox' });
  /** Збережений рівень, який не правили, упізнаємо за тим, що сайт склав би такий самий. */
  function known() { for (const l of Object.keys(LEVELS)) if (levels[l]) { const r = levelOf(type, payloadOf('base'), l, isKid(type)), was = levels[l]; levels[l] = fresh(r.content); const now = print(l); levels[l] = was; if (r.notes.length && now === print(l)) { made[l] = now; told[l] = r.notes; } } c = levels[at]; }
  function drawLevels() {
    const names = { base: $('Основний'), ...LEVELS };
    const open = (l) => {
      if (!levels[l]) { derive(l); dirty = true; }
      follow(); at = l; c = levels[l]; drawLevels(); draw(); show();
    };
    const auto = at !== 'base' && made[at] === print(at), same = at !== 'base' && !auto && print(at) === print('base');
    const redo = () => { derive(at); c = levels[at]; dirty = true; drawLevels(); draw(); show(); };
    const rule = (k, name, set) => h('label', { class: 'lev-rule' }, h('span', null, name), h('select', { onchange: (e) => { c.rules = { ...c.rules, [k]: e.target.value }; if (!e.target.value) delete c.rules[k]; dirty = true; drawLevels(); show(); } }, h('option', { value: '' }, $('Як у вправі')), Object.entries(set).map(([v, n]) => h('option', { value: v, selected: c.rules?.[k] === v }, n))));
    levelBox.replaceChildren(...[h('h2', null, $('Рівні складності')), h('div', { class: 'seg', role: 'group', 'aria-label': $('Рівень') }, Object.entries(names).map(([l, n]) => h('button', { type: 'button', 'aria-pressed': String(at === l), onclick: () => open(l) }, n))),
      h('p', { class: 'small soft' }, at === 'base' ? $('Необов’язково. Різним учням можна дати легший або складніший варіант.') : $`Зараз ви змінюєте ${at === 'easy' ? $('легший') : $('складніший')} рівень. Назва й оформлення спільні для всіх рівнів.`),
      auto && told[at].length > 0 && h('div', { class: 'lev-made' }, h('b', null, at === 'easy' ? $('Сайт зробив вправу легшою') : $('Сайт зробив вправу складнішою')), h('ul', null, told[at].map((t) => h('li', null, t))), h('p', { class: 'small' }, $('Усе нижче можна змінити. Доки ви цього не зробите, рівень сам оновлюватиметься за основним.'))),
      auto && !told[at].length && h('div', { class: 'lev-made warn' }, h('p', null, $('Сам сайт цей вид складнішим не зробить: змініть завдання нижче, і вони діятимуть лише для цього рівня.'))),
      same && h('div', { class: 'lev-made warn' }, h('p', null, $('Цей рівень поки такий самий, як основний.'))),
      at !== 'base' && !auto && h('div', null, btn(at === 'easy' ? $('Зробити легшим автоматично') : $('Зробити складнішим автоматично'), () => (same ? redo() : ask($('Скласти рівень наново?'), $('Ваші зміни в цьому рівні зникнуть, основний рівень лишиться як є.'), $('Скласти наново'), redo)), same ? 'main' : '')),
      at !== 'base' && RULED.includes(type) && h('div', { class: 'lev-rules' }, rule('timer', $('Час на запитання'), TIMER), rule('lives', $('Спроби'), LIVES), rule('hint', $('Підказки'), HINT)),
      at !== 'base' && h('div', null, btn($('Прибрати цей рівень'), () => { delete levels[at]; delete made[at]; at = 'base'; c = levels.base; dirty = true; drawLevels(); draw(); show(); }, 'quiet danger'))].filter(Boolean));
  }
  const save = (then, over) => async () => {
    err.textContent = '';
    try {
      follow();
      const r = await api(id ? 'PUT' : 'POST', id ? `/activities/${id}` : '/activities', { title: title.value, subject: subject.value, type, look, lang: speech, voices, ...(id ? { seen: over ? null : a.updated } : { folder: openFolder() }), content: payloadOf('base'), variants: Object.fromEntries(Object.keys(LEVELS).filter((l) => levels[l]).map((l) => [l, payloadOf(l)])) });
      dirty = false; clearTimeout(wait2); draft.drop(); toast($('Вправу збережено')); go(then(r.id));
    } catch (e) { if (e.status === 409) { ask($('Вправу змінено в іншому місці'), e.message, $('Зберегти мою версію'), save(then, true)); return; } err.textContent = e.message; if (step !== 1) openStep(1); const l = e.message.startsWith($('Легший рівень')) ? 'easy' : e.message.startsWith($('Складніший рівень')) ? 'hard' : 'base'; if (l !== at && levels[l]) { at = l; c = levels[l]; drawLevels(); draw(); } }
  };
  // ── Приклади з математики ──
  const mathBtn = btn($('Приклади з математики'), async () => (await maths()).mathDialog(type, speech, (content) => {
    for (const [k, v] of Object.entries(content)) c[k] = joined(k, c[k], v);
    if (!subject.value.trim()) subject.value = speech === 'en' ? 'Maths' : 'Математика';
    dirty = true; draw();
  }));
  // ── Імпорт списком ──
  const listBtn = btn($('Імпорт списком'), () => importList());
  function importList() {
    const [, about, sample] = IMPORTS[type], seen = h('div', { class: 'imp-view', role: 'status' }), t = h('textarea', { rows: 9, placeholder: sample, 'aria-label': $('Текст для імпорту'), oninput: () => check() }); let got = null;
    const show = (x) => (x.questions ?? x.choices ?? x.statements ?? x.pairs ?? x.groups ?? x.find ?? x.ranks ?? x.phrases ?? [x.text]).slice(0, 4).map((i) => h('li', null, typeof i === 'string' ? i.slice(0, 160) : i.seq ? [h('b', null, i.q), h('span', null, i.seq.join(' → '))] : 'text' in i ? [h('b', null, i.text), i.q && h('span', null, i.q)] : i.options ? [h('b', null, i.q), h('span', null, i.options.map((o, k) => h('span', { class: (i.right?.includes(k) ?? k === i.correct) ? 'ok' : '' }, `${(i.right?.includes(k) ?? k === i.correct) ? '✓ ' : ''}${o}`)))] : i.words ? [h('b', null, i.name), h('span', null, i.words.join(', '))] : 'answer' in i ? [h('b', null, i.q), h('span', null, i.answer ? $('Правда') : $('Неправда'))] : [h('b', null, i.a), h('span', null, i.b)]));
    const check = () => {
      got = t.value.trim() ? parseList(type, t.value) : null;
      seen.replaceChildren(...(got ? [h('p', null, h('b', null, got.n ? $`Знайдено: ${got.n}` : $('Поки що нічого не розпізнано'))), got.n > 0 && h('ul', null, show(got.content)), got.notes.length > 0 && h('ul', { class: 'imp-notes' }, got.notes.slice(0, 4).map((n) => h('li', null, n)), got.notes.length > 4 && h('li', null, $`і ще ${got.notes.length - 4}`))].filter(Boolean) : []));
    };
    const file = h('input', { type: 'file', class: 'sr', accept: '.xlsx,.docx,.csv,.tsv,.txt', onchange: async () => { if (!file.files[0]) return; try { t.value = await readFile(file.files[0]); check(); } catch (e) { seen.replaceChildren(h('p', { class: 'err' }, e.message)); } file.value = ''; } });
    const d = modal($('Імпорт списком'), h('div', { class: 'stack' }, h('p', null, about), h('div', { class: 'row adder' }, h('label', { class: 'btn' }, file, $('Обрати файл')), h('span', { class: 'small soft' }, $('Excel, Word, CSV або текст'))), t, seen), { ok: $('Додати до вправи'), onok: () => {
      if (!got?.n) throw new Error($('Спершу вставте список або оберіть файл'));
      for (const [k, v] of Object.entries(got.content)) c[k] = typeof v === 'string' ? [c[k].trim(), v].filter(Boolean).join('\n\n') : joined(k, c[k], v);
      dirty = true; draw(); toast($`Додано: ${got.n}. Перегляньте перед збереженням`);
    } });
    d.classList.add('wide-dialog');
  }
  // ── Чернетка від ШІ ──
  const topic = h('input', { maxlength: 300, placeholder: $('Наприклад: Правопис апострофа') });
  const level = h('select', null, [['preschool', $('Ще не читають')], ['primary', $('1–4 класи')], ['middle', $('5–9 класи')], ['senior', $('10–11 класи')]].map(([v, t]) => h('option', { value: v }, t)));
  const count = h('input', { type: 'number', min: 3, max: 15, value: 6 });
  const wait = h('p', { class: 'small', role: 'status' });
  /** Додати нове до вже введеного. Групи з однаковою назвою зливаються в одну. */
  const joined = (k, old, add) => {
    const now = old.filter((x) => !isBlank(x)); if (k !== 'groups') return [...now, ...add];
    const out = now.map((g) => ({ ...g, words: g.words.filter((w) => w.trim()) }));
    for (const g of add) { const same = out.find((x) => x.name.trim().toLowerCase() === g.name.trim().toLowerCase()); if (same) same.words.push(...g.words.filter((w) => !same.words.includes(w))); else out.push(g); }
    return out;
  };
  const isBlank = (x) => (Array.isArray(x) ? x.every(isBlank) : x && typeof x === 'object' ? ['q', 'a', 'b', 'name', 'text', 'words', 'options', 'seq', 'pics'].every((k) => !(k in x) || isBlank(x[k])) : x === null || !String(x).trim());
  const aiBox = h('section', { class: 'sheet ai', id: 'aibox', hidden: true }, h('h2', null, $('Скласти за допомогою ШІ')), aiOn ? [
    h('div', { class: 'ai-form' }, field($('Тема'), topic), field($('Вік'), level), field($('Пунктів'), count),
      btn($('Скласти чернетку'), async () => {
        const chosen = type;
        wait.textContent = $('Складаю вправу. Зазвичай це триває до хвилини…');
        try {
          const r = await post('/ai/generate', { type: chosen, topic: topic.value, level: level.value, count: Number(count.value), lang: speech });
          // Додаємо до вже введеного, а не замість нього. Приклади-заготовки прибираємо.
          for (const [k, v] of Object.entries(r.content)) {
            const starter = ['counts', 'compares', 'sums'].includes(k) && !id && c[k].length === 1;
            c[k] = k === 'q' ? c.q.trim() || v : typeof v === 'string' ? [c[k].trim(), v].filter(Boolean).join('\n\n') : [...(starter ? [] : c[k].filter((x) => !isBlank(x))), ...v];
          }
          if (!title.value.trim()) title.value = r.title;
          if (!subject.value.trim()) subject.value = r.subject;
          dirty = true;
          if (type === chosen) draw();
          wait.textContent = $('Чернетка готова. Перевірте факти й відповіді, перш ніж зберегти.');
        } catch (e) { wait.textContent = ''; throw e; }
      }, 'main')), wait]
    : h('p', { class: 'small' }, $('Генерацію ще не ввімкнено. Адміністратор сайту має додати на сервері ключ Claude API (змінна ANTHROPIC_API_KEY, як описано в README).')));
  // Помічники стоять одним рядком, щоб до самих запитань не доводилося гортати. Форма ШІ відкривається на вимогу.
  const showAi = (on) => { aiBox.hidden = !on; aiBtn.setAttribute('aria-expanded', String(on)); };
  const aiBtn = h('button', { type: 'button', class: 'btn', 'aria-expanded': 'false', 'aria-controls': 'aibox', onclick: () => { showAi(aiBox.hidden); if (!aiBox.hidden && aiOn) topic.focus(); } }, picture('🪄', '', ''), $('Скласти за допомогою ШІ'));
  const helpBox = h('section', { class: 'sheet helpers' }, h('h2', null, $('Швидке наповнення')), h('div', { class: 'help-row' }, aiBtn, listBtn, mathBtn));
  listBtn.prepend(picture('📝', '', '')); mathBtn.prepend(picture('🔢', '', ''));
  const syncLevel = () => { listBtn.hidden = !IMPORTS[type]; mathBtn.hidden = !['quiz', 'wheel', 'typing', 'truefalse', 'match', 'paint'].includes(type); aiBtn.hidden = ['maze', 'puzzle', 'dots', 'diff', 'peek', 'labels'].includes(type); if (aiBtn.hidden) showAi(false); helpBox.hidden = aiBtn.hidden && listBtn.hidden && mathBtn.hidden; if (isKid(type)) level.value = 'preschool'; else if (level.value === 'preschool') level.value = 'primary'; };

  // ── Оформлення ──
  const lookBox = h('section', { class: 'sheet' }), rulesBox = h('section', { class: 'sheet' });
  const THEMES = [[$('Морська пригода'), { bg: 'sea', music: 'calm', hero: 'local', pick: 'cards', game: 'quest', fx: 'balloons' }], [$('Політ у космос'), { bg: 'space', music: 'dream', hero: 'local', pick: 'cards', game: 'flight', fx: 'stars' }], [$('Світ динозаврів'), { bg: 'dino', music: 'march', hero: 'local', pick: 'cards', game: 'quest', fx: 'confetti' }],
    [$('Зимова подорож'), { bg: 'winter', music: 'dream', hero: 'local', pick: 'cards', game: 'train', fx: 'stars' }], [$('Весела галявина'), { bg: 'meadow', music: 'happy', hero: 'local', pick: 'cards', game: 'garden', fx: 'confetti' }], [$('День на фермі'), { bg: 'farm', music: 'happy', hero: 'local', pick: 'cards', game: 'race', fx: 'confetti' }], [$('Стежками Карпат'), { bg: 'mountains', music: 'calm', hero: 'local', pick: 'cards', game: 'climb', fx: 'stars' }], [$('Скарби пустелі'), { bg: 'desert', music: 'march', hero: 'local', pick: 'cards', game: 'dig', fx: 'stars' }],
    [$('Солодка країна'), { bg: 'candy', music: 'happy', hero: 'local', pick: 'cards', game: 'band', fx: 'balloons' }], [$('Лицарський турнір'), { bg: 'castle', music: 'march', hero: 'local', pick: 'cards', game: 'boss', fx: 'stars' }], [$('Кімната іграшок'), { bg: 'toys', music: 'happy', hero: 'local', pick: 'cards', game: 'build', fx: 'balloons' }], [$('Без прикрас'), { bg: 'zoshyt', music: 'none', hero: 'none', pick: 'cards', game: 'none', fx: 'none' }]];
  const RULES = [[$('Спокійне навчання'), { timer: 'none', lives: 'none', points: 'off', hint: 'on', pace: 'hand' }], [$('Гра на бали'), { timer: '30', lives: 'none', points: 'on', hint: 'off', pace: 'auto' }], [$('Бліцтурнір'), { timer: '10', lives: '3', points: 'on', hint: 'off', pace: 'auto', wait: '1', waitBad: '2' }], [$('Контрольна'), { timer: 'none', lives: 'none', points: 'off', hint: 'off', pace: 'hand', order: 'mix' }], [$('Без правил'), { timer: 'none', lives: 'none', points: 'off', hint: 'off', pace: 'hand', order: 'same' }]];
  const setLook = (part, redraw = true) => { look = { ...look, ...part }; styled = true; dirty = true; if (redraw) drawLook(); show(); };
  /** Від фону залежать рух, мешканець світу й позначена тема, тож перемальовуємо все, а фокус лишаємо на обраному. */
  function drawLook() {
    const at = document.activeElement, was = lookBox.contains(at) || rulesBox.contains(at) ? at.name : null;
    dressUp(); if (was) document.querySelector(`.maker-form input[name="${was}"]:checked`)?.focus({ preventScroll: true });
  }
  function dressUp() {
    const listen = (m) => h('button', { type: 'button', class: 'btn', onclick: () => {
      if (nowPlaying() === m) stopMusic(); else { if (isMuted()) setMuted(false); playMusic(m); }
      drawLook();
    } }, nowPlaying() === m ? $('Зупинити') : $('Послухати'));
    const own = (kind) => Object.fromEntries(store.files.filter((f) => f.kind === kind).map((f) => [`my:${f.id}`, f.name]));
    const remove = (v, name) => h('button', { type: 'button', class: 'cross', 'aria-label': $`Видалити: ${name}`, onclick: (e) => {
      e.preventDefault();
      ask($('Видалити файл?'), $`«${name}» зникне з ваших файлів. Вправи й завдання, де його використано, отримають звичайне оформлення.`, $('Видалити'), async () => {
        await api('DELETE', `/files/${v.slice(3)}`);
        store.files = store.files.filter((f) => f.id !== v.slice(3));
        if (nowPlaying() === v) stopMusic();
        const base = cleanLook(null, isKid(type));
        for (const k of ['bg', 'music']) if (look[k] === v) look = { ...look, [k]: base[k] };
        drawLook(); show();
      });
    } }, '×');
    const adder = (kind, label, hint) => {
      const status = h('span', { class: 'small', role: 'status' }), input = h('input', { type: 'file', class: 'sr', accept: kind === 'bg' ? 'image/jpeg,image/png,image/webp' : 'audio/*,.mp3,.m4a,.ogg,.wav', onchange: async () => {
        const file = input.files[0];
        if (!file) return;
        status.className = 'small'; status.textContent = $('Завантажую…');
        try {
          const f = await upload(kind, file, store.limits[kind], (p) => { status.textContent = $`Завантажую… ${p}%`; });
          store.files.unshift(f); stopMusic(); setLook({ [kind]: `my:${f.id}` }); toast(kind === 'bg' ? $('Фон додано') : $('Музику додано'));
        } catch (e) { status.className = 'small err'; status.textContent = e.message; input.value = ''; }
      } });
      return h('div', { class: 'row adder' }, h('label', { class: 'btn' }, input, label), h('span', { class: 'small soft' }, hint), status);
    };
    const group = (name, k, set, cls, body) => h('fieldset', { class: cls }, h('legend', null, name), h('div', null, Object.entries(set).map(([v, x]) => h('label', { class: 'pickone' },
      h('input', { type: 'radio', name: k, class: 'sr', checked: look[k] === v, onchange: () => { if (k === 'music') stopMusic(); setLook({ [k]: v }); if (k === 'fx') effect(preview, v); } }), body(v, x)))));
    // Гра одна на всю вправу, тож усі ігри стоять в одному списку: спершу ті, якими відповідають, потім пригоди героя.
    const games = () => {
      const all = Object.entries(playsOf(type)), now = playOf(look), hands = all.filter(([k]) => asPlay(k).game === 'none' && k !== 'none'), tales = all.filter(([k]) => !hands.some(([x]) => x === k));
      const cards = (list) => h('div', null, list.map(([k, [n, about, art]]) => h('label', { class: 'pickone' }, h('input', { type: 'radio', name: 'play', class: 'sr', checked: k === now, onchange: () => setLook(asPlay(k)) }), h('i', null, art ? h('img', { src: `/game/${art}.webp`, alt: '', loading: 'lazy' }) : picture('📝', '', '')), h('b', null, n), h('small', null, about))));
      return h('fieldset', { class: 'games' }, h('legend', null, $('Гра')), h('p', { class: 'small soft' }, $('У вправі завжди одна гра. Оберіть ту, що сподобається дітям.')), hands.length > 0 && [h('h3', null, $('Відповідь — це хід у грі')), cards(hands), h('h3', null, $('Герой діє після кожної відповіді'))], cards(tales));
    };
    // Поки повзунок тягнуть, змінюється лише число; перегляд оновлюється, коли його відпустили.
    const slider = (k, label, hint) => {
      const say = () => $`${fmt(Number(look[k]))} с`, out = h('output', null, say());
      const input = h('input', { type: 'range', ...WAIT, value: look[k], 'aria-valuetext': say(), oninput: (e) => { e.stopPropagation(); look = { ...look, [k]: input.value }; styled = dirty = true; out.textContent = say(); input.setAttribute('aria-valuetext', say()); fill(); }, onchange: () => setLook({ [k]: input.value }, false) });
      const fill = () => input.style.setProperty('--at', `${((input.value - WAIT.min) / (WAIT.max - WAIT.min)) * 100}%`);
      fill();
      return h('label', { class: 'slide' }, h('span', null, label), out, input, hint && h('small', null, hint));
    };
    lookBox.replaceChildren(...[h('h2', null, $('Готові теми')), h('div', { class: 'moods' }, THEMES.map(([n, v]) => h('button', { type: 'button', 'aria-pressed': String(Object.entries(v).every(([k, x]) => look[k] === x)), onclick: () => { stopMusic(); setLook(v); } }, h('img', { src: `/bg/tile-${v.bg}-s.webp`, alt: '', loading: 'lazy', width: 280, height: 280 }), h('span', null, n)))),
      group($('Фон'), 'bg', { ...BGS, ...own('bg') }, 'bgs', (v, n) => [h('i', { style: thumbStyle(v) }), h('span', null, n), isMine(v) && remove(v, n)]),
      adder('bg', $('Завантажити свій фон'), $('JPG, PNG або WebP. Найкраще горизонтальне зображення')),
      group($('Музика'), 'music', { ...MUSIC, ...own('music') }, 'chips', (v, n) => [h('span', null, n), isMine(v) && remove(v, n)]),
      adder('music', $('Завантажити свою музику'), $('MP3, M4A, OGG або WAV до 15 МБ. Грає по колу')), look.music !== 'none' && h('div', { class: 'row listen' }, listen(look.music), h('span', { class: 'small soft' }, $('Учень може вимкнути звук кнопкою у вправі'))),
      games(),
      h('p', { class: 'small soft' }, isKid(type) ? $('У цьому виді вправи світ живий і тривимірний. На слабкому пристрої замість нього буде проста смужка.') : $('У цьому виді вправи герой біжить унизу екрана, а фон лишається спокійним.')),
      group($('Герой вправи'), 'hero', HEROES, 'chars', (v, [n]) => [v === 'none' ? h('i', { class: 'nobody' }) : h('img', { src: `/game/h-${v === 'local' ? residentOf({ ...look, hero: v }) : v}.webp`, alt: '', loading: 'lazy', width: 72, height: 72 }), h('span', null, n)]),
      h('p', { class: 'small soft' }, $('Учень, який має власного героя, побачить у грі його.')),
      group($('Святковий ефект наприкінці'), 'fx', FX, 'chips', (v, n) => n), look.bg !== 'zoshyt' && group($('Рух фону'), 'motion', MOTION, 'chips', (v, n) => n)].filter(Boolean));
    const seq = !['match', 'groups', 'paint', 'gaps', 'labels', 'crossword', 'wordsearch', 'flash', 'memory', 'twins', 'sort', 'links', 'trace', 'maze', 'puzzle', 'dots', 'diff'].includes(type), helps = (seq && type !== 'order') || type === 'crossword';
    rulesBox.replaceChildren(...[h('h2', null, $('Ігрові режими')), h('div', { class: 'row' }, RULES.map(([n, v]) => h('button', { type: 'button', class: 'btn', onclick: () => setLook({ ...v, pace: isKid(type) ? 'auto' : v.pace }) }, n))),
      type !== 'flash' && group($('Наступне завдання відкривається'), 'pace', PACE, 'chips', (v, n) => n),
      type !== 'flash' && look.pace === 'auto' && h('div', { class: 'waits' }, slider('wait', $('Пауза після правильної відповіді')), slider('waitBad', $('Пауза після помилки'), $('Залиште час, щоб учень побачив правильну відповідь і прочитав пояснення.'))),
      !isKid(type) && type !== 'flash' && Object.keys(voices).length > 0 && group($('Як учень отримує запитання'), 'hear', HEAR, 'chips', (v, n) => n), !isKid(type) && type !== 'flash' && Object.keys(voices).length > 0 && h('p', { class: 'small soft' }, $('«Лише звук» — це аудіювання або диктант: запитання, які ви записали, учень чує, а прочитати їх може після відповіді.')),
      seq && group($('Час на кожне запитання'), 'timer', TIMER, 'chips', (v, n) => n),
      !['memory', 'twins', 'wordsearch', 'maze', 'puzzle', 'dots', 'diff', 'flash'].includes(type) && group($('Скільки разів можна помилитися'), 'lives', LIVES, 'chips', (v, n) => n),
      canOrder(type) && group($('Порядок запитань'), 'order', ORDER, 'chips', (v, n) => n), canOrder(type) && h('p', { class: 'small soft' }, $('Свій порядок стане в пригоді на контрольній: відповідь не підглянути в сусіда. У грі з класом порядок однаковий для всіх.')),
      group($('Бали за швидкість і серії'), 'points', POINTS, 'chips', (v, n) => n), h('p', { class: 'small soft' }, $('Бали бачить лише учень. На оцінку вони не впливають.')),
      helps && group($('Підказки'), 'hint', HINT, 'chips', (v, n) => n), helps && h('p', { class: 'small soft' }, $('Якщо своєї підказки немає, у запитаннях із варіантами зникне частина неправильних, а в словах відкриється перша літера.'))].filter(Boolean));
  }

  // ── Живий перегляд: та сама програма, що й в учня, лише без звуку ──
  const preview = h('div', { class: 'live' }), note = h('p', { class: 'small soft', role: 'status' });
  let wait2, turn = 0;
  const later = () => { clearTimeout(wait2); wait2 = setTimeout(show, 500); };
  async function show() {
    clearTimeout(wait2);
    if (dirty) keep();
    const my = ++turn, body = { type, content: payload(), lang: speech, voices };
    try {
      let view = await post('/draft/view', body), check = (item, answer) => post('/draft/check', { ...body, item, answer });
      const { problem } = view;
      let hintPath = '/draft/hint';
      const lev = at === 'base' ? '' : `?level=${at}`;
      // Поки своє завдання не заповнене, показуємо готовий приклад того самого шаблону.
      if (problem) {
        const path = `/library/${samples.find((x) => x.type === type).id}`;
        hintPath = `${path}/hint${lev}`; view = await get(`${path}/preview${lev}`); check = (item, answer) => post(`${path}/check${lev}`, { item, answer });
      }
      if (my !== turn) return;
      rec.set(problem ? null : view.lines, isKid(type));
      preview.replaceChildren(player({ ...view, look }, { quiet: true, finishLabel: $('Спочатку'), check, hint: (item, options) => post(hintPath, hintPath === '/draft/hint' ? { ...body, item, options } : { item, options }), finish: () => { effect(preview, look.fx); setTimeout(show, look.fx === 'none' ? 0 : 1800); } }));
      note.textContent = problem ? $`Поки що це приклад. Щоб побачити свою вправу, заповніть крок «Завдання». ${problem}` : $('Можна натискати й проходити, як учень');
    } catch (e) { if (my === turn) note.textContent = e.message; }
  }

  // ── Кроки конструктора ──
  // Спершу для кого вправа, потім що робитиме учень. Так у списку лише доречні шаблони.
  const typeBox = h('fieldset', { class: 'sheet' });
  function drawTypes() {
    const pick = (k) => {
      // Зміст переїжджає до нового виду, якщо там ще нічого не введено. Пари спільні, тож лишаються на місці.
      const autos = Object.keys(LEVELS).filter((l) => levels[l] && made[l] === print(l)); for (const l of autos) { delete levels[l]; delete made[l]; } if (autos.includes(at)) { at = 'base'; c = levels.base; }
      const parts = Object.entries(levels), moved = parts.map(([l, from]) => [l, from, convert(type, from, k, speech)]), starter = fresh({}), empty = (x, made) => Object.keys(made).every((f) => isBlank(x[f]) || JSON.stringify(x[f]) === JSON.stringify(starter[f]));
      let n = 0;
      for (const [l, from, r] of moved) if (r && empty(from, r.content)) { Object.assign(from, r.content); if (l === 'base') n = r.n; }
      if (parts.length > 1 && !moved.every(([, , r]) => r)) { for (const l of Object.keys(LEVELS)) delete levels[l]; at = 'base'; c = levels.base; toast($('Рівні складності прибрано: у нового шаблону інший вміст')); }
      else if (n) { dirty = true; toast($`Перенесено з попереднього виду: ${n}`); }
      type = k; for (const l of autos) derive(l); look = styled ? suit(look, k, isKid(k)) : cleanLook(null, isKid(k)); preview.replaceChildren(); syncLevel(); drawLevels(); draw(); drawLook(); };
    typeBox.replaceChildren(h('legend', { class: 'sr' }, $('Шаблон')),
      h('div', { class: 'types' }, typeList().map(([k, [name, d, ic, color]]) => h('label', { style: `--cov:${color}` }, h('input', { type: 'radio', name: 'type', class: 'sr', checked: k === type, onchange: () => pick(k) }), h('i', null, picture(ic, '', '')), h('b', null, name), h('span', null, d)))));
  }
  drawTypes();
  const steps = [[$('Шаблон'), typeBox],
  [$('Завдання'), h('div', { class: 'stack' }, h('section', { class: 'sheet about' }, field($('Назва'), title), field($('Предмет'), subject), field($('Мова вправи'), tongue, $('Нею звучать завдання й похвала')), h('datalist', { id: 'subjects' }, [$('Лічба'), $('Логіка'), $('Грамота'), $('Увага'), $('Світ навколо'), $('Українська мова'), $('Українська література'), $('Математика'), $('Англійська мова'), $('Історія України'), $('Біологія'), $('Географія'), $('Фізика'), $('Хімія'), $('Інформатика'), $('Я досліджую світ')].map((x) => h('option', { value: x })))), helpBox, aiBox, levelBox, area, rec.el)],
  [$('Оформлення'), lookBox], [$('Правила'), rulesBox]];
  let step = id || query?.get('t') ? 1 : 0;
  const tabs = steps.map(([n], i) => h('button', { type: 'button', role: 'tab', id: `tab${i}`, 'aria-controls': `step${i}`, onclick: () => openStep(i), onkeydown: (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { openStep((i + d + 4) % 4); tabs[step].focus(); } } }, h('i', null, String(i + 1)), n));
  const panes = steps.map(([, el], i) => h('div', { role: 'tabpanel', id: `step${i}`, 'aria-labelledby': `tab${i}` }, el));
  const next = h('button', { type: 'button', class: 'btn', onclick: () => { openStep(step + 1); tabs[step].focus(); form.scrollIntoView({ block: 'start' }); } });
  function openStep(i) {
    step = i;
    tabs.forEach((b, k) => { b.setAttribute('aria-selected', String(k === i)); b.tabIndex = k === i ? 0 : -1; panes[k].hidden = k !== i; });
    next.hidden = i === 3; next.textContent = $`Далі: ${steps[i + 1]?.[0].toLowerCase()}`;
  }
  function keep() { if (draft.keep({ title: title.value, subject: subject.value, type, lang: speech, look, levels, voices })) kept.textContent = $('Чернетку збережено на цьому пристрої'); }
  function restore(d) {
    // Спершу складаємо весь вміст: якщо чернетка зіпсована, відкрита вправа лишається цілою.
    const parts = Object.entries(d.levels).map(([l, v]) => [l, fresh(v)]); if (!d.levels.base) throw new Error($('Чернетку не вдалося відновити'));
    title.value = d.title; subject.value = d.subject; type = d.type; look = cleanLook(d.look, isKid(type)); styled = dirty = true; speech = tongue.value = d.lang; picsSpeak(speech);
    for (const k of Object.keys(voices)) delete voices[k]; Object.assign(voices, d.voices);
    for (const l of Object.keys(levels)) { delete levels[l]; delete made[l]; }
    for (const [l, v] of parts) levels[l] = v;
    at = 'base'; c = levels.base; known(); drawTypes(); syncLevel(); drawLevels(); draw(); drawLook(); openStep(1); show();
  }
  const form = h('div', { class: 'maker-form', oninput: () => { dirty = true; later(); }, onchange: later }, h('div', { class: 'tabs', role: 'tablist', 'aria-label': $('Кроки') }, tabs), panes);
  known(); openStep(step); syncLevel(); drawLevels(); draw(); drawLook();
  setGuard(() => { if (dirty) keep(); return dirty && $('Вправу ще не збережено. Чернетка лишиться на цьому пристрої. Вийти?'); });
  return h('div', { class: 'page wide' }, link($('До вправ'), '/activities', 'back'), head(id ? $('Редагування вправи') : $('Конструктор вправи'), id ? $('Зміни не вплинуть на завдання, які вже задані.') : null), draftBar(draft, restore),
    h('div', { class: 'maker' }, form, h('aside', { 'aria-label': $('Живий перегляд') }, h('h2', null, $('Живий перегляд')), preview, note)),
    h('div', { class: 'sticky' }, btn($('Зберегти'), save(() => '/activities'), 'main'), btn($('Зберегти й переглянути'), save((x) => `/activities/${x}/preview`), 'see'), next, kept, err));
}

// ── Класи ──
export async function classes() {
  const list = await get('/classes');
  const create = () => { const n = h('input', { maxlength: 60, placeholder: $('7-Б') }); modal($('Новий клас'), field($('Назва'), n), { ok: $('Створити клас'), onok: async () => { const r = await post('/classes', { name: n.value }); go(`/classes/${r.id}`); } }); };
  return h('div', { class: 'page' }, head($('Класи'), null, list.length > 0 && btn($('Створити клас'), create, 'main')), list.length ? h('ul', { class: 'classes' }, list.map((c) => h('li', null,
    h('div', { class: 'class-photo', 'aria-hidden': 'true' }, c.faces.map((x) => heroPic(x)), c.students > c.faces.length && h('b', { class: 'num' }, `+${c.students - c.faces.length}`)),
    h('h2', null, link(c.name, `/classes/${c.id}`)), h('div', { class: 'meta' }, h('span', null, pl(c.students, $('учень'), $('учні'), $('учнів'), '🎓')), h('span', null, pl(c.assignments, $('завдання'), $('завдання'), $('завдань')))),
    h('div', { class: 'row' }, h('span', { class: 'soft small' }, $('Код')), h('span', { class: 'code' }, c.code)))))
    : vacant('school', '🏫', $('Створіть перший клас'), $('Кожен клас отримує код. Учні вводять його у своєму кабінеті й одразу бачать ваші завдання.'), btn($('Створити клас'), create, 'main big')), binLine());
}
const csv = (r) => saveCsv(journalSpan === 'all' ? $`Журнал ${r.name}` : $`Журнал ${r.name}, ${SPANS[journalSpan]}`, [[$('Учень'), ...r.assignments.map((a) => a.title), $('Середня')], ...r.students.map((s) => [s.name, ...s.grades.map((g) => (g === null ? '' : gradeText(g))), gradeText(s.avg, true).replace('–', '')])]);
let journalOrder = 'name', journalSpan = 'all';
export async function classPage(id) {
  const r = await get(`/classes/${id}${spanQuery(journalSpan)}`);
  const span = h('select', { 'aria-label': $('Період журналу'), onchange: () => { journalSpan = span.value; refresh(); } }, Object.entries(SPANS).map(([k, n]) => h('option', { value: k, selected: k === journalSpan }, n)));
  const ORDER = { name: [$('За прізвищем'), (a, b) => a.name.localeCompare(b.name, 'uk')], low: [$('Спершу нижчі оцінки'), (a, b) => (a.avg ?? 99) - (b.avg ?? 99)], high: [$('Спершу вищі оцінки'), (a, b) => (b.avg ?? -1) - (a.avg ?? -1)] };
  const body = h('tbody'), box = h('div', { class: 'scroll' }), into = (t) => { box.append(t); return box; }, order = h('select', { 'aria-label': $('Порядок учнів'), onchange: () => { journalOrder = order.value; sortRows(); } }, Object.entries(ORDER).map(([k, [n]]) => h('option', { value: k, selected: k === journalOrder }, n)));
  const sortRows = () => body.replaceChildren(...[...r.students].sort(ORDER[journalOrder][1]).map(studentRow));
  const manage = (s) => {
    const d = modal(s.name, h('div', { class: 'stack' }, h('p', { class: 'soft' }, $`Логін: ${s.login}`),
      s.own && btn($('Виправити ім’я'), () => { d.close(); const n = h('input', { value: s.name, maxlength: 80 }); modal($('Ім’я учня'), field($('Прізвище та ім’я'), n, $('Логін залишиться той самий')), { onok: async () => { await api('PATCH', `/classes/${id}/students/${s.id}`, { name: n.value }); refresh(); } }); }),
      btn($('Видати новий пароль'), async () => {
        const p = await post(`/classes/${id}/students/${s.id}/password`);
        d.close(); modal($('Новий пароль'), h('div', { class: 'stack' }, h('p', null, $`Передайте його учневі (${s.name}). Старий пароль більше не діє, і вдруге цей не показуватиметься.`), h('p', null, h('span', { class: 'code' }, p.password))), { ok: $('Готово'), cancel: null });
      }),
      btn($('Прибрати з класу'), () => { d.close(); ask($('Прибрати учня з класу?'), $`${s.name} більше не бачитиме завдань класу. Якщо приєднається знову, результати повернуться.`, $('Прибрати'), async () => { await api('DELETE', `/classes/${id}/students/${s.id}`); refresh(); }); }, s.own ? '' : 'danger'),
      s.own && btn($('Видалити кабінет учня'), () => { d.close(); ask($('Видалити кабінет учня назавжди?'), $`${s.name}: зникнуть логін, усі результати, герой і нагороди. Відновити їх буде неможливо.`, $('Видалити назавжди'), async () => { await post(`/classes/${id}/students/${s.id}/delete`); refresh(); }); }, 'danger')), { ok: $('Закрити'), cancel: null });
  };
  const studentRow = (s) => h('tr', null, h('td', null, link(s.name, `/students/${s.id}`)), s.grades.map((g, i) => h('td', { class: 'g num' }, g !== null ? isKid(r.assignments[i].type) ? stars(g) : h('span', { style: shade(g) }, gradeText(g))
          : h('span', { class: 'soft', title: r.assignments[i].due && r.assignments[i].due < serverNow() ? $('Не здано') : $('Ще не здано') }, '–'))), h('td', { class: 'r num' }, h('b', null, gradeText(s.avg, true))), h('td', { class: 'r' }, btn($('Керувати'), () => manage(s), 'quiet', { 'aria-label': $`Керувати: ${s.name}` })));
  if (r.students.length) sortRows();
  // Журнал довгий: спершу видно найновіші завдання, старіші — ліворуч. На широкому екрані вміщається й середня оцінка.
  requestAnimationFrame(() => requestAnimationFrame(() => { const last = [...box.querySelectorAll('th.a')].at(-1); if (last) box.scrollLeft = box.clientWidth < 600 ? last.offsetLeft + last.offsetWidth - box.clientWidth : box.scrollWidth; }));
  const rename = () => { const n = h('input', { value: r.name, maxlength: 60 }); modal($('Перейменувати клас'), field($('Назва'), n), { onok: async () => { await api('PATCH', `/classes/${id}`, { name: n.value }); refresh(); } }); };
  return h('div', { class: 'page' }, link($('До класів'), '/classes', 'back'),
    head(r.name, h('span', null, $('Код для учнів '), h('span', { class: 'code' }, r.code)),
      btn($('Додати учнів'), () => rosterDialog(r, r.students), 'main'), r.students.length > 0 && btn($('Картки для входу'), () => cardsDialog(r, r.students)), r.students.length > 0 && r.assignments.length > 0 && btn($('Завантажити CSV'), () => csv(r), 'quiet'), r.students.length > 0 && link($('Грамоти'), `/classes/${id}/diplomas`, 'btn quiet'), r.students.length > 0 && r.assignments.length > 0 && link($('Звіти для батьків'), `/classes/${id}/reports`, 'btn quiet'), btn($('Перейменувати'), rename, 'quiet'),
      btn($('Видалити клас'), () => ask($('Видалити клас?'), $`Клас «${r.name}» разом із завданнями й результатами перейде в кошик. Повернути його можна протягом 30 днів.`, $('Видалити клас'), () => toBin(`/classes/${id}`, $('Клас видалено'), () => go('/classes'))), 'quiet danger')),
    !r.students.length ? vacant('meadow', '🎒', $('У класі ще немає учнів'), $`Вставте список класу, і сайт підготує картки з логінами для друку. Або попросіть учнів зареєструватися самим і ввести код ${r.code}.`, btn($('Додати учнів списком'), () => rosterDialog(r, r.students), 'main big'))
      : h('section', { class: 'sheet' }, h('div', { class: 'jour-top' }, h('div', null, h('h2', null, $('Журнал')), h('p', { class: 'soft small' }, $('Найкраща оцінка за кожне завдання. Темніший колір означає вищу оцінку.'))), h('div', { class: 'row' }, r.all > 1 && span, r.students.length > 2 && order)), r.all > 0 && !r.assignments.length && h('p', { class: 'soft' }, $('За цей період завдань не задавали.')), into(h('table', { class: 'grid' },
        h('thead', null, h('tr', null, h('th', null, $('Учень')), r.assignments.map((a) => h('th', { class: 'a' }, h('a', { href: `/assignments/${a.id}`, title: a.title }, a.title))), h('th', { class: 'r' }, $('Середня')), h('th', null, h('span', { class: 'sr' }, $('Дії'))))),
        body))));
}

// ── Завдання ──
const status = (a) => opensTag(a) || (a.due && a.due < serverNow() ? h('span', { class: 'tag' }, $`Завершено ${day(a.due)}`) : h('span', { class: 'tag good' }, a.due ? $`Триває до ${dateTime(a.due)}` : $('Без терміну')));
/** Вибір пам’ятається, доки сайт відкрито: після перегляду завдання вчитель повертається до того самого списку. */
const sift = { cls: '', state: '', q: '' }, PAGE = 40;
const over = (a) => !!a.due && a.due < serverNow();
export async function assignments() {
  const list = await get('/assignments');
  return h('div', { class: 'page' }, head($('Задані завдання'), $('Що отримали класи й хто вже здав'), list.length > 0 && link($('Задати вправу'), '/activities', 'btn main')), list.length ? assignmentList(list)
    : vacant('space', '🚀', $('Ще нічого не задано'), $('Відкрийте вправу й натисніть «Задати класу».'), link($('До вправ'), '/activities', 'btn main big')), binLine());
}
function assignmentList(list) {
  const row = (a) => h('li', null, cell(a.look.bg, a.pic ?? kindOf(a.type)[2]),
    h('div', null, link(a.title, `/assignments/${a.id}`, 't'), h('div', { class: 'meta' }, h('span', null, a.class_name), h('span', null, typeName(a.type)), h('span', null, $`Задано ${day(a.created)}`), status(a))),
    h('div', { style: 'min-width:130px' }, h('span', { class: 'small num' }, $`Здали ${a.done} з ${a.students}`), h('div', { class: 'meter', style: 'margin-top:4px' }, h('i', { style: `width:${a.students ? (a.done / a.students) * 100 : 0}%` }))));
  const out = h('div'), classes = [...new Set(list.map((a) => a.class_name))].sort((a, b) => a.localeCompare(b, locale(), { numeric: true }));
  if (list.length < 9) { Object.assign(sift, { cls: '', state: '', q: '' }); return h('div', { class: 'sheet' }, h('ul', { class: 'list pictured' }, list.map(row))); }
  if (!classes.includes(sift.cls)) sift.cls = '';
  let most = PAGE;
  const STATES = [['', $('Усі')], ['now', $('Тривають')], ['over', $('Завершені')]], seg = h('div', { class: 'seg', role: 'group', 'aria-label': $('Стан завдання') });
  const draw = () => {
    const q = plain(sift.q).trim(), near = list.filter((a) => (!sift.cls || a.class_name === sift.cls) && (!q || plain(`${a.title} ${a.subject ?? ''} ${typeName(a.type)}`).includes(q))), found = near.filter((a) => !sift.state || over(a) === (sift.state === 'over'));
    seg.replaceChildren(...STATES.map(([k, n]) => h('button', { type: 'button', 'aria-pressed': String(sift.state === k), onclick: (e) => { sift.state = k; most = PAGE; draw(); seg.children[STATES.findIndex(([x]) => x === k)].focus(); } }, n, ' ', h('span', { class: 'num' }, String(near.filter((a) => !k || over(a) === (k === 'over')).length)))));
    out.replaceChildren(found.length ? h('div', { class: 'sheet' }, h('ul', { class: 'list pictured' }, found.slice(0, most).map(row)), found.length > most && h('p', { class: 'more' }, btn($`Показати ще ${Math.min(PAGE, found.length - most)}`, () => { most += PAGE; draw(); })))
      : h('div', { class: 'empty' }, h('h2', null, $('Нічого не знайдено')), btn($('Показати всі завдання'), () => { Object.assign(sift, { cls: '', state: '', q: '' }); search.value = ''; pick.value = ''; draw(); }, 'main')));
  };
  const search = h('input', { type: 'search', value: sift.q, placeholder: $('Пошук за назвою або темою'), 'aria-label': $('Пошук завдань'), oninput: () => { sift.q = search.value; most = PAGE; draw(); } });
  const pick = h('select', { 'aria-label': $('Клас'), onchange: () => { sift.cls = pick.value; most = PAGE; draw(); } }, h('option', { value: '' }, $('Усі класи')), classes.map((c) => h('option', { value: c, selected: c === sift.cls }, c)));
  draw();
  return h('div', null, h('div', { class: 'cat-top' }, seg, search, classes.length > 1 && pick), out);
}
export async function assignmentPage(id) {
  const [r, answers] = await Promise.all([get(`/assignments/${id}`), get(`/assignments/${id}/answers`)]);
  const done = r.students.filter((s) => s.best);
  const kpi = (v, t, pic) => h('div', null, pic && picture(pic, '', ''), h('b', { class: 'num' }, v), h('span', { class: 'small' }, t));
  const relevel = () => {
    const picks = Object.fromEntries(r.students.filter((s) => s.level).map((s) => [s.id, s.level]));
    modal($('Рівні учнів'), h('div', { class: 'stack levels' }, h('p', { class: 'small soft' }, $('Новий рівень діє з наступної спроби. Учні не бачать, який у них рівень.')), h('div', { class: 'lev-list' }, levelTable(r.students, r.variants, picks))), { onok: async () => { await api('PATCH', `/assignments/${id}`, { levels: picks }); refresh(); } });
  };
  return h('div', { class: 'page' }, link($('До завдань'), '/assignments', 'back'),
    head(r.title, h('span', { class: 'meta' }, h('span', null, r.class_name), h('span', null, typeName(r.type)), h('span', null, r.max_attempts ? pl(r.max_attempts, $('спроба'), $('спроби'), $('спроб')) : $('Спроби без обмежень')), r.time_limit && h('span', null, $`${r.time_limit / 60} хв`), status(r)),
      done.length < r.students.length && !(r.due && r.due < serverNow()) && !(r.opens > serverNow()) && btn($('Нагадати'), () => remindDialog(r)), btn($('Термін і слово'), () => termDialog(r)), done.length > 0 && link($('Грамоти'), `/assignments/${id}/diplomas`, 'btn'), r.variants.length > 0 && btn($('Рівні учнів'), relevel), btn($('Видалити'), () => ask($('Видалити завдання?'), $('Воно перейде в кошик разом із результатами учнів. Повернути його можна протягом 30 днів.'), $('Видалити завдання'), () => toBin(`/assignments/${id}`, $('Завдання видалено'), () => go('/assignments'))), 'quiet danger')),
    said(r.note),
    h('div', { class: 'kpis' }, kpi($`${done.length} з ${r.students.length}`, $('учнів здали'), '🎓'), kpi(gradeText(r.avg, true), $('середня оцінка'), '⭐'), kpi(r.duration === null ? '–' : clock(r.duration), $('середній час'), '⏰')),
    !r.students.length ? h('div', { style: 'margin-bottom:20px' }, vacant('school', '🎒', $('У цьому класі ще немає учнів'), $('Додайте їх списком або дайте код класу. Завдання вже чекає: воно з’явиться в кожного, хто приєднається.'), link($('Додати учнів'), `/classes/${r.class_id}`, 'btn main'))) : !done.length ? h('div', { style: 'margin-bottom:20px' }, vacant('meadow', '🌱', $('Робіт поки немає'), $('Щойно хтось із учнів здасть завдання, тут з’явиться аналіз запитань.'))) : h('div', { class: 'two' },
      h('section', { class: 'sheet' }, h('h2', null, $('Аналіз запитань')), h('p', { class: 'soft small' }, $('Від найважчого, за першою спробою кожного учня')), itemList([...r.items].sort((a, b) => a.correct / a.total - b.correct / b.total)), r.hard > 0 && h('p', { class: 'unfold' }, btn($('Зібрати вправу з найважчих'), async () => { const x = await post(`/assignments/${id}/hard`, {}); toast($('Вправу для повторення створено')); go(`/activities/${x.id}/edit`); }))),
      h('section', { class: 'sheet', style: 'align-self:start' }, h('h2', null, $('Рівні досягнень')), levelBars(r.levels))),
    answerTable(answers, r.type),
    r.students.length > 0 && h('section', { class: 'sheet' }, h('h2', null, $('Учні')), h('div', { class: 'scroll' }, rows(h('table', null,
      h('thead', null, h('tr', null, h('th', null, $('Учень')), h('th', null, $('Здано')), h('th', { class: 'r' }, $('Правильно')), h('th', { class: 'r' }, $('Спроб')), h('th', { class: 'r' }, $('Час')), h('th', { class: 'r' }, $('Оцінка')), h('th', null, h('span', { class: 'sr' }, $('Коментар'))))),
      h('tbody', null, r.students.map((s) => h('tr', null, h('td', null, link(s.name, `/students/${s.id}`), s.level && h('span', { class: 'tag lev' }, LEVELS[s.level]), s.comment && h('p', { class: 'small soft said-in' }, s.comment)), s.best
        ? [h('td', null, dateTime(s.best.finished)), h('td', { class: 'r num', 'data-l': $('Правильно') }, $`${s.best.score} з ${s.best.max}`), h('td', { class: 'r num', 'data-l': $('Спроб') }, String(s.best.count)), h('td', { class: 'r num', 'data-l': $('Час') }, clock(s.best.duration)), h('td', { class: 'r g' }, mark(s.best.grade, r.type))]
        : h('td', { colspan: 5 }, s.playing ? h('span', { class: 'tag' }, $('Виконує')) : r.due && r.due < serverNow() ? h('span', { class: 'tag bad' }, $('Не здано')) : h('span', { class: 'soft' }, $('Ще не почато'))),
        h('td', { class: 'r' }, btn(s.comment ? $('Змінити коментар') : $('Коментар'), () => commentDialog(id, s), 'quiet', { 'aria-label': $`Коментар: ${s.name}` }))))))))));
}

export async function studentPage(id) {
  const r = await get(`/students/${id}`);
  return h('div', { class: 'page' }, h('a', { class: 'back', href: '#', onclick: (e) => { e.preventDefault(); history.back(); } }, $('Назад')),
    head(r.name, r.reasons.length ? h('span', { class: 'row' }, r.reasons.map(reason)) : $('Результати у ваших класах'), r.drill.left + r.drill.fixed + r.memory.n > 0 && h('div', { class: 'small soft' }, r.drill.left + r.drill.fixed > 0 && h('div', null, $`Робота над помилками: виправлено ${r.drill.fixed}, залишилося ${r.drill.left}`), r.memory.n > 0 && h('div', null, $`Розминки: ${pl(r.memory.days, $('день'), $('дні'), $('днів'))}, пригадано ${r.memory.ok} з ${r.memory.n}`)), link($('Звіт для батьків'), `/students/${id}/month`, 'btn')),
    r.done && r.results.every((x) => isKid(x.type)) ? readiness(r) : r.total ? statBlocks(r, { mistakesTitle: $('Останні помилки'), resultHref: (x) => `/assignments/${x.id}` }) : vacant('forest', '🎒', $('Завдань ще не було'), $('Задайте вправу класу, у якому навчається учень.'), link($('До вправ'), '/activities', 'btn main')),
    r.done > 0 && daysBoard(r.calendar, $('Коли займається')));
}

/** Звіт про підготовку до школи: за напрямами, без балів. */
function readiness(r) {
  const rows = Object.entries(SKILLS).map(([k, [name, icon]]) => {
    const list = r.results.filter((x) => skillOf(x.type) === k);
    return { name, icon, n: list.length, avg: list.length ? list.reduce((n, x) => n + starsOf(x.grade), 0) / list.length : 0 };
  });
  return [h('div', { class: 'two' },
    h('section', { class: 'sheet' }, h('h2', null, $('Успіхи за напрямами')), h('p', { class: 'soft small' }, $('Середня кількість зірок за напрямами. Обведення, пари й лабіринт зараховуються, коли дитина їх завершила.')),
      bars(rows.filter((x) => x.n).map((x) => ({ label: x.name, value: x.avg, note: $`${fmt(x.avg)} з 3`, title: pl(x.n, $('вправа'), $('вправи'), $('вправ')) })), 3),
      rows.some((x) => !x.n) && h('p', { class: 'small', style: 'margin-top:16px' }, $`Ще не пробували: ${rows.filter((x) => !x.n).map((x) => x.name.toLowerCase()).join(', ')}.`)),
    h('section', { class: 'sheet' }, h('h2', null, $('Виконані вправи')), h('ul', { class: 'list' }, r.results.map((x) => h('li', { class: 'keep' }, link(x.title, `/assignments/${x.id}`, 't'), stars(x.grade)))))),
  r.mistakes.length > 0 && h('section', { class: 'sheet' }, h('h2', null, $('Що повторити разом')), mistakesList(r.mistakes))];
}
