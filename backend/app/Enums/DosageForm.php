<?php

namespace App\Enums;

use App\Enums\Concerns\HasLocalizedEnum;

enum DosageForm: string
{
    use HasLocalizedEnum;

    case TabletsCapsules = 'tablets_capsules';
    case SyrupLiquid = 'syrup_liquid';
    case CreamOintment = 'cream_ointment';
    case DropsSpray = 'drops_spray';
    case DevicesSupplies = 'devices_supplies';
    case Supplements = 'supplements';
}
