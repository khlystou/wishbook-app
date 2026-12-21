<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Invoice extends Model
{
    public $incrementing = false;
    protected $keyType = 'string';
    protected $guarded = [];
    public function downloadUrl(): string
    {
        return \Illuminate\Support\Facades\URL::temporarySignedRoute(
            $this->status === 'free' ? 'free.download' : 'project.download',
            now()->addMinutes(5),
            [$this->status === 'free' ? 'grant' : 'invoice' => $this->id],
            false,
        );
    }

    protected function casts(): array
    {
        return ['snapshot' => 'array', 'expires_at' => 'datetime'];
    }
}
