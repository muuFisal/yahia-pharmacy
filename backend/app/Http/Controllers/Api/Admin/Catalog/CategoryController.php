<?php

namespace App\Http\Controllers\Api\Admin\Catalog;

use App\Helpers\ApiResponse;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\Catalog\IndexCategoryRequest;
use App\Http\Requests\Admin\Catalog\StoreCategoryRequest;
use App\Http\Requests\Admin\Catalog\UpdateCategoryRequest;
use App\Http\Requests\Admin\Content\ReorderRequest;
use App\Http\Resources\Admin\Catalog\CategoryResource;
use App\Models\Admin;
use App\Services\Catalog\CategoryService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CategoryController extends Controller
{
    public function __construct(private readonly CategoryService $categories) {}

    public function index(IndexCategoryRequest $request): JsonResponse
    {
        $page = $this->categories->list($request->safe()->except('per_page'), (int) $request->input('per_page', 15));

        return ApiResponse::paginated($page, CategoryResource::class);
    }

    public function show(int $id): JsonResponse
    {
        return ApiResponse::sendResponse(200, null, (new CategoryResource($this->categories->find($id)))->resolve());
    }

    public function store(StoreCategoryRequest $request): JsonResponse
    {
        $category = $this->categories->create($request->validated(), $this->actor($request));

        return ApiResponse::sendResponse(201, __('catalog.category_created'), (new CategoryResource($category))->resolve());
    }

    public function update(UpdateCategoryRequest $request, int $id): JsonResponse
    {
        $category = $this->categories->update($id, $request->validated(), $this->actor($request));

        return ApiResponse::sendResponse(200, __('catalog.category_updated'), (new CategoryResource($category))->resolve());
    }

    public function reorder(ReorderRequest $request): JsonResponse
    {
        $this->categories->reorder($request->validated('ids'));

        return ApiResponse::sendResponse(200, __('catalog.reordered'), []);
    }

    public function destroy(int $id): JsonResponse
    {
        $this->categories->delete($id);

        return ApiResponse::sendResponse(200, __('catalog.category_deleted'), []);
    }

    public function restore(int $id): JsonResponse
    {
        return ApiResponse::sendResponse(200, __('catalog.category_restored'), (new CategoryResource($this->categories->restore($id)))->resolve());
    }

    public function forceDestroy(int $id): JsonResponse
    {
        $this->categories->forceDelete($id);

        return ApiResponse::sendResponse(200, __('catalog.category_force_deleted'), []);
    }

    private function actor(Request $request): Admin
    {
        /** @var Admin $admin */
        $admin = $request->user('admin');

        return $admin;
    }
}
