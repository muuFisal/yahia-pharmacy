<?php

namespace Database\Factories;

use App\Models\Customer;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Customer> */
class CustomerFactory extends Factory
{
    protected $model = Customer::class;

    public function definition(): array
    {
        return [
            'phone' => '+2010'.fake()->unique()->numerify('########'),
            'name' => fake()->name(),
            'last_address' => fake()->streetAddress(),
        ];
    }
}
