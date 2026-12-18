<?php

namespace App\Enums;

use App\Enums\Concerns\HasLocalizedEnum;

enum StaffStatus: string
{
    use HasLocalizedEnum;

    case Active = 'active';
    case Invited = 'invited';
    case Inactive = 'inactive';
}
