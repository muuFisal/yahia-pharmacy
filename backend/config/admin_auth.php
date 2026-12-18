<?php

return [
    'access_ttl_minutes' => (int) env('ADMIN_ACCESS_TTL_MINUTES', 15),
    'refresh_ttl_days' => (int) env('ADMIN_REFRESH_TTL_DAYS', 14),

    // The refresh token lives only in this cookie: HttpOnly, SameSite=Strict, scoped to the auth endpoints.
    // API routes do not run EncryptCookies, so it is written and read as a raw value (see AdminSessionResponse).
    'refresh_cookie' => 'yp_admin_refresh',
    'cookie_path' => '/api/v1/admin/auth',
    'same_site' => 'strict',
    'secure' => (bool) env('SESSION_SECURE_COOKIE', env('APP_ENV') === 'production'),

    // Seconds during which replaying a just-rotated refresh token is treated as a benign concurrent refresh
    // (two tabs) instead of theft. See RefreshTokenService::rotate().
    'reuse_grace_seconds' => (int) env('ADMIN_REFRESH_REUSE_GRACE_SECONDS', 10),

    // Precomputed bcrypt (cost 12) of a throwaway string. Every login path that has no verifiable password
    // (unknown email, invited admin) checks against this, so each path costs exactly one Hash::check.
    'dummy_hash' => '$2y$12$HeapqGw.SkI7MMk8eImsi.8s0u.ubQPmtfpwDNa1l/cZmfZxS5iHK',

    'login_per_minute' => 5,
    'login_email_per_15_minutes' => 20,
    'login_ip_per_minute' => 20,
    'refresh_per_minute' => 30,
    'refresh_ip_per_minute' => 120,
];
