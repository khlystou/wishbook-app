<?php

namespace App\Providers;

use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        RateLimiter::for('wishbook-api', fn (Request $request) => Limit::perMinute(120)->by('api:'.$request->ip()));
        RateLimiter::for('project-create', fn (Request $request) => Limit::perMinute(10)->by('project:'.$request->ip()));
        RateLimiter::for('invoice-create', fn (Request $request) => Limit::perMinute(5)->by('invoice:'.$request->ip()));
    }
}
