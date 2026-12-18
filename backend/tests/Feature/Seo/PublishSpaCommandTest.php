<?php

namespace Tests\Feature\Seo;

use Illuminate\Support\Facades\File;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class PublishSpaCommandTest extends TestCase
{
    private string $root;

    protected function setUp(): void
    {
        parent::setUp();

        $this->root = sys_get_temp_dir().'/spa-publish-'.uniqid();
        File::ensureDirectoryExists($this->root.'/dist/assets');
        File::ensureDirectoryExists($this->root.'/public');

        config([
            'spa.public_path' => $this->root.'/public',
            'spa.index_path' => $this->root.'/storage/spa/index.html',
        ]);
    }

    protected function tearDown(): void
    {
        File::deleteDirectory($this->root);

        parent::tearDown();
    }

    public function test_publishes_assets_and_index(): void
    {
        file_put_contents($this->root.'/dist/index.html', '<html><!--seo:start--><!--seo:end--></html>');
        file_put_contents($this->root.'/dist/assets/app.js', 'js');
        file_put_contents($this->root.'/dist/logo.png', 'png');
        file_put_contents($this->root.'/dist/index.php', 'evil');
        file_put_contents($this->root.'/dist/robots.txt', 'x');
        file_put_contents($this->root.'/dist/sitemap.xml', 'x');
        file_put_contents($this->root.'/public/index.php', 'original');

        $this->artisan('spa:publish', ['--source' => $this->root.'/dist'])->assertSuccessful();

        $this->assertSame('<html><!--seo:start--><!--seo:end--></html>', file_get_contents($this->root.'/storage/spa/index.html'));
        $this->assertFileExists($this->root.'/public/assets/app.js');
        $this->assertFileExists($this->root.'/public/logo.png');
        $this->assertFileDoesNotExist($this->root.'/public/index.html');
        $this->assertFileDoesNotExist($this->root.'/public/robots.txt');
        $this->assertFileDoesNotExist($this->root.'/public/sitemap.xml');
        $this->assertSame('original', file_get_contents($this->root.'/public/index.php'));
    }

    public function test_fails_when_the_build_is_missing(): void
    {
        $this->artisan('spa:publish', ['--source' => $this->root.'/nope'])->assertFailed();

        $this->assertFileDoesNotExist($this->root.'/storage/spa/index.html');
    }

    #[DataProvider('badMarkers')]
    public function test_fails_unless_index_has_exactly_one_marker_pair(string $html): void
    {
        file_put_contents($this->root.'/dist/index.html', $html);
        file_put_contents($this->root.'/dist/logo.png', 'png');

        $this->artisan('spa:publish', ['--source' => $this->root.'/dist'])->assertFailed();

        $this->assertFileDoesNotExist($this->root.'/public/logo.png');
        $this->assertFileDoesNotExist($this->root.'/storage/spa/index.html');
    }

    /** @return array<string, array{string}> */
    public static function badMarkers(): array
    {
        return [
            'missing' => ['<html></html>'],
            'duplicated' => ['<!--seo:start--><!--seo:end--><!--seo:start--><!--seo:end-->'],
            'reversed' => ['<!--seo:end--><!--seo:start-->'],
            'start only' => ['<!--seo:start-->'],
        ];
    }
}
