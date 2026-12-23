// Оформлення вправи: фон, музика, герой і ефект. Спільний перелік для сервера й браузера.
export const BGS = {
  zoshyt: 'Зошит', meadow: 'Галявина', school: 'Шкільне подвір’я', forest: 'Ліс', sea: 'Море', space: 'Космос', winter: 'Зима', autumn: 'Осінь', rainbow: 'Веселка',
};
export const MUSIC = { none: 'Без музики', happy: 'Весела', calm: 'Спокійна', march: 'Похідна', dream: 'Чарівна' };
/** Герой рухається доріжкою до мети з кожною відповіддю. */
export const HEROES = {
  none: ['Без героя'], fox: ['Лисиця йде до школи', '🦊', '🏫'], rocket: ['Ракета летить на місяць', '🚀', '🌙'], train: ['Потяг їде додому', '🚂', '🏠'],
  bee: ['Бджола шукає квітку', '🐝', '🌻'], turtle: ['Черепаха повзе по подарунок', '🐢', '🎁'], boat: ['Вітрильник пливе до острова', '⛵', '🏝'],
};
export const FX = { none: 'Без ефекту', confetti: 'Конфеті', stars: 'Зорепад', balloons: 'Кульки' };

/** Власний файл учителя записано як my:номер. */
export const isMine = (v) => typeof v === 'string' && /^my:[a-f0-9]{32}$/.test(v);
export const fileUrl = (v) => `/api/files/${v.slice(3)}`;
export const bgUrl = (v) => (isMine(v) ? fileUrl(v) : `/bg/${v}.svg`);
export const bgStyle = (v) => (v === 'zoshyt' ? null : `background-image:url(${bgUrl(v)})`);

// ── Як проходить гра ──
export const MOTION = { on: 'Рухомий', off: 'Нерухомий' };
/** Коли відкривається наступний пункт: сам чи після кнопки «Далі». */
export const PACE = { auto: 'Само, швидко', slow: 'Само, повільно', hand: 'Після кнопки «Далі»' };
export const TIMER = { none: 'Без таймера', 10: '10 секунд', 20: '20 секунд', 30: '30 секунд', 60: 'Хвилина' };
export const LIVES = { none: 'Без обмежень', 3: '3 життя', 5: '5 життів' };
export const POINTS = { off: 'Без балів', on: 'Бали й серії' };
export const HINT = { off: 'Без підказок', on: 'З підказками' };

const PLAY = { motion: 'on', timer: 'none', lives: 'none', points: 'off', hint: 'off' };
export const KID_LOOK = { bg: 'meadow', music: 'happy', hero: 'fox', fx: 'confetti', ...PLAY, pace: 'auto' };
export const SCHOOL_LOOK = { bg: 'zoshyt', music: 'none', hero: 'none', fx: 'confetti', ...PLAY, pace: 'hand' };
const SETS = { bg: BGS, music: MUSIC, hero: HEROES, fx: FX, motion: MOTION, timer: TIMER, lives: LIVES, points: POINTS, hint: HINT, pace: PACE };
/** Невідомі значення замінює типовими, тож старі вправи теж мають оформлення. */
export function cleanLook(v, kid) {
  const base = kid ? KID_LOOK : SCHOOL_LOOK, from = v && typeof v === 'object' ? v : {};
  const pick = (k, set) => ((k === 'bg' || k === 'music') && isMine(from[k]) ? from[k] : typeof from[k] === 'string' && Object.hasOwn(set, from[k]) ? from[k] : base[k]);
  return Object.fromEntries(Object.entries(SETS).map(([k, set]) => [k, pick(k, set)]));
}
