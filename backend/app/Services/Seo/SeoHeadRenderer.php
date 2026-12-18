<?php

namespace App\Services\Seo;

use App\DTOs\SeoMeta;
use App\Models\Language;
use App\Services\Settings\SettingService;

class SeoHeadRenderer
{
    private const OG_LOCALES = ['ar' => 'ar_EG', 'en' => 'en_US'];

    private const JSON_FLAGS = JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES;

    public function __construct(private readonly SettingService $settings) {}

    public function render(SeoMeta $meta): string
    {
        $code = Language::getDefaultCode();
        $payload = $this->settings->publicPayload($code);
        $siteName = (string) ($payload['identity']['brand_name_display'] ?? '');
        $verification = $payload['seo']['search_console_verification'] ?? null;
        $locale = self::OG_LOCALES[$code] ?? $code;

        $lines = [
            '<title>'.$this->e($meta->title).'</title>',
            $this->meta('name', 'description', $meta->description),
            '<link rel="canonical" href="'.$this->e($meta->canonical).'" />',
        ];

        if ($meta->noindex) {
            $lines[] = $this->meta('name', 'robots', 'noindex');
        }

        $lines[] = $this->meta('property', 'og:type', $meta->type);
        $lines[] = $this->meta('property', 'og:title', $meta->title);
        $lines[] = $this->meta('property', 'og:description', $meta->description);
        $lines[] = $this->meta('property', 'og:url', $meta->canonical);

        if ($meta->image !== null) {
            $lines[] = $this->meta('property', 'og:image', $meta->image);
        }

        if ($siteName !== '') {
            $lines[] = $this->meta('property', 'og:site_name', $siteName);
        }

        $lines[] = $this->meta('property', 'og:locale', $locale);

        foreach (self::OG_LOCALES as $alternateCode => $alternate) {
            if ($alternateCode !== $code) {
                $lines[] = $this->meta('property', 'og:locale:alternate', $alternate);
            }
        }

        $lines[] = $this->meta('name', 'twitter:card', $meta->image !== null ? 'summary_large_image' : 'summary');
        $lines[] = $this->meta('name', 'twitter:title', $meta->title);
        $lines[] = $this->meta('name', 'twitter:description', $meta->description);

        if ($meta->image !== null) {
            $lines[] = $this->meta('name', 'twitter:image', $meta->image);
        }

        $lines[] = '<link rel="alternate" hreflang="'.$this->e($code).'" href="'.$this->e($meta->canonical).'" />';
        $lines[] = '<link rel="alternate" hreflang="x-default" href="'.$this->e($meta->canonical).'" />';

        if (is_string($verification) && $verification !== '') {
            $lines[] = $this->meta('name', 'google-site-verification', $verification);
        }

        if ($meta->jsonLd !== null) {
            $lines[] = '<script type="application/ld+json">'.json_encode($meta->jsonLd, self::JSON_FLAGS).'</script>';
        }

        return implode("\n    ", array_filter($lines, fn (string $line): bool => $line !== ''));
    }

    /** Tags with no content are left out instead of printing `content=""`. */
    private function meta(string $attribute, string $name, string $content): string
    {
        if (trim($content) === '') {
            return '';
        }

        return '<meta '.$attribute.'="'.$this->e($name).'" content="'.$this->e($content).'" />';
    }

    private function e(string $value): string
    {
        return htmlspecialchars($value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    }
}
