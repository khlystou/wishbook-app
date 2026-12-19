<?php

use App\Http\Controllers\PaymentController;
use App\Http\Controllers\ProjectController;
use Illuminate\Support\Facades\Route;

Route::middleware('throttle:wishbook-api')->group(function () {
    Route::post('projects', [ProjectController::class, 'store'])->middleware('throttle:project-create');
    Route::get('projects/{project}', [ProjectController::class, 'show'])->whereUuid('project');
    Route::put('projects/{project}', [ProjectController::class, 'update'])->whereUuid('project');
    Route::delete('projects/{project}', [ProjectController::class, 'destroy'])->whereUuid('project');
    Route::post('projects/{project}/promo', [PaymentController::class, 'applyPromo'])->middleware('throttle:project-create');
    Route::post('projects/{project}/invoices', [PaymentController::class, 'store'])->whereUuid('project')->middleware('throttle:invoice-create');
    Route::get('projects/{project}/invoices/{invoice}', [PaymentController::class, 'show'])->whereUuid(['project','invoice']);
    Route::get('free-downloads/{grant}', [PaymentController::class, 'freeDownload'])->middleware('signed:relative')->name('free.download');
    Route::get('free-render/{grant}', [PaymentController::class, 'freeRender'])->middleware('signed:relative')->name('free.render');
    Route::get('render/{invoice}', [PaymentController::class, 'render'])
        ->whereUuid('invoice')->middleware('signed:relative')->name('invoice.render');
    Route::get('downloads/{invoice}', [PaymentController::class, 'download'])
        ->whereUuid('invoice')->middleware('signed:relative')->name('project.download');
});
