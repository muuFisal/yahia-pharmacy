<?php

return [
    // Published SPA entry document that Laravel serves with a server-rendered SEO head.
    'index_path' => env('SPA_INDEX_PATH') ?: storage_path('app/spa/index.html'),

    // React build output copied by `php artisan spa:publish`.
    'source' => base_path('../frontend/dist'),

    // Web-root destination of the build assets.
    'public_path' => public_path(),

    // Never overwritten in the web root by a publish.
    'protected_public_files' => ['index.php', '.htaccess', 'web.config', 'robots.txt', 'sitemap.xml'],
];
