<?php

namespace App\Http\Controllers\Api\Storefront;

use App\Helpers\ApiResponse;
use App\Http\Controllers\Controller;
use App\Http\Resources\Storefront\Catalog\StorefrontCategoryResource;
use App\Services\Catalog\CategoryService;
use Illuminate\Http\JsonResponse;

class CategoryController extends Controller
{
    public function __construct(private readonly CategoryService $categories) {}

    public function index(): JsonResponse
    {
        return ApiResponse::sendResponse(
            200,
            null,
            StorefrontCategoryResource::collection($this->categories->activeForStorefront())->resolve(),
        );
    }

    public function show(string $slug): JsonResponse
    {
        return ApiResponse::sendResponse(200, null, (new StorefrontCategoryResource($this->categories->findActiveBySlug($slug)))->resolve());
    }
}
