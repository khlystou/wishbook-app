<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('promo_codes', function (Blueprint $table) {
            $table->id();
            $table->string('code', 64)->unique();
            $table->unsignedTinyInteger('percent');
            $table->timestamp('expires_at')->nullable();
            $table->unsignedInteger('use_limit')->nullable();
        });
        foreach (['projects', 'invoices'] as $name) {
            Schema::table($name, function (Blueprint $table) {
                $table->foreignId('promo_code_id')->nullable()->constrained();
            });
        }
        Schema::table('invoices', function (Blueprint $table) {
            $table->timestamp('promo_redeemed_at')->nullable();
        });
        DB::table('promo_codes')->insert(['code' => 'NEWYEAR2027', 'percent' => 30, 'use_limit' => 3]);
    }

    public function down(): void
    {
        Schema::table('invoices', fn (Blueprint $t) => $t->dropColumn('promo_redeemed_at'));
        foreach (['invoices', 'projects'] as $name) {
            Schema::table($name, fn (Blueprint $t) => $t->dropConstrainedForeignId('promo_code_id'));
        }
        Schema::dropIfExists('promo_codes');
    }
};
