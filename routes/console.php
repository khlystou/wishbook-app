<?php

use App\Models\Project;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

// Reconcile even when the buyer never opens the payment dialog again.
Schedule::call(function () {
    $provider = app(\App\Services\ExpressPay::class);
    \App\Models\Invoice::query()
        ->whereIn('status', ['pending','unknown','partial'])
        ->eachById(function ($invoice) use ($provider) {
            try {
                $provider->refreshStatus($invoice);
            } catch (\Throwable $error) {
                report($error);
            }
        });
})->name('reconcile-invoices')->everyFiveMinutes()->withoutOverlapping();


Schedule::command('model:prune', ['--model' => [Project::class]])
    ->hourlyAt(10)
    ->withoutOverlapping();
