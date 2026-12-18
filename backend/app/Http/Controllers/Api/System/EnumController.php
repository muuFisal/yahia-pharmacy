<?php

namespace App\Http\Controllers\Api\System;

use App\Helpers\ApiResponse;
use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Str;

class EnumController extends Controller
{
    public function show(string $name): JsonResponse
    {
        $registry = $this->registry();
        $key = Str::snake($name);

        if (! isset($registry[$key])) {
            return ApiResponse::sendResponse(404, __('api.enum_not_found'), [], null, 'RESOURCE_NOT_FOUND');
        }

        return ApiResponse::sendResponse(200, __('api.enum_retrieved'), $registry[$key]::options(app()->getLocale()));
    }

    /** @return array<string, class-string> */
    private function registry(): array
    {
        return array_filter(
            (array) config('system_enums.enums', []),
            fn (mixed $enum): bool => is_string($enum) && enum_exists($enum),
        );
    }
}
