<?php

namespace App\Helpers;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Pagination\LengthAwarePaginator;

class ApiResponse
{
    public static function sendResponse(
        int $httpStatus = 200,
        ?string $message = null,
        mixed $data = null,
        ?array $pagination = null,
        int|string|null $code = null,
    ): JsonResponse {
        $response = [
            'status' => $httpStatus >= 200 && $httpStatus < 300,
            'code' => $code ?? $httpStatus,
            'message' => $message,
            'data' => $data,
        ];

        if ($pagination !== null) {
            $response['pagination'] = $pagination;
        }

        return response()->json($response, $httpStatus);
    }

    /**
     * @param  class-string<JsonResource>  $resourceClass
     */
    public static function paginated(LengthAwarePaginator $page, string $resourceClass, ?string $message = null): JsonResponse
    {
        return self::sendResponse(
            200,
            $message,
            $resourceClass::collection($page->getCollection())->resolve(),
            [
                'total' => $page->total(),
                'per_page' => $page->perPage(),
                'current_page' => $page->currentPage(),
                'last_page' => $page->lastPage(),
            ],
        );
    }
}
