<?php

namespace Tests\Feature\System;

use App\Models\Category;
use App\Models\Product;
use Database\Seeders\SettingSeeder;
use Illuminate\Support\Facades\Storage;
use Tests\Concerns\ActsAsStaff;
use Tests\TestCase;

class StorefrontHttpCacheTest extends TestCase
{
    use ActsAsStaff;

    private const SETTINGS = '/api/v1/storefront/settings';

    /** Public catalog/content reads that may be cached by browsers and shared caches for 60 s. */
    private const CACHED_READS = [
        '/api/v1/storefront/faqs',
        '/api/v1/storefront/categories',
        '/api/v1/storefront/products',
        '/api/v1/storefront/catalog/facets',
        '/api/v1/storefront/pages',
    ];

    protected function setUp(): void
    {
        parent::setUp();
        $this->seedRoles();
        Storage::fake('public');
        $this->seed(SettingSeeder::class);
    }

    public function test_settings_carry_an_etag_and_always_revalidate(): void
    {
        $response = $this->withHeaders(['Accept-Language' => 'en'])->getJson(self::SETTINGS)->assertOk();

        $this->assertNotEmpty($response->headers->get('ETag'));
        $cacheControl = (string) $response->headers->get('Cache-Control');
        $this->assertStringContainsString('public', $cacheControl);
        $this->assertStringContainsString('no-cache', $cacheControl);
        $this->assertStringNotContainsString('max-age=60', $cacheControl);
        $vary = implode(',', $response->headers->all('Vary'));
        $this->assertStringContainsString('Accept-Language', $vary);
        $this->assertStringContainsString('X-Locale', $vary);
    }

    public function test_settings_answer_304_while_unchanged_and_200_after_an_update(): void
    {
        $etag = (string) $this->withHeaders(['Accept-Language' => 'en'])->getJson(self::SETTINGS)->headers->get('ETag');

        $notModified = $this->withHeaders(['Accept-Language' => 'en', 'If-None-Match' => $etag])->getJson(self::SETTINGS);
        $notModified->assertStatus(304);
        $this->assertSame('', $notModified->getContent());
        $this->assertSame($etag, $notModified->headers->get('ETag'));

        $this->as($this->superAdmin())
            ->postJson('/api/v1/admin/settings/identity', ['brand_name' => ['ar' => 'يحيى فارما', 'en' => 'Yahia Pharma']])
            ->assertOk();

        $fresh = $this->flushHeaders()->withHeaders(['Accept-Language' => 'en', 'If-None-Match' => $etag])->getJson(self::SETTINGS);
        $fresh->assertOk()->assertJsonPath('data.identity.brand_name_display', 'Yahia Pharma');
        $this->assertNotSame($etag, $fresh->headers->get('ETag'));
    }

    public function test_each_locale_gets_its_own_etag(): void
    {
        $en = $this->withHeaders(['Accept-Language' => 'en'])->getJson(self::SETTINGS)->headers->get('ETag');
        $ar = $this->withHeaders(['Accept-Language' => 'ar'])->getJson(self::SETTINGS)->headers->get('ETag');

        $this->assertNotSame($en, $ar);
        $this->withHeaders(['Accept-Language' => 'ar', 'If-None-Match' => $en])->getJson(self::SETTINGS)->assertOk();
    }

    public function test_catalog_and_content_reads_are_publicly_cacheable_for_a_minute_with_etag(): void
    {
        Category::factory()->create();

        foreach (self::CACHED_READS as $url) {
            $response = $this->getJson($url)->assertOk();
            $etag = (string) $response->headers->get('ETag');

            $this->assertNotSame('', $etag, $url);
            $cacheControl = (string) $response->headers->get('Cache-Control');
            $this->assertStringContainsString('public', $cacheControl, $url);
            $this->assertStringContainsString('max-age=60', $cacheControl, $url);
            $this->assertStringContainsString('Accept-Language', implode(',', $response->headers->all('Vary')), $url);

            $this->withHeaders(['If-None-Match' => $etag])->getJson($url)->assertStatus(304);
            $this->flushHeaders();
        }
    }

    public function test_a_changed_resource_answers_200_to_a_stale_etag(): void
    {
        $category = Category::factory()->create(['name' => ['ar' => 'قديم', 'en' => 'Old']]);
        $etag = (string) $this->getJson('/api/v1/storefront/categories')->headers->get('ETag');

        $category->update(['name' => ['ar' => 'جديد', 'en' => 'New']]);

        $this->withHeaders(['If-None-Match' => $etag, 'Accept-Language' => 'en'])
            ->getJson('/api/v1/storefront/categories')
            ->assertOk()
            ->assertJsonPath('data.0.name_display', 'New');
    }

    public function test_error_responses_are_not_cached(): void
    {
        $response = $this->getJson('/api/v1/storefront/pages/missing-page')->assertNotFound();

        $this->assertNull($response->headers->get('ETag'));
        $this->assertStringNotContainsString('public', (string) $response->headers->get('Cache-Control'));
    }

    public function test_a_realistic_browsing_session_with_a_50_line_cart_is_never_throttled(): void
    {
        $category = Category::factory()->create(['slug' => 'care']);
        $slugs = [];
        for ($i = 1; $i <= 50; $i++) {
            $slugs[] = Product::factory()->for($category)->create(['slug' => "cart-item-{$i}"])->slug;
        }
        $pageView = ['/api/v1/storefront/settings', '/api/v1/storefront/categories', '/api/v1/storefront/products?per_page=12',
            '/api/v1/storefront/catalog/facets', '/api/v1/storefront/pages', '/api/v1/storefront/faqs',
            '/api/v1/storefront/categories/care', '/api/v1/storefront/products?category=care'];

        // One minute of a busy visitor (or a few visitors behind one CGNAT address): 25 page views of 8 reads,
        // plus opening a 50-line cart four times (each open re-reads every line's product).
        for ($view = 0; $view < 25; $view++) {
            foreach ($pageView as $url) {
                $this->getJson($url)->assertOk();
            }
        }
        for ($open = 0; $open < 4; $open++) {
            foreach ($slugs as $slug) {
                $this->getJson("/api/v1/storefront/products/{$slug}")->assertOk();
            }
        }
    }

    public function test_storefront_reads_are_throttled_per_ip_in_two_buckets(): void
    {
        for ($i = 0; $i < 300; $i++) {
            $this->getJson('/api/v1/storefront/faqs')->assertOk();
        }
        $this->getJson('/api/v1/storefront/faqs')->assertStatus(429)->assertJsonPath('code', 'TOO_MANY_REQUESTS');
        $this->getJson(self::SETTINGS)->assertStatus(429);

        // Product detail reads (cart refresh fans out per line) have their own, larger bucket.
        $product = Product::factory()->create(['slug' => 'own-bucket']);
        $this->getJson('/api/v1/storefront/products/own-bucket')->assertOk();
        $this->assertSame($product->slug, 'own-bucket');
    }

    public function test_every_public_storefront_get_route_is_throttled_and_cached(): void
    {
        $routes = collect(app('router')->getRoutes()->getRoutes())
            ->filter(fn ($route) => str_starts_with($route->uri(), 'api/v1/storefront/') && in_array('GET', $route->methods(), true));

        $this->assertNotEmpty($routes);
        foreach ($routes as $route) {
            $middleware = $route->gatherMiddleware();
            $this->assertNotEmpty(array_intersect(['throttle:storefront-read', 'throttle:storefront-product'], $middleware), $route->uri());
            $this->assertNotEmpty(array_filter($middleware, fn ($m) => is_string($m) && str_starts_with($m, 'storefront.cache')), $route->uri());
        }
    }
}
