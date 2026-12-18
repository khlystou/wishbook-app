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
