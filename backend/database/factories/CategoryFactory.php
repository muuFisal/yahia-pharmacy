<?php

namespace Database\Factories;

use App\Models\Category;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Category> */
class CategoryFactory extends Factory
{
    protected $model = Category::class;

    public function definition(): array
    {
        $slug = 'cat-'.fake()->unique()->bothify('????-####');

        return [
            'slug' => strtolower($slug),
            'name' => ['ar' => 'تصنيف '.fake()->word(), 'en' => 'Category '.fake()->word()],
            'description' => ['ar' => 'وصف', 'en' => 'Description'],
            'image' => null,
            'sort_order' => 0,
            'is_active' => true,
        ];
    }

    public function inactive(): static
    {
        return $this->state(['is_active' => false]);
    }
}
