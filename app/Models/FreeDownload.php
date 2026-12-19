<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Concerns\HasUuids;

class FreeDownload extends Model
{
    use HasUuids;

    public $timestamps = false;
    protected $guarded = [];
    protected $casts = ['snapshot' => 'array'];
}
