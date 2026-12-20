<?php

namespace App\Enums;

use App\Enums\Concerns\HasLocalizedEnum;

enum DiscountType: string
{
    use HasLocalizedEnum;

    case Fixed = 'fixed';
    case Percent = 'percent';
}
