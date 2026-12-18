<?php

namespace App\Http\Controllers\Api\Admin\Content;

use App\Helpers\ApiResponse;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\Content\IndexPageRequest;
use App\Http\Requests\Admin\Content\StorePageRequest;
use App\Http\Requests\Admin\Content\UpdatePageRequest;
use App\Http\Resources\Admin\Content\PageResource;
use App\Models\Admin;
use App\Services\Content\PageService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PageController extends Controller
{
    public function __construct(private readonly PageService $pages) {}

    public function index(IndexPageRequest $request): JsonResponse
    {
        $page = $this->pages->list($request->safe()->except('per_page'), (int) $request->input('per_page', 15));

        return ApiResponse::paginated($page, PageResource::class);
    }

    public function show(int $id): JsonResponse
    {
        return ApiResponse::sendResponse(200, null, (new PageResource($this->pages->find($id)))->resolve());
    }

    public function store(StorePageRequest $request): JsonResponse
    {
        $page = $this->pages->create($request->validated(), $this->actor($request));

        return ApiResponse::sendResponse(201, __('content.page_created'), (new PageResource($page))->resolve());
    }

    public function update(UpdatePageRequest $request, int $id): JsonResponse
    {
        $page = $this->pages->update($id, $request->validated(), $this->actor($request));

        return ApiResponse::sendResponse(200, __('content.page_updated'), (new PageResource($page))->resolve());
    }

    public function destroy(int $id): JsonResponse
    {
        $this->pages->delete($id);

        return ApiResponse::sendResponse(200, __('content.page_deleted'), []);
    }

    public function restore(int $id): JsonResponse
    {
        return ApiResponse::sendResponse(200, __('content.page_restored'), (new PageResource($this->pages->restore($id)))->resolve());
    }

    public function forceDestroy(int $id): JsonResponse
    {
        $this->pages->forceDelete($id);

        return ApiResponse::sendResponse(200, __('content.page_force_deleted'), []);
    }

    private function actor(Request $request): Admin
    {
        /** @var Admin $admin */
        $admin = $request->user('admin');

        return $admin;
    }
}
