<?php

namespace App\Services;

use Illuminate\Support\Facades\DB;

class InvoiceAccountNumber
{
    protected function generate(): string
    {
        $hash = substr(hash('sha256', random_bytes(32)), 0, 12);
        return strtoupper(substr(str_pad(base_convert($hash, 16, 36), 8, '0', STR_PAD_LEFT), -8));
    }

    /** Called inside the transaction that creates the invoice. */
    public function reserve(): array
    {
        $date = now('Europe/Minsk')->toDateString();
        for ($attempt = 0; $attempt < 20; $attempt++) {
            $number = $this->generate();
            if (DB::table('invoices')->where('account_no', $number)->exists()) {
                continue;
            }
            // The primary key protects global reservations against concurrent requests.
            if (DB::table('invoice_global_account_reservations')->insertOrIgnore([
                'account_no' => $number,
            ])) {
                return ['account_date' => $date, 'account_no' => $number];
            }
        }
        abort(503, 'Не удалось зарезервировать номер счёта. Повторите попытку.');
    }
}
