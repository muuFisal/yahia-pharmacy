<?php

namespace App\Http\Controllers\Web;

use App\Http\Controllers\Controller;
use App\Services\Seo\SeoHeadRenderer;
use App\Services\Seo\SeoMetaResolver;
use Illuminate\Http\Response;
use Throwable;

class SpaController extends Controller
{
    private const MARKERS = '/<!--seo:start-->.*?<!--seo:end-->/s';

    public function __construct(private readonly SeoMetaResolver $resolver, private readonly SeoHeadRenderer $renderer) {}

    public function show(string $path = ''): Response
    {
        $index = (string) config('spa.index_path');

        if (! is_file($index)) {
            return response('Frontend build not published (php artisan spa:publish)', 503, ['Content-Type' => 'text/plain; charset=UTF-8']);
        }

        $html = (string) file_get_contents($index);

        try {
            $meta = $this->resolver->resolve('/'.$path);
            $head = "<!--seo:start-->\n    ".$this->renderer->render($meta)."\n    <!--seo:end-->";
        } catch (Throwable $e) {
            // A metadata failure must never take the storefront down: log it and serve the index with its default head block.
            report($e);

            return response($html, 200, ['Content-Type' => 'text/html; charset=UTF-8', 'Cache-Control' => 'no-cache']);
        }

        if (preg_match(self::MARKERS, $html) === 1) {
            // The first block carries the head; any further (duplicated) block is dropped.
            $first = true;
            $html = (string) preg_replace_callback(self::MARKERS, function () use (&$first, $head): string {
                $out = $first ? $head : '';
                $first = false;

                return $out;
            }, $html);
        } else {
            $html = (string) preg_replace_callback('#</head>#i', fn (): string => $head."\n  </head>", $html, 1);
        }

        return response($html, $meta->status, ['Content-Type' => 'text/html; charset=UTF-8', 'Cache-Control' => 'no-cache']);
    }
}
