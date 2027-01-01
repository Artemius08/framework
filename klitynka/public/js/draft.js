// Чернетка вправи: лежить лише в цьому браузері, окремо для кожного вчителя, і живе, доки вправу не збережено.
import { $, quoted } from './i18n.js';
import { h, btn, dateTime } from './ui.js';

const KEEP = 14 * 864e5;
export function draftOf(user, id) {
  const key = `klitynka-draft-${user}-${id ?? 'new'}`;
  return {
    read() { try { const d = JSON.parse(localStorage.getItem(key)); return d && Date.now() - d.at < KEEP ? d : null; } catch { return null; } },
    keep(data) { try { localStorage.setItem(key, JSON.stringify({ at: Date.now(), ...data })); return true; } catch { return false; } },
    drop() { try { localStorage.removeItem(key); } catch { /* сховище вимкнено */ } },
  };
}
/** Інші правильні варіанти: у збереженій вправі це перелік, а в полі конструктора й у чернетці вже текст, по одному в рядку. */
export const rowsOf = (v) => (Array.isArray(v) ? v.join('\n') : v ?? '');
/** Смужка вгорі конструктора, якщо минулого разу щось лишилося незбереженим. */
export function draftBar(draft, onrestore) {
  const d = draft.read();
  if (!d) return null;
  const bar = h('div', { class: 'draftbar', role: 'status' }, h('p', null, h('b', null, $`Є незбережена чернетка${d.title?.trim() ? ` ${quoted(d.title.trim())}` : ''}`), h('span', { class: 'small' }, dateTime(d.at))),
    h('div', { class: 'row' }, btn($('Відновити'), () => { onrestore(d); bar.remove(); }, 'main'), btn($('Видалити чернетку'), () => { draft.drop(); bar.remove(); }, 'quiet')));
  return bar;
}
