<?php

namespace Tests\Feature\Seo;

use Tests\TestCase;

class RobotsTest extends TestCase
{
    public function test_robots_txt(): void
    {
        config(['app.url' => 'http://yahia-pharmacy.test/']);

        $response = $this->get('/robots.txt')->assertOk();

        $this->assertStringStartsWith('text/plain', $response->headers->get('Content-Type'));
        $this->assertSame(
            "User-agent: *\nDisallow: /admin\nDisallow: /api\n\nSitemap: http://yahia-pharmacy.test/sitemap.xml\n",
            $response->getContent(),
        );
    }
}
