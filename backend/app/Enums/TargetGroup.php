<?php

namespace App\Enums;

use App\Enums\Concerns\HasLocalizedEnum;

enum TargetGroup: string
{
    use HasLocalizedEnum;

    case Everyone = 'everyone';
    case Adults = 'adults';
    case Children = 'children';
    case Infants = 'infants';
    case Women = 'women';
}
