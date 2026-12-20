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
            'spa.publish_manifest' => $this->root.'/manifest/published.json',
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

    public function test_prunes_stale_build_files_but_never_foreign_or_protected_ones(): void
    {
        file_put_contents($this->root.'/dist/index.html', '<!--seo:start--><!--seo:end-->');
        file_put_contents($this->root.'/dist/assets/app-OLD.js', 'old');
        file_put_contents($this->root.'/dist/old-icon.svg', 'old');
        file_put_contents($this->root.'/dist/icon.svg', 'svg');
        $this->artisan('spa:publish', ['--source' => $this->root.'/dist'])->assertSuccessful();

        // Files the web root holds that this command never published.
        File::ensureDirectoryExists($this->root.'/public/storage/products');
        file_put_contents($this->root.'/public/storage/products/p.png', 'upload');
        file_put_contents($this->root.'/public/.htaccess', 'rules');
        file_put_contents($this->root.'/public/index.php', 'front');
        file_put_contents($this->root.'/public/robots.txt', 'robots');
        file_put_contents($this->root.'/public/google123.html', 'verification');
        File::ensureDirectoryExists($this->root.'/public/build');
        file_put_contents($this->root.'/public/build/manifest.json', '{}');
        // A stale hashed chunk from before the publish manifest existed: assets/ is owned by the SPA build.
        file_put_contents($this->root.'/public/assets/legacy-123.js', 'legacy');

        // The next build replaces the hashed bundle and drops a top-level file.
        File::delete([$this->root.'/dist/assets/app-OLD.js', $this->root.'/dist/old-icon.svg']);
        file_put_contents($this->root.'/dist/assets/app-NEW.js', 'new');
        $this->artisan('spa:publish', ['--source' => $this->root.'/dist'])->assertSuccessful();

        $this->assertFileExists($this->root.'/public/assets/app-NEW.js');
        $this->assertFileExists($this->root.'/public/icon.svg');
        $this->assertFileDoesNotExist($this->root.'/public/assets/app-OLD.js');
        $this->assertFileDoesNotExist($this->root.'/public/old-icon.svg');
        $this->assertFileDoesNotExist($this->root.'/public/assets/legacy-123.js');
        foreach (['storage/products/p.png', '.htaccess', 'index.php', 'robots.txt', 'google123.html', 'build/manifest.json'] as $foreign) {
            $this->assertFileExists($this->root.'/public/'.$foreign, $foreign);
        }
    }

    public function test_a_tampered_publish_manifest_cannot_delete_protected_or_outside_files(): void
    {
        file_put_contents($this->root.'/dist/index.html', '<!--seo:start--><!--seo:end-->');
        file_put_contents($this->root.'/public/index.php', 'front');
        file_put_contents($this->root.'/public/.htaccess', 'rules');
        File::ensureDirectoryExists($this->root.'/public/storage');
        file_put_contents($this->root.'/public/storage/a.png', 'upload');
        file_put_contents($this->root.'/outside.txt', 'outside');
        File::ensureDirectoryExists($this->root.'/manifest');
        file_put_contents($this->root.'/manifest/published.json', json_encode(['index.php', '.htaccess', 'storage/a.png', '../outside.txt', 'assets/../../outside.txt']));

        $this->artisan('spa:publish', ['--source' => $this->root.'/dist'])->assertSuccessful();

        $this->assertFileExists($this->root.'/public/index.php');
        $this->assertFileExists($this->root.'/public/.htaccess');
        $this->assertFileExists($this->root.'/public/storage/a.png');
        $this->assertFileExists($this->root.'/outside.txt');
    }

    public function test_the_manifest_is_never_written_next_to_the_index(): void
    {
        file_put_contents($this->root.'/dist/index.html', '<!--seo:start--><!--seo:end-->');
        config(['spa.index_path' => $this->root.'/public/spa-index.html']);

        $this->artisan('spa:publish', ['--source' => $this->root.'/dist'])->assertSuccessful();

        $this->assertFileDoesNotExist($this->root.'/public/published.json');
        $this->assertFileExists($this->root.'/manifest/published.json');
    }

    public function test_no_prune_keeps_stale_files(): void
    {
        file_put_contents($this->root.'/dist/index.html', '<!--seo:start--><!--seo:end-->');
        File::ensureDirectoryExists($this->root.'/public/assets');
        file_put_contents($this->root.'/public/assets/legacy-123.js', 'legacy');

        $this->artisan('spa:publish', ['--source' => $this->root.'/dist', '--no-prune' => true])->assertSuccessful();

        $this->assertFileExists($this->root.'/public/assets/legacy-123.js');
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
