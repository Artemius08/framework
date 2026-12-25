// «Інший вид вправи»: зі складеної вправи за одне натискання виходить нова, іншого виду.
import { $ } from './i18n.js';
import { h, get, post, modal, picture, kindOf, typeName, go, toast, pl } from './ui.js';
import { kindsFor } from './convert.js';

export async function remakeDialog(a) {
  const full = await get(`/activities/${a.id}`), kinds = kindsFor(full.type, full.content, full.lang);
  if (!kinds.length) { modal($('Інший вид вправи'), h('p', null, $('Зміст цієї вправи не підходить для інших видів. Скопіюйте її або створіть нову.')), { ok: $('Готово'), cancel: null }); return; }
  const make = async (type, content) => {
    const names = full.content.names && { names: full.content.names };
    // Оформлення те саме, а спосіб відповіді має сенс лише там, де є варіанти.
    const r = await post('/activities', { title: `${full.title.slice(0, 80)} (${typeName(type).toLowerCase()})`, subject: full.subject, type, look: { ...full.look, pick: 'cards' }, lang: full.lang, folder: full.folder ?? null, content: { ...content, ...names }, variants: {} });
    d.close(); toast($('Нову вправу створено. Перегляньте її перед уроком')); go(`/activities/${r.id}/edit`);
  };
  const err = h('p', { class: 'err', role: 'alert' });
  const d = modal($('Інший вид вправи'), h('div', { class: 'stack' }, h('p', { class: 'soft' }, $`«${full.title}» залишиться без змін. З її змісту вийде ще одна вправа.`),
    h('div', { class: 'types remake' }, kinds.map(([type, r]) => {
      const [name, , icon, color] = kindOf(type);
      const b = h('button', { type: 'button', style: `--cov:${color}`, onclick: async () => { b.disabled = true; err.textContent = ''; try { await make(type, r.content); } catch (e) { err.textContent = e.message; b.disabled = false; } } }, h('i', null, picture(icon, '', '')), h('b', null, name),
        h('span', null, r.n < r.of ? $`Перенесеться ${r.n} з ${r.of}` : pl(r.n, $('пункт'), $('пункти'), $('пунктів'))));
      return b;
    })), full.levels?.length || Object.keys(full.variants).length ? h('p', { class: 'small soft' }, $('Рівні складності не переносяться: буде взято основний.')) : null, err), { ok: null, cancel: $('Закрити') });
  d.classList.add('wide-dialog');
}
