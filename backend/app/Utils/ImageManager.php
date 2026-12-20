<?php

namespace App\Utils;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use InvalidArgumentException;
use RuntimeException;
use Throwable;

class ImageManager
{
    /** Mirrors the upload FormRequests (jpg, png, webp; ico for the favicon): nothing else reaches the disk. */
    private const ALLOWED_EXTENSIONS = ['png', 'jpg', 'webp', 'ico'];

    public function upload(string $directory, UploadedFile $file): string
    {
        $directory = $this->normalizeDirectory($directory);
        // The extension comes from the detected content type, never from the client file name.
        $extension = strtolower((string) ($file->guessExtension() ?? ''));
        $extension = $extension === 'jpeg' ? 'jpg' : ($extension === 'vnd.microsoft.icon' || $extension === 'x-icon' ? 'ico' : $extension);
        if (! in_array($extension, self::ALLOWED_EXTENSIONS, true)) {
            throw new InvalidArgumentException('Unsupported image type.');
        }

        $name = time().'_'.uniqid().'.'.$extension;
        $path = $directory === '' ? $name : $directory.'/'.$name;

        $stored = Storage::disk(self::disk())->putFileAs($directory, $file, $name);

        if ($stored === false) {
            throw new RuntimeException('Failed to write the uploaded file to storage.');
        }

        return $path;
    }

    /** Uploads the new file first, then removes the old one; if the old one cannot be removed, the new one is not orphaned. */
    public function replace(?string $oldPath, string $directory, UploadedFile $file): string
    {
        $new = $this->upload($directory, $file);

        try {
            $this->delete($oldPath);
        } catch (Throwable $e) {
            $this->delete($new);

            throw $e;
        }

        return $new;
    }

    public function delete(?string $path): void
    {
        if ($path === null || $path === '' || $this->isRemote($path)) {
            return;
        }

        $path = $this->normalize($this->assertSafe($path));

        if ($path === $this->normalize((string) config('media.default_image'))) {
            return;
        }

        Storage::disk(self::disk())->delete($path);
    }

    public static function url(?string $path): ?string
    {
        if ($path === null || $path === '') {
            return null;
        }

        if (preg_match('#^https?://#i', $path)) {
            return $path;
        }

        return Storage::disk(self::disk())->url($path);
    }

    private static function disk(): string
    {
        return (string) config('media.disk', 'public');
    }

    private function isRemote(string $path): bool
    {
        return (bool) preg_match('#^https?://#i', $path);
    }

    private function assertSafe(string $path): string
    {
        if (
            str_contains($path, '\\')
            || preg_match('#^[A-Za-z]:#', $path) === 1
            || str_starts_with($path, '/')
            || str_contains($path, "\0")
            || in_array('..', explode('/', $path), true)
        ) {
            throw new InvalidArgumentException('Unsafe storage path.');
        }

        return $path;
    }

    private function normalize(string $path): string
    {
        $parts = array_filter(explode('/', $path), fn (string $p) => $p !== '' && $p !== '.');

        return implode('/', $parts);
    }

    private function normalizeDirectory(string $directory): string
    {
        $directory = trim($directory);

        if ($directory === '') {
            return '';
        }

        return $this->normalize($this->assertSafe($directory));
    }
}
