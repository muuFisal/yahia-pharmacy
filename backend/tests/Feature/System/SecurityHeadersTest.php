<?php

namespace Tests\Feature\System;

use App\Http\Middleware\SecurityHeaders;
use App\Models\Faq;
use App\Models\Setting;
use App\Services\Settings\SettingService;
use Illuminate\Http\Middleware\TrustProxies;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

class SecurityHeadersTest extends TestCase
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

    /** @return array<string, string> directive => value */
    private function csp(TestResponse $response): array
    {
        $header = (string) $response->headers->get('Content-Security-Policy');
        $this->assertNotSame('', $header, 'no CSP header');

        $directives = [];
        foreach (array_filter(array_map('trim', explode(';', $header))) as $directive) {
            [$name, $value] = array_pad(explode(' ', $directive, 2), 2, '');
            $directives[$name] = $value;
        }

        return $directives;
    }

    private function assertBaselineHeaders(TestResponse $response): void
    {
        $response->assertHeader('X-Content-Type-Options', 'nosniff');
        $response->assertHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
        $response->assertHeader('X-Frame-Options', 'DENY');
        $response->assertHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=(), usb=()');
        $response->assertHeaderMissing('Strict-Transport-Security');
    }

    public function test_storefront_page_gets_the_document_csp_and_baseline_headers(): void
    {
        $response = $this->get('/')->assertOk();

        $this->assertBaselineHeaders($response);
        $csp = $this->csp($response);
        $nonce = $this->nonceOf($response);

        $this->assertSame("'self'", $csp['default-src']);
        $this->assertSame("'self' 'nonce-{$nonce}' https://www.googletagmanager.com", $csp['script-src']);
        $this->assertSame("'self' 'nonce-{$nonce}' https://fonts.googleapis.com", $csp['style-src']);
        $this->assertSame("'self' https://fonts.gstatic.com", $csp['font-src']);
        // Outside APP_ENV=local the default carries no demo image host.
        $this->assertSame("'self' data: blob: https://*.google-analytics.com https://*.googletagmanager.com", $csp['img-src']);
        $this->assertSame("'self' https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com", $csp['connect-src']);
        $this->assertSame("'none'", $csp['object-src']);
        $this->assertSame("'none'", $csp['frame-ancestors']);
        $this->assertSame("'self'", $csp['base-uri']);
        $this->assertSame("'self'", $csp['form-action']);
        $this->assertArrayNotHasKey('upgrade-insecure-requests', $csp);
        $this->assertStringNotContainsString('unsafe-inline', (string) $response->headers->get('Content-Security-Policy'));
        $this->assertStringNotContainsString('unsafe-eval', (string) $response->headers->get('Content-Security-Policy'));
    }

    public function test_the_brand_colors_nonce_matches_the_header_and_changes_per_request(): void
    {
        Setting::query()->updateOrCreate(['group' => 'identity', 'key' => 'colors'], ['value' => ['light' => ['primary' => '#C8262E']]]);
        app(SettingService::class)->clearCache();

        $first = $this->get('/');
        $nonce = $this->nonceOf($first);
        $this->assertMatchesRegularExpression('/^[A-Za-z0-9+\/]{22,}={0,2}$/', $nonce);
        $this->assertStringContainsString('<style id="brand-colors" nonce="'.$nonce.'">', (string) $first->getContent());

        $second = $this->get('/');
        $this->assertNotSame($nonce, $this->nonceOf($second));
        $this->assertStringContainsString('<style id="brand-colors" nonce="'.$this->nonceOf($second).'">', (string) $second->getContent());
    }

    public function test_the_json_ld_block_carries_the_same_nonce(): void
    {
        Faq::create(['question' => ['ar' => 'سؤال؟'], 'answer' => ['ar' => 'جواب'], 'is_active' => true]);

        $response = $this->get('/faq')->assertOk();

        $this->assertStringContainsString('<script type="application/ld+json" nonce="'.$this->nonceOf($response).'">', (string) $response->getContent());
    }

    public function test_admin_spa_routes_are_never_stored(): void
    {
        foreach (['/admin', '/admin/login', '/admin/orders/5'] as $path) {
            $response = $this->get($path)->assertOk();
            $this->assertBaselineHeaders($response);
            $this->assertSame("'none'", $this->csp($response)['frame-ancestors'], $path);
            $this->assertStringContainsString('no-store', (string) $response->headers->get('Cache-Control'), $path);
        }
    }

    public function test_storefront_pages_are_not_marked_no_store(): void
    {
        foreach (['/', '/faq', '/administrator', '/products/x'] as $path) {
            $cache = (string) $this->get($path)->headers->get('Cache-Control');
            $this->assertStringNotContainsString('no-store', $cache, $path);
            $this->assertStringContainsString('no-cache', $cache, $path);
        }
    }

    public function test_api_responses_get_a_lockdown_csp_and_the_baseline_headers(): void
    {
        $ok = $this->getJson('/api/v1/system/languages')->assertOk();
        $this->assertBaselineHeaders($ok);
        $ok->assertHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");

        // Error responses rendered by the exception handler pass through the middleware too.
        $unauthorized = $this->getJson('/api/v1/admin/auth/me')->assertUnauthorized();
        $this->assertBaselineHeaders($unauthorized);
        $unauthorized->assertHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");

        // An unmatched API route never reaches a route group: the headers still apply.
        $missing = $this->getJson('/api/v1/no-such-route')->assertNotFound();
        $this->assertBaselineHeaders($missing);
        $missing->assertHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
    }

    public function test_a_cors_preflight_answered_by_handle_cors_still_gets_the_headers(): void
    {
        $preflight = $this->withHeaders([
            'Origin' => 'https://evil.example',
            'Access-Control-Request-Method' => 'POST',
        ])->options('/api/v1/admin/auth/refresh');

        $preflight->assertNoContent();
        $this->assertBaselineHeaders($preflight);
        $preflight->assertHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
        $preflight->assertHeader('Cache-Control', 'no-store, private');
        $preflight->assertHeaderMissing('X-Powered-By');
    }

    public function test_admin_api_responses_are_never_stored(): void
    {
        $this->getJson('/api/v1/admin/auth/me')->assertUnauthorized()
            ->assertHeader('Cache-Control', 'no-store, private');
    }

    public function test_hsts_is_absent_outside_production_even_over_https(): void
    {
        $this->get('https://yahia-pharmacy.test/')->assertOk()->assertHeaderMissing('Strict-Transport-Security');
    }

    public function test_hsts_is_absent_in_production_over_plain_http(): void
    {
        $this->app->detectEnvironment(fn (): string => 'production');

        $this->get('http://yahia-pharmacy.test/')->assertOk()->assertHeaderMissing('Strict-Transport-Security');
    }

    public function test_hsts_is_sent_in_production_over_https(): void
    {
        $this->app->detectEnvironment(fn (): string => 'production');

        $this->get('https://yahia-pharmacy.test/')->assertOk()
            ->assertHeader('Strict-Transport-Security', 'max-age=31536000');
        $this->getJson('https://yahia-pharmacy.test/api/v1/system/languages')->assertOk()
            ->assertHeader('Strict-Transport-Security', 'max-age=31536000');
    }

    public function test_hsts_trusts_the_forwarded_proto_only_from_a_trusted_proxy(): void
    {
        $this->app->detectEnvironment(fn (): string => 'production');

        // Untrusted client claiming HTTPS: no HSTS.
        $this->withHeaders(['X-Forwarded-Proto' => 'https'])->get('http://yahia-pharmacy.test/')
            ->assertHeaderMissing('Strict-Transport-Security');

        TrustProxies::at('*');
        $this->withHeaders(['X-Forwarded-Proto' => 'https'])->get('http://yahia-pharmacy.test/')
            ->assertHeader('Strict-Transport-Security', 'max-age=31536000');
    }

    public function test_hsts_directives_are_config_driven(): void
    {
        $this->app->detectEnvironment(fn (): string => 'production');
        config(['security.hsts.max_age' => 63072000, 'security.hsts.include_subdomains' => true]);

        $this->get('https://yahia-pharmacy.test/')
            ->assertHeader('Strict-Transport-Security', 'max-age=63072000; includeSubDomains');
    }

    public function test_csp_hosts_are_config_driven_and_a_separate_media_origin_is_allowed_for_images(): void
    {
        config([
            'security.csp.connect_hosts' => ['https://api.example.com'],
            'security.csp.frame_hosts' => ['https://www.google.com'],
            'media.disk' => 's3',
            'filesystems.disks.s3.url' => 'https://cdn.example.com/bucket',
        ]);

        $csp = $this->csp($this->get('/'));

        $this->assertSame("'self' https://api.example.com", $csp['connect-src']);
        $this->assertSame("'self' https://www.google.com", $csp['frame-src']);
        $this->assertStringEndsWith(' https://cdn.example.com', $csp['img-src']);
    }

    public function test_production_img_src_default_has_no_demo_image_host(): void
    {
        $this->app->detectEnvironment(fn (): string => 'production');

        $csp = $this->csp($this->get('/')->assertOk());

        $this->assertSame("'self' data: blob: https://*.google-analytics.com https://*.googletagmanager.com", $csp['img-src']);
        $this->assertStringNotContainsString('unsplash', (string) $this->get('/')->headers->get('Content-Security-Policy'));
    }

    public function test_local_img_src_adds_the_demo_image_host_for_the_seeded_catalog(): void
    {
        $this->app->detectEnvironment(fn (): string => 'local');

        $csp = $this->csp($this->get('/')->assertOk());

        $this->assertSame("'self' data: blob: https://*.google-analytics.com https://*.googletagmanager.com https://images.unsplash.com", $csp['img-src']);
    }

    public function test_configured_extra_image_hosts_still_apply_in_production(): void
    {
        $this->app->detectEnvironment(fn (): string => 'production');
        config(['security.csp.img_hosts' => ['https://*.google-analytics.com', 'https://img.example.com']]);

        $csp = $this->csp($this->get('/')->assertOk());

        $this->assertSame("'self' data: blob: https://*.google-analytics.com https://img.example.com", $csp['img-src']);
    }

    public function test_a_same_origin_media_disk_adds_no_extra_image_host(): void
    {
        $csp = $this->csp($this->get('/'));

        $this->assertStringNotContainsString('yahia-pharmacy.test', $csp['img-src']);
        $this->assertArrayNotHasKey('frame-src', $csp);
    }

    public function test_report_only_mode_moves_the_policy_to_the_report_only_header(): void
    {
        config(['security.csp.report_only' => true]);

        $response = $this->get('/');

        $response->assertHeaderMissing('Content-Security-Policy');
        $this->assertStringContainsString("frame-ancestors 'none'", (string) $response->headers->get('Content-Security-Policy-Report-Only'));
    }

    public function test_only_the_local_debug_error_page_skips_the_csp(): void
    {
        $middleware = app(SecurityHeaders::class);
        $serverError = fn (): Response => new Response('<html>trace</html>', 500, ['Content-Type' => 'text/html; charset=UTF-8']);

        config(['app.debug' => true]);
        $debug = $middleware->handle(Request::create('/'), $serverError);
        $this->assertFalse($debug->headers->has('Content-Security-Policy'));
        $this->assertSame('nosniff', $debug->headers->get('X-Content-Type-Options'));

        config(['app.debug' => false]);
        $production = $middleware->handle(Request::create('/'), $serverError);
        $this->assertStringContainsString("frame-ancestors 'none'", (string) $production->headers->get('Content-Security-Policy'));
    }

    private function nonceOf(TestResponse $response): string
    {
        $header = (string) $response->headers->get('Content-Security-Policy');
        $this->assertSame(1, preg_match("/'nonce-([^']+)'/", $header, $m), 'no nonce in the CSP');

        return $m[1];
    }
}
