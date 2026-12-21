<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::dropIfExists('free_downloads');
        DB::table('pdf_exports')->where('id', 'like', 'free-%')->delete();
    }

    public function down(): void
    {
        Schema::create('free_downloads', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('project_id')->constrained();
            $table->foreignId('promo_code_id')->constrained();
            $table->unsignedInteger('revision');
            $table->json('snapshot');
            $table->unique(['project_id', 'revision']);
        });
    }
};
