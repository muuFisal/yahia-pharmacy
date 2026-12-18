<?php

namespace App\Http\Controllers\Api\Storefront;

use App\Helpers\ApiResponse;
use App\Http\Controllers\Controller;
use App\Http\Resources\Storefront\StorefrontFaqGroupResource;
use App\Services\Content\FaqService;
use Illuminate\Http\JsonResponse;

class FaqController extends Controller
{
    public function __construct(private readonly FaqService $faqs) {}

    public function index(): JsonResponse
    {
        return ApiResponse::sendResponse(
            200,
            null,
            StorefrontFaqGroupResource::collection($this->faqs->storefrontGroups())->resolve(),
        );
    }
}
