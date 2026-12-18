<?php

namespace App\Http\Controllers\Api\System;

use App\Helpers\ApiResponse;
use App\Http\Controllers\Controller;
use App\Http\Resources\System\LanguageResource;
use App\Models\Language;
use Illuminate\Http\JsonResponse;

class LanguageController extends Controller
{
    public function index(): JsonResponse
    {
        return ApiResponse::sendResponse(
            200,
            __('api.languages_retrieved'),
            LanguageResource::collection(Language::active()->get())->resolve(),
        );
    }
}
