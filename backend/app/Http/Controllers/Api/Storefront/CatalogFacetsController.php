<?php

namespace App\Http\Controllers\Api\Storefront;

use App\Helpers\ApiResponse;
use App\Http\Controllers\Controller;
use App\Services\Catalog\ProductService;
use Illuminate\Http\JsonResponse;

class CatalogFacetsController extends Controller
{
    public function __construct(private readonly ProductService $products) {}

    public function __invoke(): JsonResponse
    {
        return ApiResponse::sendResponse(200, null, ['price' => $this->products->priceRange()]);
    }
}
