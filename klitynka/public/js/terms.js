// Навчальний рік і семестри: журнал класу можна звузити до потрібного часу.
import { $ } from './i18n.js';
/** Межі періоду: [від, до]. Навчальний рік починається 1 вересня, другий семестр 1 січня. Серпень уже належить до нового року: учителі готуються заздалегідь. */
export function spanOf(kind, now = new Date()) {
  const y = now.getMonth() >= 7 ? now.getFullYear() : now.getFullYear() - 1, at = (yy, m) => new Date(yy, m, 1).getTime();
  return { year: [at(y, 7), at(y + 1, 7)], one: [at(y, 7), at(y + 1, 0)], two: [at(y + 1, 0), at(y + 1, 7)], month: [new Date(now.getFullYear(), now.getMonth(), now.getDate() - 30).getTime(), null] }[kind] ?? [null, null];
}
export const SPANS = { all: $('Увесь час'), year: $('Цей навчальний рік'), one: $('I семестр'), two: $('II семестр'), month: $('Останні 30 днів') };
export const spanQuery = (kind) => { const [from, to] = spanOf(kind), q = [from !== null && `from=${from}`, to !== null && `to=${to}`].filter(Boolean).join('&'); return q ? `?${q}` : ''; };
