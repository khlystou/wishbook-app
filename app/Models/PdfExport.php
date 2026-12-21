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
        return rtrim(config('pdf.export_directory'), '/\\').DIRECTORY_SEPARATOR.$key.'.pdf';
    }
}
