// Добірка: уся папка вправ одним посиланням. Учень пише ім’я один раз і проходить вправи одну за одною.
import { $ } from './i18n.js';
import { h, link, btn, get, post, api, field, modal, ask, toast, refresh, picture, pl, mark, stars, isKid, head, empty, vacant, dateTime, cell, gradeText, kindOf, saveCsv } from './ui.js';
import { gate, nameField, dataNote, remember, siteBase, isLocal, localNote, sendLinks, copy, startKit, visitIn, forgetVisit } from './share.js';
import { qr } from './qr.js';
import { setScale } from './scale.js';
import { effect } from './stage.js';

let cheered = '';
const PIC = (a) => a.pic ?? kindOf(a.type)[2];
export async function kitPage(code) {
  const visit = visitIn(code), k = await get(`/kit/${code}${visit ? `?visit=${visit}` : ''}`); setScale(k.scale);
  if (!k.items.length) return h('div', { class: 'page' }, empty(k.title, $('У цій добірці поки немає вправ. Зазирніть пізніше.'), link($('Інші вправи'), '/training', 'btn main')));
  const kid = k.items.every((a) => isKid(a.type)), done = k.items.filter((a) => a.mine?.state === 'done'), next = k.items.find((a) => a.mine?.state !== 'done');
  if (!k.name) return gate(k.items[0].look, k.title, $`${pl(k.items.length, $('вправа'), $('вправи'), $('вправ'))}. Реєстрація не потрібна`, [field($('Прізвище та ім’я'), nameField(60), $('Напишіть один раз: учитель побачить результати всіх вправ разом')), dataNote()], $('Почати'),
    async ({ name }) => { await startKit(code, k.items[0].id, name); remember(name.trim()); });
  const start = (a) => startKit(code, a.id).catch((e) => toast(e.message)), all = done.length === k.items.length;
  const tile = (a, i) => {
    const m = a.mine, on = a === next;
    return h('li', { class: `${m?.state === 'done' ? 'ready' : ''} ${on ? 'now' : ''}` }, h('button', { type: 'button', onclick: () => start(a) }, cell(a.look.bg, PIC(a)), h('b', { class: 'k-n' }, m?.state === 'done' ? h('span', { class: 'sr' }, $('Зроблено')) : String(i + 1)),
      h('span', { class: 'k-t' }, h('strong', null, a.title), m?.state === 'done' ? h('span', { class: 'k-m' }, isKid(a.type) ? stars(m.grade) : [mark(m.grade, a.type), $`${m.score} з ${m.max}`]) : h('small', null, m ? $('Продовжити') : pl(a.items, $('завдання'), $('завдання'), $('завдань'))))));
  };
  const page = h('div', { class: 'page kit' },
    h('header', { class: 'k-top' }, h('div', null, h('h1', null, k.title), h('p', { class: 'soft' }, k.name, ' ', btn($('Це не я'), () => { forgetVisit(code); refresh(); }, 'quiet'))),
      h('div', { class: 'k-go' }, h('p', { role: 'status' }, h('b', null, $`${done.length} з ${k.items.length}`), ' ', $('зроблено')), h('progress', { max: k.items.length, value: done.length, 'aria-label': $('Скільки зроблено') }),
        all ? h('p', { class: 'k-all' }, picture('🏆', '', ''), $('Усі вправи зроблено!')) : btn(done.length ? $`Далі: ${next.title}` : $('Почати'), () => start(next), 'main big'))),
    h('ol', { class: 'k-list' }, k.items.map(tile)), all && h('p', { class: 'soft k-foot' }, $('Можна пройти будь-яку ще раз: зарахується найкращий результат.')));
  if (all && cheered !== visit) { cheered = visit; setTimeout(() => page.isConnected && effect(page, kid ? 'stars' : 'confetti'), 400); }
  return page;
}

// ── Для вчителя ──
export async function kitDialog(f) {
  const [{ code, items }, base] = await Promise.all([post(`/folders/${f.id}/share`, { on: true }), siteBase()]), url = `${base}/c/${code}`;
  const input = h('input', { value: url, readonly: true, 'aria-label': $('Посилання'), onfocus: (e) => e.target.select() }), list = h('ol', { class: 'k-order' });
  const move = async (i, d, e) => { const [x] = items.splice(i, 1); items.splice(i + d, 0, x); const key = e.currentTarget.dataset.d; draw(); (list.children[i + d].querySelector(`[data-d="${key}"]:not(:disabled)`) ?? list.children[i + d].querySelector('button:not(:disabled)')).focus(); try { await post(`/folders/${f.id}/share`, { on: true, order: items.map((a) => a.id) }); } catch (x2) { toast(x2.message); } };
  const draw = () => list.replaceChildren(...items.map((a, i) => h('li', null, h('span', null, a.title),
    h('button', { type: 'button', class: 'btn quiet', 'data-d': 'up', disabled: i === 0, 'aria-label': $`Вище: ${a.title}`, onclick: (e) => move(i, -1, e) }, '↑'), h('button', { type: 'button', class: 'btn quiet', 'data-d': 'down', disabled: i === items.length - 1, 'aria-label': $`Нижче: ${a.title}`, onclick: (e) => move(i, 1, e) }, '↓'))));
  draw();
  const d = modal($`Добірка «${f.name}»`, h('div', { class: 'sharebox' }, qr(url), h('div', { class: 'stack' }, h('p', null, $('Одне посилання на всю папку. Учні пишуть ім’я один раз і проходять вправи по черзі, а ви бачите всі результати в одній таблиці.')), input,
    h('div', { class: 'row' }, btn($('Скопіювати'), () => copy(input, url, $('Посилання скопійовано')), 'main'), h('a', { class: 'btn', href: `/folders/${f.id}/runs`, onclick: () => d.close() }, $('Хто пройшов'))),
    isLocal(base) ? localNote() : sendLinks(url, f.name),
    items.length > 1 && h('details', null, h('summary', null, $('Порядок вправ')), list),
    btn($('Закрити доступ за посиланням'), () => ask($('Закрити доступ?'), $('Посилання, яке ви вже надіслали, перестане працювати. Якщо відкриєте доступ знову, адреса буде інша. Результати учнів залишаться.'), $('Закрити доступ'), async () => { await post(`/folders/${f.id}/share`, { on: false }); d.close(); toast($('Посилання більше не діє')); }), 'quiet danger'))), { ok: $('Готово'), cancel: null });
  d.classList.add('wide-dialog');
}
export async function kitRuns(id) {
  const r = await get(`/folders/${id}/runs`), share = () => kitDialog(r), when = (x) => dateTime(x.started);
  const csv = () => saveCsv($`Добірка ${r.name}`, [[$('Ім’я'), $('Коли'), $('Зроблено'), ...r.items.map((a) => a.title)], ...r.rows.map((x) => [x.name, when(x), $`${x.done} з ${r.items.length}`, ...x.cells.map((c) => (c?.state === 'done' ? gradeText(c.grade) : ''))])]);
  return h('div', { class: 'page' }, link($('До вправ'), '/activities', 'back'), head($`Добірка «${r.name}»`, $('Хто пройшов вправи за посиланням'), r.rows.length > 0 && btn($('Завантажити CSV'), csv), btn(r.code ? $('Посилання й QR-код') : $('Відкрити доступ'), share, 'main')),
    !r.rows.length ? vacant('mountains', '🎯', $('Ще ніхто не проходив'), $('Надішліть посилання учням або покажіть QR-код на екрані. Результати з’являться тут самі.'), btn($('Показати QR-код'), share, 'main big'))
      : h('section', { class: 'sheet' }, h('p', { class: 'soft small' }, $('У клітинці найкращий результат учня. Імена учні пишуть самі.')), h('div', { class: 'scroll' }, h('table', { class: 'k-table' },
        h('thead', null, h('tr', null, h('th', null, $('Ім’я')), h('th', { class: 'r' }, $('Зроблено')), r.items.map((a) => h('th', { class: 'r' }, link(a.title, `/activities/${a.id}/runs`))), h('th', null, h('span', { class: 'sr' }, $('Дії'))))),
        h('tbody', null, r.rows.map((x) => h('tr', null, h('td', null, h('b', null, x.name), h('small', { class: 'soft', style: 'display:block' }, when(x))), h('td', { class: 'r num' }, `${x.done} / ${r.items.length}`),
          x.cells.map((c, i) => h('td', { class: 'r' }, !c ? '–' : c.state === 'open' ? h('span', { class: 'tag' }, $('почато')) : r.items[i].kid ? stars(c.grade) : mark(c.grade))),
          h('td', { class: 'r' }, btn($('Видалити'), async () => { await api('DELETE', `/folders/${id}/runs/${x.visit}`); refresh(); }, 'quiet danger', { 'aria-label': $`Видалити результат: ${x.name}` })))))))));
}
