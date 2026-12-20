<?php

namespace App\Services\Seo;

use App\DTOs\SeoMeta;
use App\Models\Language;
use App\Models\Page;
use App\Services\Catalog\CategoryService;
use App\Services\Catalog\ProductService;
use App\Services\Content\FaqService;
use App\Services\Content\PageService;
use App\Services\Settings\SettingService;
use App\Utils\ImageManager;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Support\Str;

/** Resolves the head metadata of a storefront path. Always renders in the default language (crawlers send no preference). */
class SeoMetaResolver
{
    private const SEO_PAGE_PATHS = ['/' => 'home', '/products' => 'products', '/contact' => 'contact', '/faq' => 'faq'];

    /**
     * SPA routes with no head of their own (`frontend/src/app/routes.tsx`): served 200 + noindex with the defaults.
     * Every other path the resolver does not know is the SPA's catch-all 404 page, so it is answered 404.
     */
    private const CLIENT_ONLY_PATHS = ['/cart', '/cart/success', '/dashboard'];

    private const DESCRIPTION_LIMIT = 160;

    public function __construct(
        private readonly SettingService $settings,
        private readonly PageService $pages,
        private readonly FaqService $faqs,
        private readonly ProductService $products,
        private readonly CategoryService $categories,
    ) {}

    public function resolve(string $path): SeoMeta
    {
        $path = self::normalize($path);
        $locale = Language::getDefaultCode();
        $payload = $this->settings->publicPayload($locale);
        $seo = $payload['seo'] ?? [];

        // A brand without a configured default title still gets a meaningful <title>.
        if (trim((string) ($seo['default_title_display'] ?? '')) === '') {
            $seo['default_title_display'] = (string) ($payload['identity']['brand_name_display'] ?? '');
        }

        // React Router matches routes case-insensitively (`/Products` renders the products page), so the known
        // paths are matched the same way; slugs keep their original case for the lookups.
        $route = strtolower($path);

        if ($route === '/admin' || str_starts_with($route, '/admin/')) {
            return $this->fromSettings($path, 'home', $seo, noindex: true, bareTitle: true);
        }

        if (isset(self::SEO_PAGE_PATHS[$route])) {
            $key = self::SEO_PAGE_PATHS[$route];

            return $this->fromSettings($route, $key, $seo, jsonLd: $key === 'faq' ? $this->faqJsonLd($locale) : null);
        }

        if (preg_match('#^/products/([^/]+)$#i', $path, $m) === 1) {
            return $this->productMeta('/products/'.$m[1], $m[1], $seo, $locale, $payload['platform']['currency_code'] ?? null);
        }

        if (preg_match('#^/categories/([^/]+)$#i', $path, $m) === 1) {
            return $this->categoryMeta('/categories/'.$m[1], $m[1], $seo, $locale);
        }

        $slug = $this->slugFor($path);

        if ($slug !== null) {
            $page = $this->pageFor($slug);
            $canonical = $page !== null ? $page->storefrontPath() : $path;

            return $this->fromSettings($canonical, 'about', $seo, page: $page, locale: $locale, pageRequired: true);
        }

        if ($route === '/pages' || str_starts_with($route, '/pages/')) {
            return $this->fromSettings($path, 'home', $seo, locale: $locale, pageRequired: true);
        }

        if (in_array($route, self::CLIENT_ONLY_PATHS, true)) {
            return $this->fromSettings('/', 'home', $seo, noindex: true);
        }

        // Unknown storefront path: the SPA renders its not-found page. Answer 404 with the same title it shows, noindex,
        // and the home canonical (an unknown path must not get its own).
        return $this->notFoundMeta('/', $seo);
    }

    /** Percent-encodes each segment so the canonical, og:url and sitemap <loc> are valid URLs for any slug. */
    public static function encodePath(string $path): string
    {
        return implode('/', array_map('rawurlencode', explode('/', $path)));
    }

    public static function normalize(string $path): string
    {
        $path = (string) strtok($path, '?#');
        $path = '/'.trim(preg_replace('#/+#', '/', $path) ?? '', '/');

        return $path;
    }

    /** Page slug for a content path (system aliases and `/pages/{slug}`), null for anything else. */
    private function slugFor(string $path): ?string
    {
        foreach (Page::SYSTEM_SLUGS as $slug) {
            if (Page::pathFor($slug) === strtolower($path)) {
                return $slug;
            }
        }

        if (preg_match('#^/pages/([^/]+)$#i', $path, $m) === 1) {
            return $m[1];
        }

        return null;
    }

    private function pageFor(string $slug): ?Page
    {
        try {
            return $this->pages->findPublishedBySlug($slug);
        } catch (ModelNotFoundException) {
            return null;
        }
    }

    /**
     * @param  array<string, mixed>  $seo
     * @param  array<string, mixed>|null  $jsonLd
     */
    private function fromSettings(
        string $path,
        string $key,
        array $seo,
        bool $noindex = false,
        ?array $jsonLd = null,
        ?Page $page = null,
        ?string $locale = null,
        bool $pageRequired = false,
        bool $bareTitle = false,
    ): SeoMeta {
        $canonical = $this->absolute(self::encodePath($path));
        $defaultImage = $this->absolute($seo['og_image_url'] ?? null);

        if ($pageRequired && $page === null) {
            return $this->notFoundMeta($path, $seo);
        }

        if ($page !== null) {
            $metaTitle = $this->filled($page->getTranslation('meta_title', (string) $locale, false));
            // An explicit meta title is the full title (it may already carry the brand); the template wraps only the plain page title.
            $title = $metaTitle ?? $this->title($seo, $page->getTranslation('title', (string) $locale));
            $description = $this->filled($page->getTranslation('meta_description', (string) $locale, false))
                ?? Str::limit(trim((string) preg_replace('/\s+/u', ' ', strip_tags(html_entity_decode($page->getTranslation('content', (string) $locale), ENT_QUOTES | ENT_HTML5)))), self::DESCRIPTION_LIMIT, '');
            $image = $page->og_image !== null ? $this->absolute(ImageManager::url($page->og_image)) : $defaultImage;

            return new SeoMeta(
                title: $title,
                description: $description !== '' ? $description : (string) ($seo['default_description_display'] ?? ''),
                canonical: $canonical,
                image: $image,
                type: 'article',
            );
        }

        $entry = $seo['pages_display'][$key] ?? [];
        $isHome = $bareTitle || ($key === 'home' && $path === '/');
        $title = ($bareTitle ? null : $this->filled($entry['title'] ?? null)) ?? (string) ($seo['default_title_display'] ?? '');

        return new SeoMeta(
            title: $isHome ? $title : $this->title($seo, $title),
            description: $this->filled($entry['description'] ?? null) ?? (string) ($seo['default_description_display'] ?? ''),
            canonical: $canonical,
            image: $defaultImage,
            noindex: $noindex,
            jsonLd: $jsonLd,
        );
    }

    /** @param  array<string, mixed>  $seo */
    private function productMeta(string $path, string $slug, array $seo, string $locale, mixed $currency): SeoMeta
    {
        try {
            $product = $this->products->findVisibleBySlug($slug);
        } catch (ModelNotFoundException) {
            return $this->notFoundMeta($path, $seo);
        }

        $name = (string) $product->getTranslation('name', $locale);
        $categoryName = (string) $product->category->getTranslation('name', $locale);
        $description = $this->plainText((string) $product->getTranslation('description', $locale), self::DESCRIPTION_LIMIT);
        $description = $description !== '' ? $description : trim($name.' – '.$categoryName);
        $canonicalPath = $product->storefrontPath();
        $canonical = $this->absolute(self::encodePath($canonicalPath));

        $images = array_values(array_filter(array_map(
            fn (?string $url): ?string => $this->absolute($url),
            [ImageManager::url($product->image), ...$product->images->map(fn ($image): ?string => ImageManager::url($image->path))->all()],
        )));
        $brand = $this->filled($product->getTranslation('brand', $locale, false));

        $jsonLd = array_filter([
            '@context' => 'https://schema.org',
            '@type' => 'Product',
            'name' => $name,
            'image' => $images !== [] ? $images : null,
            'description' => $description,
            'sku' => $product->sku,
            'brand' => $brand !== null ? ['@type' => 'Brand', 'name' => $brand] : null,
            'category' => $categoryName !== '' ? $categoryName : null,
            // An Offer is only valid with a currency: without the platform.currency_code setting it is left out.
            'offers' => is_string($currency) && $currency !== '' ? [
                '@type' => 'Offer',
                'price' => (string) $product->price,
                'priceCurrency' => $currency,
                'availability' => $product->in_stock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
                'url' => $canonical,
            ] : null,
        ], fn (mixed $value): bool => $value !== null);

        return new SeoMeta(
            title: $this->title($seo, $name),
            description: $description,
            canonical: $canonical,
            image: $images[0] ?? $this->absolute($seo['og_image_url'] ?? null),
            type: 'product',
            jsonLd: $jsonLd,
        );
    }

    /** @param  array<string, mixed>  $seo */
    private function categoryMeta(string $path, string $slug, array $seo, string $locale): SeoMeta
    {
        try {
            $category = $this->categories->findActiveBySlug($slug);
        } catch (ModelNotFoundException) {
            return $this->notFoundMeta($path, $seo);
        }

        $name = (string) $category->getTranslation('name', $locale);
        $canonical = $this->absolute(self::encodePath($category->storefrontPath()));
        $fallback = $this->filled(($seo['pages_display']['products'] ?? [])['description'] ?? null) ?? (string) ($seo['default_description_display'] ?? '');
        $description = $this->plainText((string) $category->getTranslation('description', $locale), self::DESCRIPTION_LIMIT);

        return new SeoMeta(
            title: $this->title($seo, $name),
            description: $description !== '' ? $description : $fallback,
            canonical: $canonical,
            image: $this->absolute(ImageManager::url($category->image)) ?? $this->absolute($seo['og_image_url'] ?? null),
            jsonLd: [
                '@context' => 'https://schema.org',
                '@type' => 'BreadcrumbList',
                'itemListElement' => [
                    ['@type' => 'ListItem', 'position' => 1, 'name' => __('seo.breadcrumb_home', [], $locale), 'item' => $this->absolute('/')],
                    ['@type' => 'ListItem', 'position' => 2, 'name' => __('seo.breadcrumb_products', [], $locale), 'item' => $this->absolute('/products')],
                    ['@type' => 'ListItem', 'position' => 3, 'name' => $name, 'item' => $canonical],
                ],
            ],
        );
    }

    /**
     * Any 404 (unknown path, hidden or missing catalog URL, missing CMS page): noindex, the site's default description,
     * and the title the SPA's not-found page sets ("page not found | site"), in the default language.
     *
     * @param  array<string, mixed>  $seo
     */
    private function notFoundMeta(string $path, array $seo): SeoMeta
    {
        $locale = Language::getDefaultCode();
        $site = trim((string) ($this->settings->publicPayload($locale)['identity']['brand_name_display'] ?? ''));

        return new SeoMeta(
            title: $site !== '' ? __('seo.not_found_title', ['site' => $site], $locale) : __('seo.not_found', [], $locale),
            description: (string) ($seo['default_description_display'] ?? ''),
            canonical: $this->absolute(self::encodePath($path)),
            image: $this->absolute($seo['og_image_url'] ?? null),
            noindex: true,
            status: 404,
        );
    }

    private function plainText(string $value, int $limit): string
    {
        return Str::limit(trim((string) preg_replace('/\s+/u', ' ', $value)), $limit, '');
    }

    /** @param  array<string, mixed>  $seo */
    private function title(array $seo, string $title): string
    {
        $template = (string) ($seo['title_template_display'] ?? '');

        return str_contains($template, '%s') ? str_replace('%s', $title, $template) : $title;
    }

    private function filled(mixed $value): ?string
    {
        return is_string($value) && trim($value) !== '' ? trim($value) : null;
    }

    private function absolute(?string $url): ?string
    {
        if ($url === null || $url === '') {
            return null;
        }

        if (preg_match('#^https?://#i', $url) === 1) {
            return $url;
        }

        return rtrim((string) config('app.url'), '/').'/'.ltrim($url, '/');
    }

    /** @return array<string, mixed>|null */
    private function faqJsonLd(string $locale): ?array
    {
        $entities = [];

        foreach ($this->faqs->storefrontGroups() as $group) {
            foreach ($group['faqs'] as $faq) {
                $answer = trim((string) preg_replace('/\s+/u', ' ', strip_tags(html_entity_decode($faq->getTranslation('answer', $locale), ENT_QUOTES | ENT_HTML5))));

                $entities[] = [
                    '@type' => 'Question',
                    'name' => $faq->getTranslation('question', $locale),
                    'acceptedAnswer' => ['@type' => 'Answer', 'text' => $answer],
                ];
            }
        }

        if ($entities === []) {
            return null;
        }

        return ['@context' => 'https://schema.org', '@type' => 'FAQPage', 'mainEntity' => $entities];
    }
}
