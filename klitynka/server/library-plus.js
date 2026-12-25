// Готові вправи для предметів і класів, яких бракувало. Додані після library-order.js, тому номери попередніх вправ не змінилися.
const P = (...rows) => ({ pairs: rows.map(([a, b]) => ({ a, b })) });
const Q = (...rows) => ({ questions: rows.map(([q, options, why, hint]) => ({ q, options: options.split(' | '), correct: 0, ...(why && { why }), ...(hint && { hint }) })) });
const T = (...rows) => ({ statements: rows.map(([q, answer, why]) => ({ q, answer, ...(why && { why }) })) });
const G = (groups) => ({ groups: Object.entries(groups).map(([name, words]) => ({ name, words: words.split(', ') })) });
const R = (...rows) => ({ ranks: rows.map(([q, seq, why]) => ({ q, seq: seq.split(' | '), ...(why && { why }) })) });
const MATHS = 'Математика', ALG = 'Алгебра', GEOM = 'Геометрія', UKR = 'Українська мова', LIT = 'Українська література', WLIT = 'Зарубіжна література', ENG = 'Англійська мова', GER = 'Німецька мова', HIST = 'Історія України', WORLD = 'Всесвітня історія', GEO = 'Географія', BIO = 'Біологія', PHYS = 'Фізика', CHEM = 'Хімія', IT = 'Інформатика', ART = 'Мистецтво', SAFE = 'Здоров’я й безпека', CIVIC = 'Громадянська освіта';

export const PLUS_UK = [
  // ── Математика ──
  ['Задачі на чотири дії, 3 клас', MATHS, 'quiz', Q(
    ['В одному ряду 8 стільців. Скільки стільців у 5 таких рядах?', '40 | 13 | 45 | 35', '8 · 5 = 40.', 'По 8 узяти 5 разів'],
    ['24 вареники розклали порівну на 4 тарілки. Скільки на кожній?', '6 | 8 | 20 | 28', '24 : 4 = 6.', 'Порівну — це ділення'],
    ['У книжці 120 сторінок. Прочитали 45. Скільки лишилося?', '75 | 85 | 165 | 65', '120 − 45 = 75.'],
    ['Олівець коштує 7 грн, а зошит на 9 грн дорожчий. Скільки коштує зошит?', '16 грн | 63 грн | 2 грн | 14 грн', 'На 9 дорожчий: 7 + 9 = 16.'],
    ['Було 50 грн. Купили 3 булочки по 12 грн. Скільки грошей лишилося?', '14 грн | 38 грн | 36 грн | 26 грн', '12 · 3 = 36, а 50 − 36 = 14.', 'Спершу дізнайся, скільки коштують усі булочки']), { bg: 'autumn', hint: 'on' }],
  ['Римські числа, 5 клас', MATHS, 'twins', P(['IV', '4'], ['IX', '9'], ['XIV', '14'], ['XX', '20'], ['XL', '40'], ['L', '50'], ['C', '100'], ['D', '500']), { bg: 'autumn' }],
  ['Площі фігур, 8 клас', GEOM, 'quiz', Q(
    ['Прямокутник зі сторонами 6 см і 4 см. Яка площа?', '24 см² | 20 см² | 10 см² | 48 см²', 'S = a · b = 6 · 4 = 24.'],
    ['Трикутник: основа 10 см, висота до неї 6 см. Яка площа?', '30 см² | 60 см² | 16 см² | 15 см²', 'S = ½ · a · h = ½ · 10 · 6 = 30.', 'Не забудь про половину'],
    ['Паралелограм: сторона 8 см, висота до неї 5 см. Яка площа?', '40 см² | 26 см² | 20 см² | 13 см²', 'S = a · h = 8 · 5 = 40.'],
    ['Трапеція: основи 4 см і 6 см, висота 5 см. Яка площа?', '25 см² | 50 см² | 30 см² | 120 см²', 'Півсума основ (4 + 6) : 2 = 5, а 5 · 5 = 25.', 'Півсума основ помножити на висоту'],
    ['Площа квадрата 49 см². Яка його сторона?', '7 см | 14 см | 12,25 см | 24,5 см', '7 · 7 = 49.'],
    ['Ромб із діагоналями 6 см і 8 см. Яка площа?', '24 см² | 48 см² | 14 см² | 28 см²', 'Половина добутку діагоналей: 6 · 8 : 2 = 24.']), { bg: 'space', hint: 'on' }],
  ['Квадратні рівняння, 8 клас', ALG, 'quiz', Q(
    ['x² = 25', 'x = 5 або x = −5 | лише x = 5 | лише x = −5 | x = 12,5', 'І 5², і (−5)² дорівнюють 25.'],
    ['Який дискримінант рівняння x² − 5x + 6 = 0?', '1 | 49 | −1 | 25', 'D = b² − 4ac = 25 − 24 = 1.', 'D = b² − 4ac'],
    ['Які корені рівняння x² − 5x + 6 = 0?', '2 і 3 | −2 і −3 | 1 і 6 | −1 і 6', 'Сума коренів 5, добуток 6.'],
    ['Скільки дійсних коренів має рівняння x² + 4 = 0?', 'Жодного | Один | Два', 'Квадрат дійсного числа не може дорівнювати −4.'],
    ['x² − 7x = 0', '0 і 7 | лише 7 | 0 і −7 | −7 і 7', 'x(x − 7) = 0, тож x = 0 або x = 7.', 'Винеси x за дужки'],
    ['Яка сума коренів рівняння x² − 8x + 3 = 0?', '8 | 3 | −8 | 11', 'За теоремою Вієта сума коренів дорівнює 8.']), { bg: 'space', hint: 'on', game: 'boss' }],
  ['Синус, косинус, тангенс, 8 клас', GEOM, 'match', P(['sin 30°', '1/2'], ['cos 45°', '√2/2'], ['tg 45°', '1'], ['sin 60°', '√3/2'], ['cos 90°', '0'], ['tg 60°', '√3']), { bg: 'school' }],
  ['Послідовності й прогресії, 9 клас', ALG, 'quiz', Q(
    ['2, 5, 8, 11, … Яке число наступне?', '14 | 13 | 15 | 12', 'Щоразу додаємо 3.'],
    ['Яка це прогресія: 3, 6, 12, 24?', 'Геометрична | Арифметична | Жодна з них', 'Кожне число вдвічі більше за попереднє.'],
    ['Арифметична прогресія: a₁ = 4, d = 3. Чому дорівнює a₅?', '16 | 19 | 15 | 12', 'a₅ = a₁ + 4d = 4 + 12 = 16.', 'Від першого до п’ятого — чотири кроки'],
    ['Геометрична прогресія: b₁ = 2, q = 3. Чому дорівнює b₄?', '54 | 18 | 24 | 162', 'b₄ = 2 · 3³ = 2 · 27 = 54.'],
    ['1 + 2 + 3 + … + 10 = ?', '55 | 45 | 50 | 100', '(1 + 10) · 10 : 2 = 55.', 'Склади перше число з останнім']), { bg: 'rainbow', hint: 'on' }],

  // ── Мови й література ──
  ['Речення за метою, 4 клас', UKR, 'groups', G({ 'Розповідне': 'Сьогодні йде дощ., Ми любимо читати., Кіт спить на дивані.', 'Питальне': 'Котра година?, Де твоя книжка?, Хто прийшов?', 'Спонукальне': 'Закрий вікно., Подай мені олівець., Не бігай коридором.' }), { bg: 'school' }],
  ['Чергування о, е з і, 5 клас', UKR, 'quiz', Q(
    ['ніж — немає …', 'ножа | ніжа | нужа', 'Склад відкрився, тому [і] змінився на [о].'],
    ['стіл — на …', 'столі | стілі | стулі', 'сто-лі: перший склад відкритий.'],
    ['ночі — темна …', 'ніч | ноч | нич', 'Склад закритий, тому [і].'],
    ['печі — тепла …', 'піч | печ | пич', 'Склад закритий, тому [і].'],
    ['лід — шматок …', 'льоду | ліду | леду', 'льо-ду: перший склад відкритий.'],
    ['несла — він …', 'ніс | нес | ньос', 'нес-ла, але ніс.']), { bg: 'winter' }],
  ['Сполучники, 7 клас', UKR, 'groups', G({ 'Сурядні': 'і, та, але, проте, або, зате', 'Підрядні': 'бо, якщо, щоб, хоча, тому що, немов' }), { bg: 'forest' }],
  ['Односкладні речення, 8 клас', UKR, 'match', P(['Означено-особове', 'Люблю весняний дощ.'], ['Неозначено-особове', 'У школі ремонтують спортзал.'], ['Узагальнено-особове', 'Без труда не витягнеш рибки зі ставка.'], ['Безособове', 'Надворі світає.'], ['Називне', 'Тиха зоряна ніч.']), { bg: 'autumn' }],
  ['Епос, лірика, драма, 8 клас', LIT, 'groups', G({ 'Епос': 'роман, повість, оповідання, новела', 'Лірика': 'сонет, елегія, гімн', 'Драма': 'комедія, трагедія, водевіль' }), { bg: 'school' }],
  ['Іван Франко', LIT, 'truefalse', T(
    ['Іван Франко народився в селі Нагуєвичі', true, 'Це село на Львівщині.'],
    ['«Захар Беркут» — повість про козаків', false, 'Вона про те, як карпатська громада боролася з монголами в XIII столітті.'],
    ['Збірка «Зів’яле листя» має підзаголовок «Лірична драма»', true],
    ['Франко писав лише вірші', false, 'Він писав також прозу, п’єси й наукові праці та багато перекладав.'],
    ['Місто Івано-Франківськ колись називалося Станіслав', true, 'Його перейменували 1962 року.'],
    ['«Лісову пісню» написав Іван Франко', false, 'Її авторка — Леся Українка.']), { bg: 'autumn' }],
  ['Леся Українка', LIT, 'quiz', Q(
    ['Яке справжнє ім’я Лесі Українки?', 'Лариса Косач | Марія Вілінська | Ольга Косач | Ольга Кобилянська', 'Ольга Косач — це її мати, письменниця Олена Пчілка.'],
    ['Де народилася Леся Українка?', 'У Звягелі | У Луцьку | У Києві | У Полтаві', 'Тоді місто називалося Новоград-Волинський.'],
    ['Кого покохала Мавка в «Лісовій пісні»?', 'Лукаша | Перелесника | Лісовика | Куця'],
    ['Який вірш починається словами «Гетьте, думи, ви хмари осінні!»?', '«Contra spem spero!» | «Надія» | «Досвітні огні» | «Слово, чому ти не твердая криця…»'],
    ['Що означає «Contra spem spero!»?', 'Без надії сподіваюсь | Завжди перемагаю | Люблю свободу | Пам’ятаю минуле', 'Це латинський вислів.'],
    ['На якій банкноті є портрет Лесі Українки?', '200 гривень | 50 гривень | 100 гривень | 500 гривень']), { bg: 'forest' }],
  ['Книжки та їхні автори, 5–7 клас', WLIT, 'match', P(['«Маленький принц»', 'Антуан де Сент-Екзюпері'], ['«Аліса в Країні Див»', 'Льюїс Керролл'], ['«Острів скарбів»', 'Роберт Луїс Стівенсон'], ['«Снігова королева»', 'Ганс Крістіан Андерсен'], ['«Різдвяна пісня в прозі»', 'Чарлз Дікенс'], ['«Пригоди Тома Соєра»', 'Марк Твен']), { bg: 'sea' }],
  ['Prepositions of time, 6 клас', ENG, 'groups', G({ 'at': '5 o’clock, night, noon', 'on': 'Monday, 1 May, my birthday', 'in': 'June, 2024, the morning, winter' }), { bg: 'school' }],
  ['Modal verbs, 7 клас', ENG, 'quiz', Q(
    ['You ___ wear a seat belt. It’s the law.', 'must | may | could', 'Закон — це обов’язок, тому must.'],
    ['She ___ swim when she was five.', 'could | can | must', 'Уміння в минулому — could.'],
    ['You look ill. You ___ see a doctor.', 'should | mustn’t | may not', 'Порада — should.'],
    ['You ___ smoke here. It’s forbidden.', 'mustn’t | don’t have to | shouldn’t have', 'Заборона — mustn’t.'],
    ['Tomorrow is Sunday. I ___ get up early.', 'don’t have to | mustn’t | can’t', 'Немає потреби — don’t have to.'],
    ['___ I open the window, please?', 'May | Must | Will', 'Ввічливе прохання — May I…?']), { bg: 'meadow' }],
  ['Conditionals, 9 клас', ENG, 'quiz', Q(
    ['If it rains, we ___ at home.', 'will stay | stayed | would stay', 'Перший тип: Present Simple, will.'],
    ['If I ___ you, I would apologise.', 'were | am | will be', 'Другий тип: If I were you.'],
    ['If water reaches 100 °C, it ___.', 'boils | boiled | would boil', 'Нульовий тип — для загальних істин.'],
    ['If she had studied, she ___ the test.', 'would have passed | will pass | passes', 'Третій тип — про минуле, якого не змінити.'],
    ['I would travel more if I ___ more money.', 'had | have | will have', 'Другий тип: Past Simple після if.']), { bg: 'space' }],
  ['Familie und Schule', GER, 'match', P(['die Mutter', 'мама'], ['der Bruder', 'брат'], ['die Schwester', 'сестра'], ['die Schule', 'школа'], ['das Buch', 'книжка'], ['der Lehrer', 'учитель']), { bg: 'meadow' }],
  ['Zahlen: числа німецькою', GER, 'twins', P(['eins', '1'], ['zwei', '2'], ['drei', '3'], ['fünf', '5'], ['sieben', '7'], ['acht', '8'], ['zehn', '10'], ['zwölf', '12']), { bg: 'rainbow' }],

  // ── Історія й суспільство ──
  ['Козацька держава, 8 клас', HIST, 'quiz', Q(
    ['Коли почалася Національно-визвольна війна під проводом Богдана Хмельницького?', '1648 року | 1654 року | 1569 року | 1709 року'],
    ['Яка битва стала першою великою перемогою цієї війни?', 'Під Жовтими Водами | Під Берестечком | Під Полтавою | Під Конотопом', 'Вона відбулася навесні 1648 року.'],
    ['Хто уклав Конституцію 1710 року?', 'Пилип Орлик | Іван Мазепа | Петро Сагайдачний | Данило Апостол'],
    ['Хто був останнім гетьманом Лівобережної України?', 'Кирило Розумовський | Іван Скоропадський | Павло Полуботок | Іван Мазепа', 'Гетьманство скасували 1764 року.'],
    ['Коли зруйнували Запорозьку Січ за наказом Катерини II?', '1775 року | 1654 року | 1709 року | 1812 року']), { bg: 'meadow', game: 'race' }],
  ['Українська революція, 10 клас', HIST, 'match', P(['Михайло Грушевський', 'Голова Української Центральної Ради'], ['Павло Скоропадський', 'Гетьман Української Держави 1918 року'], ['Симон Петлюра', 'Головний отаман Армії УНР'], ['Володимир Винниченко', 'Письменник, перший голова Генерального секретаріату'], ['Євген Петрушевич', 'Очолював ЗУНР']), { bg: 'autumn' }],
  ['Великі географічні відкриття, 8 клас', WORLD, 'match', P(['Христофор Колумб', 'Дістався Америки 1492 року'], ['Васко да Гама', 'Проклав морський шлях до Індії навколо Африки'], ['Фернан Магеллан', 'Очолив експедицію, що вперше обійшла навколо світу'], ['Амеріго Веспуччі', 'На його честь названо Америку'], ['Джеймс Кук', 'Дослідив східний берег Австралії']), { bg: 'sea' }],
  ['Лінія часу: світ, 8–10 клас', WORLD, 'rank', R(
    ['Розставте епохи від найдавнішої', 'Стародавній світ | Середньовіччя | Новий час | Новітній час'],
    ['Розставте події від найдавнішої', 'Незалежність США | Французька революція | Перша світова війна | Створення ООН', '1776, 1789, 1914 і 1945 роки.'],
    ['Розставте винаходи від найдавнішого', 'Друкарський верстат Ґутенберга | Парова машина Ватта | Телефон Белла | Літак братів Райт | Перший штучний супутник', 'Середина XV століття, XVIII століття, 1876, 1903 і 1957 роки.'],
    ['Розставте події Другої світової війни', 'Напад Німеччини на Польщу | Напад на Перл-Гарбор | Висадка союзників у Нормандії | Капітуляція Німеччини | Капітуляція Японії', 'Вересень 1939, грудень 1941, червень 1944, травень і вересень 1945 року.']), { bg: 'school' }],
  ['Держава й громадяни, 10 клас', CIVIC, 'quiz', Q(
    ['Коли ухвалили Конституцію України?', '28 червня 1996 року | 24 серпня 1991 року | 1 грудня 1991 року | 22 січня 1918 року'],
    ['Хто ухвалює закони України?', 'Верховна Рада | Президент | Кабінет Міністрів | Верховний Суд'],
    ['Із якого віку громадяни України можуть голосувати на виборах?', '18 років | 16 років | 21 рік | 25 років'],
    ['На скільки років обирають Президента України?', 'На 5 | На 4 | На 6 | На 7'],
    ['Скільки народних депутатів передбачає Конституція?', '450 | 300 | 226 | 500', '226 — це більшість, потрібна для ухвалення закону.'],
    ['До якої гілки влади належить Кабінет Міністрів?', 'Виконавчої | Законодавчої | Судової']), { bg: 'school' }],

  // ── Географія й природничі науки ──
  ['Вгадай столицю світу', GEO, 'guess', P(['Токіо', 'Столиця Японії'], ['Оттава', 'Столиця Канади'], ['Канберра', 'Столиця Австралії'], ['Каїр', 'Столиця Єгипту'], ['Стокгольм', 'Столиця Швеції'], ['Анкара', 'Столиця Туреччини']), { bg: 'sea' }],
  ['Гори, річки, пустелі, 7 клас', GEO, 'groups', G({ 'Гори': 'Анди, Гімалаї, Альпи, Кордильєри', 'Річки': 'Ніл, Амазонка, Конго, Дунай', 'Пустелі': 'Сахара, Гобі, Калахарі, Атакама' }), { bg: 'autumn' }],
  ['Прилади метеоролога, 6 клас', GEO, 'match', P(['Термометр', 'Температура повітря'], ['Барометр', 'Атмосферний тиск'], ['Флюгер', 'Напрямок вітру'], ['Анемометр', 'Швидкість вітру'], ['Гігрометр', 'Вологість повітря'], ['Опадомір', 'Кількість опадів']), { bg: 'winter' }],
  ['Хто є хто в екосистемі, 9 клас', BIO, 'groups', G({ 'Виробники': 'дуб, конюшина, водорості', 'Споживачі': 'заєць, вовк, гусінь', 'Руйнівники': 'цвілеві гриби, гнильні бактерії' }), { bg: 'forest' }],
  ['Кров і серце, 8 клас', BIO, 'quiz', Q(
    ['Скільки камер у серці людини?', '4 | 2 | 3 | 5', 'Два передсердя й два шлуночки.'],
    ['Які клітини крові переносять кисень?', 'Еритроцити | Лейкоцити | Тромбоцити'],
    ['Які клітини крові захищають від мікробів?', 'Лейкоцити | Еритроцити | Тромбоцити'],
    ['Що допомагає крові зсідатися?', 'Тромбоцити | Еритроцити | Гемоглобін'],
    ['Якими судинами кров рухається від серця?', 'Артеріями | Венами | Капілярами'],
    ['Який білок надає крові червоного кольору?', 'Гемоглобін | Інсулін | Кератин | Колаген']), { bg: 'meadow', game: 'boss' }],
  ['Спадковість, 9 клас', BIO, 'match', P(['Ген', 'Ділянка ДНК з інформацією про ознаку'], ['Хромосома', 'Структура в ядрі з ДНК і білків'], ['Генотип', 'Сукупність усіх генів організму'], ['Фенотип', 'Сукупність усіх ознак організму'], ['Мутація', 'Стійка зміна спадкової інформації'], ['Мейоз', 'Поділ, після якого утворюються статеві клітини']), { bg: 'space' }],
  ['Сили й закони Ньютона, 9 клас', PHYS, 'quiz', Q(
    ['Як записують другий закон Ньютона?', 'F = ma | F = mv | F = m/a | F = mgh'],
    ['Тіло масою 2 кг рухається з прискоренням 3 м/с². Яка сила на нього діє?', '6 Н | 1,5 Н | 5 Н | 9 Н', 'F = ma = 2 · 3 = 6 Н.', 'Помнож масу на прискорення'],
    ['Яка сила зупиняє санчата на рівній дорозі?', 'Сила тертя | Сила Архімеда | Сила пружності'],
    ['Яка сила виштовхує м’яч із води?', 'Сила Архімеда | Сила тертя | Сила тяжіння'],
    ['Сили дії та протидії…', 'рівні за модулем і протилежні за напрямком | рівні й напрямлені в один бік | завжди різні за модулем', 'Це третій закон Ньютона.']), { bg: 'space', hint: 'on' }],
  ['Світло і звук, 9 клас', PHYS, 'truefalse', T(
    ['Світло поширюється швидше за звук', true, 'Тому блискавку видно раніше, ніж чути грім.'],
    ['Звук поширюється в космічному вакуумі', false, 'Звуку потрібне середовище: повітря, вода чи тверде тіло.'],
    ['Кут падіння світла дорівнює куту відбивання', true],
    ['Що вища частота звуку, то він гучніший', false, 'Від частоти залежить висота звуку, а гучність — від амплітуди.'],
    ['Біле світло складається зі світла різних кольорів', true, 'Це видно, коли воно проходить крізь призму.'],
    ['Збиральна лінза може зібрати сонячні промені в одну точку', true, 'Цю точку називають фокусом.']), { bg: 'rainbow' }],
  ['Кислоти, основи, солі, оксиди, 8 клас', CHEM, 'groups', G({ 'Кислоти': 'HCl, H₂SO₄, HNO₃', 'Основи': 'NaOH, KOH, Ca(OH)₂', 'Солі': 'NaCl, CuSO₄, CaCO₃', 'Оксиди': 'CO₂, CaO, Fe₂O₃' }), { bg: 'space' }],
  ['Будова атома, 8 клас', CHEM, 'quiz', Q(
    ['Із чого складається ядро атома?', 'Протони й нейтрони | Протони й електрони | Нейтрони й електрони'],
    ['Який заряд має електрон?', 'Негативний | Позитивний | Жодного'],
    ['Що показує порядковий номер елемента?', 'Кількість протонів у ядрі | Кількість нейтронів у ядрі | Масу атома'],
    ['Скільки протонів у ядрі Оксигену (№ 8)?', '8 | 16 | 6 | 2'],
    ['Скільки електронів уміщує перший енергетичний рівень?', '2 | 8 | 18 | 1'],
    ['Скільки нейтронів у ядрі Натрію-23 (№ 11)?', '12 | 11 | 23 | 34', '23 − 11 = 12.', 'Від масового числа відніми кількість протонів']), { bg: 'space', hint: 'on' }],

  // ── Інформатика, мистецтво, безпека ──
  ['Розширення файлів, 5 клас', IT, 'twins', P(['.jpg', 'фото'], ['.mp3', 'музика'], ['.mp4', 'відео'], ['.docx', 'текст'], ['.xlsx', 'таблиця'], ['.pptx', 'презентація'], ['.zip', 'архів']), { bg: 'school' }],
  ['Алгоритми, 6 клас', IT, 'match', P(['Лінійний алгоритм', 'Команди виконуються одна за одною'], ['Розгалуження', 'Наступний крок залежить від умови'], ['Цикл', 'Команди повторюються кілька разів'], ['Змінна', 'Іменоване місце для значення'], ['Налагодження', 'Пошук і виправлення помилок у програмі']), { bg: 'space' }],
  ['Жанри живопису', ART, 'match', P(['Портрет', 'Зображення людини'], ['Пейзаж', 'Зображення природи'], ['Натюрморт', 'Зображення речей, квітів і плодів'], ['Марина', 'Зображення моря'], ['Автопортрет', 'Художник малює себе']), { bg: 'autumn' }],
  ['Художники та їхні картини, 7 клас', ART, 'match', P(['«Мона Ліза»', 'Леонардо да Вінчі'], ['«Соняшники»', 'Вінсент ван Гог'], ['«Герніка»', 'Пабло Пікассо'], ['«Крик»', 'Едвард Мунк'], ['«Народження Венери»', 'Сандро Боттічеллі'], ['«Водяні лілії»', 'Клод Моне']), { bg: 'meadow' }],
  ['Корисна тарілка, 1–4 клас', SAFE, 'groups', G({ 'Щодня': 'овочі, фрукти, каша, вода', 'Зрідка': 'цукерки, чипси, солодка газована вода' }), { bg: 'meadow' }],
  ['Перша допомога', SAFE, 'truefalse', T(
    ['Опік слід одразу охолодити під прохолодною проточною водою', true, 'Лід прикладати не можна: він шкодить шкірі.'],
    ['Свіжий опік треба змастити олією', false, 'Олія утримує тепло, і опік стає глибшим.'],
    ['Коли з носа йде кров, голову треба закинути назад', false, 'Голову трохи нахиляють уперед і затискають крила носа.'],
    ['Невелику подряпину спершу промивають чистою водою', true],
    ['Якщо людина непритомна й не дихає, телефонують 103 і починають серцево-легеневу реанімацію', true]), { bg: 'school' }],
];

export const PLUS_EN = [
  ['Word problems', 'Maths', 'quiz', Q(
    ['There are 8 chairs in a row. How many chairs are in 5 rows?', '40 | 13 | 45 | 35', '8 × 5 = 40.'],
    ['24 cookies are shared equally between 4 plates. How many on each plate?', '6 | 8 | 20 | 28', '24 ÷ 4 = 6.', 'Sharing equally means dividing'],
    ['A book has 120 pages. You have read 45. How many are left?', '75 | 85 | 165 | 65', '120 − 45 = 75.'],
    ['A pencil costs 70p. A notebook costs 90p more. How much is the notebook?', '£1.60 | 20p | £1.50 | £6.30', '70p + 90p = 160p.'],
    ['You have £10 and buy 3 sandwiches at £2.50 each. How much is left?', '£2.50 | £7.50 | £5 | £3.50', '3 × £2.50 = £7.50, and £10 − £7.50 = £2.50.', 'Find the cost of all the sandwiches first']), { bg: 'autumn', hint: 'on' }],
  ['Roman numerals', 'Maths', 'twins', P(['IV', '4'], ['IX', '9'], ['XIV', '14'], ['XX', '20'], ['XL', '40'], ['L', '50'], ['C', '100'], ['D', '500']), { bg: 'autumn' }],
  ['Area of shapes', 'Maths', 'quiz', Q(
    ['A rectangle is 6 cm by 4 cm. What is its area?', '24 cm² | 20 cm² | 10 cm² | 48 cm²', '6 × 4 = 24.'],
    ['A triangle has base 10 cm and height 6 cm. What is its area?', '30 cm² | 60 cm² | 16 cm² | 15 cm²', '½ × 10 × 6 = 30.', 'Remember the half'],
    ['A parallelogram has base 8 cm and height 5 cm. What is its area?', '40 cm² | 26 cm² | 20 cm² | 13 cm²', '8 × 5 = 40.'],
    ['A square has area 49 cm². How long is its side?', '7 cm | 14 cm | 12.25 cm | 24.5 cm', '7 × 7 = 49.'],
    ['A trapezium has parallel sides 4 cm and 6 cm and height 5 cm. What is its area?', '25 cm² | 50 cm² | 30 cm² | 120 cm²', '(4 + 6) ÷ 2 × 5 = 25.']), { bg: 'space', hint: 'on' }],
  ['Quadratic equations', 'Maths', 'quiz', Q(
    ['x² = 25', 'x = 5 or x = −5 | only x = 5 | only x = −5 | x = 12.5', 'Both 5² and (−5)² equal 25.'],
    ['What is the discriminant of x² − 5x + 6 = 0?', '1 | 49 | −1 | 25', 'b² − 4ac = 25 − 24 = 1.'],
    ['Solve x² − 5x + 6 = 0', '2 and 3 | −2 and −3 | 1 and 6 | −1 and 6', '(x − 2)(x − 3) = 0.'],
    ['How many real solutions does x² + 4 = 0 have?', 'None | One | Two', 'The square of a real number is never −4.'],
    ['Solve x² − 7x = 0', '0 and 7 | only 7 | 0 and −7 | −7 and 7', 'x(x − 7) = 0.', 'Take x out of the brackets']), { bg: 'space', hint: 'on', game: 'boss' }],
  ['Prepositions of time', 'English', 'groups', G({ 'at': '5 o’clock, night, noon', 'on': 'Monday, 1 May, my birthday', 'in': 'June, 2024, the morning, winter' }), { bg: 'school' }],
  ['Modal verbs', 'English', 'quiz', Q(
    ['You ___ wear a seat belt. It’s the law.', 'must | may | could', 'A law is an obligation: must.'],
    ['She ___ swim when she was five.', 'could | can | must', 'Ability in the past: could.'],
    ['You look ill. You ___ see a doctor.', 'should | mustn’t | may not', 'Advice: should.'],
    ['You ___ smoke here. It’s forbidden.', 'mustn’t | don’t have to | shouldn’t have', 'Prohibition: mustn’t.'],
    ['Tomorrow is Sunday. I ___ get up early.', 'don’t have to | mustn’t | can’t', 'No need to do it: don’t have to.']), { bg: 'meadow' }],
  ['Conditionals', 'English', 'quiz', Q(
    ['If it rains, we ___ at home.', 'will stay | stayed | would stay', 'First conditional: present simple, will.'],
    ['If I ___ you, I would apologise.', 'were | am | will be', 'Second conditional: If I were you.'],
    ['If water reaches 100 °C, it ___.', 'boils | boiled | would boil', 'Zero conditional: general truths.'],
    ['If she had studied, she ___ the test.', 'would have passed | will pass | passes', 'Third conditional: the past we can’t change.'],
    ['I would travel more if I ___ more money.', 'had | have | will have', 'Second conditional: past simple after if.']), { bg: 'space' }],
  ['William Shakespeare', 'English', 'quiz', Q(
    ['Where was Shakespeare born?', 'Stratford-upon-Avon | London | Oxford | Canterbury'],
    ['Which play has the line “To be, or not to be”?', 'Hamlet | Macbeth | Othello | King Lear'],
    ['Whom does Romeo love and marry?', 'Juliet | Ophelia | Desdemona | Cordelia'],
    ['Which play begins with three witches?', 'Macbeth | Twelfth Night | The Tempest | Julius Caesar'],
    ['How many lines does a sonnet have?', '14 | 10 | 12 | 16']), { bg: 'autumn' }],
  ['Heart and blood', 'Science', 'quiz', Q(
    ['How many chambers does the human heart have?', '4 | 2 | 3 | 5', 'Two atria and two ventricles.'],
    ['Which blood cells carry oxygen?', 'Red blood cells | White blood cells | Platelets'],
    ['Which blood cells fight germs?', 'White blood cells | Red blood cells | Platelets'],
    ['What helps blood to clot?', 'Platelets | Red blood cells | Haemoglobin'],
    ['Which vessels carry blood away from the heart?', 'Arteries | Veins | Capillaries']), { bg: 'meadow', game: 'boss' }],
  ['Genes and inheritance', 'Science', 'match', P(['Gene', 'A section of DNA that codes for a feature'], ['Chromosome', 'A long coiled molecule of DNA in the nucleus'], ['Genotype', 'All the genes of an organism'], ['Phenotype', 'The features you can observe'], ['Mutation', 'A change in the DNA']), { bg: 'space' }],
  ['Inside the atom', 'Science', 'quiz', Q(
    ['What is the nucleus of an atom made of?', 'Protons and neutrons | Protons and electrons | Neutrons and electrons'],
    ['What charge does an electron have?', 'Negative | Positive | None'],
    ['What does the atomic number tell you?', 'The number of protons | The number of neutrons | The mass of the atom'],
    ['How many electrons fit in the first shell?', '2 | 8 | 18 | 1'],
    ['How many neutrons are there in sodium-23 (atomic number 11)?', '12 | 11 | 23 | 34', '23 − 11 = 12.', 'Mass number minus the number of protons']), { bg: 'space', hint: 'on' }],
  ['Forces and motion', 'Science', 'quiz', Q(
    ['How do you write Newton’s second law?', 'F = ma | F = mv | F = m/a | F = mgh'],
    ['A 2 kg object accelerates at 3 m/s². What force acts on it?', '6 N | 1.5 N | 5 N | 9 N', '2 × 3 = 6 N.'],
    ['Which force slows a sledge on a flat road?', 'Friction | Upthrust | Magnetism'],
    ['Which force pushes a ball up out of water?', 'Upthrust | Friction | Weight'],
    ['Action and reaction forces are…', 'equal in size and opposite in direction | equal and in the same direction | always different in size', 'This is Newton’s third law.']), { bg: 'sea' }],
  ['Light and sound', 'Science', 'truefalse', T(
    ['Light travels faster than sound', true, 'That’s why you see lightning before you hear thunder.'],
    ['Sound can travel through empty space', false, 'Sound needs a medium: air, water or a solid.'],
    ['The angle of incidence equals the angle of reflection', true],
    ['The higher the frequency, the louder the sound', false, 'Frequency changes the pitch. Loudness depends on amplitude.'],
    ['White light is made of many colours', true, 'You can see them with a prism.']), { bg: 'rainbow' }],
  ['Mountains, rivers, deserts', 'Geography', 'groups', G({ 'Mountains': 'Andes, Himalayas, Alps, Rocky Mountains', 'Rivers': 'Nile, Amazon, Congo, Danube', 'Deserts': 'Sahara, Gobi, Kalahari, Atacama' }), { bg: 'autumn' }],
  ['Weather instruments', 'Geography', 'match', P(['Thermometer', 'Air temperature'], ['Barometer', 'Air pressure'], ['Wind vane', 'Wind direction'], ['Anemometer', 'Wind speed'], ['Hygrometer', 'Humidity'], ['Rain gauge', 'Amount of rain']), { bg: 'winter' }],
  ['Guess the capital', 'Geography', 'guess', P(['Tokyo', 'The capital of Japan'], ['Ottawa', 'The capital of Canada'], ['Canberra', 'The capital of Australia'], ['Cairo', 'The capital of Egypt'], ['Stockholm', 'The capital of Sweden'], ['Ankara', 'The capital of Türkiye']), { bg: 'sea' }],
  ['Great explorers', 'History', 'match', P(['Christopher Columbus', 'Reached the Americas in 1492'], ['Vasco da Gama', 'Found the sea route to India around Africa'], ['Ferdinand Magellan', 'Led the expedition that first sailed around the world'], ['Amerigo Vespucci', 'America is named after him'], ['James Cook', 'Mapped the east coast of Australia']), { bg: 'sea' }],
  ['A century of events', 'History', 'rank', R(
    ['Put the events in order', 'American independence | French Revolution | First World War | United Nations founded', '1776, 1789, 1914 and 1945.'],
    ['Put the events of the Second World War in order', 'Germany invades Poland | Attack on Pearl Harbor | D-Day landings in Normandy | Germany surrenders | Japan surrenders', 'September 1939, December 1941, June 1944, May and September 1945.'],
    ['Put the ages in order', 'Ancient world | Middle Ages | Early modern period | Modern age']), { bg: 'school' }],
  ['Famous paintings', 'Art and music', 'match', P(['Mona Lisa', 'Leonardo da Vinci'], ['Sunflowers', 'Vincent van Gogh'], ['Guernica', 'Pablo Picasso'], ['The Scream', 'Edvard Munch'], ['The Birth of Venus', 'Sandro Botticelli'], ['Water Lilies', 'Claude Monet']), { bg: 'meadow' }],
  ['Algorithms', 'Computing', 'match', P(['Sequence', 'Commands run one after another'], ['Selection', 'The next step depends on a condition'], ['Loop', 'Commands are repeated'], ['Variable', 'A named place to store a value'], ['Debugging', 'Finding and fixing mistakes in a program']), { bg: 'space' }],
  ['First aid', 'Safety', 'truefalse', T(
    ['Cool a burn under cool running water straight away', true, 'Don’t use ice: it can damage the skin.'],
    ['Put oil or butter on a fresh burn', false, 'Oil keeps the heat in and makes the burn worse.'],
    ['If your nose bleeds, tilt your head back', false, 'Lean slightly forward and pinch the soft part of the nose.'],
    ['Rinse a small graze with clean water first', true],
    ['If someone is unresponsive and not breathing, call an ambulance and start CPR', true]), { bg: 'school' }],
];

// Пазли для дошкільнят: від чотирьох частин до дев’яти.
const zoo = [['🐱', 'meadow', 4], ['🦁', 'autumn', 4], ['🐘', 'forest', 6]], ocean = [['🐙', 'sea', 4], ['🐬', 'sea', 6], ['🐢', 'sea', 9]], rides = [['🚒', 'autumn', 4], ['🚂', 'winter', 6], ['🚀', 'space', 9]];
const puzzles = (list) => ({ puzzles: list.map(([pic, bg, size]) => ({ pic, bg, size })) });
export const PUZZLES_UK = [
  ['Пазли: звірята', 'Логіка', 'puzzle', puzzles(zoo), { bg: 'meadow', music: 'calm' }],
  ['Пазли: морські друзі', 'Логіка', 'puzzle', puzzles(ocean), { bg: 'sea', music: 'dream' }],
  ['Пазли: що їздить і літає', 'Логіка', 'puzzle', puzzles(rides), { bg: 'autumn', music: 'happy' }],
];
export const PUZZLES_EN = [
  ['Animal puzzles', 'Logic', 'puzzle', puzzles(zoo), { bg: 'meadow', music: 'calm' }],
  ['Sea friends puzzles', 'Logic', 'puzzle', puzzles(ocean), { bg: 'sea', music: 'dream' }],
  ['Things that go puzzles', 'Logic', 'puzzle', puzzles(rides), { bg: 'autumn', music: 'happy' }],
];
