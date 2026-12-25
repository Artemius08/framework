// Готові розмальовки: колір частини малюнка дізнаєшся, коли розв’яжеш завдання.
const G = (art, groups) => ({ art, groups: groups.map(([name, words]) => ({ name, words: words.split(' | ') })) });
const MATHS = 'Математика', UKR = 'Українська мова', WORLD = 'Я досліджую світ';

export const PAINT_UK = [
  ['Рибка: додавання до 10, 1 клас', MATHS, 'paint', G('fish', [['5', '3 + 2 | 4 + 1'], ['6', '3 + 3 | 4 + 2'], ['7', '5 + 2 | 3 + 4'], ['8', '4 + 4 | 5 + 3'], ['9', '5 + 4 | 8 + 1'], ['10', '5 + 5 | 7 + 3']]), { bg: 'sea', game: 'garden' }],
  ['Метелик: голосні й приголосні, 1 клас', UKR, 'paint', G('butterfly', [['голосна', 'А | О | У | И | Е | І | Я'], ['приголосна', 'М | Н | Л | С | Т | К | Р']]), { bg: 'meadow', game: 'garden' }],
  ['Будиночок: віднімання в межах 20, 2 клас', MATHS, 'paint', G('house', [['5', '12 − 7 | 11 − 6 | 14 − 9'], ['6', '13 − 7 | 15 − 9 | 11 − 5'], ['7', '12 − 5 | 16 − 9 | 15 − 8'], ['8', '17 − 9 | 14 − 6 | 13 − 5'], ['9', '18 − 9 | 11 − 2 | 16 − 7']]), { bg: 'farm', game: 'build' }],
  ['Сова: скільки складів у слові, 2 клас', UKR, 'paint', G('owl', [['1', 'ліс | сніг | дуб | кіт'], ['2', 'сова | зима | річка | школа'], ['3', 'ведмедик | калина | дерево | ворона'], ['4', 'черепаха | олівчики | горобина | перегони']]), { bg: 'forest', game: 'climb' }],
  ['Ракета: таблиця множення, 3 клас', MATHS, 'paint', G('rocket', [['12', '2 · 6 | 3 · 4 | 12 · 1'], ['16', '2 · 8 | 4 · 4 | 16 · 1'], ['18', '2 · 9 | 3 · 6 | 18 · 1'], ['24', '3 · 8 | 4 · 6 | 24 · 1'], ['36', '4 · 9 | 6 · 6 | 36 · 1']]), { bg: 'space', game: 'boss' }],
  ['Кораблик: ділення, 3 клас', MATHS, 'paint', G('ship', [['3', '12 : 4 | 21 : 7 | 27 : 9'], ['4', '16 : 4 | 24 : 6 | 32 : 8'], ['6', '18 : 3 | 42 : 7 | 54 : 9'], ['7', '14 : 2 | 35 : 5 | 63 : 9'], ['8', '24 : 3 | 56 : 7']]), { bg: 'sea', game: 'race' }],
  ['Замок: частини мови, 4 клас', UKR, 'paint', G('castle', [['іменник', 'замок | лицар | дружба | вежа'], ['прикметник', 'високий | кам’яна | давнє | сміливі'], ['дієслово', 'будує | захищати | мріяли | стоїть'], ['числівник', 'п’ять | сорок | третій | двадцять']]), { bg: 'castle', game: 'quest' }],
  ['Квіти: рід іменників, 4 клас', UKR, 'paint', G('flowers', [['чоловічий', 'мак | сонях | садок | вітер | промінь'], ['жіночий', 'ромашка | троянда | роса | бджола | весна'], ['середній', 'листя | стебло | поле | небо | насіння']]), { bg: 'meadow', game: 'garden' }],
  ['Черепаха: групи тварин, 3 клас', WORLD, 'paint', G('turtle', [['звірі', 'лисиця | їжак | кажан | дельфін'], ['птахи', 'лелека | пінгвін | сова | синиця'], ['риби', 'щука | короп | акула | сом'], ['комахи', 'бджола | мураха | коник | сонечко']]), { bg: 'jungle', game: 'train' }],
  ['Ялинка: приклади до 20, 2 клас', MATHS, 'paint', G('tree', [['11', '6 + 5 | 20 − 9 | 8 + 3'], ['12', '7 + 5 | 20 − 8 | 9 + 3'], ['14', '7 + 7 | 20 − 6 | 9 + 5'], ['15', '8 + 7 | 20 − 5 | 9 + 6'], ['16', '8 + 8 | 20 − 4 | 9 + 7'], ['18', '9 + 9 | 20 − 2 | 11 + 7']]), { bg: 'winter', game: 'climb' }],
  ['Торт: скорочення дробів, 6 клас', MATHS, 'paint', G('cake', [['1/2', '2/4 | 3/6 | 5/10 | 8/16'], ['1/3', '2/6 | 3/9 | 4/12 | 5/15'], ['1/4', '2/8 | 3/12 | 5/20 | 4/16'], ['2/3', '4/6 | 6/9 | 8/12 | 10/15']]), { bg: 'candy', game: 'quest' }],
  ['Динозаврик: відсотки від числа, 6 клас', MATHS, 'paint', G('dino', [['5', '10% від 50 | 50% від 10 | 25% від 20 | 5% від 100'], ['10', '10% від 100 | 50% від 20 | 25% від 40 | 20% від 50'], ['15', '10% від 150 | 50% від 30 | 25% від 60 | 5% від 300'], ['20', '10% від 200 | 50% від 40 | 25% від 80 | 20% від 100']]), { bg: 'desert', game: 'boss' }],
];

export const PAINT_EN = [
  ['Fish: adding up to 10', 'Maths', 'paint', PAINT_UK[0][3], PAINT_UK[0][4]],
  ['Butterfly: vowels and consonants', 'English', 'paint', G('butterfly', [['vowel', 'A | E | I | O | U'], ['consonant', 'B | C | D | F | G | L | M | S | T']]), PAINT_UK[1][4]],
  ['House: subtracting within 20', 'Maths', 'paint', PAINT_UK[2][3], PAINT_UK[2][4]],
  ['Owl: how many syllables?', 'English', 'paint', G('owl', [['1', 'moon | bird | tree | night'], ['2', 'forest | feather | yellow | winter'], ['3', 'banana | holiday | umbrella | elephant'], ['4', 'caterpillar | television | watermelon | helicopter']]), PAINT_UK[3][4]],
  ['Rocket: times tables', 'Maths', 'paint', G('rocket', [['12', '2 × 6 | 3 × 4 | 12 × 1'], ['16', '2 × 8 | 4 × 4 | 16 × 1'], ['18', '2 × 9 | 3 × 6 | 18 × 1'], ['24', '3 × 8 | 4 × 6 | 24 × 1'], ['36', '4 × 9 | 6 × 6 | 36 × 1']]), PAINT_UK[4][4]],
  ['Ship: division facts', 'Maths', 'paint', G('ship', [['3', '12 ÷ 4 | 21 ÷ 7 | 27 ÷ 9'], ['4', '16 ÷ 4 | 24 ÷ 6 | 32 ÷ 8'], ['6', '18 ÷ 3 | 42 ÷ 7 | 54 ÷ 9'], ['7', '14 ÷ 2 | 35 ÷ 5 | 63 ÷ 9'], ['8', '24 ÷ 3 | 56 ÷ 7']]), PAINT_UK[5][4]],
  ['Castle: parts of speech', 'English', 'paint', G('castle', [['noun', 'castle | knight | friendship | tower'], ['adjective', 'tall | brave | ancient | golden'], ['verb', 'build | protect | dream | climb'], ['adverb', 'slowly | bravely | quietly | never']]), PAINT_UK[6][4]],
  ['Flowers: am, is or are?', 'English', 'paint', G('flowers', [['am', 'I … happy | I … at school | I … ten'], ['is', 'She … my sister | It … a rose | He … tall | The sun … hot | My cat … black | Tom … here'], ['are', 'We … friends | They … red | You … kind | The bees … busy | My shoes … new | Ann and Bob … late']]), PAINT_UK[7][4]],
  ['Turtle: animal groups', 'Science', 'paint', G('turtle', [['mammal', 'fox | hedgehog | bat | dolphin'], ['bird', 'stork | penguin | owl | robin'], ['fish', 'pike | shark | carp | salmon'], ['insect', 'bee | ant | ladybird | beetle']]), PAINT_UK[8][4]],
  ['Christmas tree: sums to 20', 'Maths', 'paint', PAINT_UK[9][3], PAINT_UK[9][4]],
  ['Cake: simplifying fractions', 'Maths', 'paint', PAINT_UK[10][3], PAINT_UK[10][4]],
  ['Dinosaur: percentages of numbers', 'Maths', 'paint', G('dino', [['5', '10% of 50 | 50% of 10 | 25% of 20 | 5% of 100'], ['10', '10% of 100 | 50% of 20 | 25% of 40 | 20% of 50'], ['15', '10% of 150 | 50% of 30 | 25% of 60 | 5% of 300'], ['20', '10% of 200 | 50% of 40 | 25% of 80 | 20% of 100']]), PAINT_UK[11][4]],
];
