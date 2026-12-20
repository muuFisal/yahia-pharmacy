<?php

namespace App\Http\Controllers\Api\Storefront;

use App\Helpers\ApiResponse;
use App\Http\Controllers\Controller;
use App\Http\Requests\Storefront\Catalog\CatalogFacetsRequest;
use App\Services\Catalog\ProductService;
use Illuminate\Http\JsonResponse;

class CatalogFacetsController extends Controller
{
    public function __construct(private readonly ProductService $products) {}

    public function __invoke(CatalogFacetsRequest $request): JsonResponse
    {
        $category = $request->validated('category');

        return ApiResponse::sendResponse(200, null, $this->products->facets(is_string($category) && $category !== '' ? $category : null));
    }
}
