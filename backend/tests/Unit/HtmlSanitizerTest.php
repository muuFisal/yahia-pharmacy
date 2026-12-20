<?php

namespace Tests\Unit;

use App\Support\HtmlSanitizer;
use Tests\TestCase;

class HtmlSanitizerTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        config(['app.url' => 'http://yahia-pharmacy.test']);
    }

    public function test_strips_script_and_event_handlers(): void
    {
        $out = HtmlSanitizer::clean('<p onclick="alert(1)" onmouseover="x()">hi</p><script>alert(1)</script><img src="http://yahia-pharmacy.test/a.png" onerror="alert(1)">');

        $this->assertStringNotContainsString('script', $out);
        $this->assertStringNotContainsString('alert', $out);
        $this->assertStringNotContainsString('onclick', $out);
        $this->assertStringNotContainsString('onerror', $out);
        $this->assertStringContainsString('<p>hi</p>', $out);
    }

    public function test_strips_javascript_and_data_urls(): void
    {
        $out = HtmlSanitizer::clean('<a href="javascript:alert(1)">x</a><a href="data:text/html;base64,AAAA">y</a><img src="data:image/png;base64,AAAA"><a href="JaVaScRiPt:alert(1)">z</a>');

        $this->assertStringNotContainsString('javascript', strtolower($out));
        $this->assertStringNotContainsString('data:', $out);
        $this->assertStringNotContainsString('<img', $out);
    }

    public function test_strips_svg_iframe_and_style(): void
    {
        $out = HtmlSanitizer::clean('<svg onload="alert(1)"><circle/></svg><iframe src="https://evil.test"></iframe><style>body{display:none}</style><p style="color:red">t</p>');

        $this->assertStringNotContainsString('svg', $out);
        $this->assertStringNotContainsString('iframe', $out);
        $this->assertStringNotContainsString('<style', $out);
        $this->assertStringNotContainsString('display:none', $out);
        $this->assertStringNotContainsString('style=', $out);
        $this->assertStringContainsString('<p>t</p>', $out);
    }

    public function test_keeps_allowed_formatting_and_https_links_with_noopener(): void
    {
        $out = HtmlSanitizer::clean('<h2>T</h2><p><strong>b</strong> <em>i</em> <a href="https://example.com/x" target="_blank">l</a> <a href="mailto:a@b.co">m</a> <a href="tel:+201000000000">t</a></p><ul><li>a</li></ul><blockquote>q</blockquote><hr>');

        $this->assertStringContainsString('<h2>T</h2>', $out);
        $this->assertStringContainsString('<strong>b</strong>', $out);
        $this->assertStringContainsString('href="https://example.com/x"', $out);
        $this->assertStringContainsString('rel="noopener noreferrer"', $out);
        $this->assertStringNotContainsString('target=', $out);
        $this->assertStringContainsString('href="mailto:a&#64;b.co"', $out);
        $this->assertStringContainsString('href="tel:&#43;201000000000"', $out);
        $this->assertStringContainsString('<li>a</li>', $out);
        $this->assertStringContainsString('<blockquote>q</blockquote>', $out);
    }

    public function test_drops_images_from_foreign_hosts(): void
    {
        $out = HtmlSanitizer::clean('<img src="https://evil.test/a.png" alt="x"><img src="http://yahia-pharmacy.test/storage/a.png" alt="ok"><img src="/relative.png">');

        $this->assertStringNotContainsString('evil.test', $out);
        $this->assertStringNotContainsString('relative.png', $out);
        $this->assertStringContainsString('src="http://yahia-pharmacy.test/storage/a.png"', $out);
        $this->assertStringContainsString('alt="ok"', $out);
    }

    public function test_http_images_are_refused_in_production(): void
    {
        config(['app.url' => 'https://pharmacy.example']);
        $this->app['env'] = 'production';

        $out = HtmlSanitizer::clean('<img src="http://pharmacy.example/storage/a.png"><img src="https://pharmacy.example/storage/b.png">');

        $this->assertStringNotContainsString('storage/a.png', $out);
        $this->assertStringContainsString('storage/b.png', $out);
    }

    public function test_keeps_site_internal_links_and_media_images(): void
    {
        $out = HtmlSanitizer::clean('<a href="/contact">c</a><a href="/pages/terms-of-use">t</a><img src="/storage/pages/a.png" alt="ok">');

        $this->assertStringContainsString('href="/contact"', $out);
        $this->assertStringContainsString('href="/pages/terms-of-use"', $out);
        $this->assertStringContainsString('src="/storage/pages/a.png"', $out);
    }

    public function test_relative_images_are_refused_when_the_media_prefix_collapses_to_the_site_root(): void
    {
        // A disk served from the host root would make every same-host path (`/api/...`) look like media.
        config(['filesystems.disks.public.url' => 'http://yahia-pharmacy.test']);

        $this->assertStringNotContainsString('<img', HtmlSanitizer::clean('<img src="/api/v1/admin/x.png" alt="x">'));
        $this->assertStringNotContainsString('<img', HtmlSanitizer::clean('<img src="/a.png" alt="x">'));
        $this->assertStringContainsString('href="/contact"', HtmlSanitizer::clean('<a href="/contact">c</a>'));
    }

    public function test_media_path_traversal_and_non_media_paths_are_refused(): void
    {
        $vectors = [
            '/storage/%2e%2e/api/x',
            '/storage/.%2E/api/x',
            '/storage/%2E%2e/%2e%2e/admin',
            '/storage/../api/x.png',
            '/storage/%252e%252e/api/x',
            '/api/x.png',
            'http://yahia-pharmacy.test/api/x.png',
            'http://yahia-pharmacy.test/storage/%2e%2e/api/x.png',
        ];

        foreach ($vectors as $src) {
            $this->assertStringNotContainsString('<img', HtmlSanitizer::clean('<img src="'.$src.'" alt="x">'), $src);
        }

        $kept = HtmlSanitizer::clean('<img src="/storage/pages/a.png" alt="a"><img src="http://yahia-pharmacy.test/storage/a.png" alt="b">');
        $this->assertStringContainsString('src="/storage/pages/a.png"', $kept);
        $this->assertStringContainsString('src="http://yahia-pharmacy.test/storage/a.png"', $kept);
    }

    public function test_strips_protocol_relative_and_backslash_urls(): void
    {
        $out = HtmlSanitizer::clean('<a href="//evil.test/x">1</a><a href="/\\evil.test">2</a><a href="\\\\evil.test">3</a><a href="relative">4</a>'
            .'<img src="//evil.test/x.png"><img src="/\\evil.test/x.png"><img src="\\\\evil.test/x.png"><img src="/other/a.png">');

        $this->assertStringNotContainsString('evil.test', $out);
        $this->assertStringNotContainsString('href=', $out);
        $this->assertStringNotContainsString('<img', $out);
        $this->assertStringNotContainsString('a.png', $out);
    }

    public function test_large_valid_input_is_not_truncated(): void
    {
        $text = str_repeat('😀', 99993);
        $out = HtmlSanitizer::clean('<p>'.$text.'</p>');

        $this->assertSame(99993, mb_strlen(strip_tags($out)));
    }

    public function test_a_link_with_a_refused_href_is_unwrapped_keeping_its_text(): void
    {
        $out = HtmlSanitizer::clean('<p><a href="javascript:alert(1)">bad</a> <a href="//evil.test/x">proto</a> <a href="/ok">good</a></p>');

        $this->assertStringContainsString('bad', $out);
        $this->assertStringContainsString('proto', $out);
        $this->assertStringNotContainsString('javascript', $out);
        $this->assertStringNotContainsString('evil.test', $out);
        $this->assertSame(1, substr_count($out, '<a '));
        $this->assertStringContainsString('<a href="/ok"', $out);
    }

    public function test_fragment_hrefs_are_allowed_but_malformed_ones_are_not(): void
    {
        $out = HtmlSanitizer::clean('<a href="#section-1">ok</a><a href="#bad value!">no</a><a href="#">empty</a>');

        $this->assertStringContainsString('href="#section-1"', $out);
        $this->assertSame(1, substr_count($out, '<a '));
        $this->assertStringContainsString('no', $out);
    }
}
