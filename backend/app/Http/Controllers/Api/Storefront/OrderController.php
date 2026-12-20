<?php

namespace App\Http\Controllers\Api\Storefront;

use App\Helpers\ApiResponse;
use App\Http\Controllers\Controller;
use App\Http\Requests\Storefront\Orders\PlaceOrderRequest;
use App\Http\Resources\Storefront\Orders\PlacedOrderResource;
use App\Services\Orders\OrderPlacementService;
use Illuminate\Http\JsonResponse;

class OrderController extends Controller
{
    public function __construct(private readonly OrderPlacementService $orders) {}

    public function store(PlaceOrderRequest $request): JsonResponse
    {
        ['order' => $order, 'replayed' => $replayed] = $this->orders->placeFromStorefront($request->payload(), $request->idempotencyKey());

        return ApiResponse::sendResponse(
            $replayed ? 200 : 201,
            __('orders.placed'),
            (new PlacedOrderResource($order))->resolve(),
        );
    }
}
