<?php

namespace App\Http\Controllers\Api\Admin\Orders;

use App\Helpers\ApiResponse;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\Orders\IndexOrderRequest;
use App\Http\Requests\Admin\Orders\StoreManualOrderRequest;
use App\Http\Requests\Admin\Orders\UpdateOrderRequest;
use App\Http\Resources\Admin\Orders\OrderListResource;
use App\Http\Resources\Admin\Orders\OrderResource;
use App\Models\Admin;
use App\Services\Orders\OrderEditService;
use App\Services\Orders\OrderPlacementService;
use App\Services\Orders\OrderQueryService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class OrderController extends Controller
{
    public function __construct(
        private readonly OrderQueryService $queries,
        private readonly OrderEditService $edits,
        private readonly OrderPlacementService $placement,
    ) {}

    public function index(IndexOrderRequest $request): JsonResponse
    {
        $page = $this->queries->list($request->safe()->except('per_page'), (int) $request->input('per_page', 15));

        return ApiResponse::paginated($page, OrderListResource::class);
    }

    public function metrics(): JsonResponse
    {
        return ApiResponse::sendResponse(200, null, $this->queries->metrics());
    }

    public function newCount(): JsonResponse
    {
        return ApiResponse::sendResponse(200, null, ['count' => $this->queries->newCount()]);
    }

    public function show(int $id): JsonResponse
    {
        return ApiResponse::sendResponse(200, null, (new OrderResource($this->queries->find($id)))->resolve());
    }

    public function store(StoreManualOrderRequest $request): JsonResponse
    {
        ['order' => $order, 'replayed' => $replayed] = $this->placement->placeManual($request->payload(), $this->actor($request), $request->idempotencyKey());

        return ApiResponse::sendResponse($replayed ? 200 : 201, __('orders.created'), (new OrderResource($order))->resolve());
    }

    public function update(UpdateOrderRequest $request, int $id): JsonResponse
    {
        $order = $this->edits->update($id, $request->validated());

        return ApiResponse::sendResponse(200, __('orders.updated'), (new OrderResource($order))->resolve());
    }

    private function actor(Request $request): Admin
    {
        /** @var Admin $admin */
        $admin = $request->user('admin');

        return $admin;
    }
}
