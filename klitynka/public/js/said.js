// Слово вчителя й час відкриття: однакові в кабінеті вчителя та учня.
import { $ } from './i18n.js';
import { h, dateTime } from './ui.js';

export const said = (text, by) => text && h('blockquote', { class: 'said' }, h('b', null, by ? $`${by} пише:` : $('Слово вчителя:')), ' ', text);
export const opensTag = (a) => a.opens > Date.now() && h('span', { class: 'tag warn' }, $`Відкриється ${dateTime(a.opens)}`);
