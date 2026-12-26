// Ще дошкільні вправи: порівняй, ряди, тіні, пазли, лабіринти, кошики, пари, порядок. Додані після library-grades.js.
const seg = (t) => [...new Intl.Segmenter().segment(t)].map((x) => x.segment);
const each = (t, f) => t.split(' ').map(f);
const N = (t) => ({ counts: each(t, (x) => { const [pic, n] = x.split(':'); return { pic, n: Number(n) }; }) });
const C = (t) => ({ compares: each(t, (x) => { const [pic, a, b] = x.split(':'); return { pic, a: Number(a), b: Number(b) }; }) });
const R = (t) => ({ rows: each(t, (x) => { const [seq, next] = x.split(':'); return { seq: seg(seq), next }; }) });
const Z = (t) => ({ puzzles: each(t, (x) => { const [pic, bg, size] = x.split(':'); return { pic, bg, size: Number(size) }; }) });
const M = (t) => ({ mazes: each(t, (x) => { const [p, size] = x.split(':'), [hero, goal] = seg(p); return { hero, goal, size: Number(size) }; }) });
const PLOTS = ['quest', 'garden', 'race', 'art', 'build', 'cake', 'boss', 'climb', 'train', 'dig', 'flight'], FX = ['confetti', 'stars', 'balloons'];

/** Рядок: вид, зміст, світ, музика, [назва, предмет, слова] українською й англійською. Слова: запитання чи назви кошиків. */
const SETS = [
  ['count', N('🐑:5 🐐:3 🐓:6 🦃:4 🐴:7'), 'farm', 'happy', ['Лічимо на фермі', 'Лічба'], ['Counting on the farm', 'Counting']],
  ['count', N('🧸:6 ⚽:8 🪁:5 🎁:9 🪆:7'), 'toys', 'happy', ['Лічимо іграшки', 'Лічба'], ['Counting toys', 'Counting']],
  ['compare', C('🌷:3:6 🌻:7:5 🐞:8:4 🍄:2:3 🦋:6:5'), 'meadow', 'calm', ['Де більше: у саду', 'Лічба'], ['Which has more: in the garden', 'Counting']],
  ['compare', C('🐟:4:7 🦀:5:2 🐙:3:4 🐬:6:8 🐠:9:5'), 'sea', 'calm', ['Де більше: під водою', 'Лічба'], ['Which has more: under the sea', 'Counting']],
  ['compare', C('⭐:7:8 🍒:9:10 🍪:8:7 🎈:10:9 🍬:6:7'), 'candy', 'dream', ['Де більше: порахуй уважно', 'Лічба'], ['Which has more: count carefully', 'Counting']],
  ['pattern', R('🔺🟦🔺🟦:🔺 🔴🔴🔵🔴🔴:🔵 🟢🟡🟠🟢🟡:🟠 🟥🟨🟨🟥🟨:🟨 🔷🔺🔺🔷🔺:🔺'), 'rainbow', 'happy', ['Ряди з фігур', 'Логіка'], ['Patterns with shapes', 'Logic']],
  ['pattern', R('🐮🐷🐮🐷:🐮 🐴🐴🐑🐴🐴:🐑 🐔🐤🐤🐔🐤:🐤 🐐🐮🐷🐐🐮:🐷'), 'farm', 'happy', ['Ряди на фермі', 'Логіка'], ['Farm patterns', 'Logic']],
  ['pattern', R('🍎🍎🍌🍌🍎🍎🍌:🍌 🐱🐶🐶🐱🐶🐶:🐱 ☀🌙⭐☀🌙⭐:☀ 🌷🌻🌷🌷🌻🌷:🌷 🚗🚌🚗🚲🚗🚌🚗:🚲'), 'space', 'dream', ['Ряди для найуважніших', 'Логіка'], ['Patterns for sharp eyes', 'Logic']],
  ['shadow', { shadows: seg('🐮🐷🐑🐴🦆🐰') }, 'farm', 'happy', ['Чия тінь на фермі?', 'Увага'], ['Farm shadows', 'Attention']],
  ['shadow', { shadows: seg('👗👖🧤👒👢🌂') }, 'winter', 'calm', ['Тіні одягу', 'Увага'], ['Clothes shadows', 'Attention']],
  ['shadow', { shadows: seg('🍄🌵🌷🌲🍁🍇') }, 'autumn', 'calm', ['Тіні: що росте', 'Увага'], ['Shadows: things that grow', 'Attention']],
  ['puzzle', Z('🐮:farm:4 🐴:farm:6 🚜:farm:9'), 'farm', 'happy', ['Пазли: на фермі', 'Логіка'], ['Jigsaws: on the farm', 'Logic']],
  ['puzzle', Z('🦄:rainbow:4 🦉:forest:6 🎁:winter:9'), 'castle', 'dream', ['Пазли: казка', 'Логіка'], ['Jigsaws: fairy tale', 'Logic']],
  ['puzzle', Z('🍰:rainbow:4 🍦:meadow:6 🍕:school:9'), 'candy', 'happy', ['Пазли: смакота', 'Логіка'], ['Jigsaws: yummy food', 'Logic']],
  ['maze', M('🐰🥕:5 🐿🌰:6 🐻🍯:6 🐵🍌:7'), 'forest', 'calm', ['Лабіринти: хто що шукає', 'Увага'], ['Mazes: looking for food', 'Attention']],
  ['maze', M('🚗🏠:5 ✈☁:6 ⛵⚓:6 🚀🪐:7'), 'mountains', 'march', ['Лабіринти: у дорогу', 'Увага'], ['Mazes: off we go', 'Attention']],
  ['memory', { memory: seg('🎸🎹🎺🎻🥁🔔') }, 'city', 'march', ['Пари: оркестр', 'Пам’ять'], ['Pairs: the orchestra', 'Memory']],
  ['memory', { memory: seg('🚀🌙⭐🪐☄☀') }, 'space', 'dream', ['Космічні пари', 'Пам’ять'], ['Space pairs', 'Memory']],
  ['letter', { words: seg('🚗🚌🚂🚲🚀🚢') }, 'city', 'march', ['Перша літера: у дорогу', 'Грамота'], ['First letter: on the road', 'Letters']],
  ['sort', '🍞🧀🥚🍕 🧸⚽🪁🪆', 'toys', 'happy', ['Їжа чи іграшки?', 'Логіка', ['Їжа', 'Іграшки']], ['Food or toys?', 'Logic', ['Food', 'Toys']]],
  ['sort', '☀🍉👒🍓 ❄☃🧤🧣', 'winter', 'happy', ['Літо чи зима?', 'Світ навколо', ['Літо', 'Зима']], ['Summer or winter?', 'The world around us', ['Summer', 'Winter']]],
  ['sort', '🍎🍓🍅 🍋🍌🧀 🥒🥦🌲', 'rainbow', 'happy', ['Червоне, жовте, зелене', 'Логіка', ['Червоне', 'Жовте', 'Зелене']], ['Red, yellow or green?', 'Logic', ['Red', 'Yellow', 'Green']]],
  ['sort', '🦋🐝🦉🐤 🐱🐢🐭🐟', 'jungle', 'calm', ['Хто має крила?', 'Світ навколо', ['З крилами', 'Без крил']], ['Who has wings?', 'The world around us', ['Wings', 'No wings']]],
  ['order', '🌱🌳🍎 ❄🌷☀🍁 🧦👢🧤 🐞🐤🐑🐘', 'autumn', 'calm', ['Що за чим?', 'Логіка', ['Як з’являється яблуко?', 'Розстав пори року, почни із зими', 'Збираємося гуляти взимку: що за чим?', 'Від найменшого до найбільшого']], ['Step by step', 'Logic', ['How does an apple grow?', 'Put the seasons in order, starting with winter', 'Going out in winter: what goes on first?', 'From the smallest to the biggest']]],
  ['links', '🌧🌂 ☀👓 ❄🧤 🍁🧥', 'mountains', 'calm', ['Погода й одяг', 'Світ навколо', ['Що візьмемо за такої погоди?']], ['Weather and clothes', 'The world around us', ['What do we need in this weather?']]],
  ['links', '🥛🧀 🍊🧃 🌳🪑 🐑🧦', 'farm', 'happy', ['Що з чого роблять?', 'Світ навколо', ['Що з чого роблять?']], ['What is it made from?', 'The world around us', ['What is made from what?']]],
  ['pics', '🐮🐱🐶 🐱🐷🐸 🐶🐑🐔 🐸🐮🐭 🐓🐱🐟 🐝🐰🐴', 'farm', 'happy', ['Хто так каже?', 'Світ навколо', ['Хто каже «му»?', 'Хто каже «няв»?', 'Хто каже «гав»?', 'Хто каже «ква»?', 'Хто співає «кукуріку»?', 'Хто гуде над квітами?']], ['Who says that?', 'The world around us', ['Who says “moo”?', 'Who says “meow”?', 'Who says “woof”?', 'Who says “ribbit”?', 'Who says “cock-a-doodle-doo”?', 'Who buzzes?']]],
  ['pics', '🍋🍓🥒 🍅🍌🥦 🥕🥒🍇 🥛🍅🌲 🍆🍋🍎', 'rainbow', 'happy', ['Якого воно кольору?', 'Логіка', ['Що буває жовтим?', 'Що буває червоним?', 'Що буває помаранчевим?', 'Що буває білим?', 'Що буває фіолетовим?']], ['What colour is it?', 'Logic', ['Which one is yellow?', 'Which one is red?', 'Which one is orange?', 'Which one is white?', 'Which one is purple?']]],
  ['pics', '🐘🐭🐱 🐜🐶🐴 🦒🐷🐰 🚀🚲🐌 🚌🎈🍎', 'jungle', 'march', ['Найбільше, найменше, найшвидше', 'Логіка', ['Хто найбільший?', 'Хто найменший?', 'Хто найвищий?', 'Що найшвидше?', 'Що найважче?']], ['Biggest, smallest, fastest', 'Logic', ['Who is the biggest?', 'Who is the smallest?', 'Who is the tallest?', 'What is the fastest?', 'What is the heaviest?']]],
];
/** Збирає зміст із картинок і слів потрібною мовою. */
const fill = (type, c, words) => {
  if (typeof c !== 'string') return c;
  const rows = each(c, seg);
  if (type === 'sort') return { baskets: rows.map((pics, i) => ({ name: words[i], pics })) };
  if (type === 'order') return { orders: rows.map((seq, i) => ({ q: words[i], seq })) };
  if (type === 'links') return { q: words[0], links: rows.map(([a, b]) => ({ a, b })) };
  return { cards: rows.map((options, i) => ({ q: words[i], options, correct: 0 })) };
};
const set = (at) => SETS.map((s, i) => { const [type, c, bg, music] = s, [title, subject, words] = s[at]; return [title, subject, type, fill(type, c, words), { bg, music, hero: 'local', fx: FX[i % 3], game: PLOTS[i % PLOTS.length] }]; });
export const YOUNG_UK = set(4);
export const YOUNG_EN = set(5);
