<?php

namespace App\Services\Seo;

use App\DTOs\SeoMeta;
use App\Models\Language;
use App\Models\Page;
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

    private const DESCRIPTION_LIMIT = 160;

    public function __construct(
        private readonly SettingService $settings,
        private readonly PageService $pages,
        private readonly FaqService $faqs,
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

        if ($path === '/admin' || str_starts_with($path, '/admin/')) {
            return $this->fromSettings($path, 'home', $seo, noindex: true, bareTitle: true);
        }

        if (isset(self::SEO_PAGE_PATHS[$path])) {
            $key = self::SEO_PAGE_PATHS[$path];

            return $this->fromSettings($path, $key, $seo, jsonLd: $key === 'faq' ? $this->faqJsonLd($locale) : null);
        }

        $slug = $this->slugFor($path);

        if ($slug !== null) {
            $page = $this->pageFor($slug);
            $canonical = $page !== null ? $page->storefrontPath() : $path;

            return $this->fromSettings($canonical, 'about', $seo, page: $page, locale: $locale, pageRequired: true);
        }

        if ($path === '/pages' || str_starts_with($path, '/pages/')) {
            return $this->fromSettings($path, 'home', $seo, locale: $locale, pageRequired: true);
        }

        // Unknown storefront path: the SPA renders its own 404 (HTTP 200), but it must not be indexed or get its own canonical.
        return $this->fromSettings('/', 'home', $seo, noindex: true);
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
            if (Page::pathFor($slug) === $path) {
                return $slug;
            }
        }

        if (preg_match('#^/pages/([^/]+)$#', $path, $m) === 1) {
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
            return new SeoMeta(
                title: (string) ($seo['default_title_display'] ?? ''),
                description: (string) ($seo['default_description_display'] ?? ''),
                canonical: $canonical,
                image: $defaultImage,
                noindex: true,
                status: 404,
            );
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
