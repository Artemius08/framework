// Сторінка власника сайту: скільки людей, скарги, користувачі, тариф, резервні копії, голос.
import { $ } from './i18n.js';
import { h, btn, link, get, post, api, field, modal, ask, toast, refresh, head, pl, fmt, day, dateTime, typeName, rich, more, fetched } from './ui.js';
import { siteBase } from './share.js';

const mb = (n) => (n < 1073741824 ? $`${fmt(n / 1048576)} МБ` : $`${fmt(n / 1073741824)} ГБ`);
const row = (main, ...side) => h('li', null, main, h('div', { class: 'row' }, side));

function reportCard(a) {
  const look = async () => {
    const r = await get(`/owner/reports/${a.id}`);
    modal(r.title, h('ol', { class: 'items' }, r.items.map((x) => h('li', null, h('b', null, rich(x.prompt)), h('div', { class: 'small' }, $('Відповідь: '), rich(x.answer)), x.why && h('div', { class: 'small soft' }, x.why)))), { ok: $('Закрити'), cancel: null }).classList.add('wide-dialog');
  };
  const act = (keep) => async () => { await post(`/owner/reports/${a.id}`, { keep }); toast(keep ? $('Скарги знято, вправа лишається') : $('Вправу прибрано')); refresh(); };
  return row(h('div', null, h('div', { class: 't' }, a.title), h('div', { class: 'meta' }, h('span', null, typeName(a.type)), h('span', null, a.author), a.hidden && h('span', { class: 'tag bad' }, $('Прихована'))),
    h('ul', { class: 'why-list small' }, a.reasons.map((r) => h('li', null, `${day(r.created)}: ${r.reason}`)))),
  btn($('Переглянути'), look, 'quiet'), btn($('Залишити'), act(true)), btn($('Прибрати'), () => ask($('Прибрати вправу?'), $`«${a.title}» зникне зі спільної бібліотеки, і автор не зможе поділитися нею знову. У його кабінеті вона залишиться.`, $('Прибрати'), act(false)), 'danger'));
}

/** Повний тариф на місяць, на рік або без кінцевої дати. Запит учителя на цьому закрито. */
function planDialog(u, done) {
  const term = h('select', { name: 'term' }, [[1, $('На місяць')], [12, $('На рік')], [0, $('Без кінцевої дати')]].map(([v, t]) => h('option', { value: v }, t)));
  modal($('Увімкнути повний тариф'), h('div', { class: 'stack' }, h('p', null, u.name), field($('Скільки діє'), term, $('Після цієї дати кабінет сам повернеться до безкоштовного тарифу. Створене залишиться.'))), {
    ok: $('Увімкнути'), onok: async () => {
      const m = Number(term.value), d = new Date(); d.setMonth(d.getMonth() + m); d.setHours(23, 59, 59, 0);
      await api('PATCH', `/owner/users/${u.id}`, { plan: 'pro', ...(m && { until: d.getTime() }) }); toast($('Повний тариф увімкнено')); await done(); } });
}
function people() {
  const q = h('input', { type: 'search', placeholder: $('Ім’я, логін або пошта вчителя'), 'aria-label': $('Пошук користувачів') }), out = h('div', { role: 'status' });
  const resetLink = async (u) => {
    const [{ token }, base] = await Promise.all([post(`/owner/users/${u.id}/reset`), siteBase()]), input = h('input', { value: `${base}/#/reset?t=${token}`, readonly: true, 'aria-label': $('Посилання'), onfocus: (e) => e.target.select() });
    modal($('Посилання на новий пароль'), h('div', { class: 'stack' }, h('p', null, $`Передайте його особисто (${u.name}). Посилання діє добу й лише один раз.`), input), { ok: $('Готово'), cancel: null });
  };
  const patch = (u, d, note) => async () => { await api('PATCH', `/owner/users/${u.id}`, d); toast(note); await find(); };
  const find = async () => {
    const list = await get(`/owner/users?q=${encodeURIComponent(q.value)}`);
    out.replaceChildren(list.length ? h('ul', { class: 'list' }, list.map((u) => row(h('div', null, h('div', { class: 't' }, u.name), h('div', { class: 'meta' }, h('span', null, u.login), u.email && h('span', null, u.email), h('span', null, u.role === 'teacher' ? `${pl(u.activities, $('вправа'), $('вправи'), $('вправ'))}, ${pl(u.students, $('учень'), $('учні'), $('учнів'))}` : $('Учень')), h('span', null, $`з ${day(u.created)}`)),
      h('div', { class: 'meta' }, u.owner ? h('span', { class: 'tag good' }, $('Власник')) : null, u.plan === 'pro' && h('span', { class: 'tag' }, u.plan_until ? $`Повний тариф до ${day(u.plan_until)}` : $('Повний тариф')), u.blocked ? h('span', { class: 'tag bad' }, $('Заблоковано')) : null)),
    !u.owner && more($`Інші дії: ${u.name}`, btn($('Посилання на новий пароль'), () => resetLink(u), 'quiet'), u.role === 'teacher' && btn(u.plan === 'pro' ? $('Повернути безкоштовний тариф') : $('Увімкнути повний тариф'), u.plan === 'pro' ? patch(u, { plan: null }, $('Тариф змінено')) : () => planDialog(u, find), 'quiet'),
      btn(u.blocked ? $('Розблокувати') : $('Заблокувати'), u.blocked ? patch(u, { blocked: false }, $('Розблоковано')) : () => ask($('Заблокувати кабінет?'), $`${u.name} не зможе увійти, доки ви не розблокуєте. Дані залишаться.`, $('Заблокувати'), patch(u, { blocked: true }, $('Заблоковано'))), 'quiet'),
      btn($('Видалити'), () => ask($('Видалити кабінет назавжди?'), $`${u.name}: зникнуть усі дані, класи й результати. Відновити їх можна лише з резервної копії.`, $('Видалити назавжди'), async () => { await api('DELETE', `/owner/users/${u.id}`); await find(); }), 'quiet danger'))))) : h('p', { class: 'soft' }, $('Нікого не знайдено. Учня видно лише за точним логіном.')));
  };
  let wait; q.addEventListener('input', () => { clearTimeout(wait); wait = setTimeout(() => find().catch((e) => toast(e.message)), 300); });
  return { box: h('section', { class: 'sheet' }, h('h2', null, $('Користувачі')), h('div', { class: 'stack' }, q, out)), find };
}

export async function site() {
  const r = await get('/owner'), who = people(); await who.find();
  const kpi = (v, t, sub) => h('div', null, h('b', { class: 'num' }, v), h('span', { class: 'small' }, t), sub && h('span', { class: 'small' }, `, ${sub}`));
  const limits = h('input', { type: 'checkbox', checked: r.limits, onchange: async () => { try { await api('PATCH', '/owner/settings', { limits: limits.checked }); toast(limits.checked ? $('Обмеження ввімкнено') : $('Обмеження вимкнено')); } catch (e) { limits.checked = !limits.checked; toast(e.message); } } });
  const line = (name, label, note, auto) => field(label, h('input', { name, value: r.about[name] ?? '', maxlength: name === 'price' ? 80 : 120, autocomplete: auto ?? 'off' }), note);
  const about = h('form', { class: 'stack', onsubmit: async (e) => { e.preventDefault(); try { await api('PATCH', '/owner/settings', Object.fromEntries(new FormData(e.target))); toast($('Збережено')); } catch (x) { toast(x.message); } } },
    line('operator', $('Хто відповідає за сайт'), $('Ім’я або назва, як у документах. Видно на сторінках «Приватність» та «Умови»')), line('contact', $('Як із вами зв’язатися'), $('Електронна пошта або адреса сторінки. Її побачать усі')), line('host', $('Де лежать дані'), $('Хостинг і країна. Видно на сторінці «Приватність»')), line('price', $('Ціна повного тарифу'), $('Наприклад: 149 грн на місяць')), h('div', { class: 'row' }, h('button', { class: 'btn main' }, $('Зберегти')), link($('Як це виглядає'), '/pricing', 'btn')));
  const v = r.voice;
  return h('div', { class: 'page' }, head($('Сайт'), $('Цю сторінку бачить лише власник')),
    h('div', { class: 'kpis six' }, kpi(String(r.teachers), $('учителів'), r.fresh > 0 && $`нових за тиждень: ${r.fresh}`), kpi(String(r.students), $('учнів')), kpi(String(r.active), $('учителів із роботами за тиждень')), kpi(String(r.works), $('робіт здано за тиждень')), kpi(String(r.shared), $('вправ у спільній бібліотеці')), kpi(mb(r.files), $('займають файли'))),
    (r.disk.low || r.disk.short || r.disk.failed) && h('section', { class: 'sheet', role: 'alert', style: 'margin-bottom:20px' }, h('h2', null, r.disk.failed ? $('Резервну копію не зроблено') : $('На диску мало місця')),
      h('p', null, [r.disk.free !== null && $`Вільно ${mb(r.disk.free)}.`, r.disk.low && $('Учителі не можуть додавати нові фото й музику, доки місця не побільшає.'), r.disk.short && $('Старі копії доведеться видаляти раніше, ніж за два тижні.'), $('Завантажте останню копію на свій комп’ютер і збільште диск на хостингу.')].filter(Boolean).join(' '))),
    h('section', { class: 'sheet', style: 'margin-bottom:20px' }, h('h2', null, $('Скарги')), r.reports.length ? h('ul', { class: 'list' }, r.reports.map(reportCard)) : h('p', { class: 'soft' }, $('Скарг немає.'))),
    r.problems.length > 0 && h('section', { class: 'sheet', style: 'margin-bottom:20px' }, h('h2', null, $('Збої')), h('p', { class: 'soft small' }, $('Помилки сервера й браузерів відвідувачів. Перешліть цей перелік тому, хто супроводжує код.')),
      h('ul', { class: 'items plain' }, r.problems.slice(0, 20).map((x) => h('li', null, h('b', null, x.text.split('\n')[0].slice(0, 160)), h('div', { class: 'small soft' }, [x.kind === 'server' ? $('Сервер') : $('Браузер'), x.place, $`разів: ${x.n}`, dateTime(x.at)].filter(Boolean).join(', '))))),
      h('div', { class: 'row' }, btn($('Скопіювати все'), async () => { try { await navigator.clipboard.writeText(r.problems.map((x) => `${x.kind} ×${x.n} ${new Date(x.at).toISOString()} ${x.place}\n${x.agent}\n${x.text}`).join('\n\n')); toast($('Скопійовано')); } catch { toast($('Не вдалося скопіювати')); } }), btn($('Очистити'), async () => { await api('DELETE', '/owner/problems'); refresh(); }, 'quiet'))),
    r.wants.length > 0 && h('section', { class: 'sheet', style: 'margin-bottom:20px' }, h('h2', null, $('Просять повний тариф')), h('p', { class: 'soft small' }, $('Домовтеся про оплату листом, а потім увімкніть тариф.')), h('ul', { class: 'list' }, r.wants.map((u) => row(
      h('div', null, h('div', { class: 't' }, u.name), h('div', { class: 'meta' }, h('span', null, dateTime(u.wants)), u.email && h('a', { href: `mailto:${u.email}` }, u.email), h('span', null, pl(u.activities, $('вправа'), $('вправи'), $('вправ'))))),
      btn($('Увімкнути'), () => planDialog(u, refresh), 'main'), btn($('Відхилити'), async () => { await api('PATCH', `/owner/users/${u.id}`, { plan: null }); refresh(); }, 'quiet'))))),
    h('div', { style: 'margin-bottom:20px' }, who.box),
    h('div', { class: 'two' },
      h('div', { class: 'stack' }, h('section', { class: 'sheet' }, h('h2', null, $('Резервні копії')), !r.backups ? h('p', { class: 'soft' }, $('Резервні копії вимкнено')) : [h('p', { class: 'soft small' }, $('Сайт робить копію щодня й зберігає останні два тижні, а коли місця мало, то менше. Час від часу завантажуйте копію на інший комп’ютер. У ній є все, крім налаштувань сервера: імена, результати, файли. Тримайте її там, де її не побачать сторонні.')),
        h('div', { class: 'row' }, btn($('Зробити копію зараз'), async () => { await post('/owner/backups'); toast($('Копію зроблено')); refresh(); }, 'main')), r.backups.length ? h('ul', { class: 'list tight' }, r.backups.map((b) => h('li', { class: 'keep' }, h('span', null, dateTime(b.at)), h('span', { class: 'row' }, h('span', { class: 'small soft num' }, mb(b.size)), h('a', { class: 'btn quiet', href: `/api/owner/backups/${b.name}`, download: b.name, onclick: fetched, 'aria-label': $`Завантажити копію: ${dateTime(b.at)}` }, $('Завантажити')))))) : h('p', { class: 'soft' }, $('Копій ще немає.'))]),
        h('section', { class: 'sheet' }, h('h2', null, $('Стан сайту')), h('ul', { class: 'items plain' },
          h('li', null, h('b', null, $('Адреса')), h('div', { class: 'small soft' }, r.address ?? $('Не задано: сайт працює лише на цьому комп’ютері.'))),
          r.disk.free !== null && h('li', null, h('b', null, $('Вільне місце на диску')), h('div', { class: 'small soft' }, mb(r.disk.free))),
          h('li', null, h('b', null, $('Копії поза сервером')), h('div', { class: 'small soft' }, !r.offsite ? $('Не налаштовано. Копії лежать лише там, де й сайт.') : r.offsite.error ? $`Не надсилаються: ${r.offsite.error}` : r.offsite.at ? $`Остання: ${dateTime(r.offsite.at)}. Її зашифровано.` : $('Перша копія ще надсилається.'))),
          h('li', null, h('b', null, $('Листи')), h('div', { class: 'small soft' }, r.mail ? $('Надсилаються: учителі можуть самі відновити пароль.') : $('Не налаштовано. Посилання на новий пароль створюєте ви у списку користувачів.'))),
          h('li', null, h('b', null, $('Голос вихователя')), h('div', { class: 'small soft' }, !v.on ? $('Готові вправи озвучено. Тексти з власних вправ учителів читає голос пристрою. Щоб сайт записував і їх, виконайте на сервері: npm run voice') : v.waiting ? $`Записує тексти вчителів. У черзі: ${v.waiting}` : $`Записує тексти вчителів. Готово: ${v.made}`))))),
      h('div', { class: 'stack' },
        h('section', { class: 'sheet' }, h('h2', null, $('Безкоштовний тариф')), h('label', { class: 'check' }, limits, h('span', null, h('b', null, $('Обмежувати безкоштовні кабінети')), h('br'), h('span', { class: 'small soft' }, $`Учитель матиме до ${r.free.activities} власних вправ і ${r.free.classes} клас. Готові вправи не рахуються, а вже створене не зникає. Повний тариф вмикаєте ви в списку користувачів: оплати на сайті ще немає.`)))),
        h('section', { class: 'sheet' }, h('h2', null, $('Про сайт')), about))));
}
