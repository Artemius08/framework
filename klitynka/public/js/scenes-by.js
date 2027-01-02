// Сцени для «Знайди відмінності»: що лежить на кожному тлі та як з однієї картинки зробити дві майже однакові.
export const SCENES = {
  meadow: '🐝🦋🐞🐌🌻🌷🌹🌸🐰🦊🌳☁🐑🎈🪁🍓', forest: '🦔🐿🦉🐺🐻🦌🐗🍄🌲🌳🌰🍂🍓🦊🐌🐝', sea: '🐟🐬🐳🐙🐢🦀🐠⛵🚢⚓💧🪣🐧👓', space: '🚀🌙⭐🪐☄☀⚡🔦⏰💡🎮🔑🥇🧃',
  winter: '☃❄🧣🧤🧦🐧🌲🎁🔔🦌🐻🧥🏠⭐🧸', autumn: '🎃🍂🍁🌰🍄🦔🌂🍎🍐🌧🐿🥕🌽🍇🎒', rainbow: '🌈🎈🎁🪁🦄🌸🎨🍦🍬⭐☁🦋🎡🥁', jungle: '🐵🐯🦁🐘🦒🐍🍌🍍🐸🦋🌳🥜🌷🐢',
  desert: '🌵🐍🐢🦁☀🔑🥄👒👓🔦🗺🎒💧🐜🥜', candy: '🍰🍪🍦🍬🍯🍒🍓🥞🎁🎈🍉🍑🥛🍌', city: '🚗🚌🚓🚒🚑🚲🛴🏠🏫🌳🚁🚚💡🎡🌂', farm: '🐮🐷🐴🐑🐐🐔🐤🐓🦃🦆🚜🥕🌽🎃🥔🪣',
  castle: '🔑🔔🥇🥁🎺🎻🐴🦄🌹🔥🎁🍇🧹🗺', dino: '🥚🐢🐍🐸🌵🌳🍃🦴🐌🌱☁⚡🔥🐜', mountains: '🐐🐑🦌🐺🌲☁🎒🏠🐻⭐🔦🍄🌂🧣🌧', toys: '🧸⚽🥁🎸🎹🎺🪁🎈🪆🚂🚗🎮📚✏🎨🦆',
};
export const sceneOf = (bg) => SCENES[bg].match(/\p{Emoji}(?:\p{Emoji_Modifier}|\uFE0F)?(?:\u200D\p{Emoji}\uFE0F?)*/gu);
/** Перевернуті догори дриґом, ці картинки майже не змінюються, тож так їх не міняємо. */
const ROUND = new Set([...'☀❄⭐⚽🎯🌻🌸🍪🍊🍅🎡🪐🥔🍒🍬🌰']);
export const DIFFS = [3, 4, 5, 6, 7];
export const SCENE = { w: 400, h: 300 };
/** Дві сцени з тими самими місцями. null — тут порожньо. Відмінностей рівно n, решта збігається до крапки. */
export function pairOf(pics, n, rng) {
  const mix = (l) => { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const cols = 4, rows = 3, count = n > 5 ? 12 : n > 3 ? 11 : 10, all = mix(pics), used = all.slice(0, Math.min(count, all.length - 2)), spare = all.slice(used.length);
  const cells = mix(Array.from({ length: cols * rows }, (_, k) => k)).slice(0, used.length).sort((a, b) => a - b), near = (v) => (rng() - 0.5) * v, r1 = (v) => Math.round(v * 10) / 10;
  const a = used.map((pic, i) => ({ pic, x: r1((cells[i] % cols + 0.5) * (SCENE.w / cols) + near(20)), y: r1((Math.floor(cells[i] / cols) + 0.5) * (SCENE.h / rows) + near(16)), size: r1(68 + rng() * 14), turn: Math.round(near(16)) }));
  const b = a.map((x) => ({ ...x })), ways = mix(['gone', 'swap', 'turn', 'small']);
  mix(a.map((_, i) => i)).slice(0, n).forEach((i, k) => {
    let way = ways[k % ways.length];
    if (way === 'turn' && ROUND.has(a[i].pic)) way = 'small';
    if (way === 'swap' && !spare.length) way = 'gone';
    if (way === 'gone') (rng() < 0.5 ? a : b)[i] = null;
    else if (way === 'swap') b[i].pic = spare.pop();
    else if (way === 'turn') b[i].turn += 180;
    else (rng() < 0.5 ? a : b)[i].size = r1(a[i].size * 0.56);
  });
  return { a, b };
}
/** Номери місць, де сцени різняться. */
export const gapsOf = ({ a, b }) => a.flatMap((x, i) => (JSON.stringify(x) === JSON.stringify(b[i]) ? [] : [i]));
