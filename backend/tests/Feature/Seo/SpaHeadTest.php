<?php

namespace Tests\Feature\Seo;

use App\Models\Category;
use App\Models\Faq;
use App\Models\Language;
use App\Models\Page;
use App\Models\Product;
use App\Models\ProductImage;
use App\Models\Setting;
use App\Providers\AppServiceProvider;
use App\Services\Seo\SeoMetaResolver;
use App\Services\Settings\SettingService;
use Illuminate\Http\Middleware\TrustProxies;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class SpaHeadTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        config([
            'spa.index_path' => base_path('tests/Fixtures/spa/index.html'),
            'app.url' => 'http://yahia-pharmacy.test',
        ]);
    }

    protected function tearDown(): void
    {
        TrustProxies::flushState();
        Request::setTrustedProxies([], Request::HEADER_X_FORWARDED_FOR);

        parent::tearDown();
    }

    private function setting(string $group, string $key, mixed $value): void
    {
        Setting::query()->updateOrCreate(['group' => $group, 'key' => $key], ['value' => $value]);
        app(SettingService::class)->clearCache();
    }

    private function page(array $attrs = []): Page
    {
        return Page::create(array_replace([
            'slug' => 'p-'.uniqid(),
            'title' => ['ar' => 'عنوان الصفحة', 'en' => 'Title'],
            'content' => ['ar' => '<p>محتوى <b>الصفحة</b></p>', 'en' => '<p>content</p>'],
            'meta_title' => [],
            'is_published' => true,
        ], $attrs));
    }

    public function test_home_uses_the_seo_settings(): void
    {
        $this->setting('seo', 'title_template', ['ar' => '%s | صيدلية']);
        $this->setting('seo', 'default_title', ['ar' => 'الرئيسية الافتراضية']);
        $this->setting('seo', 'default_description', ['ar' => 'وصف افتراضي']);
        $this->setting('seo', 'pages', ['home' => ['title' => ['ar' => 'صيدلية يحيى'], 'description' => ['ar' => 'وصف الرئيسية']]]);
        $this->setting('seo', 'search_console_verification', 'abc_123');
        $this->setting('identity', 'brand_name', ['ar' => 'صيدلية يحيى']);

        $html = $this->withHeaders(['Accept-Language' => 'en'])->get('/')->assertOk()
            ->assertHeader('Cache-Control', 'no-cache, private')
            ->getContent();

        $this->assertStringContainsString('<title>صيدلية يحيى</title>', $html);
        $this->assertStringContainsString('<meta name="description" content="وصف الرئيسية" />', $html);
        $this->assertStringContainsString('<link rel="canonical" href="http://yahia-pharmacy.test/" />', $html);
        $this->assertStringContainsString('<meta property="og:site_name" content="صيدلية يحيى" />', $html);
        $this->assertStringContainsString('<meta property="og:locale" content="ar_EG" />', $html);
        $this->assertStringContainsString('<meta property="og:locale:alternate" content="en_US" />', $html);
        $this->assertStringContainsString('hreflang="x-default"', $html);
        $this->assertStringContainsString('<meta name="google-site-verification" content="abc_123" />', $html);
        $this->assertStringContainsString('<meta name="twitter:card" content="summary" />', $html);
        $this->assertStringNotContainsString('noindex', $html);
        $this->assertStringNotContainsString('fallback', $html);
        $this->assertStringContainsString('<link rel="stylesheet" href="/assets/app.css" />', $html);
    }

    public function test_head_inlines_the_identity_colors_for_the_first_paint(): void
    {
        $this->setting('identity', 'colors', [
            'light' => ['primary' => '#C8262E', 'primaryContainer' => '#A91F27', 'onSurface' => '#172033'],
            'dark' => ['primary' => '#F0525B'],
        ]);

        $html = $this->get('/')->assertOk()->getContent();

        $this->assertStringContainsString('<style id="brand-colors" nonce="', $html);
        $this->assertStringContainsString(':root:not(.dark){--color-primary:#C8262E;--primary-rgb:200, 38, 46;--color-primary-container:#A91F27;', $html);
        $this->assertStringContainsString('--color-on-surface:#172033', $html);
        $this->assertStringContainsString(':root.dark{--color-primary:#F0525B;--primary-rgb:240, 82, 91', $html);
    }

    public function test_head_derives_the_on_primary_colours_per_theme_by_wcag_contrast(): void
    {
        $this->setting('identity', 'colors', [
            'light' => ['primary' => '#C8262E', 'primaryContainer' => '#FFFFFF'],
            'dark' => ['primary' => '#F0525B'],
        ]);

        $block = $this->seoBlock($this->get('/')->assertOk()->getContent());

        $this->assertMatchesRegularExpression('/<style id="brand-colors" nonce="[^"]+">/', $block);
        $this->assertMatchesRegularExpression('/:root:not\(\.dark\)\{[^}]*--color-on-primary:#FFFFFF[;}]/', $block);
        $this->assertMatchesRegularExpression('/:root:not\(\.dark\)\{[^}]*--color-on-primary-container:#020617[;}]/', $block);
        $this->assertMatchesRegularExpression('/:root\.dark\{[^}]*--color-on-primary:#020617[;}]/', $block);
        // The dark set is completed from the default palette (container #475569), so its on-colour is derived too.
        $this->assertMatchesRegularExpression('/:root\\.dark\\{[^}]*--color-primary-container:#475569[^}]*--color-on-primary-container:#FFFFFF[;}]/', $block);
    }

    public function test_head_derives_on_error_and_on_secondary_colours_like_on_primary(): void
    {
        $this->setting('identity', 'colors', [
            'light' => ['primary' => '#C8262E', 'error' => '#FFB3B3', 'secondary' => '#173E73', 'secondaryContainer' => '#BFD7F5'],
            'dark' => ['primary' => '#F0525B', 'error' => '#F87171', 'secondary' => '#6EA1D8', 'secondaryContainer' => '#294F7D'],
        ]);

        $block = $this->seoBlock($this->get('/')->assertOk()->getContent());

        // An unusual (light) admin error colour gets dark text; the defaults keep their readable pairs.
        $this->assertMatchesRegularExpression('/:root:not\\(\\.dark\\)\\{[^}]*--color-on-error:#020617[;}]/', $block);
        $this->assertMatchesRegularExpression('/:root:not\\(\\.dark\\)\\{[^}]*--color-on-secondary:#FFFFFF[;}]/', $block);
        $this->assertMatchesRegularExpression('/:root:not\\(\\.dark\\)\\{[^}]*--color-on-secondary-container:#020617[;}]/', $block);
        $this->assertMatchesRegularExpression('/:root\\.dark\\{[^}]*--color-on-error:#020617[;}]/', $block);
        $this->assertMatchesRegularExpression('/:root\\.dark\\{[^}]*--color-on-secondary:#020617[;}]/', $block);
        $this->assertMatchesRegularExpression('/:root\\.dark\\{[^}]*--color-on-secondary-container:#FFFFFF[;}]/', $block);
    }

    public function test_invalid_identity_colors_are_skipped_and_never_echoed(): void
    {
        $this->setting('identity', 'colors', [
            'light' => [
                'primary' => 'red;}</style><script>alert(1)</script>',
                'secondary' => '#12345',
                'surface' => 'url(x)',
                'error' => '#DC2626',
                'unknownKey' => '#111111',
            ],
        ]);

        $html = $this->get('/')->assertOk()->getContent();

        $this->assertStringNotContainsString('alert(1)', $html);
        $this->assertStringNotContainsString('url(x)', $html);
        $this->assertStringNotContainsString('#12345', $html);
        $this->assertStringNotContainsString('#111111', $html);
        $this->assertDoesNotMatchRegularExpression('/:root:not\(\.dark\)\{[^}]*--color-(primary|secondary|surface):/', $html);
        $this->assertStringContainsString('--color-error:#DC2626', $html);
    }

    public function test_unseeded_colors_inline_only_the_neutral_palette(): void
    {
        $html = $this->get('/')->assertOk()->getContent();

        $this->assertStringNotContainsString('#C8262E', $html);
        $this->assertStringContainsString('<style id="brand-colors" nonce="', $html);
        $this->assertStringContainsString(':root:not(.dark){--color-primary:#475569', $html);
        $this->assertStringContainsString(':root.dark{--color-primary:#CBD5E1', $html);
    }

    public function test_an_empty_or_absent_dark_set_paints_the_same_dark_palette_the_spa_runtime_applies(): void
    {
        // The runtime applies `colors.dark` from the public payload (light only when dark is missing). The first paint
        // must print exactly that dark set: an empty stored dark set resolves to the neutral dark defaults, never to
        // the light palette (which would flash light surfaces in dark mode).
        foreach ([['light' => ['primary' => '#C8262E'], 'dark' => []], ['light' => ['primary' => '#C8262E']]] as $stored) {
            $this->setting('identity', 'colors', $stored);
            $payloadDark = $this->getJson('/api/v1/storefront/settings')->assertOk()->json('data.identity.colors.dark');
            $html = $this->get('/')->assertOk()->getContent();

            $this->assertSame('#CBD5E1', $payloadDark['primary']);
            $this->assertStringContainsString(':root:not(.dark){--color-primary:#C8262E', $html);
            $this->assertStringContainsString(':root.dark{--color-primary:'.$payloadDark['primary'], $html);
            $this->assertStringNotContainsString(':root.dark{--color-primary:#C8262E', $html);
        }
    }

    public function test_content_page_meta_and_article_type(): void
    {
        $this->setting('seo', 'title_template', ['ar' => '%s | صيدلية']);
        $this->page(['slug' => 'terms', 'title' => ['ar' => 'الشروط'], 'meta_title' => ['ar' => 'شروط الاستخدام']]);

        $html = $this->get('/pages/terms')->assertOk()->getContent();

        $this->assertStringContainsString('<title>شروط الاستخدام</title>', $html);
        $this->assertStringContainsString('<meta name="description" content="محتوى الصفحة" />', $html);
        $this->assertStringContainsString('<meta property="og:type" content="article" />', $html);
        $this->assertStringContainsString('href="http://yahia-pharmacy.test/pages/terms"', $html);
    }

    public function test_plain_page_title_is_wrapped_by_the_template(): void
    {
        $this->setting('seo', 'title_template', ['ar' => '%s | صيدلية']);
        $this->page(['slug' => 'plain', 'title' => ['ar' => 'عادية']]);

        $this->get('/pages/plain')->assertOk()->assertSee('<title>عادية | صيدلية</title>', false);
    }

    public function test_system_page_generic_path_uses_its_alias_canonical(): void
    {
        $this->page(['slug' => 'about', 'is_system' => true]);

        $this->get('/pages/about')->assertOk()
            ->assertSee('<link rel="canonical" href="http://yahia-pharmacy.test/about" />', false);
        $this->get('/about')->assertOk()
            ->assertSee('<meta property="og:type" content="article" />', false);
    }

    public function test_unpublished_page_is_404_and_noindex(): void
    {
        $this->page(['slug' => 'draft', 'is_published' => false]);

        foreach (['/pages/draft', '/pages/terms-of-use', '/privacy'] as $path) {
            $this->get($path)->assertNotFound()->assertSee('<meta name="robots" content="noindex" />', false);
        }
    }

    public function test_admin_paths_are_noindex_and_other_paths_use_defaults(): void
    {
        $this->get('/admin/dashboard')->assertOk()->assertSee('<meta name="robots" content="noindex" />', false);
        $this->get('/admin/login')->assertOk()->assertSee('noindex', false);
        $this->get('/something/else')->assertNotFound()
            ->assertSee('<meta name="robots" content="noindex" />', false)
            ->assertSee('<link rel="canonical" href="http://yahia-pharmacy.test/" />', false);
    }

    public function test_unknown_storefront_paths_are_404_with_the_localized_not_found_title_before_js(): void
    {
        $this->setting('identity', 'brand_name', ['ar' => 'صيدلية يحيى', 'en' => 'Yahia Pharmacy']);

        foreach (['/nope', '/products/a/b', '/categories', '/cart/other', '/about/team', '/favicon.ico'] as $path) {
            $block = $this->seoBlock($this->get($path)->assertNotFound()->getContent());
            $this->assertStringContainsString('<title>الصفحة غير موجودة | صيدلية يحيى</title>', $block, $path);
            $this->assertStringContainsString('<meta name="robots" content="noindex" />', $block, $path);
        }

        // A missing product / category / CMS page gets the same not-found title as the SPA shows.
        foreach (['/products/missing', '/categories/missing', '/pages/missing'] as $path) {
            $this->assertStringContainsString(
                '<title>الصفحة غير موجودة | صيدلية يحيى</title>',
                $this->seoBlock($this->get($path)->assertNotFound()->getContent()),
                $path,
            );
        }
    }

    public function test_known_paths_match_case_insensitively_like_react_router(): void
    {
        Category::factory()->create(['slug' => 'known-cat']);
        Product::factory()->create(['slug' => 'known-p']);
        foreach (['about', 'privacy-policy'] as $slug) {
            if (! Page::query()->where('slug', $slug)->exists()) {
                $this->page(['slug' => $slug]);
            }
        }

        foreach (['/Products', '/PRODUCTS/known-p', '/Categories/known-cat', '/CART', '/Cart/Success', '/About', '/FAQ', '/Privacy', '/Admin/Login', '/Dashboard'] as $path) {
            $this->get($path)->assertOk();
        }

        // Static pages keep their lowercase canonical.
        $this->get('/Products')->assertSee('<link rel="canonical" href="http://yahia-pharmacy.test/products" />', false);
        // Slug lookups keep whatever the database does; an unknown path is still a 404.
        $this->get('/Nope')->assertNotFound();
    }

    public function test_every_client_route_still_answers_200(): void
    {
        Category::factory()->create(['slug' => 'known-cat']);
        Product::factory()->create(['slug' => 'known-p']);
        $this->page(['slug' => 'terms']);
        foreach (Page::SYSTEM_SLUGS as $slug) {
            if (! Page::query()->where('slug', $slug)->exists()) {
                $this->page(['slug' => $slug]);
            }
        }

        $paths = ['/', '/products', '/products/known-p', '/categories/known-cat', '/cart', '/cart/success', '/about', '/contact',
            '/faq', '/privacy', '/returns', '/pages/terms', '/admin', '/admin/login', '/admin/forgot-password',
            '/admin/accept-invitation', '/admin/dashboard', '/admin/dashboard/orders/5/invoice', '/admin/anything/else', '/dashboard'];

        foreach ($paths as $path) {
            $html = $this->get($path)->assertOk()->getContent();
            $this->assertStringNotContainsString('الصفحة غير موجودة', $html, $path);
        }

        // The client-only pages are not indexable.
        foreach (['/cart', '/cart/success', '/dashboard'] as $path) {
            $this->get($path)->assertSee('<meta name="robots" content="noindex" />', false);
        }
    }

    public function test_admin_title_is_the_bare_default_title_without_template(): void
    {
        $this->setting('seo', 'title_template', ['ar' => '%s | صيدلية']);
        $this->setting('seo', 'default_title', ['ar' => 'لوحة افتراضية']);
        $this->setting('seo', 'pages', ['home' => ['title' => ['ar' => 'عنوان الرئيسية']]]);

        $this->get('/admin/login')->assertOk()->assertSee('<title>لوحة افتراضية</title>', false);
    }

    public function test_public_routes_set_no_cookies(): void
    {
        foreach (['/about', '/faq', '/robots.txt', '/sitemap.xml'] as $path) {
            $response = $this->get($path);
            $this->assertEmpty($response->headers->getCookies(), "{$path} set a cookie");
            $this->assertNull($response->headers->get('Set-Cookie'));
        }
    }

    public function test_a_failing_resolver_still_serves_the_index_with_default_head(): void
    {
        $this->mock(SeoMetaResolver::class, fn ($mock) => $mock->shouldReceive('resolve')->andThrow(new \RuntimeException('boom')));

        $this->get('/faq')->assertOk()->assertSee('<title>fallback</title>', false);
    }

    public function test_faq_page_gets_json_ld(): void
    {
        $html = $this->seedFaq('سؤال؟', 'جواب </script><script>alert(1)</script>');

        $this->assertStringContainsString('<script type="application/ld+json" nonce="', $html);
        $this->assertStringContainsString('"@type":"FAQPage"', $html);
        $this->assertStringContainsString('سؤال؟', $html);
    }

    public function test_json_ld_cannot_close_the_script_tag(): void
    {
        $html = $this->seedFaq('q', 'a</script><script>alert(1)</script>');

        $this->assertStringNotContainsString('<script>alert(1)', $html);
        $this->assertSame(1, substr_count($html, '<script'));
        preg_match('#<script type="application/ld\+json" nonce="[^"]+">(.*?)</script>#s', $html, $m);
        $this->assertStringNotContainsString('<', $m[1]);
        $this->assertNotNull(json_decode($m[1], true));
    }

    private function seedFaq(string $question, string $answer): string
    {
        Faq::create(['question' => ['ar' => $question], 'answer' => ['ar' => $answer], 'is_active' => true]);

        return $this->get('/faq')->assertOk()->getContent();
    }

    /** @return array<string, mixed> */
    private function jsonLdOf(string $html): array
    {
        $this->assertSame(1, preg_match('#<script type="application/ld\+json" nonce="[^"]+">(.*?)</script>#s', $html, $m), 'no JSON-LD block');
        $data = json_decode($m[1], true);
        $this->assertIsArray($data);

        return $data;
    }

    public function test_product_page_has_product_meta_and_json_ld(): void
    {
        $this->setting('seo', 'title_template', ['ar' => '%s | صيدلية']);
        $this->setting('platform', 'currency_code', 'EGP');
        $category = Category::factory()->create(['slug' => 'vitamins', 'name' => ['ar' => 'فيتامينات', 'en' => 'Vitamins']]);
        $product = Product::factory()->for($category)->create([
            'slug' => 'vit-c',
            'sku' => 'P-000042',
            'name' => ['ar' => 'فيتامين سي', 'en' => 'Vitamin C'],
            'description' => ['ar' => 'وصف طويل للمنتج', 'en' => 'Long description'],
            'brand' => ['ar' => 'ماركة', 'en' => 'BrandX'],
            'price' => '125.50',
            'in_stock' => true,
            'image' => 'https://images.unsplash.com/photo-1.jpg',
        ]);
        ProductImage::create(['product_id' => $product->id, 'path' => 'products/g1.jpg', 'sort_order' => 1]);

        $html = $this->get('/products/vit-c')->assertOk()->getContent();

        $this->assertStringContainsString('<title>فيتامين سي | صيدلية</title>', $html);
        $this->assertStringContainsString('<meta name="description" content="وصف طويل للمنتج" />', $html);
        $this->assertStringContainsString('<link rel="canonical" href="http://yahia-pharmacy.test/products/vit-c" />', $html);
        $this->assertStringContainsString('<meta property="og:type" content="product" />', $html);
        $this->assertStringContainsString('<meta property="og:image" content="https://images.unsplash.com/photo-1.jpg" />', $html);

        $ld = $this->jsonLdOf($html);
        $this->assertSame('Product', $ld['@type']);
        $this->assertSame('فيتامين سي', $ld['name']);
        $this->assertSame('P-000042', $ld['sku']);
        $this->assertSame(['@type' => 'Brand', 'name' => 'ماركة'], $ld['brand']);
        $this->assertSame('فيتامينات', $ld['category']);
        $this->assertCount(2, $ld['image']);
        $this->assertSame('https://images.unsplash.com/photo-1.jpg', $ld['image'][0]);
        $this->assertStringStartsWith('http://yahia-pharmacy.test', $ld['image'][1]);
        $this->assertSame('Offer', $ld['offers']['@type']);
        $this->assertSame('125.50', $ld['offers']['price']);
        $this->assertSame('EGP', $ld['offers']['priceCurrency']);
        $this->assertSame('https://schema.org/InStock', $ld['offers']['availability']);
        $this->assertSame('http://yahia-pharmacy.test/products/vit-c', $ld['offers']['url']);

        $product->update(['in_stock' => false]);
        $ld = $this->jsonLdOf($this->get('/products/vit-c')->assertOk()->getContent());
        $this->assertSame('https://schema.org/OutOfStock', $ld['offers']['availability']);
    }

    public function test_product_without_description_falls_back_to_name_and_category(): void
    {
        $category = Category::factory()->create(['name' => ['ar' => 'عناية', 'en' => 'Care']]);
        Product::factory()->for($category)->create(['slug' => 'plain', 'name' => ['ar' => 'كريم'], 'description' => [], 'brand' => []]);

        $html = $this->get('/products/plain')->assertOk()->getContent();

        $this->assertStringContainsString('<meta name="description" content="كريم – عناية" />', $html);
        $this->assertArrayNotHasKey('brand', $this->jsonLdOf($html));
    }

    public function test_category_page_has_breadcrumb_json_ld(): void
    {
        Category::factory()->create(['slug' => 'skin', 'name' => ['ar' => 'بشرة', 'en' => 'Skin'], 'description' => ['ar' => 'وصف القسم']]);

        $html = $this->get('/categories/skin')->assertOk()->getContent();

        $this->assertStringContainsString('<link rel="canonical" href="http://yahia-pharmacy.test/categories/skin" />', $html);
        $this->assertStringContainsString('<meta name="description" content="وصف القسم" />', $html);
        $ld = $this->jsonLdOf($html);
        $this->assertSame('BreadcrumbList', $ld['@type']);
        $this->assertSame(
            ['http://yahia-pharmacy.test/', 'http://yahia-pharmacy.test/products', 'http://yahia-pharmacy.test/categories/skin'],
            array_column($ld['itemListElement'], 'item'),
        );
        $this->assertSame([1, 2, 3], array_column($ld['itemListElement'], 'position'));
        $this->assertSame('بشرة', $ld['itemListElement'][2]['name']);
    }

    public function test_breadcrumb_names_are_plain_labels_not_branded_meta_titles(): void
    {
        $this->setting('seo', 'pages', [
            'home' => ['title' => ['ar' => 'الرئيسية | صيدلية يحيى'], 'description' => ['ar' => 'x']],
            'products' => ['title' => ['ar' => 'كل المنتجات | صيدلية يحيى'], 'description' => ['ar' => 'x']],
        ]);
        Category::factory()->create(['slug' => 'skin', 'name' => ['ar' => 'بشرة', 'en' => 'Skin']]);

        $names = array_column($this->jsonLdOf($this->get('/categories/skin')->assertOk()->getContent())['itemListElement'], 'name');

        $this->assertSame([__('seo.breadcrumb_home', [], 'ar'), __('seo.breadcrumb_products', [], 'ar'), 'بشرة'], $names);
        $this->assertStringNotContainsString('صيدلية', implode(' ', $names));
    }

    public function test_hidden_product_and_category_urls_are_404_noindex(): void
    {
        $inactiveCategory = Category::factory()->inactive()->create(['slug' => 'off-cat']);
        $trashedCategory = Category::factory()->create(['slug' => 'gone-cat']);
        $okCategory = Category::factory()->create();
        Product::factory()->for($inactiveCategory)->create(['slug' => 'in-off-cat']);
        Product::factory()->for($okCategory)->inactive()->create(['slug' => 'inactive-p']);
        Product::factory()->for($okCategory)->create(['slug' => 'trashed-p'])->delete();
        $trashedCategory->delete();

        foreach (['/products/in-off-cat', '/products/inactive-p', '/products/trashed-p', '/products/missing', '/categories/off-cat', '/categories/gone-cat', '/categories/missing'] as $path) {
            $html = $this->get($path)->assertNotFound()->assertSee('<meta name="robots" content="noindex" />', false)->getContent();
            $this->assertStringNotContainsString('application/ld+json', $html, $path);
        }
    }

    public function test_product_name_with_script_is_escaped_in_head_and_json_ld(): void
    {
        $evil = '</script><script>alert(1)</script>"&';
        Product::factory()->create(['slug' => 'evil', 'name' => ['ar' => $evil], 'description' => ['ar' => $evil], 'brand' => ['ar' => $evil]]);

        $html = $this->get('/products/evil')->assertOk()->getContent();

        $this->assertStringNotContainsString('<script>alert(1)', $html);
        $this->assertSame(1, substr_count($html, '<script'));
        $this->assertStringContainsString('&lt;/script&gt;&lt;script&gt;', $html);
        $this->assertSame($evil, $this->jsonLdOf($html)['name']);
        preg_match('#<script type="application/ld\+json" nonce="[^"]+">(.*?)</script>#s', $html, $m);
        $this->assertStringNotContainsString('<', $m[1]);
    }

    public function test_catalog_head_query_budget(): void
    {
        $category = Category::factory()->create(['slug' => 'budget']);
        $product = Product::factory()->for($category)->create(['slug' => 'budget-p']);
        ProductImage::create(['product_id' => $product->id, 'path' => 'products/a.jpg', 'sort_order' => 1]);
        ProductImage::create(['product_id' => $product->id, 'path' => 'products/b.jpg', 'sort_order' => 2]);
        $this->get('/products/budget-p');

        foreach (['/products/budget-p', '/categories/budget'] as $path) {
            DB::flushQueryLog();
            DB::enableQueryLog();
            $this->get($path)->assertOk();
            $this->assertLessThanOrEqual(12, count(DB::getQueryLog()), $path);
            DB::disableQueryLog();
        }
    }

    public function test_meta_values_are_escaped(): void
    {
        $evil = '"><script>alert(1)</script>';
        $this->setting('seo', 'default_title', ['ar' => $evil.'</title>']);
        $this->setting('seo', 'default_description', ['ar' => $evil]);
        $this->setting('identity', 'brand_name', ['ar' => $evil]);

        $html = $this->get('/contact')->assertOk()->getContent();

        $this->assertStringNotContainsString('<script>alert(1)', $html);
        $this->assertStringNotContainsString('</title><', $html);
        $this->assertStringContainsString('&quot;&gt;&lt;script&gt;', $html);
    }

    public function test_absolute_urls_ignore_the_host_header(): void
    {
        $html = $this->withHeaders(['Host' => 'evil.test', 'X-Forwarded-Host' => 'evil.test'])->get('/faq')->getContent();

        $this->assertStringNotContainsString('evil.test', $html);
        $this->assertStringContainsString('href="http://yahia-pharmacy.test/faq"', $html);
    }

    public function test_api_paths_are_not_served_by_the_spa(): void
    {
        $this->getJson('/api/v1/nope')->assertNotFound()->assertJsonPath('status', false);
        $this->get('/api/v1/nope')->assertNotFound()->assertHeader('Content-Type', 'application/json');
    }

    public function test_missing_index_is_503(): void
    {
        config(['spa.index_path' => base_path('tests/Fixtures/spa/missing.html')]);

        $this->get('/')->assertStatus(503)->assertSee('spa:publish');
    }

    public function test_unresolved_pages_paths_are_404_and_noindex(): void
    {
        foreach (['/pages/a/b', '/pages/nothing', '/pages/'] as $path) {
            $this->get($path)->assertNotFound()->assertSee('<meta name="robots" content="noindex" />', false);
        }
    }

    public function test_bare_api_path_is_a_json_404(): void
    {
        $this->get('/api')->assertNotFound()->assertHeader('Content-Type', 'application/json');
    }

    public function test_non_ascii_slug_is_percent_encoded_in_urls(): void
    {
        $this->page(['slug' => 'اختبار', 'title' => ['ar' => 'اختبار']]);

        $this->get('/pages/'.rawurlencode('اختبار'))->assertOk()
            ->assertSee('<link rel="canonical" href="http://yahia-pharmacy.test/pages/%D8%A7%D8%AE%D8%AA%D8%A8%D8%A7%D8%B1" />', false)
            ->assertSee('og:url" content="http://yahia-pharmacy.test/pages/%D8%A7%D8%AE%D8%AA%D8%A8%D8%A7%D8%B1"', false);
    }

    public function test_empty_values_are_omitted_instead_of_printed_empty(): void
    {
        $html = $this->get('/contact')->assertOk()->getContent();

        $this->assertStringNotContainsString('content=""', $html);
        $this->assertStringNotContainsString('og:image', $html);
        $this->assertStringContainsString('twitter:card" content="summary"', $html);
    }

    public function test_duplicated_markers_leave_a_single_head_block(): void
    {
        config(['spa.index_path' => base_path('tests/Fixtures/spa/duplicated.html')]);

        $html = $this->get('/faq')->assertOk()->getContent();

        $this->assertSame(1, substr_count($html, '<!--seo:start-->'));
        $this->assertSame(1, substr_count($html, '<title>'));
        $this->assertStringNotContainsString('stale', $html);
    }

    public function test_missing_markers_inject_the_head_before_the_closing_head_tag(): void
    {
        config(['spa.index_path' => base_path('tests/Fixtures/spa/no-markers.html')]);

        $html = $this->get('/faq')->assertOk()->getContent();

        $this->assertMatchesRegularExpression('#<link rel="canonical"[^>]*/faq" />.*</head>#s', $html);
    }

    public function test_trusted_proxy_marks_the_request_secure_but_urls_still_use_app_url(): void
    {
        config(['proxies.trusted' => '10.0.0.1']);
        $this->app->getProvider(AppServiceProvider::class)->boot();

        $this->setUpForwarded('10.0.0.1');
        $this->assertTrue(request()->secure());
        // X-Forwarded-Host from a trusted proxy is still ignored.
        $this->assertNotSame('evil.test', request()->getHost());
        $this->assertSame('yahia-pharmacy.test', request()->getHost());

        $this->withServerVariables(['REMOTE_ADDR' => '10.0.0.1'])
            ->withHeaders(['X-Forwarded-Proto' => 'https', 'X-Forwarded-Host' => 'evil.test'])
            ->get('/faq')->assertSee('href="http://yahia-pharmacy.test/faq"', false)->assertDontSee('evil.test', false);

        TrustProxies::flushState();
    }

    public function test_untrusted_proxy_headers_are_ignored(): void
    {
        TrustProxies::flushState();
        $this->setUpForwarded('10.0.0.1');

        $this->assertFalse(request()->secure());
    }

    private function setUpForwarded(string $remote): void
    {
        $request = Request::create('/', 'GET', [], [], [], ['REMOTE_ADDR' => $remote, 'HTTP_X_FORWARDED_PROTO' => 'https', 'HTTP_X_FORWARDED_HOST' => 'evil.test', 'HTTP_HOST' => 'yahia-pharmacy.test']);
        $this->app->instance('request', $request);
        (new TrustProxies)->handle($request, fn () => response('ok'));
    }

    public function test_faq_head_query_budget(): void
    {
        foreach (range(1, 6) as $i) {
            Faq::create(['question' => ['ar' => "q{$i}"], 'answer' => ['ar' => "a{$i}"], 'is_active' => true]);
        }

        DB::flushQueryLog();
        DB::enableQueryLog();
        $this->get('/faq')->assertOk();
        $count = count(DB::getQueryLog());
        DB::disableQueryLog();

        $this->assertLessThanOrEqual(8, $count, "faq head used {$count} queries");
    }

    private function visibleProduct(): Product
    {
        $category = Category::factory()->create(['slug' => 'cat-'.uniqid()]);

        return Product::factory()->for($category)->create(['slug' => 'prod-'.uniqid(), 'price' => '10.00', 'in_stock' => true]);
    }

    public function test_product_offer_uses_the_currency_setting_and_is_left_out_without_one(): void
    {
        $product = $this->visibleProduct();

        $this->setting('platform', 'currency_code', 'USD');
        $ld = $this->jsonLdOf($this->get('/products/'.$product->slug)->assertOk()->getContent());
        $this->assertSame('USD', $ld['offers']['priceCurrency']);

        // No invented currency: an offer without one would be invalid structured data, so it is not printed.
        $this->setting('platform', 'currency_code', null);
        $html = $this->get('/products/'.$product->slug)->assertOk()->getContent();
        $ld = $this->jsonLdOf($html);
        $this->assertSame('Product', $ld['@type']);
        $this->assertArrayNotHasKey('offers', $ld);
        $this->assertStringNotContainsString('EGP', $html);
    }

    public function test_og_locales_come_from_the_languages_table(): void
    {
        Language::query()->where('code', 'ar')->update(['og_locale' => 'ar_SA']);
        Language::query()->where('code', 'en')->update(['og_locale' => 'en_GB']);
        Language::query()->where('code', 'fr')->update(['og_locale' => 'fr_FR']);
        Language::clearLocaleCache();

        $html = $this->get('/')->assertOk()->getContent();

        $this->assertStringContainsString('<meta property="og:locale" content="ar_SA" />', $html);
        $this->assertStringContainsString('<meta property="og:locale:alternate" content="en_GB" />', $html);
        // Inactive languages are not advertised.
        $this->assertStringNotContainsString('fr_FR', $html);
        $this->assertStringNotContainsString('ar_EG', $html);
    }

    public function test_favicon_and_apple_touch_icon_come_from_settings(): void
    {
        $html = $this->get('/')->assertOk()->getContent();
        $this->assertStringNotContainsString('rel="apple-touch-icon"', $this->seoBlock($html));
        $this->assertStringNotContainsString('rel="icon"', $this->seoBlock($html));

        $this->setting('identity', 'favicon', 'settings/fav.png');
        $this->setting('identity', 'logo_icon', 'settings/icon"<x>.png');

        $block = $this->seoBlock($this->get('/')->assertOk()->getContent());
        $this->assertMatchesRegularExpression('#<link rel="icon" href="[^"]*/storage/settings/fav\.png" />#', $block);
        $this->assertMatchesRegularExpression('#<link rel="apple-touch-icon" href="[^"]*/storage/settings/icon&quot;&lt;x&gt;\.png" />#', $block);
    }

    public function test_apple_touch_icon_is_printed_only_for_a_png_logo_icon(): void
    {
        $this->setting('identity', 'logo_icon', 'settings/icon.webp');
        $this->assertStringNotContainsString('rel="apple-touch-icon"', $this->seoBlock($this->get('/')->assertOk()->getContent()));

        $this->setting('identity', 'logo_icon', 'settings/icon.svg');
        $this->assertStringNotContainsString('rel="apple-touch-icon"', $this->seoBlock($this->get('/')->assertOk()->getContent()));

        $this->setting('identity', 'logo_icon', 'settings/ICON.PNG');
        $this->assertMatchesRegularExpression(
            '#<link rel="apple-touch-icon" href="[^"]*/storage/settings/ICON\.PNG" />#',
            $this->seoBlock($this->get('/')->assertOk()->getContent()),
        );
    }

    private function seoBlock(string $html): string
    {
        preg_match('/<!--seo:start-->.*?<!--seo:end-->/s', $html, $m);

        return $m[0] ?? '';
    }
}
