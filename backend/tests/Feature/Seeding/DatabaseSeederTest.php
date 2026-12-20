<?php

namespace Tests\Feature\Seeding;

use App\Models\Category;
use App\Models\Product;
use Database\Seeders\DatabaseSeeder;
use Tests\TestCase;

class DatabaseSeederTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        config(['seeding.admin.email' => 'root@yahia.test', 'seeding.admin.password' => 'Real-Secret-1', 'seeding.admin.name' => 'Root']);
    }

    public function test_demo_catalog_is_seeded_outside_production(): void
    {
        $this->seed(DatabaseSeeder::class);

        $this->assertGreaterThan(0, Category::withTrashed()->count());
        $this->assertGreaterThan(0, Product::withTrashed()->count());
    }

    public function test_demo_catalog_is_never_seeded_in_production(): void
    {
        $this->app['env'] = 'production';

        (new DatabaseSeeder)->setContainer($this->app)->run();

        $this->assertSame(0, Category::withTrashed()->count());
        $this->assertSame(0, Product::withTrashed()->count());
        $this->assertDatabaseHas('number_sequences', ['key' => 'product_sku']);
    }
}
