<?php

namespace App\Http\Resources\Admin\Orders;

use App\Enums\OrderStatus;
use App\Models\Admin;
use App\Models\Order;
use App\Support\EgyptianPhone;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Order */
class OrderResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'number' => $this->number,
            'status' => ['value' => $this->status->value, 'label' => $this->status->label()],
            'source' => $this->source->value,
            'created_by' => $this->actor($this->createdBy),
            'customer' => ['id' => $this->customer_id, 'name' => $this->customer_name, 'phone' => $this->customer_phone],
            'whatsapp_url' => 'https://wa.me/'.EgyptianPhone::toWhatsAppDigits($this->customer_phone),
            'address' => $this->address,
            'notes' => $this->notes,
            'admin_notes' => $this->admin_notes,
            'items' => OrderItemResource::collection($this->items)->resolve(),
            // Money is always a string, never a float.
            'subtotal' => (string) $this->subtotal,
            'discount_type' => $this->discount_type?->value,
            'discount_value' => $this->discount_value === null ? null : (string) $this->discount_value,
            'discount_amount' => (string) $this->discount_amount,
            'delivery_fee' => (string) $this->delivery_fee,
            'total' => (string) $this->total,
            'cancel_reason' => $this->cancel_reason,
            'timeline' => [
                'created_at' => $this->created_at?->toIso8601String(),
                'confirmed_at' => $this->confirmed_at?->toIso8601String(),
                'confirmed_by' => $this->actor($this->confirmedBy),
                'delivered_at' => $this->delivered_at?->toIso8601String(),
                'delivered_by' => $this->actor($this->deliveredBy),
                'cancelled_at' => $this->cancelled_at?->toIso8601String(),
                'cancelled_by' => $this->actor($this->cancelledBy),
            ],
            // What the status machine allows; filtering by the viewer's permissions is the frontend's job.
            'allowed_transitions' => array_values(array_map(
                fn (OrderStatus $target): string => $target->value,
                array_filter(OrderStatus::cases(), fn (OrderStatus $target): bool => $this->status->canTransitionTo($target)),
            )),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }

    /** @return array{id: int, name: string}|null */
    private function actor(?Admin $admin): ?array
    {
        return $admin === null ? null : ['id' => $admin->id, 'name' => $admin->name];
    }
}
