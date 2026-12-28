<?php

use App\Http\Controllers\AdminController;
use App\Http\Controllers\ProjectController;
use Illuminate\Support\Facades\Route;

$editor = ['page' => 'home', 'title' => 'Мастер желаний — создайте чековую книжку'];
Route::view('/', 'wishbook', $editor);
Route::view('/projects/new', 'wishbook', $editor);
Route::view('/projects/{project}', 'wishbook', $editor)->whereUuid('project');

foreach (['about' => 'О проекте', 'reviews' => 'Отзывы', 'faq' => 'Часто задаваемые вопросы'] as $page => $title) {
    Route::view('/'.$page, 'wishbook', ['page' => $page, 'title' => $title.' · Мастер желаний']);
}

Route::prefix('adminpanel')->controller(AdminController::class)->group(function () {
    Route::get('/', 'index')->name('login');
    Route::post('login', 'login')->middleware('throttle:5,1,admin-login');
    Route::middleware(['auth', 'can:admin'])->group(function () {
        Route::post('logout', 'logout');
        Route::get('projects', 'projects');
        Route::delete('projects/{project}', [ProjectController::class, 'destroy']);
        Route::get('invoices', 'invoices');
        Route::post('invoices/{invoice}/refresh', 'refresh')->middleware('throttle:30,1,admin-refresh');
        Route::get('promos', 'promos');
        Route::post('promos', 'save');
        Route::delete('promos/{promo}', 'deletePromo');
        Route::put('promos/{promo}', 'save');
    });
});
