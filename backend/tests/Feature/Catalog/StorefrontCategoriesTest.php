<?php

namespace Tests\Feature\Catalog;

use App\Models\Category;
use App\Models\Product;
use Illuminate\Support\Facades\DB;
use Tests\Concerns\ActsAsStaff;
use Tests\TestCase;

class StorefrontCategoriesTest extends TestCase
{
    use ActsAsStaff;

    private const BASE = '/api/v1/storefront/categories';

    public function test_lists_only_active_categories_in_order_with_display_strings(): void
    {
        Category::factory()->create(['slug' => 'second', 'sort_order' => 2, 'name' => ['ar' => 'ثاني', 'en' => 'Second'], 'image' => 'https://images.unsplash.com/x']);
        Category::factory()->create(['slug' => 'first', 'sort_order' => 1, 'name' => ['ar' => 'أول', 'en' => 'First'], 'description' => ['ar' => 'وصف عربي']]);
        Category::factory()->inactive()->create(['slug' => 'hidden']);
        Category::factory()->create(['slug' => 'gone'])->delete();

        $en = $this->withHeaders(['Accept-Language' => 'en'])->getJson(self::BASE)->assertOk();
        $this->assertSame(['first', 'second'], collect($en->json('data'))->pluck('slug')->all());
        $this->assertSame(['id', 'slug', 'name_display', 'description_display', 'image_url', 'products_count', 'path'], array_keys($en->json('data.0')));
        $en->assertJsonPath('data.0.name_display', 'First')
            ->assertJsonPath('data.0.description_display', 'وصف عربي')
            ->assertJsonPath('data.0.path', '/categories/first')
            ->assertJsonPath('data.1.image_url', 'https://images.unsplash.com/x');

        $this->withHeaders(['Accept-Language' => 'ar'])->getJson(self::BASE)->assertJsonPath('data.0.name_display', 'أول');
    }

    public function test_products_count_counts_only_visible_products(): void
    {
        $category = Category::factory()->create(['slug' => 'meds']);
        Product::factory()->for($category)->count(2)->create();
        Product::factory()->for($category)->inactive()->create();
        Product::factory()->for($category)->create()->delete();

        $inactiveCategory = Category::factory()->inactive()->create();
        Product::factory()->for($inactiveCategory)->create();

        $this->getJson(self::BASE)->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.products_count', 2);
        $this->getJson(self::BASE.'/meds')->assertOk()->assertJsonPath('data.products_count', 2);
    }

    public function test_show_by_slug_and_hidden_slugs_are_404(): void
    {
        Category::factory()->create(['slug' => 'visible']);
        Category::factory()->inactive()->create(['slug' => 'inactive']);
        Category::factory()->create(['slug' => 'trashed'])->delete();

        $this->getJson(self::BASE.'/visible')->assertOk()->assertJsonPath('data.slug', 'visible');
        $this->getJson(self::BASE.'/inactive')->assertNotFound();
        $this->getJson(self::BASE.'/trashed')->assertNotFound();
        $this->getJson(self::BASE.'/unknown')->assertNotFound();
        $this->getJson(self::BASE.'/Bad_Slug')->assertNotFound();
    }

    public function test_list_uses_a_fixed_single_query(): void
    {
        foreach (range(1, 3) as $i) {
            Product::factory()->for(Category::factory())->create();
        }
        $this->getJson(self::BASE)->assertOk(); // warm the locale cache
        [, $few] = $this->countQueries(fn () => $this->getJson(self::BASE)->assertOk());

        foreach (range(1, 20) as $i) {
            Product::factory()->for(Category::factory())->create();
        }
        [$response, $many] = $this->countQueries(fn () => $this->getJson(self::BASE)->assertOk());

        $this->assertCount(23, $response->json('data'));
        $this->assertSame($few, $many);

        // Exactly one query touches categories (counts included), whatever the locale/bootstrap queries are.
        DB::flushQueryLog();
        DB::enableQueryLog();
        $this->getJson(self::BASE)->assertOk();
        $categoryQueries = collect(DB::getQueryLog())->filter(fn (array $q): bool => str_contains($q['query'], 'from `categories`'));
        DB::disableQueryLog();
        $this->assertCount(1, $categoryQueries);
    }
}
