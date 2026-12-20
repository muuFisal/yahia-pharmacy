<?php

namespace App\Http\Controllers\Api\Admin\Customers;

use App\Helpers\ApiResponse;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\Customers\IndexCustomerRequest;
use App\Http\Requests\Admin\Customers\ShowCustomerRequest;
use App\Http\Resources\Admin\Customers\CustomerListResource;
use App\Http\Resources\Admin\Customers\CustomerResource;
use App\Http\Resources\Admin\Orders\OrderListResource;
use App\Services\Customers\CustomerService;
use Illuminate\Http\JsonResponse;

class CustomerController extends Controller
{
    public function __construct(private readonly CustomerService $customers) {}

    public function index(IndexCustomerRequest $request): JsonResponse
    {
        $page = $this->customers->list($request->safe()->only(['search', 'sort', 'direction']), (int) $request->input('per_page', 15));

        return ApiResponse::paginated($page, CustomerListResource::class);
    }

    public function show(ShowCustomerRequest $request, int $id): JsonResponse
    {
        ['customer' => $customer, 'orders' => $orders] = $this->customers->details($id, (int) $request->input('per_page', 15));

        return ApiResponse::sendResponse(200, null, [
            ...(new CustomerResource($customer))->resolve(),
            'orders' => OrderListResource::collection($orders->getCollection())->resolve(),
        ], [
            'total' => $orders->total(),
            'per_page' => $orders->perPage(),
            'current_page' => $orders->currentPage(),
            'last_page' => $orders->lastPage(),
        ]);
    }
}
