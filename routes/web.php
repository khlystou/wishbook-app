<?php

use Illuminate\Support\Facades\Route;

$editor = ['page' => 'home', 'title' => 'Мастер желаний — создайте чековую книжку'];
Route::view('/', 'wishbook', $editor);
Route::view('/projects/new', 'wishbook', $editor);
Route::view('/projects/{project}', 'wishbook', $editor)->whereUuid('project');

foreach (['about' => 'О проекте', 'reviews' => 'Отзывы', 'faq' => 'Часто задаваемые вопросы'] as $page => $title) {
    Route::view('/'.$page, 'wishbook', ['page' => $page, 'title' => $title.' · Мастер желаний']);
}
