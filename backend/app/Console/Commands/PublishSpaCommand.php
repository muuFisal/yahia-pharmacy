<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\File;

class PublishSpaCommand extends Command
{
    protected $signature = 'spa:publish {--source= : Build directory (defaults to config spa.source)}';

    protected $description = 'Publish the React build: assets into public/, index.html into the SPA index path';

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
            $copied++;
        }

        $index = (string) config('spa.index_path');
        File::ensureDirectoryExists(dirname($index));
        File::copy($source.DIRECTORY_SEPARATOR.'index.html', $index);

        $this->info("Published {$copied} file(s) to {$public} ({$skipped} protected skipped); index written to {$index}.");

        return self::SUCCESS;
    }
}
