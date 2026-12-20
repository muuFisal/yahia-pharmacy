<?php

namespace App\Services\Orders;

/** Which storefront-only rules a placement enforces. Manual (admin) orders turn them all off. */
final readonly class PlacementFlags
{
    public function __construct(
        public bool $enforceOrdersEnabled,
        public bool $enforceMinimum,
        public bool $checkExpectedPrices,
    ) {}

    public static function storefront(): self
    {
        return new self(true, true, true);
    }

    public static function manual(): self
    {
        return new self(false, false, false);
    }
}
