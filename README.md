# Мастер желаний

React-конструктор с Laravel API. Проекты сохраняются на сервере по UUID, скачивание PDF оплачивается через E-POS. Цена 5,90 BYN задаётся на сервере.

## Требования

- PHP 8.5 с расширениями PDO MySQL, SQLite (для локальных тестов), mbstring, openssl и curl.
- Composer.
- Node.js 22.13+.
- MySQL для production.
- Google Chrome или Chromium для PDF.

## Установка

Laravel находится в корне. Страницы приложения описаны в routes/web.php, API — в routes/api.php. Интерфейс React находится в resources/ui. Vite собирает его в public/build.

```bash
composer install
cp .env.example .env
php artisan key:generate
npm ci
npm run build
```
Настройте подключение к БД в .env, выполните php artisan migrate. Для локальной SQLite создайте database/database.sqlite и задайте его абсолютный путь в DB_DATABASE. Команда npm run dev собирает интерфейс и запускает Laravel на 8000 и отдельный процесс для генерации PDF на 8001. Укажите CHROME_PATH и NODE_PATH, доступные процессу PHP.

## E-POS

В .env заполните:

```dotenv
EXPRESSPAY_SANDBOX=true
EXPRESSPAY_TOKEN=
EXPRESSPAY_SECRET=
```

Токен относится к вашей услуге E-POS. Secret — секретное слово подписи API. После проверки с тестовыми реквизитами переключите EXPRESSPAY_SANDBOX=false. Секреты не попадают в клиентский код.

Счёт создаётся на 24 часа с суммой, рассчитанной на сервере (базовая цена 5,90 BYN) (код валюты 933). QR запрашивается для PaymentMethodId=2. Статус подтверждается серверным запросом по кнопке «Проверить оплату». Оплата тестируется через подмену HTTP API, реальные платежи в разработке не выполнялись.

Повторный клик использует существующий счёт для той же версии. После тайм-аута создания сервер пытается найти счёт по уникальному AccountNo вместо повторного списания. PDF строится из снимка, сохранённого при создании счёта.

## Ссылки на проекты

/projects/{uuid} позволяет открыть и редактировать проект без регистрации. Ссылку следует считать ключом доступа. API использует контроль revision для защиты от перезаписи изменений из другой вкладки. Содержимое проектов и платёжные данные помечены для скрытия из аналитики.

## Laravel Forge

Используйте тип Laravel, PHP 8.5, Node 22.13+ и Web Directory /public. Nginx должен передавать запросы в /index.php. Shared paths — .env и storage. При обновлении прежней установки сохраните прежний APP_KEY, подключение MySQL и содержимое прежнего backend/storage в общем storage. Укажите APP_URL и PDF_RENDER_ORIGIN с HTTPS-доменом сайта, APP_DEBUG=false, пути к Node и Chrome. В Forge → Deployments → Deploy Script вставьте содержимое scripts/forge-deploy.sh. Макросы выполняются в редакторе Forge. Скрипт для сборки из корня:

```bash
set -e
$CREATE_RELEASE()
cd "$FORGE_RELEASE_DIRECTORY"
$FORGE_COMPOSER install --no-dev --prefer-dist --no-interaction --optimize-autoloader
npm ci --include=dev
npm run build
$FORGE_PHP artisan migrate --force
$FORGE_PHP artisan optimize
$ACTIVATE_RELEASE()
$RESTART_QUEUES()
```

Для PDF в Forge добавьте **Queues → New Worker**: PHP 8.5, соединение database, очередь pdf, 1 процесс, Timeout 90, Tries 2. Воркер запускается от forge из current. В Environment задайте QUEUE_CONNECTION=database, DB_QUEUE_RETRY_AFTER=120 и CHROME_PATH=/usr/bin/google-chrome. Результаты хранятся в общем storage/app/private/pdf-exports. PHP-FPM отдаёт готовые файлы, Chrome запускается воркером. Локальный npm run dev запускает воркер автоматически.

Если Forge не связывает storage между релизами, задайте в Forge Environment абсолютный путь PDF_EXPORT_DIRECTORY (например, /home/forge/wishbook-app.on-forge.com/shared/pdf-exports). Создайте этот каталог от пользователя сайта, выполните деплой и перезапустите воркер pdf. Каталог должен быть доступен PHP-FPM для чтения и воркеру для записи. Храните его за пределами public.

## Проверки

```bash
npm run build
php artisan test
```

Тесты используют временную SQLite-базу и подмену платёжного провайдера. Для подтверждения MySQL и E-POS production необходимо проверить сайт с вашими серверными настройками.

Документация провайдера — https://express-pay.by/docs/api/v1
