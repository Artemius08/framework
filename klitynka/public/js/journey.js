// Мапа пригод: вправи однієї добірки стають стежкою островів, а наприкінці чекає бос. Чистий розрахунок без сторінок, тож його перевіряють тести.
import { BOSSES } from './looks.js';

/** Скільки островів на одній мапі: стільки дитина проходить за кілька вечорів. */
const LONG = 7, LEAST = 4, MOST = 6;
/** Що пасує до зустрічі з босом: короткі запитання одне за одним, кожна відповідь є ударом. */
const DUEL = ['quiz', 'truefalse', 'typing', 'multi', 'count', 'pics', 'sums', 'pattern', 'compare', 'letter', 'shadow', 'gaps', 'rank', 'guess'];
/** У флеш-картках правильність учень визначає сам, тож зірок за них не ставимо. */
const fits = (a) => a.type !== 'flash' && a.items > 1;

/** Види чергуються: два однакові острови поспіль трапляються, лише коли іншого вже немає. */
function mix(list) {
  const left = [...list], out = [];
  while (left.length) { const last = out.at(-1), i = left.findIndex((a) => a.type !== last?.type && a.look?.bg !== last?.look?.bg), j = i < 0 ? left.findIndex((a) => a.type !== last?.type) : i; out.push(...left.splice(Math.max(0, j), 1)); }
  return out;
}
/** shelf — добірка з shelves.js. Повертає мапи: [{ stops: [{ ...вправа, boss }] }]. */
export function maps(shelf) {
  const all = mix(shelf.items.filter(fits)); if (all.length < LEAST) return [];
  const n = Math.min(MOST, Math.max(1, Math.round(all.length / LONG))), size = Math.min(LONG + 1, Math.ceil(all.length / n));
  return Array.from({ length: n }, (_, k) => {
    const part = all.slice(k * size, (k + 1) * size), b = part.findLastIndex((a) => DUEL.includes(a.type) && a.items > 3), last = b < 0 ? part.at(-1) : part[b];
    return { stops: [...part.filter((a) => a !== last).map((a) => ({ ...a, boss: false })), { ...last, boss: true }] };
  }).filter((m) => m.stops.length >= LEAST);
}
/** Вигляд зупинки: бос приходить у той самий світ, де живе вправа. */
export const lookAt = (stop) => (stop.boss ? { ...stop.look, game: 'boss', pick: 'cards', bg: Object.hasOwn(BOSSES, stop.look?.bg) ? stop.look.bg : 'castle' } : stop.look);
/** got — зірки за номером вправи. Відкрито все пройдене й перший острів після нього. */
export function standing(map, got) {
  const now = map.stops.findIndex((a) => !got[a.id]);
  return { now: now < 0 ? map.stops.length : now, stars: map.stops.reduce((n, a) => n + (got[a.id] ?? 0), 0), done: map.stops.filter((a) => got[a.id]).length };
}
/** Місця островів у відсотках: на широкому екрані хвиля, на телефоні стежка вниз. */
export const spots = (n) => Array.from({ length: n }, (_, i) => ({ x: 9 + (i * 82) / (n - 1), y: i % 2 ? 65 : 25, mx: i % 2 ? 71 : 29, my: ((i + 0.5) / n) * 100 }));
