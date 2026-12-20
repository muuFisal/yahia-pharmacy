<?php

namespace App\Models;

use App\Enums\DiscountType;
use App\Enums\OrderSource;
use App\Enums\OrderStatus;
use App\Traits\Auditable;
use Database\Factories\OrderFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** Financial record: no soft deletes and no delete endpoint. Cancelling replaces deletion. */
class Order extends Model
{
    /** @use HasFactory<OrderFactory> */
    use Auditable, HasFactory;

    protected $fillable = [
        'number', 'customer_id', 'source', 'created_by_admin_id',
        'customer_name', 'customer_phone', 'address', 'notes',
        'status', 'subtotal', 'discount_type', 'discount_value', 'discount_amount', 'delivery_fee', 'total',
        'admin_notes',
        'confirmed_at', 'confirmed_by', 'delivered_at', 'delivered_by', 'cancelled_at', 'cancelled_by', 'cancel_reason',
    ];

    protected function casts(): array
    {
        return [
            'status' => OrderStatus::class,
            'source' => OrderSource::class,
            'discount_type' => DiscountType::class,
            'subtotal' => 'decimal:2',
            'discount_value' => 'decimal:2',
            'discount_amount' => 'decimal:2',
            'delivery_fee' => 'decimal:2',
            'total' => 'decimal:2',
            'confirmed_at' => 'datetime',
            'delivered_at' => 'datetime',
            'cancelled_at' => 'datetime',
        ];
    }

    /** @return BelongsTo<Customer, $this> */
    public function customer(): BelongsTo
    {
        return $this->belongsTo(Customer::class)->withTrashed();
    }

    /** @return HasMany<OrderItem, $this> */
    public function items(): HasMany
    {
        return $this->hasMany(OrderItem::class);
    }

    /** @return BelongsTo<Admin, $this> */
    public function confirmedBy(): BelongsTo
    {
        return $this->belongsTo(Admin::class, 'confirmed_by')->withTrashed();
    }

    /** @return BelongsTo<Admin, $this> */
    public function deliveredBy(): BelongsTo
    {
        return $this->belongsTo(Admin::class, 'delivered_by')->withTrashed();
    }

    /** @return BelongsTo<Admin, $this> */
    public function cancelledBy(): BelongsTo
    {
        return $this->belongsTo(Admin::class, 'cancelled_by')->withTrashed();
    }

    /** @return BelongsTo<Admin, $this> */
    public function createdBy(): BelongsTo
    {
        return $this->belongsTo(Admin::class, 'created_by_admin_id')->withTrashed();
    }
}
