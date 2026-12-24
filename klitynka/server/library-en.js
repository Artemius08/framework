// Англійські готові вправи. Де вправа складається лише з картинок і чисел, вміст береться з української.
const P = (...rows) => ({ pairs: rows.map(([a, b]) => ({ a, b })) });
const Q = (...rows) => ({ questions: rows.map(([q, ...options]) => ({ q, options, correct: 0 })) });
const W = (...rows) => ({ questions: rows.map(([q, options, why, hint]) => ({ q, options, correct: 0, ...(why && { why }), ...(hint && { hint }) })) });
const T = (...rows) => ({ statements: rows.map(([q, answer, why]) => ({ q, answer, ...(why && { why }) })) });
const C = (...cards) => ({ cards: cards.map(([q, ...options]) => ({ q, options, correct: 0 })) });
const G = (groups) => ({ groups: Object.entries(groups).map(([name, words]) => ({ name, words: words.split(', ') })) });
const COUNT = 'Counting', LOGIC = 'Logic', FOCUS = 'Attention', ABC = 'Letters', WORLD = 'The world around us', MEMORY = 'Memory', FEEL = 'Feelings', READY = 'Ready for school', WRITE = 'Writing';

// Українська назва → англійська, розділ і вміст. Без вмісту вправа така сама.
const KIDS = {
  'Порахуй звірят': ['Count the animals', COUNT],
  'Знайди зайве': ['Odd one out', LOGIC, C(['These are all fruit. What does not belong?', '🚗', '🍎', '🍐', '🍌'], ['These are all animals. What does not belong?', '🌳', '🐶', '🐱', '🐰'], ['These are all clothes. What does not belong?', '🍞', '👕', '👖', '🧥'], ['You can ride in all of these. What does not belong?', '🐸', '🚌', '🚂', '🚲'], ['This is all furniture. What does not belong?', '🍓', '🪑', '🛏'])],
  'Продовж ряд': ['What comes next?', LOGIC],
  'Чия це тінь?': ['Whose shadow is it?', FOCUS],
  'Перша літера': ['First letters', ABC],
  'Де більше?': ['Which side has more?', COUNT],
  'Лічимо до десяти': ['Count to ten', COUNT],
  'Кольори й фігури': ['Colours and shapes', WORLD, C(['Find the red circle', '🔴', '🔵', '🟥'], ['Find the triangle', '🔺', '🟦', '🟢'], ['Find the blue square', '🟦', '🔵', '🟨'], ['Find the yellow circle', '🟡', '🟨', '🟢'], ['Which one is green?', '🥒', '🍋', '🍓'])],
  'Хто де живе': ['Who lives where?', WORLD, C(['Who lives in the forest?', '🦊', '🐮', '🐳'], ['Who lives in the sea?', '🐙', '🐔', '🐻'], ['Who gives us milk?', '🐮', '🐺', '🦉'], ['Who makes honey?', '🐝', '🐌', '🐸'], ['Who lives on a farm?', '🐷', '🦁', '🐬'])],
  'Як почувається?': ['How do they feel?', FEEL, C(['Who is happy?', '😀', '😢', '😡'], ['Who is sad?', '😢', '😀', '😴'], ['Who is angry?', '😡', '😀', '😴'], ['Who is scared?', '😱', '😴', '😀'], ['Who is asleep?', '😴', '😡', '😢'])],
  'Одягаємося за погодою': ['Dress for the weather', WORLD, C(['What do we wear on our hands in winter?', '🧤', '👒', '👟'], ['What do we take when it rains?', '🌂', '👓', '⚽'], ['What do we put on our feet?', '🧦', '🧣', '👕'], ['What keeps your neck warm?', '🧣', '👖', '👟'], ['When do we build a snowman?', '❄', '☀', '🌷'])],
  'Збираємо рюкзак': ['Pack your school bag', READY, C(['What do we write with?', '✏', '🥄', '🔨'], ['What do we cut paper with?', '✂', '🔑', '🥄'], ['What do we carry books in?', '🎒', '🛁', '🪣'], ['What calls us to lessons?', '🔔', '🎈', '🧸'], ['What do we paint with?', '🎨', '🧼', '⏰'])],
  'Обведи літери': ['Trace the letters', ABC, { glyphs: ['I', 'L', 'T', 'O', 'C', 'A', 'M'] }],
  'Обведи цифри': ['Trace the numbers', WRITE],
  'Знайди пари': ['Find the pairs', MEMORY],
  'Овочі чи фрукти': ['Fruit or vegetables?', LOGIC, ['Fruit', 'Vegetables']],
  'Хто що їсть': ['Who eats what?', WORLD, 'Who likes to eat what?'],
  'Що спочатку?': ['What comes first?', LOGIC, ['How does a hen grow up?', 'How does a tree grow?', 'From the smallest to the biggest', 'From the slowest to the fastest']],
  'Додаємо': ['Adding', COUNT],
  'Забираємо': ['Taking away', COUNT],
  'Лабіринти': ['Mazes', FOCUS],
  'День чи ніч': ['Day or night?', WORLD, ['Day', 'Night']],
  'Моє тіло': ['My body', WORLD, C(['What do we hear with?', '👂', '👃', '✋'], ['What do we see with?', '👁', '👂', '🦷'], ['What do we smell with?', '👃', '👁', '✋'], ['What do we chew with?', '🦷', '👂', '👁'], ['What do we hold a pencil with?', '✋', '👃', '🦷'])],
  'Пари з морем': ['Sea pairs', MEMORY],
  'Лічимо до п’яти': ['Count to five', COUNT],
  'Лічимо в саду': ['Count in the orchard', COUNT],
  'Лічимо в космосі': ['Count in space', COUNT],
  'Порівняй іграшки': ['Compare the toys', COUNT],
  'Додаємо на фермі': ['Adding on the farm', COUNT],
  'Додаємо до десяти': ['Adding up to ten', COUNT],
  'Скільки залишилось?': ['How many are left?', COUNT],
  'Ряди з трьох': ['Patterns of three', LOGIC],
  'Кольорові ряди': ['Colour patterns', LOGIC],
  'Четвертий зайвий': ['One of four does not fit', LOGIC, C(['We need all of these for breakfast. What does not belong?', '👟', '🥄', '☕', '🥣'], ['These are all birds. Who does not belong?', '🐟', '🦉', '🐔', '🦆'], ['These are all flowers. What does not belong?', '🔑', '🌷', '🌻', '🌹'], ['We can play music on all of these. What does not belong?', '🪣', '🎸', '🥁', '🎻'], ['These are all sweet treats. What does not belong?', '🧅', '🍰', '🍪', '🍬'])],
  'Свійські чи дикі': ['Farm or wild?', LOGIC, ['Farm animals', 'Wild animals']],
  'Літає, їде чи пливе': ['Fly, drive or sail', LOGIC, ['In the sky', 'On land', 'On water']],
  'Одяг чи взуття': ['Clothes or shoes?', LOGIC, ['Clothes', 'Shoes']],
  'По порядку': ['Put them in order', LOGIC, ['From the smallest to the biggest', 'From the lightest to the heaviest', 'What happens first, next and last in a day?']],
  'Чия тінь у лісі?': ['Forest shadows', FOCUS],
  'Тіні транспорту': ['Shadows on the move', FOCUS],
  'Пари на фермі': ['Farm pairs', MEMORY],
  'Смачні пари': ['Tasty pairs', MEMORY],
  'Зимові лабіринти': ['Winter mazes', FOCUS],
  'Довези до мети': ['Get there safely', FOCUS],
  'Перша літера: їжа': ['First letters: food', ABC, { words: ['🍎', '🥕', '🍞', '🍋', '🍇', '🥚'] }],
  'Перша літера: речі': ['First letters: things', ABC, { words: ['✏', '📚', '🔑', '✂', '🥁', '🪑'] }],
  'Обведи голосні': ['Trace the vowels', ABC, { glyphs: ['A', 'E', 'I', 'O', 'U'] }],
  'Обведи цифри до дев’яти': ['Trace numbers up to nine', WRITE],
  'Кому що потрібно': ['Things that go together', WORLD, 'What goes with what?'],
  'Хто що нам дає': ['Where does it come from?', WORLD, 'Who gives us what?'],
  'Яка пора року?': ['Which season is it?', WORLD, C(['What do we see in winter?', '☃', '🌻', '🍉'], ['What do we see in autumn?', '🍂', '❄', '🌷'], ['What blooms in spring?', '🌷', '❄', '🎃'], ['What do we love in summer?', '🍦', '🧤', '🧣'])],
  'Професії й речі': ['People at work', WORLD, C(['What does a firefighter use?', '🚒', '🎨', '🥄'], ['What does an artist use?', '🎨', '🔨', '🚜'], ['What does a farmer use?', '🚜', '🎻', '✂'], ['What does an ambulance doctor use?', '🚑', '🚲', '🧹'], ['What does a violinist play?', '🎻', '🥁', '🎹'])],
  'Корисно чи не дуже': ['Healthy choices', WORLD, C(['What is good to eat every day?', '🍎', '🍬', '🍰'], ['What do we wash our hands with?', '🧼', '🍯', '🎨'], ['What do we clean our teeth with?', '🪥', '🧹', '✏'], ['What is best when you are thirsty?', '💧', '🍦', '🍪'])],
  'Що відчуває друг?': ['How does your friend feel?', FEEL, C(['Sam got a present. How does he feel?', '😀', '😡', '😢'], ['Mia’s toy broke. How does she feel?', '😢', '😀', '😴'], ['Ben played all day and got tired. What is he doing now?', '😴', '😱', '😀'], ['Suddenly there was loud thunder. How does Zoe feel?', '😱', '😀', '😴'])],
};
const MATHS = 'Maths', ENGLISH = 'English', SCIENCE = 'Science', GEO = 'Geography';
/** Ті самі приклади, лише знаки дій інші. */
const SUMS = { 'Додавання до 10, 1 клас': 'Adding to 10', 'Віднімання до 10, 1 клас': 'Subtracting within 10', 'Через десяток, 2 клас': 'Adding past ten', 'Множення на 2 і 3, 2 клас': '2 and 3 times tables', 'Множення на 6 і 7, 3 клас': '6 and 7 times tables', 'Множення на 8 і 9, 3 клас': '8 and 9 times tables', 'Ділимо без остачі, 3 клас': 'Division facts' };
const SCHOOL = [
  ['Parts of speech', ENGLISH, 'groups', G({ Noun: 'river, friendship, teacher', Verb: 'run, think, sing', Adjective: 'green, quick, brave' }), {}],
  ['Working with fractions', MATHS, 'quiz', W(['1/2 + 1/4 = ?', ['3/4', '2/6', '1/6', '2/4'], '1/2 is the same as 2/4, and 2/4 + 1/4 = 3/4.', 'First turn both fractions into quarters'], ['What is 2/3 of 12?', ['8', '4', '6', '9'], '12 ÷ 3 = 4, and 4 × 2 = 8.', 'Find one third of 12, then take two of them'], ['Simplify 6/8', ['3/4', '2/3', '4/6', '1/2'], 'Divide the top and the bottom by 2: 6 ÷ 2 = 3, 8 ÷ 2 = 4.', 'Which number divides both 6 and 8?'], ['1/2 ÷ 1/4 = ?', ['2', '1/8', '1/2', '4'], 'Dividing by a fraction is the same as multiplying by its reciprocal: 1/2 × 4 = 2.', 'How many quarters fit into one half?'], ['Which fraction is greater than 1/2?', ['5/8', '3/7', '2/5', '4/9'], 'Half of 8 is 4, and 5 is more than 4.', 'Compare the top number with half of the bottom number']), { hint: 'on', bg: 'space', game: 'boss' }],
  ['Greater than, less than, equal to', MATHS, 'groups', G({ 'Sign >': '7 … 5, 10 … 9, 4 … 0', 'Sign <': '3 … 8, 6 … 7, 1 … 10', 'Sign =': '5 … 5, 2 + 1 … 3' }), {}],
  ['One more, one less', MATHS, 'typing', P(['5', 'Which number is between 4 and 6?'], ['10', 'Which number comes right after 9?'], ['7', 'Which number comes right before 8?'], ['1', 'Which number comes right after 0?'], ['13', 'Which number is between 12 and 14?']), { bg: 'sea', game: 'race' }],
  ['Order of operations', MATHS, 'quiz', W(['2 + 3 × 4 = ?', ['14', '20', '24', '9'], 'Multiply first: 3 × 4 = 12, then 2 + 12 = 14.'], ['(2 + 3) × 4 = ?', ['20', '14', '9', '24'], 'Brackets first: 5, then 5 × 4 = 20.'], ['20 − 12 ÷ 4 = ?', ['17', '2', '8', '5'], 'Divide first: 12 ÷ 4 = 3, then 20 − 3 = 17.'], ['18 ÷ 3 × 2 = ?', ['12', '3', '6', '9'], 'Multiplication and division go from left to right: 18 ÷ 3 = 6, 6 × 2 = 12.'], ['30 − (10 + 5) = ?', ['15', '25', '35', '45'], 'The brackets make 15, so 30 − 15 = 15.']), { hint: 'on' }],
  ['Measures and time', MATHS, 'match', P(['1 metre', '100 centimetres'], ['1 kilometre', '1000 metres'], ['1 centimetre', '10 millimetres'], ['1 hour', '60 minutes'], ['1 day', '24 hours'], ['1 century', '100 years']), {}],
  ['Perimeter and area', MATHS, 'quiz', Q(['A square has 5 cm sides. What is its perimeter?', '20 cm', '25 cm', '10 cm', '15 cm'], ['A rectangle is 6 cm by 4 cm. What is its area?', '24 cm²', '20 cm²', '10 cm²', '12 cm²'], ['A rectangle is 7 cm by 3 cm. What is its perimeter?', '20 cm', '21 cm', '10 cm', '14 cm'], ['The area of a square is 36 cm². How long is its side?', '6 cm', '9 cm', '18 cm', '4 cm']), {}],
  ['Vowels and consonants', ENGLISH, 'groups', G({ Vowels: 'a, e, i, o, u', Consonants: 'm, n, l, s, t, k' }), { bg: 'meadow' }],
  ['How many syllables?', ENGLISH, 'groups', G({ 'One syllable': 'cat, house, tree', 'Two syllables': 'window, rabbit, garden', 'Three syllables': 'banana, elephant, umbrella' }), {}],
  ['Unscramble the word', ENGLISH, 'anagram', P(['school', 'Children learn here'], ['summer', 'The warmest season'], ['garden', 'Flowers grow here'], ['breakfast', 'The first meal of the day'], ['forest', 'Many trees together']), { bg: 'forest', game: 'quest' }],
  ['Opposites', ENGLISH, 'match', P(['big', 'small'], ['day', 'night'], ['quickly', 'slowly'], ['hot', 'cold'], ['laugh', 'cry'], ['high', 'low']), {}],
  ['Words with similar meanings', ENGLISH, 'match', P(['brave', 'courageous'], ['happy', 'glad'], ['begin', 'start'], ['quick', 'fast'], ['clever', 'smart']), {}],
  ['More than one', ENGLISH, 'typing', P(['children', 'One child, two …'], ['mice', 'One mouse, two …'], ['feet', 'One foot, two …'], ['boxes', 'One box, two …'], ['leaves', 'One leaf, two …'], ['babies', 'One baby, two …']), { bg: 'autumn', game: 'race' }],
  ['Their, there or they’re?', ENGLISH, 'quiz', W(['The children put on ___ coats.', ['their', 'there', 'they’re'], '“Their” shows that something belongs to them.'], ['Look over ___!', ['there', 'their', 'they’re'], '“There” tells us where.'], ['___ going to the park today.', ['They’re', 'There', 'Their'], '“They’re” is short for “they are”.'], ['Is ___ any milk left?', ['there', 'their', 'they’re'], 'We ask “Is there …?” to find out if something exists.'], ['I like ___ new house.', ['their', 'they’re', 'there'], 'The house belongs to them.']), { hint: 'on', bg: 'school', game: 'build' }],
  ['Irregular verbs', ENGLISH, 'flash', P(['go', 'went, gone'], ['see', 'saw, seen'], ['write', 'wrote, written'], ['take', 'took, taken'], ['bring', 'brought, brought'], ['know', 'knew, known']), { bg: 'autumn' }],
  ['Finish the proverb', ENGLISH, 'match', P(['Practice', 'makes perfect'], ['Better late', 'than never'], ['Actions speak', 'louder than words'], ['Many hands', 'make light work'], ['Look before', 'you leap']), {}],
  ['Animal word search', ENGLISH, 'wordsearch', { find: ['CAT', 'DOG', 'HORSE', 'SHEEP', 'RABBIT', 'MOUSE', 'TIGER'] }, {}],
  ['The solar system', SCIENCE, 'quiz', W(['How many planets are there in the solar system?', ['8', '9', '7', '10'], 'Since 2006 Pluto has been called a dwarf planet.'], ['Which planet is the biggest?', ['Jupiter', 'Saturn', 'Earth', 'Mars']], ['What does the Moon travel around?', ['The Earth', 'Mars', 'Venus']], ['What is the Sun?', ['A star', 'A planet', 'A moon', 'A comet']], ['How long does the Earth take to spin around once?', ['A day', 'A month', 'A year'], 'That is why we have day and night. A trip around the Sun takes a year.']), { bg: 'space', game: 'boss' }],
  ['Water in nature', SCIENCE, 'gaps', { text: 'Water can be a liquid, a solid or a gas. Solid water is called [ice]. When water gets warm, it [evaporates]. Water vapour in the sky forms [clouds]. Pure water freezes at [0] degrees Celsius and boils at [100].' }, {}],
  ['Parts of a plant', SCIENCE, 'crossword', P(['root', 'Holds the plant in the soil'], ['stem', 'Carries the leaves and flowers'], ['leaf', 'Makes food using sunlight'], ['flower', 'Turns into a fruit'], ['seed', 'A new plant grows from it'], ['petal', 'A colourful part of a flower']), { hint: 'on' }],
  ['Inside a cell', SCIENCE, 'anagram', P(['nucleus', 'Contains the DNA of the cell'], ['membrane', 'Controls what goes in and out'], ['ribosome', 'Makes proteins'], ['vacuole', 'Stores cell sap']), {}],
  ['Seasons and months', SCIENCE, 'groups', G({ Winter: 'December, January, February', Spring: 'March, April, May', Summer: 'June, July, August', Autumn: 'September, October, November' }), { bg: 'autumn' }],
  ['Road safety', 'Safety', 'truefalse', T(['You must stop when the light is red', true], ['It is safest to cross at a pedestrian crossing', true], ['You can play ball next to a busy road', false], ['Look both ways before you cross', true], ['It is fine to look at your phone while crossing', false]), { bg: 'school', game: 'race' }],
  ['Parts of a house', 'Vocabulary', 'labels', { pic: '🏠', marks: [{ x: 70, y: 33, name: 'roof' }, { x: 25, y: 19, name: 'chimney' }, { x: 65, y: 59, name: 'window' }, { x: 36, y: 66, name: 'door' }, { x: 80, y: 90, name: 'grass' }] }, { bg: 'meadow' }],
  ['Capital cities', GEO, 'match', P(['France', 'Paris'], ['Japan', 'Tokyo'], ['Egypt', 'Cairo'], ['Ukraine', 'Kyiv'], ['Canada', 'Ottawa'], ['Italy', 'Rome']), { bg: 'meadow' }],
  ['Continents and oceans', GEO, 'groups', G({ Continent: 'Africa, Asia, Europe, Antarctica', Ocean: 'Pacific, Atlantic, Indian, Arctic' }), { bg: 'sea' }],
  ['Wheel of knowledge', 'General knowledge', 'wheel', Q(['How many days are there in a leap year?', '366', '365', '364'], ['Which planet is closest to the Sun?', 'Mercury', 'Venus', 'Mars'], ['Who wrote “Romeo and Juliet”?', 'William Shakespeare', 'Charles Dickens', 'Mark Twain'], ['How many degrees are there in a right angle?', '90', '180', '45'], ['What do we measure with a thermometer?', 'Temperature', 'Weight', 'Speed'], ['How many minutes are there in two hours?', '120', '60', '200'], ['Which is the largest ocean?', 'The Pacific', 'The Atlantic', 'The Arctic'], ['How many sides does a hexagon have?', '6', '5', '8']), { bg: 'space', fx: 'stars', points: 'on' }],
];

/** all — українські вправи до перевірки: { title, type, raw, look }. */
export function english(all) {
  const by = new Map(all.map((a) => [a.title, a])), signs = (raw) => JSON.parse(JSON.stringify(raw).replaceAll(' · ', ' × ').replaceAll(' : ', ' ÷ '));
  const kids = Object.entries(KIDS).map(([uk, [title, subject, own]]) => {
    const a = by.get(uk), r = a.raw;
    const raw = !own ? r : typeof own === 'string' ? { ...r, q: own } : !Array.isArray(own) ? own : r.baskets ? { baskets: r.baskets.map((b, i) => ({ ...b, name: own[i] })) } : { orders: r.orders.map((o, i) => ({ ...o, q: own[i] })) };
    return { title, subject, type: a.type, raw, look: a.look };
  });
  return [...kids, ...Object.entries(SUMS).map(([uk, title]) => { const a = by.get(uk); return { title, subject: MATHS, type: a.type, raw: signs(a.raw), look: a.look }; }), ...SCHOOL.map(([title, subject, type, raw, look]) => ({ title, subject, type, raw, look }))];
}
