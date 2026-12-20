<?php

namespace Tests\Feature\Seo;

use App\Enums\SettingGroup;
use App\Models\Admin;
use App\Models\Category;
use App\Models\Page;
use App\Models\Product;
use App\Services\Catalog\ProductService;
use App\Services\Content\PageService;
use App\Services\Seo\SitemapService;
use App\Services\Settings\SettingService;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class SitemapTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        config(['app.url' => 'http://yahia-pharmacy.test']);
    }

    private function page(string $slug, bool $published = true): Page
    {
        return Page::create([
            'slug' => $slug,
            'title' => ['ar' => 'ع'],
            'content' => ['ar' => '<p>م</p>'],
            'is_published' => $published,
        ]);
    }

    public function test_lists_static_routes_and_published_pages_only(): void
    {
        $this->page('terms');
        $this->page('hidden', false);
        $this->page('privacy-policy');

        $xml = $this->get('/sitemap.xml')->assertOk()->assertHeader('Content-Type', 'application/xml; charset=UTF-8')->getContent();

        foreach (['/', '/products', '/contact', '/faq', '/pages/terms', '/privacy'] as $path) {
            $this->assertStringContainsString('<loc>http://yahia-pharmacy.test'.$path.'</loc>', $xml);
        }
        $this->assertStringNotContainsString('hidden', $xml);
        $this->assertStringNotContainsString('privacy-policy', $xml);
        $this->assertMatchesRegularExpression('#/privacy</loc><lastmod>\d{4}-\d{2}-\d{2}T#', $xml);
        $this->assertNotNull(simplexml_load_string($xml));
    }

    public function test_lists_visible_categories_and_products_only(): void
    {
        $category = Category::factory()->create(['slug' => 'vitamins']);
        $inactiveCategory = Category::factory()->inactive()->create(['slug' => 'off-cat']);
        $trashedCategory = Category::factory()->create(['slug' => 'trashed-cat']);
        Product::factory()->for($category)->create(['slug' => 'visible-p']);
        Product::factory()->for($category)->inactive()->create(['slug' => 'inactive-p']);
        Product::factory()->for($category)->create(['slug' => 'trashed-p'])->delete();
        Product::factory()->for($inactiveCategory)->create(['slug' => 'in-off-cat']);
        Product::factory()->for($trashedCategory)->create(['slug' => 'in-trashed-cat']);
        $trashedCategory->delete();

        $xml = $this->get('/sitemap.xml')->assertOk()->getContent();

        $this->assertStringContainsString('<loc>http://yahia-pharmacy.test/categories/vitamins</loc>', $xml);
        $this->assertStringContainsString('<loc>http://yahia-pharmacy.test/products/visible-p</loc>', $xml);
        $this->assertMatchesRegularExpression('#/products/visible-p</loc><lastmod>\d{4}-\d{2}-\d{2}T#', $xml);

        foreach (['off-cat', 'trashed-cat', 'inactive-p', 'trashed-p', 'in-off-cat', 'in-trashed-cat'] as $hidden) {
            $this->assertStringNotContainsString($hidden, $xml);
        }
        $this->assertNotNull(simplexml_load_string($xml));
    }

    public function test_cache_is_cleared_after_a_product_update(): void
    {
        $admin = Admin::factory()->create();
        $product = Product::factory()->create(['slug' => 'first-slug']);
        $this->get('/sitemap.xml')->assertSee('/products/first-slug', false);

        app(ProductService::class)->update($product->id, ['is_active' => false], $admin);

        $this->get('/sitemap.xml')->assertDontSee('/products/first-slug', false);
    }

    public function test_sitemap_streams_products_in_chunks(): void
    {
        Product::factory()->count(3)->create();

        DB::flushQueryLog();
        DB::enableQueryLog();
        $this->get('/sitemap.xml')->assertOk();
        $queries = array_column(DB::getQueryLog(), 'query');
        DB::disableQueryLog();

        $this->assertNotEmpty(array_filter($queries, fn (string $q): bool => str_contains($q, 'limit 500')));
    }

    public function test_more_products_than_one_chunk_are_all_listed_across_keyset_chunks(): void
    {
        $template = Product::factory()->create(['slug' => 'p-0'])->getAttributes();
        unset($template['id']);
        $rows = [];
        for ($i = 1; $i <= 500; $i++) {
            $rows[] = ['slug' => "p-{$i}", 'sku' => sprintf('SITEMAP-%06d', $i)] + $template;
        }
        DB::table('products')->insert($rows);

        DB::flushQueryLog();
        DB::enableQueryLog();
        $xml = $this->get('/sitemap.xml')->assertOk()->getContent();
        $productChunks = array_filter(array_column(DB::getQueryLog(), 'query'), fn (string $q): bool => str_contains($q, 'from `products`') && str_contains($q, 'limit 500'));
        DB::disableQueryLog();

        $this->assertGreaterThanOrEqual(2, count($productChunks), 'two keyset chunks for 501 products');
        $this->assertStringContainsString('/products/p-0<', $xml);
        $this->assertStringContainsString('/products/p-500<', $xml);
        $this->assertSame(501, substr_count($xml, '/products/p-'));
    }

    public function test_cache_is_cleared_after_a_page_update(): void
    {
        $page = $this->page('terms');
        $this->get('/sitemap.xml')->assertSee('/pages/terms', false);

        $page->update(['is_published' => false]);
        // Direct model writes bypass the service: the cached copy is still served.
        $this->get('/sitemap.xml')->assertSee('/pages/terms', false);

        SitemapService::clearCache();
        $this->get('/sitemap.xml')->assertDontSee('/pages/terms', false);
    }

    public function test_urls_come_from_app_url_not_the_host_header(): void
    {
        $this->withHeaders(['Host' => 'evil.test'])->get('/sitemap.xml')
            ->assertDontSee('evil.test', false)
            ->assertSee('http://yahia-pharmacy.test/faq', false);
    }

    public function test_unpublished_system_page_is_absent_from_the_sitemap(): void
    {
        $this->page('about', false);

        $this->get('/sitemap.xml')->assertDontSee('/about</loc>', false);
    }

    public function test_page_service_writes_refresh_the_next_sitemap(): void
    {
        $service = app(PageService::class);
        $admin = Admin::factory()->create();
        $page = $this->page('terms');

        $this->get('/sitemap.xml')->assertSee('/pages/terms', false);

        $service->update($page->id, ['is_published' => false], $admin);
        $this->get('/sitemap.xml')->assertDontSee('/pages/terms', false);

        $service->update($page->id, ['is_published' => true], $admin);
        $this->get('/sitemap.xml')->assertSee('/pages/terms', false);

        $service->delete($page->id);
        $this->get('/sitemap.xml')->assertDontSee('/pages/terms', false);

        $service->restore($page->id);
        $this->get('/sitemap.xml')->assertSee('/pages/terms', false);

        $created = $service->create(['slug' => 'fresh', 'title' => ['ar' => 'ج'], 'content' => ['ar' => '<p>م</p>'], 'is_published' => true], $admin);
        $this->get('/sitemap.xml')->assertSee('/pages/fresh', false);

        $service->delete($created->id);
        $service->forceDelete($created->id);
        $this->get('/sitemap.xml')->assertDontSee('/pages/fresh', false);
    }

    public function test_seo_settings_update_clears_the_sitemap_cache(): void
    {
        $this->get('/sitemap.xml')->assertOk();
        $key = SitemapService::cacheKey();
        $this->assertTrue(Cache::has($key));

        app(SettingService::class)->update(SettingGroup::Seo, ['default_title' => ['ar' => 'عنوان']], Admin::factory()->create());

        $this->assertFalse(Cache::has($key));
        $this->assertNotSame($key, SitemapService::cacheKey());
    }

    public function test_a_clear_bumps_the_version_so_a_racing_rebuild_cannot_stick(): void
    {
        $stale = SitemapService::cacheKey();

        SitemapService::clearCache();
        // A rebuild that started before the clear can only write under the old key, which is never read again.
        Cache::put($stale, 'STALE', 3600);

        $this->assertNotSame($stale, SitemapService::cacheKey());
        $this->get('/sitemap.xml')->assertOk()->assertDontSee('STALE');
    }

    public function test_non_ascii_slug_is_percent_encoded_in_loc(): void
    {
        $this->page('اختبار');

        $this->get('/sitemap.xml')->assertSee('<loc>http://yahia-pharmacy.test/pages/%D8%A7%D8%AE%D8%AA%D8%A8%D8%A7%D8%B1</loc>', false);
    }

    public function test_cold_sitemap_query_budget(): void
    {
        foreach (range(1, 8) as $i) {
            $this->page("p{$i}");
        }
        SitemapService::clearCache();

        DB::flushQueryLog();
        DB::enableQueryLog();
        $this->get('/sitemap.xml')->assertOk();
        $count = count(DB::getQueryLog());
        DB::disableQueryLog();

        $this->assertLessThanOrEqual(5, $count, "cold sitemap used {$count} queries");
    }
}
