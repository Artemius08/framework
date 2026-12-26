// Пора року в кабінеті учня: малюнок за сторінками й те, що літає в повітрі, змінюються разом із календарем.
export const seasonOf = (d = new Date()) => { const m = d.getMonth(); return m === 11 || m < 2 ? 'winter' : m < 5 ? 'spring' : m < 8 ? 'summer' : 'autumn'; };
/** Новорічні прикраси: з 1 грудня до 14 січня. */
export const festive = (d = new Date()) => d.getMonth() === 11 || (d.getMonth() === 0 && d.getDate() <= 14);
export const skyOf = (d = new Date()) => (festive(d) ? 'yule' : { winter: 'winter', autumn: 'autumn' }[seasonOf(d)] ?? 'meadow');
