<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\File;

class PublishSpaCommand extends Command
{
    protected $signature = 'spa:publish
        {--source= : Build directory (defaults to config spa.source)}
        {--no-prune : Keep files of earlier builds that the new build no longer contains}';

    protected $description = 'Publish the React build: assets into public/, index.html into the SPA index path, then prune stale build files';

    public function handle(): int
    {
        $source = rtrim((string) ($this->option('source') ?: config('spa.source')), '\\/');

        if (! is_file($source.DIRECTORY_SEPARATOR.'index.html')) {
            $this->error("No build found: {$source}".DIRECTORY_SEPARATOR.'index.html is missing. Run `npm run build` in frontend/ first.');

            return self::FAILURE;
        }

        $html = (string) file_get_contents($source.DIRECTORY_SEPARATOR.'index.html');
        $start = substr_count($html, '<!--seo:start-->');
        $end = substr_count($html, '<!--seo:end-->');

        if ($start !== 1 || $end !== 1 || strpos($html, '<!--seo:start-->') > strpos($html, '<!--seo:end-->')) {
            $this->error('index.html must contain exactly one <!--seo:start-->...<!--seo:end--> pair.');

            return self::FAILURE;
        }

        $public = rtrim((string) config('spa.public_path'), '\\/');
        $protected = array_map('strtolower', (array) config('spa.protected_public_files'));
        $copied = 0;
        $skipped = 0;
        $published = [];

        foreach (File::allFiles($source, true) as $file) {
            $relative = str_replace('\\', '/', $file->getRelativePathname());

            if ($relative === 'index.html') {
                continue;
            }

            if (in_array(strtolower($relative), $protected, true) || str_contains('/'.$relative, '/../')) {
                $skipped++;

                continue;
            }

            $target = $public.'/'.$relative;
            File::ensureDirectoryExists(dirname($target));
            File::copy($file->getPathname(), $target);
            $published[] = $relative;
            $copied++;
        }

        $index = (string) config('spa.index_path');
        File::ensureDirectoryExists(dirname($index));
        File::copy($source.DIRECTORY_SEPARATOR.'index.html', $index);

        // Always under storage (config), never next to a possibly web-served index: the manifest drives the prune.
        $manifest = (string) config('spa.publish_manifest');
        File::ensureDirectoryExists(dirname($manifest));
        $pruned = $this->option('no-prune') ? 0 : $this->prune($public, $published, $this->previouslyPublished($manifest, $public), $protected);
        file_put_contents($manifest, json_encode($published, JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT));

        $this->info("Published {$copied} file(s) to {$public} ({$skipped} protected skipped, {$pruned} stale pruned); index written to {$index}.");

        return self::SUCCESS;
    }

    /**
     * Deletes stale build files only: files the previous publish wrote (its manifest) plus anything inside the
     * directories the build fully owns (`spa.owned_public_directories`, Vite's hashed `assets/`), that the new build
     * no longer contains. Protected files, `storage/` and anything that is not a plain relative path stay untouched.
     *
     * @param  list<string>  $current
     * @param  list<string>  $previous
     * @param  list<string>  $protected
     */
    private function prune(string $public, array $current, array $previous, array $protected): int
    {
        $candidates = $previous;
        foreach ((array) config('spa.owned_public_directories') as $directory) {
            $directory = trim(str_replace('\\', '/', (string) $directory), '/');
            if ($this->isSafeRelative($directory) && is_dir($public.'/'.$directory) && ! is_link($public.'/'.$directory)) {
                foreach (File::allFiles($public.'/'.$directory) as $file) {
                    $candidates[] = $directory.'/'.str_replace('\\', '/', $file->getRelativePathname());
                }
            }
        }

        $keep = array_flip($current);
        $pruned = 0;
        foreach (array_unique($candidates) as $relative) {
            if (isset($keep[$relative]) || ! $this->isSafeRelative($relative) || in_array(strtolower($relative), $protected, true)) {
                continue;
            }

            $path = $public.'/'.$relative;
            if (is_file($path) && ! is_link($path)) {
                File::delete($path);
                $pruned++;
            }
        }

        return $pruned;
    }

    /** @return list<string> */
    private function previouslyPublished(string $manifest, string $public): array
    {
        if (! is_file($manifest)) {
            return [];
        }

        $list = json_decode((string) file_get_contents($manifest), true);

        return is_array($list) ? array_values(array_filter($list, 'is_string')) : [];
    }

    /** A plain path below the web root: no traversal, no absolute/drive path, never the uploads symlink `storage/`. */
    private function isSafeRelative(string $relative): bool
    {
        if ($relative === '' || str_contains($relative, '\\') || str_starts_with($relative, '/') || preg_match('#^[A-Za-z]:#', $relative) === 1) {
            return false;
        }

        $segments = explode('/', $relative);
        if (in_array('..', $segments, true) || in_array('.', $segments, true) || in_array('', $segments, true)) {
            return false;
        }

        return strtolower($segments[0]) !== 'storage';
    }
}
