<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('projects', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->json('book');
            $table->unsignedInteger('step')->default(0);
            $table->unsignedInteger('revision')->default(1);
            $table->timestamps();
            $table->softDeletes();
        });
        Schema::create('invoices', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('project_id')->constrained('projects');
            $table->string('account_no', 22)->unique();
            $table->string('provider_id')->nullable()->unique();
            $table->unsignedInteger('revision');
            $table->json('snapshot');
            $table->unsignedInteger('amount_minor')->default(690);
            $table->string('currency', 3)->default('BYN');
            $table->string('status')->default('creating');
            $table->timestamp('expires_at');
            $table->timestamps();
            $table->index(['project_id', 'revision']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('invoices');
        Schema::dropIfExists('projects');
    }
};
