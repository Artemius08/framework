// Шкали оцінок. Усередині сайт завжди рахує у дванадцятих частках: оцінка 12 — це все правильно. Шкала змінює лише вигляд.
export const SCALES = ['12', '100', '5', 'af'];
export const isScale = (s) => SCALES.includes(s);
let current = '12', now = () => current;
export const useScale = (pick) => { now = pick; };
export const setScale = (s) => { current = isScale(s) ? s : '12'; };
export const scale = () => now();

/** 12-бальна оцінка ціла, найнижча — 1. В інших шкалах потрібен точний відсоток, тож не округлюємо. */
export const gradeOf = (score, max) => (now() === '12' ? Math.max(1, Math.round((score / max) * 12)) : (score / max) * 12);
/** Чотири рівні: від початкового (0) до високого (3). */
export const levelOfGrade = (g) => (now() === '12' ? Math.min(3, Math.max(0, Math.floor((g - 1) / 3))) : g >= 10.8 ? 3 : g >= 8.4 ? 2 : g >= 6 ? 1 : 0);
const one = (n) => Math.round(n * 10) / 10;
/** Оцінка для показу: число або рядок. average — середня з кількох, у ній доречна десята частка. */
export function gradeView(g, average = false) {
  const p = g / 12;
  switch (now()) {
    case '100': return `${Math.round(p * 100)}%`;
    case '5': return average ? Math.max(1, one(p * 5)) : Math.max(1, Math.round(p * 5));
    case 'af': return p >= 0.895 ? 'A' : p >= 0.795 ? 'B' : p >= 0.695 ? 'C' : p >= 0.595 ? 'D' : 'F';
    default: return one(g);
  }
}
/** Різниця між середніми. */
export const gapView = (d) => { const a = Math.abs(d) / 12; return now() === '12' ? one(a * 12) : now() === '5' ? one(a * 5) : `${Math.round(a * 100)}%`; };
/** Поділки графіка. */
export const ticks = () => ({ 12: [1, 4, 7, 10, 12], 100: [0, 3, 6, 9, 12], 5: [2.4, 4.8, 7.2, 9.6, 12], af: [7.2, 8.4, 9.6, 10.8] })[now()];
