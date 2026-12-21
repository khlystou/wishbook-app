<?php

return [
    'export_directory' => env('PDF_EXPORT_DIRECTORY', storage_path('app/private/pdf-exports')),
    'chrome_path' => env('CHROME_PATH', '/usr/bin/chromium'),
    'node_path' => env('NODE_PATH', 'node'),
    'render_origin' => env('PDF_RENDER_ORIGIN', env('APP_URL')),
];
