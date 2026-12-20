<?php

namespace App\Services\Seo;

use App\DTOs\SeoMeta;
use App\Models\Language;
use App\Services\Settings\SettingService;
use App\Settings\SettingDefinitions;
use App\Support\ColorContrast;
use Illuminate\Foundation\Vite;
use Illuminate\Support\Str;

class SeoHeadRenderer
{
    private const JSON_FLAGS = JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES;

    /** Admin colour key => the on-colour variable derived from it (mirrors applyColors in the SPA). */
    private const ON_COLOR_VARIABLES = [
        'primary' => 'on-primary',
        'primaryContainer' => 'on-primary-container',
        'secondary' => 'on-secondary',
        'secondaryContainer' => 'on-secondary-container',
        'error' => 'on-error',
    ];

    public function __construct(private readonly SettingService $settings, private readonly Vite $vite) {}

    public function render(SeoMeta $meta): string
    {
        $code = Language::getDefaultCode();
        $payload = $this->settings->publicPayload($code);
        $siteName = (string) ($payload['identity']['brand_name_display'] ?? '');
        $verification = $payload['seo']['search_console_verification'] ?? null;
        $ogLocales = Language::ogLocales();
        $locale = $ogLocales[$code] ?? $code;
        $favicon = $payload['identity']['favicon_url'] ?? null;
        $touchIcon = $payload['identity']['logo_icon_url'] ?? null;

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

        foreach ($ogLocales as $alternateCode => $alternate) {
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

        // Client icons come from the identity settings; index.html keeps only neutral static ones.
        if (is_string($favicon) && $favicon !== '') {
            $lines[] = '<link rel="icon" href="'.$this->e($favicon).'" />';
        }

        // iOS only honours a PNG apple-touch-icon (a WebP/SVG one is ignored, or worse, shown blank), so another
        // format prints nothing and the device falls back to its own screenshot icon.
        if (is_string($touchIcon) && $touchIcon !== '' && $this->isPng($touchIcon)) {
            $lines[] = '<link rel="apple-touch-icon" href="'.$this->e($touchIcon).'" />';
        }

        $brandStyle = $this->brandStyle($payload['identity']['colors'] ?? null);
        if ($brandStyle !== '') {
            $lines[] = $brandStyle;
        }

        if (is_string($verification) && $verification !== '') {
            $lines[] = $this->meta('name', 'google-site-verification', $verification);
        }

        if ($meta->jsonLd !== null) {
            $lines[] = '<script type="application/ld+json" nonce="'.$this->nonce().'">'.json_encode($meta->jsonLd, self::JSON_FLAGS).'</script>';
        }

        return implode("\n    ", array_filter($lines, fn (string $line): bool => $line !== ''));
    }

    /**
     * The identity colors as CSS variables, so the first paint already uses the client palette (no flash of the
     * neutral bundle defaults). Same variable names as the SPA runtime (`--color-<kebab>` and `--primary-rgb`).
     * Light applies to `:root:not(.dark)`, dark to `:root.dark`; a missing dark set reuses the light one and an empty
     * one prints nothing, like the SPA. Only `#RRGGBB` values are printed: anything else is skipped, never echoed.
     */
    private function brandStyle(mixed $colors): string
    {
        if (! is_array($colors)) {
            return '';
        }

        $light = $this->colorVariables($colors['light'] ?? null);
        // Mirrors the SPA runtime (applyBranding): an absent dark set reuses the light one, but a present dark set
        // with no valid value means "no dark overrides" (bundle dark defaults), so no `.dark` rule is printed.
        $dark = is_array($colors['dark'] ?? null) ? $this->colorVariables($colors['dark']) : $light;

        $rules = [];
        if ($light !== []) {
            $rules[] = ':root:not(.dark){'.implode(';', $light).'}';
        }
        if ($dark !== []) {
            $rules[] = ':root.dark{'.implode(';', $dark).'}';
        }

        return $rules === [] ? '' : '<style id="brand-colors" nonce="'.$this->nonce().'">'.implode('', $rules).'</style>';
    }

    /**
     * @return list<string>
     */
    private function colorVariables(mixed $set): array
    {
        if (! is_array($set)) {
            return [];
        }

        $declarations = [];
        foreach (SettingDefinitions::COLOR_KEYS as $key) {
            $value = $set[$key] ?? null;
            if (! is_string($value) || preg_match(SettingDefinitions::COLOR_REGEX, $value) !== 1) {
                continue;
            }
            $declarations[] = '--color-'.Str::kebab($key).':'.$value;
            if ($key === 'primary') {
                $declarations[] = '--primary-rgb:'.implode(', ', array_map('hexdec', str_split(substr($value, 1), 2)));
            }
        }

        // Text on every admin-settable fill must stay readable whatever the client picked: white or near-black,
        // whichever has the higher WCAG contrast (same choice as the SPA's applyColors). Unset => bundle default.
        // onBackground / onSurface are admin-set directly and are left alone.
        foreach (self::ON_COLOR_VARIABLES as $key => $onVariable) {
            $value = $set[$key] ?? null;
            $onColor = is_string($value) ? ColorContrast::onColor($value) : null;
            if ($onColor !== null) {
                $declarations[] = '--color-'.$onVariable.':'.$onColor;
            }
        }

        return $declarations;
    }

    /** Tags with no content are left out instead of printing `content=""`. */
    private function meta(string $attribute, string $name, string $content): string
    {
        if (trim($content) === '') {
            return '';
        }

        return '<meta '.$attribute.'="'.$this->e($name).'" content="'.$this->e($content).'" />';
    }

    /**
     * This request's CSP nonce for the inline tags. The SecurityHeaders middleware sets it on Laravel's Vite singleton
     * when the request enters (the one nonce Laravel and its packages share) and puts the same value in the policy.
     */
    private function nonce(): string
    {
        return $this->e($this->vite->cspNonce() ?? $this->vite->useCspNonce());
    }

    private function isPng(string $url): bool
    {
        $path = parse_url($url, PHP_URL_PATH);

        return is_string($path) && strtolower(pathinfo($path, PATHINFO_EXTENSION)) === 'png';
    }

    private function e(string $value): string
    {
        return htmlspecialchars($value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    }
}
