# Мастер желаний

React-конструктор с Laravel API. Проекты сохраняются на сервере по UUID, скачивание PDF оплачивается через E-POS. Цена 6,90 BYN задаётся на сервере.

## Требования

- PHP 8.3+ с расширениями PDO MySQL, SQLite (для локальных тестов), mbstring, openssl и curl.
- Composer.
- Node.js 22.13+.
- MySQL для production.
- Google Chrome или Chromium для PDF.

## Установка

```bash
npm ci
cd backend
composer install
cp .env.example .env
php artisan key:generate
```

Заполните DB_HOST, DB_PORT, DB_DATABASE, DB_USERNAME, DB_PASSWORD в backend/.env. Создайте базу перед миграцией.

```bash
php artisan migrate
cd ..
npm run build
```

Backend раздаёт frontend из backend/public. Старый статический HTTP-сервер на порту 3000 больше не поддерживает сохранение и оплату.

## Локальный запуск

```bash
npm run dev
```

Откройте http://127.0.0.1:8000. Скрипт запускает второй PHP-процесс на порту 8001 для PDF. При необходимости задайте PHP_BINARY полным путём к php.exe. При текущем запуске используется локальный Laravel Herd.

В этой рабочей копии локально используется SQLite, поскольку MySQL не установлен. Это значение только в backend/.env. Шаблон backend/.env.example настроен на MySQL. Для отдельной локальной SQLite-базы задайте DB_CONNECTION=sqlite, DB_DATABASE абсолютным путём к созданному пустому файлу и выполните миграции.

Для PDF заполните CHROME_PATH полным путём к Chrome/Chromium, NODE_PATH путём к Node.js, PDF_RENDER_ORIGIN=http://127.0.0.1:8001.

## E-POS

В backend/.env заполните:

```dotenv
EXPRESSPAY_SANDBOX=true
EXPRESSPAY_TOKEN=
EXPRESSPAY_SECRET=
```

Токен относится к вашей услуге E-POS. Secret — секретное слово подписи API. После проверки с тестовыми реквизитами переключите EXPRESSPAY_SANDBOX=false. Секреты не попадают в клиентский код.

Счёт создаётся на 24 часа с неизменяемой суммой 6,90 BYN (код валюты 933). QR запрашивается для PaymentMethodId=2. Статус подтверждается серверным запросом по кнопке «Проверить оплату». Оплата тестируется через подмену HTTP API, реальные платежи в разработке не выполнялись.

Повторный клик использует существующий счёт для той же версии. После тайм-аута создания сервер пытается найти счёт по уникальному AccountNo вместо повторного списания. PDF строится из снимка, сохранённого при создании счёта.

## Ссылки на проекты

/projects/{uuid} позволяет открыть и редактировать проект без регистрации. Ссылку следует считать ключом доступа. API использует контроль revision для защиты от перезаписи изменений из другой вкладки. Содержимое проектов и платёжные данные помечены для скрытия из аналитики.

## Laravel Forge

Тип сайта PHP/Laravel. Web Directory — /backend/public. APP_URL — HTTPS-адрес сайта. APP_DEBUG=false. Создайте MySQL базу и заполните DB_*.

Пример команд внутри каталога релиза:

```bash
npm ci
npm run build
cd backend
composer install --no-dev --prefer-dist --no-interaction --optimize-autoloader
php artisan migrate --force
php artisan optimize
```

Сохраните backend/.env, backend/storage и APP_KEY между релизами. Подключите их как shared paths при деплое без простоя. Каталог backend/storage должен быть доступен PHP для записи.

Установите Chrome/Chromium и задайте CHROME_PATH. NODE_PATH должен указывать на доступный PHP-процессу Node.js. PDF_RENDER_ORIGIN задайте адресом сайта, доступным серверу по HTTP(S). В production PHP-FPM обслуживает параллельные запросы, второй сервер на порту 8001 не требуется.

## Проверки

```bash
npm run build
cd backend
php artisan test
```

Тесты используют временную SQLite-базу и подмену платёжного провайдера. Для подтверждения MySQL и E-POS production необходимо проверить сайт с вашими серверными настройками.

Документация провайдера — https://express-pay.by/docs/api/v1
