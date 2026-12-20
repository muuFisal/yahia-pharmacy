<?php

namespace App\Http\Resources\Admin\Orders;

use App\Models\OrderItem;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin OrderItem */
class OrderItemResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'product_id' => $this->product_id,
            'name_display' => $this->nameDisplay(),
            'unit_price' => (string) $this->unit_price,
            'quantity' => $this->quantity,
            'line_total' => (string) $this->line_total,
            'requires_prescription' => $this->requires_prescription,
            // Information for the admin only: the product would be accepted on a new order today.
            'product_available' => $this->productIsAvailable(),
        ];
    }

    /** Not trashed, active, in stock, and in an active, non-trashed category (the storefront-visibility rule plus stock). */
    private function productIsAvailable(): bool
    {
        $product = $this->product;

        return $product !== null
            && ! $product->trashed()
            && $product->is_active
            && $product->in_stock
            && $product->category !== null
            && $product->category->is_active;
    }
}
