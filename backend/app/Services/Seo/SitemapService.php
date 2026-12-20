<?php

namespace App\Services\Seo;

use App\Models\Category;
use App\Models\Page;
use App\Models\Product;
use App\Services\Catalog\CategoryService;
use App\Services\Catalog\ProductService;
use App\Services\Content\PageService;
use Illuminate\Support\Facades\Cache;

class SitemapService
{
    public const CACHE_KEY = 'seo.sitemap.v1';

    /** Monotonic counter baked into the cache key: a build racing a clear can only write under a version that is never served again. */
    public const VERSION_KEY = 'seo.sitemap.version';

    private const TTL_SECONDS = 3600;

    private const STATIC_PATHS = ['/', '/products', '/contact', '/faq'];

    public function __construct(
        private readonly PageService $pages,
        private readonly CategoryService $categories,
        private readonly ProductService $products,
    ) {}

    public static function cacheKey(): string
    {
        return self::CACHE_KEY.'.'.(int) Cache::get(self::VERSION_KEY, 1);
    }

    public static function clearCache(): void
    {
        Cache::forget(self::cacheKey());
        Cache::add(self::VERSION_KEY, 1);
        Cache::increment(self::VERSION_KEY);
    }

    public function xml(): string
    {
        return Cache::remember(self::cacheKey(), self::TTL_SECONDS, fn (): string => $this->build());
    }

    private function build(): string
    {
        $entries = array_fill_keys(self::STATIC_PATHS, null);

        foreach ($this->pages->publishedForSitemap() as $page) {
            $entries[Page::pathFor($page->slug)] = $page->updated_at?->toAtomString();
        }

        foreach ($this->categories->activeForSitemap() as $category) {
            $entries[Category::pathFor($category->slug)] = $category->updated_at?->toAtomString();
        }

        foreach ($this->products->visibleForSitemap() as $product) {
            $entries[Product::pathFor($product->slug)] = $product->updated_at?->toAtomString();
        }

        $base = rtrim((string) config('app.url'), '/');
        $xml = '<?xml version="1.0" encoding="UTF-8"?>'."\n".'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'."\n";

        foreach ($entries as $path => $lastmod) {
            $xml .= '  <url><loc>'.htmlspecialchars($base.SeoMetaResolver::encodePath($path), ENT_XML1 | ENT_QUOTES, 'UTF-8').'</loc>';

            if ($lastmod !== null) {
                $xml .= '<lastmod>'.$lastmod.'</lastmod>';
            }

            $xml .= "</url>\n";
        }

        return $xml.'</urlset>'."\n";
    }
}
