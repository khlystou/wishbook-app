<?php

use App\Http\Controllers\PaymentController;
use App\Http\Controllers\ProjectController;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;

RateLimiter::for('wishbook-api', fn (Request $request) => Limit::perMinute(120)->by('api:'.$request->ip()));
RateLimiter::for('project-create', fn (Request $request) => Limit::perMinute(10)->by('project:'.$request->ip()));
RateLimiter::for('invoice-create', fn (Request $request) => Limit::perMinute(5)->by('invoice:'.$request->ip()));

Route::middleware('throttle:wishbook-api')->group(function () {
    Route::post('projects', [ProjectController::class, 'store'])->middleware('throttle:project-create');
    Route::get('projects/{project}', [ProjectController::class, 'show'])->whereUuid('project');
    Route::put('projects/{project}', [ProjectController::class, 'update'])->whereUuid('project');
    Route::delete('projects/{project}', [ProjectController::class, 'destroy'])->whereUuid('project');
    Route::post('projects/{project}/invoices', [PaymentController::class, 'store'])->whereUuid('project')->middleware('throttle:invoice-create');
    Route::get('projects/{project}/invoices/{invoice}', [PaymentController::class, 'show'])->whereUuid(['project','invoice']);
    Route::get('render/{invoice}', [PaymentController::class, 'render'])
        ->whereUuid('invoice')->middleware('signed:relative')->name('invoice.render');
    Route::get('downloads/{invoice}', [PaymentController::class, 'download'])
        ->whereUuid('invoice')->middleware('signed:relative')->name('project.download');
});
