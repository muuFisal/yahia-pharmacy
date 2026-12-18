<?php

namespace Database\Factories;

use App\Models\Admin;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Admin> */
class AdminFactory extends Factory
{
    protected $model = Admin::class;

    public function definition(): array
    {
        return [
            'name' => fake()->name(),
            'email' => fake()->unique()->safeEmail(),
            'phone' => fake()->numerify('+2010########'),
            'password' => 'password-123',
            'is_active' => true,
            'locale' => 'ar',
            'password_set_at' => now(),
        ];
    }

    public function inactive(): static
    {
        return $this->state(['is_active' => false]);
    }

    public function invited(): static
    {
        return $this->state(['password' => null, 'password_set_at' => null, 'invited_at' => now()]);
    }
}
