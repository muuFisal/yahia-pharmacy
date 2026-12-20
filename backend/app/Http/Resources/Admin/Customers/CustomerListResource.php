<?php

namespace App\Http\Resources\Admin\Customers;

use App\Models\Customer;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Carbon;

/** @mixin Customer */
class CustomerListResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'phone' => $this->phone,
            // Aggregates come from withCount/withSum/withMax in CustomerRepository; totals count delivered orders only.
            'orders_count' => (int) $this->orders_count,
            'delivered_count' => (int) $this->delivered_count,
            'delivered_total' => bcadd((string) ($this->delivered_total ?? '0'), '0', 2),
            'last_order_at' => $this->last_order_at === null ? null : Carbon::parse($this->last_order_at, 'UTC')->toIso8601String(),
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
