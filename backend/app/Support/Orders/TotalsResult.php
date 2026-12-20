<?php

namespace App\Support\Orders;

/** Immutable money breakdown of an order. Every amount is a string with exactly 2 decimal places. */
final readonly class TotalsResult
{
    /** @param list<array{line_total: string}> $lines */
    public function __construct(
        public string $subtotal,
        public string $discount_amount,
        public string $delivery_fee,
        public string $total,
        public array $lines,
    ) {}
}
