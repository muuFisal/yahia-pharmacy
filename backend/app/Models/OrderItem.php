<?php

namespace App\Models;

use Database\Factories\OrderItemFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** One order line. `product_name` is a translation-map snapshot so the line survives product edits and deletion. */
class OrderItem extends Model
{
    /** @use HasFactory<OrderItemFactory> */
    use HasFactory;

    protected $fillable = ['order_id', 'product_id', 'product_name', 'unit_price', 'quantity', 'line_total', 'requires_prescription'];

    protected function casts(): array
    {
        return [
            'product_name' => 'array',
            'unit_price' => 'decimal:2',
            'quantity' => 'integer',
            'line_total' => 'decimal:2',
            'requires_prescription' => 'boolean',
        ];
    }

    /** The snapshot name in the request locale, then the default locale, then any non-empty translation. */
    public function nameDisplay(): string
    {
        $names = (array) $this->product_name;

        foreach ([app()->getLocale(), Language::getDefaultCode()] as $code) {
            if (is_string($names[$code] ?? null) && trim($names[$code]) !== '') {
                return $names[$code];
            }
        }

        return (string) (collect($names)->first(fn (mixed $v): bool => is_string($v) && trim($v) !== '') ?? '');
    }

    /** @return BelongsTo<Order, $this> */
    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class);
    }

    /** @return BelongsTo<Product, $this> */
    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class)->withTrashed();
    }
}
