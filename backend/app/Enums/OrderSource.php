<?php

namespace App\Enums;

use App\Enums\Concerns\HasLocalizedEnum;

enum OrderSource: string
{
    use HasLocalizedEnum;

    case Website = 'website';
    case Manual = 'manual';
}
