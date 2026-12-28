<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class PromoCode extends Model
{
    public $timestamps = false;

    protected $guarded = [];

    protected $casts = ['expires_at' => 'datetime', 'active' => 'boolean'];

    public function setCodeAttribute(string $value): void
    {
        $this->attributes['code'] = mb_strtoupper(trim($value));
    }

    public function amount(): int
    {
        return (int) round(config('expresspay.price_minor') * (100 - $this->percent) / 100);
    }

    // The caller holds a lock on this code. Only provider-confirmed cancellations
    // and expirations free an unpaid invoice's slot.
    public function checkAvailable(?Invoice $existing = null): void
    {
        abort_if($this->active === false, 422, 'Промокод отключён.');
        abort_if($this->expires_at?->isPast(), 422, 'Срок действия промокода истёк.');
        if ($this->use_limit === null) {
            return;
        }
        $used = Invoice::where('promo_code_id', $this->id)
            ->when($existing, fn ($q) => $q->where('id', '!=', $existing->id))
            ->where(fn ($q) => $q->whereNotNull('promo_redeemed_at')
                ->orWhereNotIn('status', ['expired', 'cancelled']))->count();
        abort_if($used >= $this->use_limit, 422, 'Свободных применений промокода больше нет.');
    }
}
