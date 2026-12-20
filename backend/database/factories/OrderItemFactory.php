<?php

namespace Database\Factories;

use App\Models\Order;
use App\Models\OrderItem;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<OrderItem> */
class OrderItemFactory extends Factory
{
    protected $model = OrderItem::class;

    public function definition(): array
    {
        return [
            'order_id' => Order::factory(),
            'product_id' => null,
            'product_name' => ['ar' => 'منتج', 'en' => 'Product'],
            'unit_price' => '50.00',
            'quantity' => 2,
            'line_total' => '100.00',
            'requires_prescription' => false,
        ];
    }
}
