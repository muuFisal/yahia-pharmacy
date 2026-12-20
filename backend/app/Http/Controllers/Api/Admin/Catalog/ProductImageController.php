<?php

namespace App\Http\Controllers\Api\Admin\Catalog;

use App\Helpers\ApiResponse;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\Catalog\ReorderProductImagesRequest;
use App\Http\Requests\Admin\Catalog\UploadProductImagesRequest;
use App\Http\Resources\Admin\Catalog\ProductImageResource;
use App\Services\Catalog\ProductImageService;
use Illuminate\Http\JsonResponse;

class ProductImageController extends Controller
{
    public function __construct(private readonly ProductImageService $gallery) {}

    public function store(UploadProductImagesRequest $request, int $id): JsonResponse
    {
        $images = $this->gallery->upload($id, $request->file('images'));

        return ApiResponse::sendResponse(201, __('catalog.gallery_images_uploaded'), ProductImageResource::collection($images)->resolve());
    }

    public function reorder(ReorderProductImagesRequest $request, int $id): JsonResponse
    {
        $images = $this->gallery->reorder($id, $request->validated('ids'));

        return ApiResponse::sendResponse(200, __('catalog.reordered'), ProductImageResource::collection($images)->resolve());
    }

    public function destroy(int $id, int $imageId): JsonResponse
    {
        $this->gallery->delete($id, $imageId);

        return ApiResponse::sendResponse(200, __('catalog.gallery_images_deleted'), []);
    }
}
