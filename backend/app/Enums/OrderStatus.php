<?php

namespace App\Enums;

use App\Enums\Concerns\HasLocalizedEnum;

enum OrderStatus: string
{
    use HasLocalizedEnum;

    case New = 'new';
    case Confirmed = 'confirmed';
    case Delivered = 'delivered';
    case Cancelled = 'cancelled';

    /** new -> confirmed|cancelled, confirmed -> delivered|cancelled; delivered and cancelled are terminal. */
    public function canTransitionTo(self $target): bool
    {
        return match ($this) {
            self::New => in_array($target, [self::Confirmed, self::Cancelled], true),
            self::Confirmed => in_array($target, [self::Delivered, self::Cancelled], true),
            self::Delivered, self::Cancelled => false,
        };
    }

    /** Items, discount, fee, address and notes may change only while the order is new. */
    public function isEditable(): bool
    {
        return $this === self::New;
    }
}
