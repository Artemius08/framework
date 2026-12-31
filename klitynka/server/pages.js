// Оболонка сторінки. Вміст малює браузер, а сервер додає те, що читають пошуковики й месенджери: назву, опис і картинку для перегляду посилання.
import { readFileSync } from 'node:fs';
import { $, lang } from '../public/js/i18n.js';
import { TYPES, KID_TYPES, TOOLS, toolPath } from '../public/js/types.js';
import { BGS } from '../public/js/looks.js';
import { itemsOf } from './content.js';
import { inLang } from './lang.js';
import { LIBRARY } from './library.js';
import { shelves, shelfPath, shelfTitle, shelfName } from '../public/js/shelves.js';

const SHELL = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const cut = (t, n) => { if (t.length <= n) return t; const x = t.slice(0, n - 1); return `${x.slice(0, Math.max(x.lastIndexOf(' '), n * 0.6))}…`; };
const kind = (type) => { const [name, text] = (TYPES[type] ?? KID_TYPES[type]); return { name: $(name), text: $(text) }; };
/** Адреси кабінетів. Їхній вміст бачить лише той, хто увійшов, тому пошуковикам вони не потрібні. */
const CABINET = /^\/(account|site|templates|trash|folders\/\d+\/(runs|print)|activities(\/new|\/\d+\/(edit|preview|print|runs|teams))?|library(\/\d+(\/(teams|print))?|\/shared(\/\d+)?)?|assignments(\/\d+(\/diplomas)?)?|classes(\/\d+(\/(cards|diplomas|reports))?)?|students\/\d+(\/month)?|live\/\d{6}|repeat\/\d+|play\/\d+|progress|mistakes|warmup|hero|login|forgot|register\/student|try\/\d+\/print|reset|p|r|gp)$/;
/** Добірки з власною адресою: за класом, предметом і для дошкільнят. */
const SHELVES = new Map(['uk', 'en'].flatMap((l) => shelves(LIBRARY.map((a, id) => ({ ...a, id })).filter((a) => a.lang === l), l)).map((x) => [shelfPath(x), x]));
/** Відкриті сторінки, які варто знаходити через пошук. */
export const FOUND = ['/', '/training', '/adventure', '/worksheets', ...SHELVES.keys(), '/register/teacher', '/pricing', '/help', '/privacy', '/terms', ...Object.keys(TOOLS).map(toolPath), ...LIBRARY.map((_, i) => `/try/${i}`)];

/** Що відомо про сторінку за її адресою. share — функція, що знаходить вправу за кодом посилання. */
function about(path, share) {
  const site = $('Клітинка');
  if (path === '/') return { title: $('Клітинка: інтерактивні завдання для уроків'), text: $('Учитель створює вправи й задає їх класу, учні проходять, оцінки та аналіз з’являються одразу.'), open: true };
  if (path === '/training') return { title: `${$('Готові інтерактивні завдання')} – ${site}`, text: $`Готові вправи: ${LIBRARY.filter((a) => a.lang === lang()).length}. Математика, мови, природознавство, лічба й літери. Відкриваються одразу, без реєстрації.`, open: true };
  if (path === '/worksheets') return { title: `${$('Робочі аркуші з картинками: надрукувати безкоштовно')} – ${site}`, text: $('Оберіть лічбу, логіку, увагу чи літери, і сайт складе зошит із картинками. Можна надрукувати або зберегти як PDF. Без реєстрації.'), open: true };
  if (path === '/adventure') return { title: `${$('Мапа пригод: завдання, які хочеться проходити')} – ${site}`, text: $('Готові вправи за класами й предметами стали островами. Дитина збирає зірки, доходить до боса й повертається завтра. Без реєстрації.'), open: true };
  const trip = /^\/adventure\/([a-z\d-]{2,60})(\/\d{1,6})?$/.exec(path), land = trip && SHELVES.get(`/training/${trip[1]}`);
  if (land) return inLang(land.lang, () => ({ title: `${$`Мапа пригод: ${shelfName(land)}`} – ${$('Клітинка')}`, text: '', only: land.lang }));
  const shelf = SHELVES.get(path);
  if (shelf) return inLang(shelf.lang, () => {
    const n = shelf.items.length, what = shelf.kind === 'grade' ? [...new Set(shelf.items.map((a) => a.subject))] : shelf.items.map((a) => a.title.replace(/^(НМТ|Зимові свята|Winter holidays): /, '').replace(/, [\d–-]+ клас.*/, ''));
    return { title: `${shelfTitle(shelf)} – ${$('Клітинка')}`, text: shelf.kind === 'kid' ? $`Завдання з картинками: ${n}. Лічба, літери, логіка, увага. Грайте онлайн або друкуйте робочі аркуші безкоштовно, без реєстрації.` : cut($`Готові вправи: ${n}. ${what.slice(0, 6).join(', ')}. Відкриваються одразу, без реєстрації.`, 200), open: true, only: shelf.lang, list: shelf.items, name: shelfTitle(shelf) };
  });
  if (path === '/register/teacher') return { title: `${$('Кабінет вчителя')} – ${site}`, text: $('Створюйте вправи, задавайте їх класу й бачте, хто що засвоїв. Почати можна безкоштовно.'), open: true };
  const info = { '/pricing': [$('Тарифи'), $('Що безкоштовно, а що дає повний тариф. Готові вправи відкриті всім, учні не платять ніколи.')], '/help': [$('Довідка'), $('Відповіді для вчителів, учнів і батьків: як почати, задати вправу, провести гру й відновити пароль.')],
    '/privacy': [$('Приватність'), $('Які дані зберігає сайт, навіщо вони потрібні, скільки лежать і як їх видалити.')], '/terms': [$('Умови користування'), $('Прості правила для вчителів, учнів і батьків.')] }[path];
  if (info) return { title: `${info[0]} – ${site}`, text: info[1], open: true };
  const tool = Object.keys(TOOLS).find((k) => toolPath(k) === path);
  if (tool) return { title: `${$(TOOLS[tool][0])} ${$('онлайн для уроку')} – ${site}`, text: `${$(TOOLS[tool][1])} ${$('Безкоштовно й без реєстрації.')}`, open: true };
  const ready = /^\/try\/(\d{1,6})$/.exec(path), a = ready && LIBRARY[Number(ready[1])];
  if (a) {
    return inLang(a.lang, () => {
      const k = kind(a.type), first = itemsOf(a.type, a.content).slice(0, 3).map((x) => x.prompt).join(' · ');
      return { title: `${a.title}: ${k.name.toLowerCase()} – ${$('Клітинка')}`, text: cut(KID_TYPES[a.type] ? $`Завдання з картинками: ${k.text}. Грайте онлайн або надрукуйте аркуш.` : $`Інтерактивна вправа, ${a.subject}. ${k.text}. ${first}`, 180), open: true, only: a.lang, bg: a.look?.bg, lesson: { name: a.title, about: a.subject } };
    });
  }
  const code = /^\/s\/([A-Z2-9]{8})$/.exec(path);
  const kit = /^\/c\/([A-Z2-9]{8})$/.exec(path);
  if (kit) { const x = share.byKit(kit[1]); return x ? { title: `${x.title} – ${site}`, text: $`Добірка вправ: ${x.n}. Відкрийте посилання й виконуйте: реєстрація не потрібна.`, bg: x.bg } : { title: site, text: '' }; }
  if (code) { const x = share.byShare(code[1]); return x ? { title: x.title, text: $`${kind(x.type).name}. Відкрийте посилання й виконуйте: реєстрація не потрібна.`, bg: x.bg } : { title: site, text: '' }; }
  if (/^\/g(\/\d{6})?$/.test(path)) return { title: `${$('Гра з класом')} – ${site}`, text: $('Уведіть код з екрана й грайте разом з усім класом.') };
  return { title: site, text: '', status: CABINET.test(path) ? 200 : 404 };
}

export function pageOf(url, origin, share, { v, first }) {
  const asked = url.searchParams.get('lang');
  return inLang(asked, () => {
    const p = about(url.pathname, share), l = p.only ?? lang(), at = (x) => `${origin}${url.pathname}${x ? `?lang=${x}` : ''}`;
    // Свій фон учителя видно лише в його вправі, тож для перегляду посилання беремо загальну картинку.
    const pic = `${origin}/og/${Object.hasOwn(BGS, p.bg ?? '') ? p.bg : l}.jpg`;
    const tag = (k, v, by = 'property') => `<meta ${by}="${k}" content="${esc(v)}">`;
    const head = [
      p.open ? `<link rel="canonical" href="${esc(at(p.only ? null : asked && l))}">` : tag('robots', 'noindex', 'name'),
      ...(p.open && !p.only ? [['uk', 'uk'], ['en', 'en'], ['x-default', null]].map(([k, v]) => `<link rel="alternate" hreflang="${k}" href="${esc(at(v))}">`) : []),
      tag('og:type', 'website'), tag('og:site_name', $('Клітинка')), tag('og:title', p.title), p.text && tag('og:description', p.text), tag('og:url', at(null)), tag('og:locale', l === 'en' ? 'en_GB' : 'uk_UA'),
      tag('og:image', pic), tag('og:image:width', 1200), tag('og:image:height', 630), tag('twitter:card', 'summary_large_image', 'name'),
      p.list && `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'ItemList', name: p.name, numberOfItems: p.list.length, itemListElement: p.list.slice(0, 50).map((a, i) => ({ '@type': 'ListItem', position: i + 1, name: a.title, url: `${origin}/try/${a.id}` })) }).replace(/</g, '\\u003c')}</script>`,
      p.lesson && `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'LearningResource', ...p.lesson, inLanguage: l, isAccessibleForFree: true, interactivityType: 'active', url: at(null), image: pic }).replace(/</g, '\\u003c')}</script>`,
    ].filter(Boolean).join('\n');
    const html = SHELL.replace(/(href|src)="(\/(?:js\/)?\w+\.(?:css|js))"/g, `$1="/v/${v}$2"`)
      .replace('</head>', () => `${first.map((n) => `<link rel="modulepreload" href="/v/${v}/js/${n}.js">`).join('\n')}\n</head>`)
      .replace('<html lang="uk">', `<html lang="${l}">`)
      .replace(/<title>.*?<\/title>/, () => `<title>${esc(p.title)}</title>`)
      .replace(/(<meta name="description" content=")[^"]*/, (_, a) => a + esc(p.text))
      .replace('</head>', () => `${head}\n</head>`)
      // Список посилань для тих, хто читає сторінку без програм: пошукових роботів і браузерів без JavaScript.
      .replace('</noscript>', () => (p.list ? `<h1>${esc(p.name)}</h1><ul>${p.list.map((a) => `<li><a href="/try/${a.id}">${esc(a.title)}</a></li>`).join('')}</ul></noscript>` : '</noscript>'));
    return { status: p.status ?? 200, html };
  });
}

export const robots = (origin) => `User-agent: *\nDisallow: /api/\n\nSitemap: ${origin}/sitemap.xml\n`;
export const sitemap = (origin) => `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${FOUND.map((p) => `<url><loc>${origin}${p}</loc></url>`).join('\n')}\n</urlset>\n`;
