<?php

namespace App\Http\Controllers\Api\Admin\Content;

use App\Helpers\ApiResponse;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\Content\IndexFaqRequest;
use App\Http\Requests\Admin\Content\ReorderRequest;
use App\Http\Requests\Admin\Content\StoreFaqRequest;
use App\Http\Requests\Admin\Content\UpdateFaqRequest;
use App\Http\Resources\Admin\Content\FaqResource;
use App\Services\Content\FaqService;
use Illuminate\Http\JsonResponse;

class FaqController extends Controller
{
    public function __construct(private readonly FaqService $faqs) {}

    public function index(IndexFaqRequest $request): JsonResponse
    {
        $page = $this->faqs->list($request->safe()->except('per_page'), (int) $request->input('per_page', 15));

        return ApiResponse::paginated($page, FaqResource::class);
    }

    public function show(int $id): JsonResponse
    {
        return ApiResponse::sendResponse(200, null, (new FaqResource($this->faqs->find($id)))->resolve());
    }

    public function store(StoreFaqRequest $request): JsonResponse
    {
        return ApiResponse::sendResponse(201, __('content.faq_created'), (new FaqResource($this->faqs->create($request->validated())))->resolve());
    }

    public function update(UpdateFaqRequest $request, int $id): JsonResponse
    {
        return ApiResponse::sendResponse(200, __('content.faq_updated'), (new FaqResource($this->faqs->update($id, $request->validated())))->resolve());
    }

    public function reorder(ReorderRequest $request): JsonResponse
    {
        $this->faqs->reorder($request->validated('ids'));

        return ApiResponse::sendResponse(200, __('content.reordered'), []);
    }

    public function destroy(int $id): JsonResponse
    {
        $this->faqs->delete($id);

        return ApiResponse::sendResponse(200, __('content.faq_deleted'), []);
    }

    public function restore(int $id): JsonResponse
    {
        return ApiResponse::sendResponse(200, __('content.faq_restored'), (new FaqResource($this->faqs->restore($id)))->resolve());
    }

    public function forceDestroy(int $id): JsonResponse
    {
        $this->faqs->forceDelete($id);

        return ApiResponse::sendResponse(200, __('content.faq_force_deleted'), []);
    }
}
