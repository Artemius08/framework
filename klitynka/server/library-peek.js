// Готові вправи «Що зникло?»: від трьох картинок до шести.
const seg = (t) => [...new Intl.Segmenter().segment(t)].map((x) => x.segment);
const P = (t) => ({ peeks: t.split(' ').map((x) => { const [pics, out] = x.split(':'); return { pics: seg(pics), out: Number(out) }; }) });
const SETS = [P('🐶🐱🐰:1 🐸🐯🐼:2 🦊🐻🐮🐷:0 🐵🦁🐘🦒:3 🦉🐧🦔🐿:1'), P('🍎🍌🍇:0 🍓🍋🍉:2 🥕🍅🌽🥒:1 🍰🍪🍦🍬:3 🍐🍊🍒🍍:2'), P('🧸⚽🥁:2 🎈🪁🎁:0 🎸🎹🎺🎻:1 🪆🎮🎨📚:3 🚂🚗🛴🧸🪁:4'), P('🧦🧤🧣:1 👕👖👗:0 👒👟👢🧥:3 🌂👓🎒🧢:2 👗👟👒🧣👓:1'), P('🚗🚌🚲:2 🚒🚑🚓:1 🚂🚀🚁🚢:0 🚜🚚⛵✈:3 🚗🚌🚓🚲🛴:4'), P('🐝🦋🐞🐌🐢:2 🥄☕🪑🛏🛁:0 🌳🌻🌷🍄🌵🌹:5 🔑🔔⏰🔦✂📏:3 🐟🐬🐙🦀🐳🐠:1')];
const LOOKS = [{ bg: 'forest', music: 'calm', game: 'art' }, { bg: 'farm', music: 'happy', game: 'garden' }, { bg: 'toys', music: 'happy', game: 'train' }, { bg: 'winter', music: 'calm', game: 'climb' }, { bg: 'city', music: 'march', game: 'race' }, { bg: 'castle', music: 'dream', game: 'dig' }].map((x, i) => ({ ...x, hero: 'local', fx: i % 2 ? 'stars' : 'balloons' }));
const set = (names, subject) => SETS.map((c, i) => [names[i], subject, 'peek', c, LOOKS[i]]);
export const PEEK_UK = set(['Що зникло: звірята', 'Що зникло: смаколики', 'Що зникло: іграшки', 'Що зникло: одяг', 'Що зникло: на дорозі', 'Що зникло: для найуважніших'], 'Пам’ять');
export const PEEK_EN = set(['What is missing: animals', 'What is missing: treats', 'What is missing: toys', 'What is missing: clothes', 'What is missing: on the road', 'What is missing: for sharp eyes'], 'Memory');
