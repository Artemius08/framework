// Вправа за посиланням: спершу ім’я, потім гра. Облікового запису не потрібно.
import { $ } from './i18n.js';
import { h, clip, link, btn, get, post, go, refresh, field, modal, ask, toast, api, picture, pl, clock, mark, stars, isKid, head, vacant, dateTime, rich, rows } from './ui.js';
import { player, resultView } from './player.js';
import { airOf } from './stage.js';
import { bgStyle } from './looks.js';
import { qr } from './qr.js';
import { sendAnswer, sendFinish, withQueue } from './offline.js';
import { setScale } from './scale.js';
import { savedNote } from './student.js';

export const nameKey = 'klitynka-name';
const remembered = () => { try { return localStorage.getItem(nameKey) ?? ''; } catch { return ''; } };
export const remember = (v) => { try { localStorage.setItem(nameKey, v); } catch { /* приватний режим */ } };

/** Адреса сайту для інших пристроїв. */
export async function siteBase() {
  const { base } = await get('/base');
  return base ?? location.origin;
}
export const isLocal = (base) => /\/\/(localhost|127\.|\[::1\])/.test(base);
export const localNote = () => h('p', { class: 'note' }, $('Зараз сайт видно лише на цьому комп’ютері. Щоб учні відкрили його зі своїх телефонів, запустіть сайт файлом START-KLAS (телефони мають бути в тій самій мережі Wi-Fi).'));

// ── Добірка: хто саме проходить, пам’ятає цей пристрій. ──
const visitKey = (code) => `klitynka-kit-${code}`;
export const visitIn = (code) => { try { return localStorage.getItem(visitKey(code)); } catch { return null; } };
export const forgetVisit = (code) => { try { localStorage.removeItem(visitKey(code)); } catch { /* сховище вимкнено */ } };
export async function startKit(code, activity, name, visit = visitIn(code)) {
  const r = await post(`/kit/${code}/start`, { activity, name, visit });
  try { localStorage.setItem(visitKey(code), r.visit); } catch { /* сховище вимкнено */ }
  go(`/r/${r.token}`);
}

/** Екран входу на тлі сцени: для посилання та для гри. */
export function gate(look, title, sub, fields, submit, onsubmit) {
  const err = h('p', { class: 'err', role: 'alert' }), b = h('button', { class: 'btn main big' }, submit);
  return h('div', { class: 'gate', style: look?.bg && look.bg !== 'zoshyt' ? bgStyle(look.bg) : 'background-image:url(/bg/meadow.webp)' }, airOf(look?.bg && look.bg !== 'zoshyt' ? look.bg : 'meadow', look?.motion),
    h('div', { class: 'gate-card' }, h('h1', null, title), sub && h('p', { class: 'soft' }, sub), h('form', { class: 'stack', novalidate: true, onsubmit: async (e) => {
      e.preventDefault(); b.disabled = true; err.textContent = '';
      try { await onsubmit(Object.fromEntries(new FormData(e.target))); } catch (x) { err.textContent = x.message; } finally { b.disabled = false; }
    } }, fields, err, b)));
}
export const nameField = (max) => h('input', { name: 'name', maxlength: max, autocomplete: 'name', value: remembered() });

/** Під полем з іменем: дитині без кабінету досить самого імені. */
export const dataNote = () => h('p', { class: 'small soft' }, $('Прізвище писати не обов’язково: досить імені. Що зберігає сайт: '), link($('приватність'), '/privacy'));

export async function open(code) {
  const a = await get(`/share/${code}`);
  return gate(a.look, a.title, $`${pl(a.items, $('завдання'), $('завдання'), $('завдань'))}. Реєстрація не потрібна`, [field($('Прізвище та ім’я'), nameField(60), a.board ? $('Учитель побачить його повністю, інші учні в таблиці результатів — скорочено: Софія Б.') : $('Його побачить учитель поруч із результатом')), dataNote()], $('Почати'),
    async ({ name }) => { const r = await post(`/share/${code}/start`, { name }); remember(name.trim()); go(`/r/${r.token}`); });
}
/** Таблиця результатів під вправою, пройденою за посиланням. */
const board = (b) => h('section', { class: 'sheet toplist' }, h('h2', null, $('Таблиця результатів')), h('p', { class: 'small soft' }, b.total > 10 ? $`Десять найкращих із ${b.total}. За однакового результату вище той, хто швидший` : $('За однакового результату вище той, хто швидший')),
  h('ol', null, b.rows.map((x) => h('li', { class: x.me ? 'me' : '' }, x.place <= 3 ? picture(['🥇', '🥈', '🥉'][x.place - 1], '', $`${x.place} місце`) : h('b', { class: 'num' }, String(x.place)), h('span', null, x.name, x.me && h('i', null, $('ви'))), h('span', { class: 'num' }, $`${x.score} з ${x.max}`), h('span', { class: 'num soft' }, clock(x.ms))))));
/** Після вправи з добірки: одразу до наступної або до переліку. */
const kitSteps = (k) => [link(k.next ? $`Добірка: ${k.done} з ${k.total}` : $('До добірки'), `/c/${k.code}`, k.next ? 'btn' : 'btn main'), k.next && btn($`Далі: ${k.next.title}`, () => startKit(k.code, k.next.id, '', k.visit).catch((e) => toast(e.message)), 'main')];
let justDone = null;
export async function run(key, alive) {
  const at = `/run/${key}`, a = withQueue(at, await get(at)); setScale(a.scale);
  const root = h('div', { class: 'page' }, h('div', { class: 'head' }, h('div', null, h('h1', null, a.title), h('p', { class: 'soft' }, a.name))));
  if (a.state === 'done') {
    const fresh = justDone?.key === key, game = fresh ? justDone.game : null; justDone = null;
    const mine = a.board?.rows.find((x) => x.me);
    root.append(resultView({ ...a, fresh, game, prize: mine && a.board.total > 1 && h('p', { class: 'place' }, $`Ваше місце: ${mine.place} з ${a.board.total}`) }, ...(a.kit ? kitSteps(a.kit) : [a.share && link($('Пройти ще раз'), `/s/${a.share}`, 'btn'), link($('Інші вправи'), '/training', 'btn main')])));
    if (a.board) root.append(board(a.board));
    return root;
  }
  if (a.waiting) { root.append(savedNote()); return root; }
  root.append(player(a, {
    answered: a.answered, check: (item, answer) => sendAnswer(at, item, answer), hint: (item, options) => post(`/run/${key}/hint`, { item, options }),
    finish: async (_, game) => { const sent = await sendFinish(at); justDone = { key, game }; if (alive()) { if (sent) refresh(); else root.replaceChildren(savedNote()); } },
  }));
  return root;
}

// ── Для вчителя ──
/** Якщо копіювати не дозволено, текст лишається виділеним: його можна скопіювати самому. */
export const copy = async (input, text, done) => { const ok = await clip(text); input.select(); toast(ok ? done : $('Не вдалося скопіювати')); };
/** Кнопки «надіслати»: звичайні посилання месенджерів, чужих програм на сторінці немає. */
export const sendLinks = (url, text) => {
  const q = encodeURIComponent, both = q(`${text} ${url}`), a = (name, href) => h('a', { class: 'btn', href, target: '_blank', rel: 'noopener noreferrer' }, name);
  return h('div', { class: 'send', role: 'group', 'aria-label': $('Надіслати') }, navigator.share && btn($('Поділитися…'), () => navigator.share({ title: text, url }).catch(() => {})),
    a('Viber', `viber://forward?text=${both}`), a('Telegram', `https://t.me/share/url?url=${q(url)}&text=${q(text)}`), a('WhatsApp', `https://wa.me/?text=${both}`), a('Google Classroom', `https://classroom.google.com/share?url=${q(url)}`));
};
/** Код для сайту школи чи блогу: вправа відкривається просто на чужій сторінці. */
const embedCode = (url, title) => `<iframe src="${url}" title="${title.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')}" style="width:100%;height:680px;border:0;border-radius:16px" allow="fullscreen; autoplay" loading="lazy"></iframe>`;
export async function shareDialog(a) {
  const [{ share, board: shown, kid }, base] = await Promise.all([post(`/activities/${a.id}/share`, { on: true }), siteBase()]);
  const table = h('input', { type: 'checkbox', checked: shown, onchange: async () => { try { await post(`/activities/${a.id}/share`, { on: true, board: table.checked }); toast(table.checked ? $('Учні бачитимуть таблицю результатів') : $('Таблицю результатів приховано')); } catch (e) { table.checked = !table.checked; toast(e.message); } } });
  const url = `${base}/s/${share}`, input = h('input', { value: url, readonly: true, 'aria-label': $('Посилання'), onfocus: (e) => e.target.select() });
  const code = h('textarea', { readonly: true, rows: 3, 'aria-label': $('Код для сайту'), value: embedCode(url, a.title), onfocus: (e) => e.target.select() });
  const d = modal($`Посилання на «${a.title}»`, h('div', { class: 'sharebox' }, qr(url), h('div', { class: 'stack' }, h('p', null, $('Учні наводять камеру на код або відкривають посилання, пишуть ім’я і проходять вправу. Реєстрація їм не потрібна.')), input,
    h('div', { class: 'row' }, btn($('Скопіювати'), () => copy(input, url, $('Посилання скопійовано')), 'main'), h('a', { class: 'btn', href: `/activities/${a.id}/runs`, onclick: () => d.close() }, $('Хто пройшов'))),
    !isLocal(base) && sendLinks(url, a.title),
    !kid && h('label', { class: 'check' }, table, h('span', null, $('Показувати учням таблицю результатів'), h('small', { class: 'soft', style: 'display:block' }, $('Після вправи учень побачить своє місце. Імена скорочено: Софія Б.')))),
    isLocal(base) ? localNote() : h('details', { class: 'small' }, h('summary', null, $('Вставити на сайт школи або блог')), h('div', { class: 'stack', style: 'margin-top:10px' }, code, h('div', null, btn($('Скопіювати код'), () => copy(code, code.value, $('Код скопійовано')))))),
    btn($('Закрити доступ за посиланням'), () => ask($('Закрити доступ?'), $('Посилання, яке ви вже надіслали, перестане працювати. Якщо відкриєте доступ знову, адреса буде інша. Результати учнів залишаться.'), $('Закрити доступ'), async () => { await post(`/activities/${a.id}/share`, { on: false }); d.close(); toast($('Посилання більше не діє')); }), 'quiet danger'))), { ok: $('Готово'), cancel: null });
  d.classList.add('wide-dialog');
}
export async function runs(id) {
  const r = await get(`/activities/${id}/runs`), done = r.runs.filter((x) => x.finished);
  const wrong = (x) => modal(x.name, x.wrong.length ? h('ul', { class: 'items' }, x.wrong.map((w) => h('li', null, h('b', null, rich(w.prompt)), h('div', { class: 'small' }, h('span', { class: 'err' }, w.given ? [$('Відповідь: '), rich(w.given)] : $('Без відповіді')), h('span', { class: 'ok' }, $(' Правильно: '), rich(w.answer)))))) : h('p', null, $('Усі відповіді правильні.')), { ok: $('Закрити'), cancel: null });
  return h('div', { class: 'page' }, link($('До вправ'), '/activities', 'back'), head(r.title, $('Хто пройшов вправу за посиланням'), btn(r.share ? $('Посилання й QR-код') : $('Відкрити доступ'), () => shareDialog({ id, title: r.title }), 'main')),
    !r.runs.length ? vacant('mountains', '🎯', $('Ще ніхто не проходив'), $('Надішліть посилання учням або покажіть QR-код на екрані. Результати з’являться тут самі.'), btn($('Показати QR-код'), () => shareDialog({ id, title: r.title }), 'main big'))
      : h('section', { class: 'sheet' }, h('p', { class: 'soft small' }, $`Почали ${r.runs.length}, завершили ${done.length}. Імена учні пишуть самі.`), h('div', { class: 'scroll' }, rows(h('table', null,
        h('thead', null, h('tr', null, h('th', null, $('Ім’я')), h('th', null, $('Коли')), h('th', { class: 'r' }, $('Правильно')), h('th', { class: 'r' }, $('Час')), h('th', { class: 'r' }, isKid(r.type) ? $('Зірки') : $('Оцінка')), h('th', null, h('span', { class: 'sr' }, $('Дії'))))),
        h('tbody', null, r.runs.map((x) => h('tr', null, h('td', null, h('b', null, x.name)), h('td', null, dateTime(x.started)), x.finished ? [h('td', { class: 'r num', 'data-l': $('Правильно') }, $`${x.score} з ${x.max}`), h('td', { class: 'r num', 'data-l': $('Час') }, clock(x.finished - x.started)), h('td', { class: 'r g' }, isKid(x.type) ? stars(x.grade) : mark(x.grade, x.type))] : h('td', { colspan: 3 }, h('span', { class: 'tag' }, $('Не завершено'))),
          h('td', { class: 'r' }, h('div', { class: 'row end' }, x.finished && btn($('Помилки'), () => { wrong(x); }, 'quiet'), btn($('Видалити'), async () => { await api('DELETE', `/activities/${id}/runs/${x.token}`); refresh(); }, 'quiet danger', { 'aria-label': $`Видалити результат: ${x.name}` })))))))))));
}
