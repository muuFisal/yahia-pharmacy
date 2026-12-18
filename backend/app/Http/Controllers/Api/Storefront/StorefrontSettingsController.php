<?php

namespace App\Http\Controllers\Api\Storefront;

use App\Helpers\ApiResponse;
use App\Http\Controllers\Controller;
use App\Http\Resources\Storefront\StorefrontSettingsResource;
use App\Services\Settings\SettingService;
use Illuminate\Http\JsonResponse;

class StorefrontSettingsController extends Controller
{
    public function __invoke(SettingService $settings): JsonResponse
    {
        return ApiResponse::sendResponse(
            200,
            __('settings.retrieved'),
            (new StorefrontSettingsResource($settings->publicPayload()))->resolve(),
        );
    }
}
