<?php

return [
    // Published SPA entry document that Laravel serves with a server-rendered SEO head.
    'index_path' => env('SPA_INDEX_PATH') ?: storage_path('app/spa/index.html'),

    // List of files the last publish wrote (prune source). Kept in storage, never in the web root.
    'publish_manifest' => storage_path('app/spa/published.json'),

    // React build output copied by `php artisan spa:publish`.
    'source' => base_path('../frontend/dist'),

    // Web-root destination of the build assets.
    'public_path' => public_path(),

    // Web-root directories wholly owned by the SPA build (Vite's hashed bundles): files the new build lacks are pruned.
    'owned_public_directories' => ['assets'],

    // Never overwritten or pruned in the web root by a publish.
    'protected_public_files' => ['index.php', '.htaccess', 'web.config', 'robots.txt', 'sitemap.xml'],
];
