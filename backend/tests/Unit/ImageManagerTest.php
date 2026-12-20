<?php

namespace Tests\Unit;

use App\Utils\ImageManager;
use Illuminate\Contracts\Filesystem\Filesystem;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use InvalidArgumentException;
use Mockery;
use PHPUnit\Framework\Attributes\DataProvider;
use RuntimeException;
use Tests\TestCase;

class ImageManagerTest extends TestCase
{
    private Filesystem $realDisk;

    protected function setUp(): void
    {
        parent::setUp();
        $this->realDisk = Storage::fake('public');
    }

    public function test_upload_replace_delete_removes_old_file(): void
    {
        $manager = app(ImageManager::class);

        $old = $manager->upload('products', UploadedFile::fake()->image('a.png'));
        $this->assertMatchesRegularExpression('#^products/\d+_[0-9a-f]+\.png$#', $old);
        Storage::disk('public')->assertExists($old);

        $new = $manager->replace($old, 'products', UploadedFile::fake()->image('b.jpg'));
        Storage::disk('public')->assertMissing($old);
        Storage::disk('public')->assertExists($new);

        $manager->delete($new);
        Storage::disk('public')->assertMissing($new);

        $manager->delete(null);
    }

    #[DataProvider('unsafePaths')]
    public function test_rejects_path_traversal(string $path): void
    {
        $this->expectException(InvalidArgumentException::class);

        app(ImageManager::class)->delete($path);
    }

    public static function unsafePaths(): array
    {
        return [['../x.png'], ['/etc/x'], ['a\\b'], ['a/../b.png'], ['C:/x.png'], ['c:\\x.png']];
    }

    public function test_rejects_unsafe_upload_directory(): void
    {
        $this->expectException(InvalidArgumentException::class);

        app(ImageManager::class)->upload('../evil', UploadedFile::fake()->image('a.png'));
    }

    #[DataProvider('driveLetterDirectories')]
    public function test_rejects_drive_letter_upload_directories(string $directory): void
    {
        try {
            app(ImageManager::class)->upload($directory, UploadedFile::fake()->image('a.png'));
            $this->fail("Directory {$directory} must be refused.");
        } catch (InvalidArgumentException) {
            $this->assertSame([], Storage::disk('public')->allFiles());
        }
    }

    /** @return array<int, array{string}> */
    public static function driveLetterDirectories(): array
    {
        return [['C:/uploads'], ['c:\\uploads'], ['D:']];
    }

    public function test_replace_removes_the_new_file_when_the_old_path_cannot_be_deleted(): void
    {
        try {
            app(ImageManager::class)->replace('../outside.png', 'products', UploadedFile::fake()->image('new.png'));
            $this->fail('An unsafe old path must be refused.');
        } catch (InvalidArgumentException) {
            // The new upload must not be orphaned on the disk.
            $this->assertSame([], Storage::disk('public')->allFiles());
        }
    }

    public function test_never_deletes_default_image(): void
    {
        $default = config('media.default_image');
        Storage::disk('public')->put($default, 'x');

        app(ImageManager::class)->delete($default);

        Storage::disk('public')->assertExists($default);
    }

    public function test_default_image_is_protected_from_unnormalized_paths(): void
    {
        $default = config('media.default_image');
        Storage::disk('public')->put($default, 'x');

        foreach (['./'.$default, str_replace('/', '//', $default), 'defaults/./placeholder.png'] as $variant) {
            app(ImageManager::class)->delete($variant);
            Storage::disk('public')->assertExists($default);
        }
    }

    public function test_failed_write_throws_and_replace_keeps_old_file(): void
    {
        $manager = app(ImageManager::class);
        $old = $manager->upload('products', UploadedFile::fake()->image('a.png'));

        $failing = Mockery::mock(Filesystem::class);
        $failing->shouldReceive('putFileAs')->andReturn(false);
        $failing->shouldReceive('delete')->never();
        Storage::set('public', $failing);

        try {
            $manager->replace($old, 'products', UploadedFile::fake()->image('b.png'));
            $this->fail('Expected RuntimeException');
        } catch (RuntimeException) {
            // expected
        }

        Storage::set('public', $this->realDisk);
        Storage::disk('public')->assertExists($old);
    }

    public function test_delete_never_touches_the_disk_for_remote_seed_urls(): void
    {
        $disk = Mockery::mock(Filesystem::class);
        $disk->shouldNotReceive('delete');
        Storage::set('public', $disk);

        (new ImageManager)->delete('https://images.unsplash.com/photo-1?w=400');
        (new ImageManager)->delete('HTTP://cdn.example.com/a.png');

        Storage::set('public', $this->realDisk);
        $this->addToAssertionCount(1);
    }

    public function test_url_passes_through_absolute_urls(): void
    {
        $this->assertSame('https://cdn.example.com/a.png', ImageManager::url('https://cdn.example.com/a.png'));
        $this->assertNull(ImageManager::url(null));
        $this->assertStringEndsWith('/storage/products/a.png', ImageManager::url('products/a.png'));
    }

    public function test_extension_comes_from_detected_content_not_client_name(): void
    {
        $png = $this->realUpload('evil.html', base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='));

        $path = app(ImageManager::class)->upload('products', $png);

        $this->assertStringEndsWith('.png', $path);
    }

    public function test_refuses_content_outside_the_image_allow_list(): void
    {
        $this->expectException(InvalidArgumentException::class);

        app(ImageManager::class)->upload('products', $this->realUpload('x.png', '<html><script>alert(1)</script></html>'));
    }

    public function test_refuses_gif_which_no_upload_rule_accepts(): void
    {
        $this->expectException(InvalidArgumentException::class);

        // Smallest valid GIF89a: detected as image/gif from content.
        app(ImageManager::class)->upload('products', $this->realUpload('x.png', base64_decode('R0lGODlhAQABAAAAACwAAAAAAQABAAA=')));
    }

    /** A real temp file (the fake one reports its type from the client name, which is exactly what is under test). */
    private function realUpload(string $clientName, string $content): UploadedFile
    {
        $path = tempnam(sys_get_temp_dir(), 'img');
        file_put_contents($path, $content);

        return new UploadedFile($path, $clientName, null, null, true);
    }
}
