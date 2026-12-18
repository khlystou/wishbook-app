<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        if (DB::table('invoices')->select('account_no')->groupBy('account_no')
            ->havingRaw('COUNT(*) > 1')->exists()) {
            throw new RuntimeException('Обнаружены повторяющиеся исторические account_no. Требуется сверка перед включением глобальной уникальности.');
        }
        Schema::create('invoice_global_account_reservations', function (Blueprint $table) {
            $table->string('account_no', 22)->primary();
        });
        foreach (['invoices', 'invoice_account_reservations'] as $source) {
            DB::table($source)->select('account_no')->distinct()->orderBy('account_no')
                ->each(fn ($row) => DB::table('invoice_global_account_reservations')
                    ->insertOrIgnore(['account_no' => $row->account_no]));
        }
        Schema::table('invoices', function (Blueprint $table) {
            $table->unique('account_no');
        });
    }

    public function down(): void
    {
        Schema::table('invoices', function (Blueprint $table) {
            $table->dropUnique(['account_no']);
        });
        Schema::dropIfExists('invoice_global_account_reservations');
    }
};
