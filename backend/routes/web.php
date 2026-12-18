<?php

use Illuminate\Support\Facades\Route;

Route::get('/{section}', function (string $section) {
    return response()->file(public_path($section.'.html'));
})->whereIn('section', ['about', 'reviews', 'faq']);

Route::get('/{path?}', function () {
    abort_unless(file_exists(public_path('index.html')), 503, 'Соберите frontend: npm run build');
    return response()->file(public_path('index.html'), [
        'Cache-Control' => 'no-store',
        'Referrer-Policy' => 'same-origin',
    ]);
})->where('path', '^(?!api(?:/|$)).*');
