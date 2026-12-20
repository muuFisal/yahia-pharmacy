<?php

namespace App\Repositories\Orders;

use App\Models\OrderIdempotencyKey;

class OrderIdempotencyRepository
{
    public function findByKey(string $key): ?OrderIdempotencyKey
    {
        return OrderIdempotencyKey::query()->where('key', $key)->first();
    }

    /** The unique index on `key` is the concurrency guard: a lost race raises a UniqueConstraintViolationException. */
    public function create(string $key, string $fingerprint, int $orderId): OrderIdempotencyKey
    {
        return OrderIdempotencyKey::query()->create(['key' => $key, 'fingerprint' => $fingerprint, 'order_id' => $orderId, 'created_at' => now()]);
    }
}
