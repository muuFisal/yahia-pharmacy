<?php

/*
 | Number sequences used by NumberSequenceService::next($key).
 | Each key: 'prefix' (string) and 'pad' (minimum zero-padded width).
 */
return [
    'product_sku' => ['prefix' => 'P-', 'pad' => 6],
    'order' => ['prefix' => 'YP-', 'pad' => 6],
];
