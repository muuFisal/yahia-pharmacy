<?php

namespace App\Enums;

/** Storefront prescription filter: over-the-counter only, or prescription-only. */
enum PrescriptionFilter: string
{
    case Otc = 'otc';
    case Rx = 'rx';
}
