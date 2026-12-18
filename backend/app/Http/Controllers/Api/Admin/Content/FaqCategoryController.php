<?php

namespace App\Http\Controllers\Api\Admin\Content;

use App\Helpers\ApiResponse;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\Content\IndexFaqCategoryRequest;
use App\Http\Requests\Admin\Content\ReorderRequest;
use App\Http\Requests\Admin\Content\StoreFaqCategoryRequest;
use App\Http\Requests\Admin\Content\UpdateFaqCategoryRequest;
use App\Http\Resources\Admin\Content\FaqCategoryResource;
use App\Services\Content\FaqCategoryService;
use Illuminate\Http\JsonResponse;

class FaqCategoryController extends Controller
{
    public function __construct(private readonly FaqCategoryService $categories) {}

    public function index(IndexFaqCategoryRequest $request): JsonResponse
    {
        $page = $this->categories->list($request->safe()->except('per_page'), (int) $request->input('per_page', 15));

        return ApiResponse::paginated($page, FaqCategoryResource::class);
    }

    public function show(int $id): JsonResponse
    {
        return ApiResponse::sendResponse(200, null, (new FaqCategoryResource($this->categories->find($id)))->resolve());
    }

    public function store(StoreFaqCategoryRequest $request): JsonResponse
    {
        $category = $this->categories->create($request->validated());

        return ApiResponse::sendResponse(201, __('content.faq_category_created'), (new FaqCategoryResource($category))->resolve());
    }

    public function update(UpdateFaqCategoryRequest $request, int $id): JsonResponse
    {
        $category = $this->categories->update($id, $request->validated());

        return ApiResponse::sendResponse(200, __('content.faq_category_updated'), (new FaqCategoryResource($category))->resolve());
    }

    public function reorder(ReorderRequest $request): JsonResponse
    {
        $this->categories->reorder($request->validated('ids'));

        return ApiResponse::sendResponse(200, __('content.reordered'), []);
    }

    public function destroy(int $id): JsonResponse
    {
        $this->categories->delete($id);

        return ApiResponse::sendResponse(200, __('content.faq_category_deleted'), []);
    }

    public function restore(int $id): JsonResponse
    {
        return ApiResponse::sendResponse(200, __('content.faq_category_restored'), (new FaqCategoryResource($this->categories->restore($id)))->resolve());
    }

    public function forceDestroy(int $id): JsonResponse
    {
        $this->categories->forceDelete($id);

        return ApiResponse::sendResponse(200, __('content.faq_category_force_deleted'), []);
    }
}
