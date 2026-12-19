<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class PdfExport extends Model
{
    public $incrementing = false;
    protected $keyType = 'string';
    protected $guarded = [];

    public static function path(string $key): string
    {
        return storage_path('app/private/pdf-exports/'.$key.'.pdf');
    }
}
