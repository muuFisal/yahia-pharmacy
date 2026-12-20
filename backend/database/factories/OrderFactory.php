<?php

namespace Database\Factories;

use App\Enums\OrderSource;
use App\Enums\OrderStatus;
use App\Models\Customer;
use App\Models\Order;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Order> */
class OrderFactory extends Factory
{
    protected $model = Order::class;

    public function definition(): array
    {
        static $counter = 0;
        $counter++;

        $customer = Customer::factory();

        return [
            'number' => sprintf('YP-T%05d', $counter),
            'customer_id' => $customer,
            'source' => OrderSource::Website,
            'customer_name' => fake()->name(),
            'customer_phone' => '+2010'.fake()->numerify('########'),
            'address' => fake()->streetAddress(),
            'notes' => null,
            'status' => OrderStatus::New,
            'subtotal' => '100.00',
            'discount_type' => null,
            'discount_value' => null,
            'discount_amount' => '0.00',
            'delivery_fee' => '0.00',
            'total' => '100.00',
        ];
    }

    public function status(OrderStatus $status): static
    {
        return $this->state(['status' => $status]);
    }
}
