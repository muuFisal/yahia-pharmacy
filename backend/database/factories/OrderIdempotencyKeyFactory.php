<?php

namespace Database\Factories;

use App\Models\Order;
use App\Models\OrderIdempotencyKey;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<OrderIdempotencyKey> */
class OrderIdempotencyKeyFactory extends Factory
{
    protected $model = OrderIdempotencyKey::class;

    public function definition(): array
    {
        return [
            'key' => fake()->unique()->uuid(),
            'fingerprint' => hash('sha256', fake()->unique()->uuid()),
            'order_id' => Order::factory(),
            'created_at' => now(),
        ];
    }
}
