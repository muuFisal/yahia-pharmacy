<?php

/**
 * Splits a comma or whitespace separated env list into a clean list of sources.
 *
 * @return list<string>
 */
$sources = static fn (?string $value): array => array_values(array_filter(preg_split('/[\s,]+/', (string) $value) ?: []));

return [
    /*
    | Response security headers, applied by App\Http\Middleware\SecurityHeaders to the web and api groups.
    | HTML documents get the full Content-Security-Policy (with a per-request nonce for the server-rendered
    | inline <style id="brand-colors"> and JSON-LD); every other response gets a lockdown policy.
    */
    'csp' => [
        'enabled' => (bool) env('SECURITY_CSP_ENABLED', true),

        // Send the policy as Content-Security-Policy-Report-Only (observe violations without blocking).
        'report_only' => (bool) env('SECURITY_CSP_REPORT_ONLY', false),

        // Optional violation report endpoint (report-uri). Empty = no reporting.
        'report_uri' => env('SECURITY_CSP_REPORT_URI'),

        // Extra sources per directive, on top of 'self'. Hosts may vary per deploy, so each list is env-driven.
        // GA4 (gtag.js) is always allowed: consent gating lives in the SPA, the policy is static per response.
        'script_hosts' => $sources(env('SECURITY_CSP_SCRIPT_HOSTS', 'https://www.googletagmanager.com')),
        'style_hosts' => $sources(env('SECURITY_CSP_STYLE_HOSTS', 'https://fonts.googleapis.com')),
        'font_hosts' => $sources(env('SECURITY_CSP_FONT_HOSTS', 'https://fonts.gstatic.com')),
        // data: and blob: (dashboard upload previews) are always allowed for images; the media disk origin is
        // added automatically when it differs from APP_URL (e.g. an S3/CDN disk). The default is GA only, so a
        // production deploy allows no third-party image host unless SECURITY_CSP_IMG_HOSTS lists one.
        'img_hosts' => $sources(env('SECURITY_CSP_IMG_HOSTS', 'https://*.google-analytics.com https://*.googletagmanager.com')),
        // Added to img-src only when APP_ENV=local: the demo catalog seed (CategorySeeder/ProductSeeder) stores
        // absolute Unsplash URLs, and those seeders never run in production. Secure by default, no deploy step.
        'local_img_hosts' => $sources(env('SECURITY_CSP_LOCAL_IMG_HOSTS', 'https://images.unsplash.com')),
        'connect_hosts' => $sources(env('SECURITY_CSP_CONNECT_HOSTS', 'https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com')),
        // No embeds today (the map setting is a link, not an iframe). Empty = frame-src falls back to default-src 'self'.
        'frame_hosts' => $sources(env('SECURITY_CSP_FRAME_HOSTS', '')),
    ],

    'hsts' => [
        // Sent only when APP_ENV=production and the request is HTTPS (directly or via a trusted proxy).
        'max_age' => (int) env('SECURITY_HSTS_MAX_AGE', 31536000),
        'include_subdomains' => (bool) env('SECURITY_HSTS_INCLUDE_SUBDOMAINS', false),
    ],

    // Powerful browser features the storefront and dashboard never use.
    'permissions_policy' => 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',

    // Named rate limiters (App\Providers\AppServiceProvider). The authenticated admin API is keyed per admin (a whole
    // office behind one NAT never shares a bucket); it caps bulk export of customers/orders with a stolen token and
    // hammering of the metrics endpoints, far above what the dashboard sends. Health and system reads are per IP.
    'rate_limits' => [
        'admin_api_per_minute' => (int) env('SECURITY_ADMIN_API_PER_MINUTE', 300),
        'system_per_minute' => (int) env('SECURITY_SYSTEM_PER_MINUTE', 120),
    ],

    // Request paths whose responses must never be stored by any cache (the admin SPA and the admin API).
    'no_store_paths' => ['admin', 'admin/*', 'api/v1/admin', 'api/v1/admin/*'],
];
