<?php

return [
    'chrome_path' => env('CHROME_PATH', '/usr/bin/chromium'),
    'node_path' => env('NODE_PATH', 'node'),
    'render_origin' => env('PDF_RENDER_ORIGIN', env('APP_URL')),
];
