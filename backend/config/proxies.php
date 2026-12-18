<?php

return [
    // Comma-separated IPs/CIDRs or `*`; empty trusts no proxy (read here so it works with a cached config).
    'trusted' => env('TRUSTED_PROXIES'),
];
