<?php

use App\Models\Invoice;
use App\Models\Project;
use App\Models\User;
use App\Services\ExpressPay;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

// Reconcile even when the buyer never opens the payment dialog again.
Schedule::call(function () {
    $provider = app(ExpressPay::class);
    Invoice::query()
        ->whereIn('status', ['pending', 'unknown', 'partial'])
        ->eachById(function ($invoice) use ($provider) {
            try {
                $provider->refreshStatus($invoice);
            } catch (Throwable $error) {
                report($error);
            }
        });
})->name('reconcile-invoices')->everyFiveMinutes()->withoutOverlapping();

Schedule::command('model:prune', ['--model' => [Project::class]])
    ->hourlyAt(10)
    ->withoutOverlapping();

Artisan::command('admin:create {email}', function () {
    $email = trim($this->argument('email'));
    $password = $this->secret('Пароль администратора (минимум 12 символов)');
    validator(compact('email', 'password'), [
        'email' => 'required|email|max:255|unique:users,email',
        'password' => 'required|string|min:12|max:72',
    ])->validate();

    $user = new User(['name' => 'Администратор', 'email' => $email, 'password' => $password]);
    $user->is_admin = true;
    $user->save();
    $this->info('Администратор создан.');
})->purpose('Создать нового администратора');
