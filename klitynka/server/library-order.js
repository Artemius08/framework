// Вправи на порядок: події, числа, кроки й слова в реченні. Додані найпізніше, тому йдуть у самому кінці списку.
const R = (...rows) => ({ ranks: rows.map(([q, seq, why, hint]) => ({ q, seq: seq.split(' | '), ...(why && { why }), ...(hint && { hint }) })) });
const S = (...rows) => ({ phrases: rows.map(([text, q, also, why]) => ({ text, q, ...(also && { also: also.split(' | ') }), ...(why && { why }) })) });
const MATHS = 'Математика', UKR = 'Українська мова', ENG = 'Англійська мова', HIST = 'Історія України', NAT = 'Природознавство';

export const ORDER_UK = [
  ['Події історії України', HIST, 'rank', R(
    ['Розставте події від найдавнішої', 'Хрещення Русі | Заснування Острозької академії | Обрання Богдана Хмельницького гетьманом | Вихід першого «Кобзаря» Тараса Шевченка | Проголошення незалежності України', '988, 1576, 1648, 1840 і 1991 роки.', 'Перша подія сталася за князя Володимира Великого'],
    ['Розставте правителів за часом', 'Княгиня Ольга | Володимир Великий | Ярослав Мудрий | Володимир Мономах | Данило Галицький', 'Ольга правила в X столітті, а Данило Галицький став королем у 1253 році.'],
    ['Розставте події XX століття', 'Проголошення незалежності УНР | Голодомор | Завершення Другої світової війни | Чорнобильська катастрофа | Всеукраїнський референдум про незалежність', '1918, 1932–1933, 1945, 1986 і 1 грудня 1991 року.']), { bg: 'autumn', game: 'quest' }],
  ['Від найменшого до найбільшого, 5–6 клас', MATHS, 'rank', R(
    ['Розставте числа від найменшого', '−5 | −2 | 0 | 1 | 4', 'Що далі від нуля від’ємне число, то воно менше.'],
    ['Розставте дроби від найменшого', '1/4 | 0,3 | 0,5 | 3/4 | 0,8', '1/4 = 0,25, а 3/4 = 0,75.', 'Перетвори звичайні дроби на десяткові'],
    ['Розставте степені від найменшого', '2² | 3² | 4² | 3³ | 2⁵', '4, 9, 16, 27 і 32.'],
    ['Розставте довжини від найменшої', '5 мм | 2 см | 1 дм | 50 см | 1 м', 'У сантиметрах: 0,5; 2; 10; 50; 100.'],
    ['Розставте проміжки часу від найкоротшого', '50 секунд | 2 хвилини | пів години | 45 хвилин | 1 година', 'Пів години — це 30 хвилин.']), { bg: 'space', game: 'race' }],
  ['Усе по порядку: природа', NAT, 'rank', R(
    ['Розставте планети від найближчої до Сонця', 'Меркурій | Венера | Земля | Марс | Юпітер | Сатурн | Уран | Нептун', 'Спершу чотири тверді планети, потім чотири планети-гіганти.'],
    ['Як з’являється метелик?', 'Яйце | Гусениця | Лялечка | Метелик', 'Таке перетворення називають повним.'],
    ['Як вода подорожує?', 'Сонце нагріває воду в морі | Водяна пара піднімається вгору | З крапель утворюється хмара | Іде дощ | Вода річками тече в море', 'Це колообіг води в природі.'],
    ['Як росте соняшник?', 'Насінина | Паросток | Рослина з листям | Квітка | Стигле насіння'],
    ['Від найменшого до найбільшого в живому організмі', 'Клітина | Тканина | Орган | Система органів | Організм', 'Клітини утворюють тканини, а тканини — органи.']), { bg: 'meadow', game: 'build' }],
  ['Дні, місяці, пори доби, 1–2 клас', NAT, 'rank', R(
    ['Розстав дні тижня від понеділка', 'понеділок | вівторок | середа | четвер | п’ятниця | субота | неділя'],
    ['Розстав частини доби, починаючи з ранку', 'ранок | день | вечір | ніч'],
    ['Розстав місяці від початку року', 'січень | лютий | березень | квітень | травень | червень'],
    ['Розстав місяці від липня', 'липень | серпень | вересень | жовтень | листопад | грудень'],
    ['Як ти збираєшся до школи?', 'Прокидаюся | Одягаюся | Взуваюся | Виходжу з дому', 'Взуття вдягаємо після одягу, а виходимо вже взуті.']), { bg: 'rainbow' }],
  ['Склади прислів’я', UKR, 'phrase', S(
    ['Без труда нема плода.', 'Щоб мати результат, треба працювати'],
    ['Книга вчить, як на світі жить.', 'Про користь читання'],
    ['Сім разів відмір, а один раз відріж.', 'Спершу подумай, потім роби'],
    ['Дружні сороки й орла заклюють.', 'Разом можна здолати сильнішого'],
    ['Хто багато читає, той багато знає.', 'Звідки беруться знання'],
    ['Яблуко від яблуні недалеко падає.', 'Діти схожі на батьків', 'Недалеко яблуко від яблуні падає']), { bg: 'forest', game: 'quest' }],
  ['Порядок слів: Present Simple', ENG, 'phrase', S(
    ['She goes to school every day.', 'Вона щодня ходить до школи.', 'Every day she goes to school.'],
    ['My brother doesn’t like milk.', 'Мій брат не любить молока.', null, 'Заперечення: doesn’t і дієслово без -s.'],
    ['Do you play football on Sundays?', 'Ти граєш у футбол щонеділі?', 'On Sundays do you play football?', 'Запитання починається з do.'],
    ['There are three books on the table.', 'На столі лежать три книжки.', 'On the table there are three books.'],
    ['We often have breakfast at home.', 'Ми часто снідаємо вдома.', 'Often we have breakfast at home.', 'Often стоїть перед основним дієсловом.'],
    ['What time do you get up?', 'О котрій ти встаєш?']), { bg: 'winter' }],
  ['Порядок слів: запитання в Past Simple', ENG, 'phrase', S(
    ['Where did you go last summer?', 'Куди ти їздив торік улітку?', null, 'Питальне слово, did, хто, дієслово в першій формі.'],
    ['Why was she late for school?', 'Чому вона запізнилася до школи?', null, 'З was допоміжне did не потрібне.'],
    ['How many friends did you invite?', 'Скількох друзів ти запросив?'],
    ['When did the lesson start?', 'Коли почався урок?'],
    ['What did they see in the museum?', 'Що вони бачили в музеї?']), { bg: 'school', game: 'race' }],
];

export const ORDER_EN = [
  ['Order the numbers, grades 5–6', 'Maths', 'rank', R(
    ['Put the numbers in order, smallest first', '−5 | −2 | 0 | 1 | 4', 'The further a negative number is from zero, the smaller it is.'],
    ['Put the fractions in order, smallest first', '1/4 | 0.3 | 0.5 | 3/4 | 0.8', '1/4 = 0.25 and 3/4 = 0.75.', 'Turn the fractions into decimals'],
    ['Put the powers in order, smallest first', '2² | 3² | 4² | 3³ | 2⁵', '4, 9, 16, 27 and 32.'],
    ['Put the lengths in order, shortest first', '5 mm | 2 cm | 30 cm | 1 m | 1 km'],
    ['Put the times in order, shortest first', '50 seconds | 2 minutes | half an hour | 45 minutes | 1 hour', 'Half an hour is 30 minutes.']), { bg: 'space', game: 'race' }],
  ['Nature in order', 'Science', 'rank', R(
    ['Order the planets, starting nearest the Sun', 'Mercury | Venus | Earth | Mars | Jupiter | Saturn | Uranus | Neptune', 'Four rocky planets come first, then four giants.'],
    ['How does a butterfly develop?', 'Egg | Caterpillar | Chrysalis | Butterfly', 'This is called complete metamorphosis.'],
    ['How does water travel?', 'The Sun warms the sea | Water vapour rises | Droplets form a cloud | Rain falls | Rivers carry water back to the sea', 'This is the water cycle.'],
    ['From smallest to largest in a living thing', 'Cell | Tissue | Organ | Organ system | Organism', 'Cells make up tissues, and tissues make up organs.']), { bg: 'meadow', game: 'build' }],
  ['Days, months and times, grades 1–2', 'Science', 'rank', R(
    ['Put the days in order, starting with Monday', 'Monday | Tuesday | Wednesday | Thursday | Friday | Saturday | Sunday'],
    ['Put the parts of the day in order, starting with morning', 'morning | afternoon | evening | night'],
    ['Put the months in order, starting with January', 'January | February | March | April | May | June'],
    ['Put the months in order, starting with July', 'July | August | September | October | November | December']), { bg: 'rainbow' }],
  ['Inventions and discoveries timeline', 'History', 'rank', R(
    ['Put these in order, earliest first', 'Gutenberg’s printing press | The telescope | The first photograph from nature | Bell’s telephone | The World Wide Web', 'Around 1450, 1608, the 1820s, 1876 and 1989.'],
    ['Put these events in order, earliest first', 'The Great Pyramid is built | Columbus reaches the Americas | The Wright brothers fly | People land on the Moon', 'About 2560 BC, 1492, 1903 and 1969.']), { bg: 'autumn', game: 'quest' }],
  ['Build the question', 'English', 'phrase', S(
    ['Where did you go last summer?', 'Ask about a holiday'],
    ['Do you play football on Sundays?', 'Ask about a habit', 'On Sundays do you play football?'],
    ['Why was she late for school?', 'Ask for a reason', null, 'With was you don’t need did.'],
    ['How many friends did you invite?', 'Ask about a number'],
    ['What are you going to do tomorrow?', 'Ask about a plan', 'Tomorrow what are you going to do?']), { bg: 'school' }],
  ['Build the proverb', 'English', 'phrase', S(
    ['Better late than never.', 'It is fine to arrive after everyone else'],
    ['Actions speak louder than words.', 'What you do matters more than what you say'],
    ['Don’t judge a book by its cover.', 'Looks can be misleading'],
    ['Two heads are better than one.', 'It is easier to solve a problem together'],
    ['Every cloud has a silver lining.', 'There is something good in every trouble']), { bg: 'forest', game: 'quest' }],
];

// Вгадай слово й пари на картках. Нові вправи додаємо лише в кінець: номер вправи є її адресою.
const P = (...rows) => ({ pairs: rows.map(([a, b]) => ({ a, b })) });
export const WORDS_UK = [
  ['Вгадай тварину', NAT, 'guess', P(['їжак', 'Має голки й уночі шукає їжу'], ['білка', 'Збирає горіхи на зиму'], ['лелека', 'Білий птах, що будує гніздо на стовпі чи даху'], ['видра', 'Живе біля річки й спритно ловить рибу'], ['зубр', 'Найбільший дикий звір українських лісів'], ['дельфін', 'Живе в морі, але дихає повітрям']), { bg: 'forest' }],
  ['Вгадай країну Європи', 'Географія', 'guess', P(['Португалія', 'Столиця — Лісабон'], ['Норвегія', 'Країна фіордів'], ['Греція', 'Батьківщина Олімпійських ігор'], ['Швейцарія', 'Славиться Альпами, годинниками й шоколадом'], ['Ісландія', 'Острів гейзерів і вулканів'], ['Угорщина', 'Столиця — Будапешт']), { bg: 'space' }],
  ['Числові терміни', MATHS, 'guess', P(['периметр', 'Сума довжин усіх сторін'], ['чисельник', 'Верхнє число звичайного дробу'], ['добуток', 'Результат множення'], ['остача', 'Лишається, коли число не ділиться націло'], ['радіус', 'Відрізок від центра кола до його точки']), { bg: 'school' }],
  ['Множення на картках', MATHS, 'twins', P(['6 · 7', '42'], ['8 · 9', '72'], ['7 · 7', '49'], ['6 · 9', '54'], ['8 · 7', '56'], ['9 · 9', '81'], ['8 · 4', '32'], ['6 · 6', '36']), { bg: 'space' }],
  ['Антоніми на картках', UKR, 'twins', P(['день', 'ніч'], ['сміливий', 'боязкий'], ['початок', 'кінець'], ['швидко', 'повільно'], ['дружба', 'ворожнеча'], ['щедрий', 'скупий']), { bg: 'autumn' }],
  ['Irregular verbs: пари форм', ENG, 'twins', P(['go', 'went'], ['buy', 'bought'], ['see', 'saw'], ['take', 'took'], ['write', 'wrote'], ['eat', 'ate'], ['think', 'thought'], ['make', 'made']), { bg: 'rainbow' }],
];
export const WORDS_EN = [
  ['Guess the animal', 'Science', 'guess', P(['hedgehog', 'It has spines and curls into a ball'], ['squirrel', 'It stores nuts for the winter'], ['penguin', 'A bird that swims but cannot fly'], ['dolphin', 'It lives in the sea but breathes air'], ['giraffe', 'The tallest animal on land'], ['octopus', 'It has eight arms']), { bg: 'forest' }],
  ['Guess the country', 'Geography', 'guess', P(['Portugal', 'Its capital is Lisbon'], ['Norway', 'The land of fjords'], ['Greece', 'The Olympic Games began here'], ['Switzerland', 'Famous for the Alps, watches and chocolate'], ['Iceland', 'An island of geysers and volcanoes'], ['Hungary', 'Its capital is Budapest']), { bg: 'space' }],
  ['Times tables on cards', 'Maths', 'twins', P(['6 × 7', '42'], ['8 × 9', '72'], ['7 × 7', '49'], ['6 × 9', '54'], ['8 × 7', '56'], ['9 × 9', '81'], ['8 × 4', '32'], ['6 × 6', '36']), { bg: 'space' }],
  ['Opposites on cards', 'English', 'twins', P(['brave', 'cowardly'], ['ancient', 'modern'], ['begin', 'finish'], ['generous', 'mean'], ['shallow', 'deep'], ['noisy', 'quiet']), { bg: 'autumn' }],
];
