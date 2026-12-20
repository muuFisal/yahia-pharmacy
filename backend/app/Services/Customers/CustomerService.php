<?php

namespace App\Services\Customers;

use App\Models\Customer;
use App\Repositories\Customers\CustomerRepository;
use App\Repositories\Orders\OrderRepository;
use Illuminate\Pagination\LengthAwarePaginator;

/** Read side of the admin customers API (customers are created by orders, never by hand). */
class CustomerService
{
    public function __construct(
        private readonly CustomerRepository $customers,
        private readonly OrderRepository $orders,
    ) {}

    /** @param  array{search?: ?string, sort?: ?string, direction?: ?string}  $filters */
    public function list(array $filters, int $perPage): LengthAwarePaginator
    {
        return $this->customers->paginate($filters, min(max($perPage, 1), 100));
    }

    /** @return array{customer: Customer, orders: LengthAwarePaginator} */
    public function details(int $id, int $perPage): array
    {
        $customer = $this->customers->findWithAggregates($id);

        return [
            'customer' => $customer,
            'orders' => $this->orders->paginate(['customer_id' => $customer->id], min(max($perPage, 1), 100)),
        ];
    }
}
