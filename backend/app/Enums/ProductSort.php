<?php

namespace App\Enums;

use App\Enums\Concerns\HasLocalizedEnum;

enum ProductSort: string
{
    use HasLocalizedEnum;

    case BestSellers = 'best_sellers';
    case Newest = 'newest';
    case PriceAsc = 'price_asc';
    case PriceDesc = 'price_desc';
    case Discount = 'discount';
}
