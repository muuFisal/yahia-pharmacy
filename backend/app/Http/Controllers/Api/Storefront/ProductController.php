<?php

namespace App\Http\Controllers\Api\Storefront;

use App\Helpers\ApiResponse;
use App\Http\Controllers\Controller;
use App\Http\Requests\Storefront\Catalog\IndexStorefrontProductRequest;
use App\Http\Resources\Storefront\Catalog\StorefrontProductCardResource;
use App\Http\Resources\Storefront\Catalog\StorefrontProductResource;
use App\Services\Catalog\ProductService;
use Illuminate\Http\JsonResponse;

class ProductController extends Controller
{
    public function __construct(private readonly ProductService $products) {}

    public function index(IndexStorefrontProductRequest $request): JsonResponse
    {
        return ApiResponse::paginated($this->products->listForStorefront($request->validated()), StorefrontProductCardResource::class);
    }

    public function show(string $slug): JsonResponse
    {
        $product = $this->products->findVisibleBySlug($slug);
        $resource = (new StorefrontProductResource($product))->withRelated($this->products->relatedFor($product));

        return ApiResponse::sendResponse(200, null, $resource->resolve());
    }
}
