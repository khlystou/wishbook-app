<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Carbon\CarbonImmutable;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('invoice_account_reservations', function (Blueprint $table) {
            $table->date('account_date');
            $table->string('account_no', 22);
            $table->primary(['account_date', 'account_no']);
        });
        Schema::table('invoices', function (Blueprint $table) {
            $table->date('account_date')->nullable();
        });
        DB::table('invoices')->orderBy('id')->each(function ($invoice) {
            $date = CarbonImmutable::parse($invoice->created_at, 'UTC')->setTimezone('Europe/Minsk')->toDateString();
            DB::table('invoices')->where('id', $invoice->id)->update(['account_date' => $date]);
            DB::table('invoice_account_reservations')->insertOrIgnore([
                'account_date' => $date, 'account_no' => $invoice->account_no,
            ]);
        });
        Schema::table('invoices', function (Blueprint $table) {
            $table->dropUnique(['account_no']);
            $table->unique(['account_date', 'account_no']);
        });
    }

    public function down(): void
    {
        // Numbers may have been reused on different dates; a global unique index cannot be restored.
        Schema::table('invoices', function (Blueprint $table) {
            $table->dropUnique(['account_date', 'account_no']);
            $table->dropColumn('account_date');
        });
        Schema::dropIfExists('invoice_account_reservations');
    }
};
