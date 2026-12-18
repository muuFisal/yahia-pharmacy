<?php

namespace App\Http\Controllers\Api\System;

use App\Helpers\ApiResponse;
use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;

class HealthController extends Controller
{
    public function __invoke(): JsonResponse
    {
        return ApiResponse::sendResponse(200, __('api.health_ok'), ['service' => config('app.name')]);
    }
}
