<?php

namespace App\Http\Controllers\Api\Admin\Catalog;

use App\Helpers\ApiResponse;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\Catalog\IndexProductRequest;
use App\Http\Requests\Admin\Catalog\StoreProductRequest;
use App\Http\Requests\Admin\Catalog\UpdateProductRequest;
use App\Http\Resources\Admin\Catalog\ProductResource;
use App\Models\Admin;
use App\Services\Catalog\ProductService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ProductController extends Controller
{
    public function __construct(private readonly ProductService $products) {}

    public function index(IndexProductRequest $request): JsonResponse
    {
        $page = $this->products->list($request->safe()->except('per_page'), (int) $request->input('per_page', 15));

        return ApiResponse::paginated($page, ProductResource::class);
    }

    public function metrics(): JsonResponse
    {
        return ApiResponse::sendResponse(200, null, $this->products->metrics());
    }

    public function show(int $id): JsonResponse
    {
        return ApiResponse::sendResponse(200, null, (new ProductResource($this->products->find($id)))->resolve());
    }

    public function store(StoreProductRequest $request): JsonResponse
    {
        $product = $this->products->create($request->validated(), $this->actor($request));

        return ApiResponse::sendResponse(201, __('catalog.product_created'), (new ProductResource($product))->resolve());
    }

    public function update(UpdateProductRequest $request, int $id): JsonResponse
    {
        $product = $this->products->update($id, $request->validated(), $this->actor($request));

        return ApiResponse::sendResponse(200, __('catalog.product_updated'), (new ProductResource($product))->resolve());
    }

    public function destroy(int $id): JsonResponse
    {
        $this->products->delete($id);

        return ApiResponse::sendResponse(200, __('catalog.product_deleted'), []);
    }

    public function restore(int $id): JsonResponse
    {
        return ApiResponse::sendResponse(200, __('catalog.product_restored'), (new ProductResource($this->products->restore($id)))->resolve());
    }

    public function forceDestroy(int $id): JsonResponse
    {
        $this->products->forceDelete($id);

        return ApiResponse::sendResponse(200, __('catalog.product_force_deleted'), []);
    }

    private function actor(Request $request): Admin
    {
        /** @var Admin $admin */
        $admin = $request->user('admin');

        return $admin;
    }
}
