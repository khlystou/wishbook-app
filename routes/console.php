<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

// Reconcile even when the buyer never opens the payment dialog again.
\Illuminate\Support\Facades\Schedule::call(function () {
    $provider = app(\App\Services\ExpressPay::class);
    \App\Models\Invoice::whereNotNull('promo_code_id')
        ->whereIn('status', ['pending','unknown','partial'])
        ->eachById(function ($invoice) use ($provider) {
            try {
                $provider->refreshStatus($invoice);
            } catch (\Throwable $error) {
                report($error);
            }
        });
})->name('reconcile-promo-invoices')->everyFiveMinutes()->withoutOverlapping();
