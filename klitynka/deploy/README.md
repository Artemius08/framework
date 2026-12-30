# Як відкрити сайт в інтернеті

Інструкція для власного сервера (VPS) з Ubuntu 24.04. Потрібні: сервер від 1 ГБ пам’яті з 20 ГБ диска, домен і приблизно година часу. Команди виконуйте на сервері від імені `root`.

Замість `example.com` усюди пишіть свій домен.

## 1. Домен

У кабінеті реєстратора додайте два записи типу `A`: для `@` і для `www`. В обох вкажіть IP-адресу сервера. Зміни починають діяти за час від кількох хвилин до доби.

## 2. Програми

```bash
apt update && apt install -y git caddy ufw
curl -fsSL https://deb.nodesource.com/setup_24.x | bash -
apt install -y nodejs
node -v    # має бути v24
ufw allow OpenSSH && ufw allow 80 && ufw allow 443 && ufw --force enable
```

## 3. Код сайту

Перенесіть архів `klitynka-2.8.3.zip` на сервер і розпакуйте його так, щоб код лежав у `/opt/klitynka`:

```bash
useradd --system --home /var/lib/klitynka --shell /usr/sbin/nologin klitynka
apt install -y unzip && unzip klitynka-2.8.3.zip -d /opt
cd /opt/klitynka && npm install --omit=dev
```

**Не запускайте `npm run seed`**: він створює демокабінети з відомим усім паролем.

## 4. Налаштування

```bash
cp deploy/klitynka.env.example /etc/klitynka.env
chmod 600 /etc/klitynka.env
nano /etc/klitynka.env          # впишіть свій домен у PUBLIC_URL, за потреби пошту
cp deploy/klitynka.service /etc/systemd/system/
cp deploy/Caddyfile /etc/caddy/Caddyfile
nano /etc/caddy/Caddyfile       # впишіть свій домен у трьох місцях
```

## 5. Запуск

```bash
systemctl daemon-reload
systemctl enable --now klitynka
systemctl reload caddy
curl http://127.0.0.1:3000/api/health    # відповідь: {"ok":true}
```

Відкрийте `https://ваш-домен`. Якщо сторінки немає, подивіться журнали: `journalctl -u klitynka -n 50` і `journalctl -u caddy -n 50`.

## 6. Кабінет власника

```bash
cd /opt/klitynka && sudo -u klitynka DB_FILE=/var/lib/klitynka/klitynka.db npm run owner
```

Після входу в меню з’явиться сторінка «Сайт»: статистика, тарифи, копії, скарги й збої.

## Перенести дані з ноутбука

Зупиніть сайт на ноутбуці, скопіюйте вміст його теки `data` у `/var/lib/klitynka`, а потім виконайте `chown -R klitynka:klitynka /var/lib/klitynka` і `systemctl restart klitynka`. Якщо на ноутбуці ви вмикали сайт через `START`, у базі є демокабінети. Видаліть їх, доки сайт зупинено:

```bash
systemctl stop klitynka
cd /opt/klitynka && sudo -u klitynka DB_FILE=/var/lib/klitynka/klitynka.db npm run demo-off
systemctl start klitynka
```

Якщо цього не зробити, увійти з паролем `demo123` на хостингу все одно не вийде, але демокласи лишаться в базі.

## Оновлення

```bash
systemctl stop klitynka
mv /opt/klitynka /opt/klitynka-stara
unzip klitynka-2.8.3.zip -d /opt
cd /opt/klitynka && npm install --omit=dev
systemctl start klitynka
```

Дані лежать у `/var/lib/klitynka`, тож оновлення їх не зачіпає. Стару теку видаліть, коли переконаєтеся, що все працює.

### Якщо на сервері стоїть Node.js 22

Його оновлення безпеки закінчуються 30 квітня 2027 року. Зупиніть сайт, виконайте дві команди й запустіть його знову:

```bash
curl -fsSL https://deb.nodesource.com/setup_24.x | bash -
apt install -y nodejs
```

## Резервні копії

Сайт щодня робить копію бази в `/var/lib/klitynka/backups` і зберігає останні 14. Якщо на диску мало місця, старі копії видаляються раніше, а на сторінці «Сайт» з’являється попередження. Вони лежать на тому самому диску, тож раз на тиждень завантажуйте копію зі сторінки «Сайт» на свій комп’ютер. Або підключіть окреме сховище: зашифровані копії надсилатимуться туди щодня, кроки описано в [інструкції для Render](RENDER.md), розділ 2, а значення впишіть у `/etc/klitynka.env`. У копії є все: кабінети, вправи, результати, завантажені картинки, звуки й записи голосу.

## Перед тим як запросити людей

- [ ] Сайт відкривається за адресою з `https://`, браузер не показує попереджень.
- [ ] Лист для відновлення пароля приходить на вашу пошту.
- [ ] Записано хоча б один голос: мікрофон працює лише на `https://`.
- [ ] На сторінці «Сайт» вказано, хто відповідає за сайт і як із вами зв’язатися.
- [ ] Юрист переглянув «Приватність» та «Умови користування».
- [ ] Стороння служба перевіряє `https://ваш-домен/api/health` і повідомляє, коли сайт не відповідає.
