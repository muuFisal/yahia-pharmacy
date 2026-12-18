<?php

namespace Tests\Feature\Seo;

use App\Models\Faq;
use App\Models\Page;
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
        $this->get('/something/else')->assertOk()
            ->assertSee('<meta name="robots" content="noindex" />', false)
            ->assertSee('<link rel="canonical" href="http://yahia-pharmacy.test/" />', false);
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

        $this->assertStringContainsString('<script type="application/ld+json">', $html);
        $this->assertStringContainsString('"@type":"FAQPage"', $html);
        $this->assertStringContainsString('سؤال؟', $html);
    }

    public function test_json_ld_cannot_close_the_script_tag(): void
    {
        $html = $this->seedFaq('q', 'a</script><script>alert(1)</script>');

        $this->assertStringNotContainsString('<script>alert(1)', $html);
        $this->assertSame(1, substr_count($html, '<script'));
        preg_match('#<script type="application/ld\+json">(.*?)</script>#s', $html, $m);
        $this->assertStringNotContainsString('<', $m[1]);
        $this->assertNotNull(json_decode($m[1], true));
    }

    private function seedFaq(string $question, string $answer): string
    {
        Faq::create(['question' => ['ar' => $question], 'answer' => ['ar' => $answer], 'is_active' => true]);

        return $this->get('/faq')->assertOk()->getContent();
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
}
