<?php

namespace App\Http\Resources\Storefront\Orders;

use App\Models\Language;
use App\Models\Order;
use App\Models\OrderItem;
use App\Services\Settings\SettingService;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Order */
class PlacedOrderResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        $platform = app(SettingService::class)->platform();

        return [
            'number' => $this->number,
            'created_at' => $this->created_at?->toIso8601String(),
            'customer' => ['name' => $this->customer_name, 'phone' => $this->customer_phone, 'address' => $this->address],
            'notes' => $this->notes,
            'lines' => $this->items->map(fn (OrderItem $item): array => [
                'product_id' => $item->product_id,
                'name_display' => $this->localize($item->product_name),
                'unit_price' => (string) $item->unit_price,
                'quantity' => $item->quantity,
                'line_total' => (string) $item->line_total,
                'requires_prescription' => $item->requires_prescription,
            ])->all(),
            'subtotal' => (string) $this->subtotal,
            'delivery_fee' => (string) $this->delivery_fee,
            'total' => (string) $this->total,
            'currency_label_display' => (string) ($platform['currency_label_display'] ?? ''),
            'orders_whatsapp_phone' => $platform['orders_whatsapp_phone'] ?? null,
        ];
    }

    /** @param array<string, string> $names the stored translation map */
    private function localize(array $names): string
    {
        foreach ([app()->getLocale(), Language::getDefaultCode()] as $code) {
            if (is_string($names[$code] ?? null) && trim($names[$code]) !== '') {
                return $names[$code];
            }
        }

        return (string) (collect($names)->first(fn (mixed $v): bool => is_string($v) && trim($v) !== '') ?? '');
    }
}
