<?php

namespace Database\Factories;

use App\Enums\DosageForm;
use App\Enums\TargetGroup;
use App\Models\Category;
use App\Models\Product;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Product> */
class ProductFactory extends Factory
{
    protected $model = Product::class;

    public function definition(): array
    {
        static $counter = 0;
        $counter++;

        return [
            'sku' => sprintf('T-%06d', $counter),
            'slug' => 'product-'.$counter,
            'category_id' => Category::factory(),
            'name' => ['ar' => 'منتج '.fake()->word(), 'en' => 'Product '.fake()->word()],
            'description' => ['ar' => 'وصف المنتج', 'en' => 'Product description'],
            'active_ingredient' => null,
            'brand' => ['ar' => 'ماركة', 'en' => 'Brand'],
            'price' => '100.00',
            'compare_at_price' => null,
            'dosage_form' => DosageForm::Supplements,
            'target_group' => TargetGroup::Everyone,
            'requires_prescription' => false,
            'in_stock' => true,
            'is_best_seller' => false,
            'is_new' => false,
            'is_active' => true,
            'image' => null,
        ];
    }

    public function inactive(): static
    {
        return $this->state(['is_active' => false]);
    }
}
