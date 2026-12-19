<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('free_downloads', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('project_id')->constrained();
            $table->foreignId('promo_code_id')->constrained();
            $table->unsignedInteger('revision');
            $table->json('snapshot');
            $table->unique(['project_id', 'revision']);
        });
        DB::table('promo_codes')->insert(['code' => 'FREE100', 'percent' => 100]);
    }

    public function down(): void
    {
        Schema::dropIfExists('free_downloads');
        DB::table('projects')->where('promo_code_id', DB::table('promo_codes')->where('code','FREE100')->value('id'))->update(['promo_code_id'=>null]);
        DB::table('promo_codes')->where('code','FREE100')->delete();
    }
};
