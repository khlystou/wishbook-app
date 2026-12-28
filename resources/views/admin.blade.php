<!doctype html>
<html lang="ru">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="robots" content="noindex,nofollow">
    <meta name="csrf-token" content="{{ csrf_token() }}">
    <link rel="icon" href="/favicon.svg"><title>Управление · Мастер желаний</title>
    @vite('resources/ui/admin.tsx')
</head>
<body><div id="admin" data-email="{{ $email }}"></div></body>
</html>
