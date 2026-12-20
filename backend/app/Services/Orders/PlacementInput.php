<?php

namespace App\Services\Orders;

use App\Enums\DiscountType;
use App\Enums\OrderSource;

/** Validated input of OrderPlacementService::place(). `phone` is E.164; `deliveryFee` null means the platform default. */
final readonly class PlacementInput
{
    /** @param list<array{product_id: int, quantity: int, expected_unit_price: ?string}> $lines */
    public function __construct(
        public string $name,
        public string $phone,
        public string $address,
        public ?string $notes,
        public array $lines,
        public OrderSource $source,
        public PlacementFlags $flags,
        public ?int $createdByAdminId = null,
        public ?string $deliveryFee = null,
        public ?DiscountType $discountType = null,
        public ?string $discountValue = null,
        public ?string $adminNotes = null,
    ) {}
}
