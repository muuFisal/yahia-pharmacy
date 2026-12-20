<?php

namespace App\Http\Resources\Admin\Orders;

use App\Models\Order;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Order */
class OrderListResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'number' => $this->number,
            'status' => ['value' => $this->status->value, 'label' => $this->status->label()],
            'source' => $this->source->value,
            'customer_name' => $this->customer_name,
            'customer_phone' => $this->customer_phone,
            // Needs ->withCount('items'): the list never loads the lines.
            'items_count' => (int) $this->items_count,
            'total' => (string) $this->total,
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
