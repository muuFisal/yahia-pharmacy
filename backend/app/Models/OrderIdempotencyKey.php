<?php

namespace App\Models;

use Database\Factories\OrderIdempotencyKeyFactory;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\MassPrunable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Maps a client `Idempotency-Key` (plus a fingerprint of the request body) to the order it created. */
class OrderIdempotencyKey extends Model
{
    /** @use HasFactory<OrderIdempotencyKeyFactory> */
    use HasFactory, MassPrunable;

    public const UPDATED_AT = null;

    protected $fillable = ['key', 'fingerprint', 'order_id', 'created_at'];

    protected function casts(): array
    {
        return ['created_at' => 'datetime'];
    }

    public function prunable(): Builder
    {
        return static::query()->where('created_at', '<', now()->subHours(48));
    }

    /** @return BelongsTo<Order, $this> */
    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class);
    }
}
