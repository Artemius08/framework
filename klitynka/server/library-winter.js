// Зимові свята: добірка для грудня й січня. Додана після library-young.js, тому номери попередніх вправ не змінилися.
const cut = (t) => t.split(' | ');
const P = (...rows) => ({ pairs: rows.map(([a, b]) => ({ a, b })) });
const Q = (...rows) => ({ questions: rows.map(([q, options, why, hint]) => ({ q, options: cut(options), correct: 0, ...(why && { why }), ...(hint && { hint }) })) });
const T = (...rows) => ({ statements: rows.map(([q, answer, why]) => ({ q, answer, ...(why && { why }) })) });
const G = (groups) => ({ groups: Object.entries(groups).map(([name, words]) => ({ name, words: cut(words) })) });
const W = (game, more) => ({ bg: 'winter', game, ...more });

export const WINTER_UK = [
  ['Зимові свята: традиції України, 5–7 клас', 'Історія України', 'quiz', Q(
    ['Коли в Україні державне свято Різдва?', '25 грудня | 7 січня | 1 січня | 6 грудня', 'Так вирішили 2023 року. Доти вихідним було й 7 січня.'],
    ['Яка страва головна на Святвечір?', 'Кутя | Вареники | Борщ | Млинці', 'Кутю варять із пшениці й додають мак, мед та горіхи.', 'Її варять із зерна'],
    ['Скільки пісних страв за звичаєм готують на Святвечір?', '12 | 7 | 5 | 10', 'Число дванадцять пов’язують з апостолами й місяцями року.'],
    ['Як називають сніп, який заносили до хати перед Різдвом?', 'Дідух | Вертеп | Рушник | Коровай', 'Дідух був знаком врожаю й пам’яті про предків.'],
    ['Що таке вертеп?', 'Ляльковий театр з різдвяною історією | Святковий хліб | Зимовий танець | Прикраса на вікно', 'Вистави показували у дерев’яній скриньці на два поверхи.', 'Його носили від хати до хати й показували вистави'],
    ['Які пісні співають на Щедрий вечір?', 'Щедрівки | Веснянки | Колискові | Купальські пісні', 'У щедрівках господарям бажають достатку й доброго врожаю.']), W('cake', { hint: 'on' })],
  ['Зимові свята: колядка чи щедрівка? 5–7 клас', 'Мистецтво', 'groups', G({ 'Колядки': 'Бог предвічний народився | Нова радість стала | Добрий вечір тобі, пане господарю', 'Щедрівки': 'Щедрик, щедрик, щедрівочка | Щедрий вечір, добрий вечір | Ой сивая та і зозуленька' }), W('none')],
  ['Зимові свята: історія «Щедрика», 7–9 клас', 'Мистецтво', 'truefalse', T(
    ['Хорову обробку «Щедрика» створив Микола Леонтович.', true, 'Він узяв народну щедрівку й працював над нею багато років.'],
    ['Уперше «Щедрик» Леонтовича прозвучав у Києві.', true, '1916 року його заспівав хор студентів Київського університету.'],
    ['Англійською «Щедрик» називають «Jingle Bells».', false, 'Англійський варіант називається «Carol of the Bells», це інша пісня.'],
    ['У «Щедрику» до господаря прилітає ластівка.', true, 'Вона кличе його подивитися на кошару та ягнят.'],
    ['«Щедрик» розповідає про народження Ісуса.', false, 'Це щедрівка: у ній бажають достатку в новому році.'],
    ['Світ почув «Щедрик» завдяки гастролям українського хору.', true, 'Хор Олександра Кошиця співав його в Європі й Америці.']), W('band')],
  ['Зимові свята: ялинкова математика, 2–3 клас', 'Математика', 'quiz', Q(
    ['На ялинці 12 кульок, з них 5 червоних. Скільки кульок інших кольорів?', '7 | 6 | 8 | 17', '12 − 5 = 7.'],
    ['У коробці 6 цукерок. Скільки цукерок у 3 таких коробках?', '18 | 9 | 12 | 16', '6 · 3 = 18.', 'По 6 взяти 3 рази'],
    ['20 мандаринів поділили порівну між 4 дітьми. Скільки отримала кожна дитина?', '5 | 4 | 6 | 16', '20 : 4 = 5.'],
    ['У гірлянді 30 лампочок, світяться 24. Скільки не світиться?', '6 | 4 | 16 | 54', '30 − 24 = 6.'],
    ['До свята лишилося 2 тижні. Скільки це днів?', '14 | 12 | 7 | 20', 'У тижні 7 днів, 7 · 2 = 14.'],
    ['Марко зліпив 8 сніговиків, а Соля на 3 менше. Скільки сніговиків вони зліпили разом?', '13 | 11 | 5 | 16', 'Соля зліпила 8 − 3 = 5, а разом вийшло 8 + 5 = 13.', 'Спершу дізнайтеся, скільки зліпила Соля']), W('train', { hint: 'on', pick: 'rocks' })],
  ['Зимові свята: знижки в магазині, 6–7 клас', 'Математика', 'quiz', Q(
    ['Гірлянда коштувала 400 грн. Скільки вона коштує зі знижкою 25 %?', '300 грн | 375 грн | 100 грн | 325 грн', '25 % від 400 грн дорівнює 100 грн, 400 − 100 = 300.'],
    ['Набір кульок подешевшав із 200 грн до 150 грн. На скільки відсотків?', '25 % | 50 % | 20 % | 33 %', 'Різниця 50 грн, а це чверть від 200 грн.', 'Порівнюйте зі старою ціною'],
    ['Ялинка коштувала 500 грн і подорожчала на 10 %. Яка нова ціна?', '550 грн | 510 грн | 600 грн | 450 грн', '10 % від 500 грн дорівнює 50 грн.'],
    ['Зі знижкою 20 % свічка коштує 80 грн. Скільки вона коштувала спочатку?', '100 грн | 96 грн | 120 грн | 64 грн', '80 грн становлять 80 % ціни, тож уся ціна 100 грн.', '80 грн становлять 80 % від початкової ціни'],
    ['Светр коштував 1000 грн. Ціну знизили на 10 %, а потім ще на 10 %. Скільки він коштує?', '810 грн | 800 грн | 820 грн | 900 грн', 'Друга знижка береться від 900 грн: 900 − 90 = 810.', 'Друга знижка рахується від нової ціни']), W('climb', { hint: 'on' })],
  ['Зимові свята: Christmas words, 3–5 клас', 'Англійська мова', 'match', P(['snowman', 'сніговик'], ['reindeer', 'північний олень'], ['candle', 'свічка'], ['sleigh', 'сани'], ['gift', 'подарунок'], ['carol', 'колядка'], ['gingerbread', 'імбирний пряник']), W('none')],
  ['Зимові свята: Новий рік у світі, 5–8 клас', 'Географія', 'match', P(['Іспанія', 'Опівночі з’їдають 12 виноградин'], ['Японія', 'Храмовий дзвін б’є 108 разів'], ['Австралія', 'Зустрічають улітку, часто на пляжі'], ['Данія', 'Розбивають старий посуд біля дверей друзів'], ['Бразилія', 'Одягають біле й стрибають через сім хвиль'], ['Шотландія', 'Свято зветься Гогманай, важить перший гість']), W('none')],
  ['Зимові свята: хто приносить подарунки? 3–6 клас', 'Я досліджую світ', 'match', P(['Україна', 'Святий Миколай'], ['Італія', 'Фея Бефана'], ['Фінляндія', 'Йоулупуккі'], ['Іспанія', 'Три царі'], ['Ісландія', 'Тринадцять йольських хлопців'], ['США', 'Санта Клаус']), W('none')],
  ['Зимові свята: сніг і лід, 5–6 клас', 'Природознавство', 'truefalse', T(
    ['Сніжинка зазвичай має шість променів.', true, 'Частинки води в кристалі льоду вкладаються шестикутником.'],
    ['Лід тоне у воді.', false, 'Замерзаючи, вода розширюється, тому лід легший за воду й плаває.'],
    ['Сіль допомагає льоду на дорозі танути.', true, 'Солона вода замерзає за нижчої температури, ніж прісна.'],
    ['В Україні найдовша ніч року буває в грудні.', true, 'Це зимове сонцестояння, 21 або 22 грудня.'],
    ['Узимку холодно, бо Земля найдалі від Сонця.', false, 'На початку січня Земля якраз найближче до Сонця. Холодно через нахил її осі.'],
    ['Риба може жити під кригою всю зиму.', true, 'Лід плаває зверху й не дає воді промерзнути до дна.']), W('build')],
  ['Зимові свята: загадки, 1–3 клас', 'Я досліджую світ', 'quiz', Q(
    ['Біла ковдра вкрила поле, а навесні розтала. Що це?', 'Сніг | Туман | Хмара | Пісок'],
    ['Росте взимку вниз головою, а від сонця плаче. Що це?', 'Бурулька | Сніжинка | Ялинка | Рукавичка'],
    ['Ніс із моркви, руки з гілок, а сонця боїться. Хто це?', 'Сніговик | Ведмідь | Олень | Заєць'],
    ['Зелена взимку й улітку, а на свято вбрана в кульки. Що це?', 'Ялинка | Береза | Верба | Калина'],
    ['Двоє братів біжать поруч по снігу, а дві палиці їм допомагають. Що це?', 'Лижі | Ковзани | Санчата | Чоботи'],
    ['Має п’ять пальців, а не рука. Гріє в мороз. Що це?', 'Рукавичка | Шапка | Шарф | Валянок']), W('dig', { pick: 'eggs' })],
];
export const WINTER_EN = [
  ['Winter holidays: New Year around the world', 'Geography', 'match', P(['Spain', 'People eat 12 grapes at midnight'], ['Japan', 'Temple bells ring 108 times'], ['Australia', 'It is summer, so many go to the beach'], ['Denmark', 'Old plates are smashed at friends’ doors'], ['Brazil', 'People wear white and jump seven waves'], ['Scotland', 'It is called Hogmanay, and the first guest matters']), W('none')],
  ['Winter holidays: who brings the gifts?', 'General knowledge', 'match', P(['Ukraine', 'Saint Nicholas'], ['Italy', 'Befana'], ['Finland', 'Joulupukki'], ['Spain', 'The Three Kings'], ['Iceland', 'The thirteen Yule Lads'], ['The USA', 'Santa Claus']), W('none')],
  ['Winter holidays: snow and ice', 'Science', 'truefalse', T(
    ['Most snowflakes have six arms.', true, 'Water molecules line up in a six-sided pattern when they freeze.'],
    ['Ice sinks in water.', false, 'Water expands as it freezes, so ice is lighter than water and floats.'],
    ['Salt helps ice on roads to melt.', true, 'Salty water freezes at a lower temperature than fresh water.'],
    ['Winter is cold because the Earth is farthest from the Sun.', false, 'In early January the Earth is closest to the Sun. Winter comes from the tilt of its axis.'],
    ['Fish can live under the ice all winter.', true, 'Ice floats on top and keeps the water below from freezing solid.']), W('build')],
  ['Winter holidays: Christmas tree maths', 'Maths', 'quiz', Q(
    ['There are 12 baubles on the tree and 5 are red. How many are not red?', '7 | 6 | 8 | 17', '12 − 5 = 7.'],
    ['One box holds 6 sweets. How many sweets are in 3 boxes?', '18 | 9 | 12 | 16', '6 × 3 = 18.', 'Take 6 three times'],
    ['Four children share 20 tangerines equally. How many does each child get?', '5 | 4 | 6 | 16', '20 ÷ 4 = 5.'],
    ['A string has 30 lights and 24 are on. How many are off?', '6 | 4 | 16 | 54', '30 − 24 = 6.'],
    ['The holiday is in 2 weeks. How many days is that?', '14 | 12 | 7 | 20', 'There are 7 days in a week, 7 × 2 = 14.'],
    ['Mark made 8 snowmen. Sally made 3 fewer. How many did they make together?', '13 | 11 | 5 | 16', 'Sally made 8 − 3 = 5, and 8 + 5 = 13.', 'First find how many Sally made']), W('train', { hint: 'on', pick: 'rocks' })],
  ['Winter holidays: the story of “Carol of the Bells”', 'Art and music', 'truefalse', T(
    ['The tune comes from a Ukrainian folk song.', true, 'The song is called “Shchedryk”.'],
    ['It was arranged for choir by Mykola Leontovych.', true, 'He worked on it for many years.'],
    ['It was first sung in London.', false, 'A student choir first sang it in Kyiv in 1916.'],
    ['The Ukrainian words are about a swallow.', true, 'The bird calls the master of the house to look at his lambs.'],
    ['The original song is about Christmas bells.', false, 'It is a New Year song that wishes the family a rich year.']), W('band')],
  ['Winter holidays: riddles', 'English', 'quiz', Q(
    ['A white blanket covers the field and disappears in spring. What is it?', 'Snow | Fog | A cloud | Sand'],
    ['It grows upside down in winter and cries in the sun. What is it?', 'An icicle | A snowflake | A tree | A glove'],
    ['It has a carrot nose and is afraid of the sun. Who is it?', 'A snowman | A bear | A reindeer | A hare'],
    ['It is green all year and wears baubles at Christmas. What is it?', 'A fir tree | A birch | A willow | An oak'],
    ['It has five fingers but is not a hand. What is it?', 'A glove | A hat | A scarf | A boot']), W('dig', { pick: 'eggs' })],
  ['Winter holidays: past simple, grades 4–6', 'English', 'quiz', Q(
    ['We ___ a snowman yesterday.', 'built | build | builded', '“Build” is irregular: build, built.'],
    ['She ___ a letter to Santa last week.', 'wrote | writed | written', '“Write” is irregular: write, wrote.'],
    ['They ___ carols on Christmas Eve last year.', 'sang | singed | sung', '“Sing” is irregular: sing, sang.'],
    ['Grandma ___ gingerbread last Sunday.', 'made | maked | makes', '“Make” is irregular: make, made.'],
    ['It ___ all night, so the garden is white.', 'snowed | snew | snows', '“Snow” is a regular verb: snow, snowed.']), W('climb')],
];
