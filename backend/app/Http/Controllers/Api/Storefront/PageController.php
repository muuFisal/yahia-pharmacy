<?php

namespace App\Http\Controllers\Api\Storefront;

use App\Helpers\ApiResponse;
use App\Http\Controllers\Controller;
use App\Http\Resources\Storefront\StorefrontPageLinkResource;
use App\Http\Resources\Storefront\StorefrontPageResource;
use App\Services\Content\PageService;
use Illuminate\Http\JsonResponse;

class PageController extends Controller
{
    public function __construct(private readonly PageService $pages) {}

    public function index(): JsonResponse
    {
        return ApiResponse::sendResponse(
            200,
            null,
            StorefrontPageLinkResource::collection($this->pages->publishedLinks())->resolve(),
        );
    }

    public function show(string $slug): JsonResponse
    {
        return ApiResponse::sendResponse(200, null, (new StorefrontPageResource($this->pages->findPublishedBySlug($slug)))->resolve());
    }
}
