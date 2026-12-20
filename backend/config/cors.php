<?php

/**
 * Cross-Origin Resource Sharing for the API.
 *
 * The SPA is served by Laravel from the same origin as the API, so browsers need no CORS at all for it. Only the
 * APP_URL origin, plus any extra origin listed in CORS_ALLOWED_ORIGINS (comma separated, full origins such as
 * https://admin.example.com), is echoed; a foreign origin gets no Access-Control-Allow-Origin header. Never `*`.
 * No credentialed CORS: the admin uses a bearer token and a SameSite=Strict refresh cookie.
 */
$origin = static function (string $url): ?string {
    $parts = parse_url(trim($url));

    if (! is_array($parts) || ! isset($parts['scheme'], $parts['host'])) {
        return null;
    }

    return strtolower($parts['scheme'].'://'.$parts['host']).(isset($parts['port']) ? ':'.$parts['port'] : '');
};

$origins = array_map($origin, [(string) env('APP_URL', 'http://localhost'), ...explode(',', (string) env('CORS_ALLOWED_ORIGINS', ''))]);

return [

    'paths' => ['api/*'],

    'allowed_methods' => ['*'],

    'allowed_origins' => array_values(array_unique(array_filter($origins, fn (?string $value): bool => $value !== null && $value !== '*'))),

    'allowed_origins_patterns' => [],

    'allowed_headers' => ['*'],

    'exposed_headers' => [],

    'max_age' => 0,

    'supports_credentials' => false,

];
