<?php

namespace App\Http\Controllers\Api\Admin\Orders;

use App\Helpers\ApiResponse;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\Orders\CancelOrderRequest;
use App\Http\Resources\Admin\Orders\OrderResource;
use App\Models\Admin;
use App\Services\Orders\OrderStatusService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class OrderStatusController extends Controller
{
    public function __construct(private readonly OrderStatusService $statuses) {}

    public function confirm(Request $request, int $id): JsonResponse
    {
        return ApiResponse::sendResponse(200, __('orders.confirmed'), (new OrderResource($this->statuses->confirm($id, $this->actor($request))))->resolve());
    }

    public function deliver(Request $request, int $id): JsonResponse
    {
        return ApiResponse::sendResponse(200, __('orders.delivered'), (new OrderResource($this->statuses->deliver($id, $this->actor($request))))->resolve());
    }

    public function cancel(CancelOrderRequest $request, int $id): JsonResponse
    {
        $order = $this->statuses->cancel($id, $request->validated('reason'), $this->actor($request));

        return ApiResponse::sendResponse(200, __('orders.cancelled'), (new OrderResource($order))->resolve());
    }

    private function actor(Request $request): Admin
    {
        /** @var Admin $admin */
        $admin = $request->user('admin');

        return $admin;
    }
}
