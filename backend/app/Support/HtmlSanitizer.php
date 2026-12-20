<?php

namespace App\Support;

use App\Utils\ImageManager;
use Symfony\Component\HtmlSanitizer\HtmlSanitizer as SymfonySanitizer;
use Symfony\Component\HtmlSanitizer\HtmlSanitizerConfig;

/**
 * Allowlist sanitizer for admin-authored CMS HTML. Everything outside the allowlist
 * (scripts, event handlers, style, iframe, svg, data: URLs, foreign-host images) is dropped.
 */
class HtmlSanitizer
{
    public const MAX_LENGTH = 100000;

    private const TEXT_ELEMENTS = ['h2', 'h3', 'h4', 'p', 'br', 'strong', 'b', 'em', 'i', 'u', 'ul', 'ol', 'li', 'blockquote', 'hr'];

    public static function clean(string $html): string
    {
        $clean = (new SymfonySanitizer(self::config()))->sanitize($html);

        $clean = (string) preg_replace_callback('#<(a|img)\b[^>]*>#i', self::filterRelativeUrls(...), $clean);

        // A link whose href was refused is unwrapped: its text stays, the tag goes.
        $clean = (string) preg_replace('#<a\b(?![^>]*\shref=)[^>]*>(.*?)</a>#is', '$1', $clean);

        // An image whose src was refused would be left as a bare <img />: drop it.
        return (string) preg_replace('#<img\s*(?:alt="[^"]*"\s*)?/?>#i', '', $clean);
    }

    /**
     * Symfony accepts any relative URL, including `//host` and `/\host` (both resolve to another origin).
     * Keep only site-internal links (`/path`) and relative images under the media disk public path.
     *
     * @param  array<int, string>  $match
     */
    private static function filterRelativeUrls(array $match): string
    {
        $isImage = strtolower($match[1]) === 'img';
        $attribute = $isImage ? 'src' : 'href';

        return (string) preg_replace_callback('#\s'.$attribute.'="([^"]*)"#i', function (array $m) use ($isImage): string {
            $url = html_entity_decode($m[1], ENT_QUOTES | ENT_HTML5);

            // Absolute URLs (scheme present) were already validated by the sanitizer (scheme and host);
            // an image must additionally sit under the media path, so `/api/...` on the same host is refused.
            if (preg_match('#^[a-z][a-z0-9+.\-]*:#i', $url) === 1) {
                $path = parse_url($url, PHP_URL_PATH);

                return ! $isImage || (is_string($path) && self::isMediaPath($path)) ? $m[0] : '';
            }

            if (! $isImage && preg_match('/^#[A-Za-z0-9_-]{1,100}$/', $url) === 1) {
                return $m[0];
            }

            $internal = str_starts_with($url, '/') && ! str_starts_with($url, '//') && ! str_contains($url, '\\')
                && preg_match('#[\x00-\x1f\x7f]#', $url) !== 1;

            if ($internal && $isImage) {
                $internal = self::isMediaPath((string) strtok($url, '?#'));
            }

            return $internal ? $m[0] : '';
        }, $match[0]);
    }

    /** Percent-encoded dots are decoded first, so `%2e%2e` cannot climb out of the media directory. */
    private static function isMediaPath(string $path): bool
    {
        for ($i = 0; $i < 3 && str_contains($path, '%'); $i++) {
            $path = rawurldecode($path);
        }

        if (str_contains($path, '\\') || preg_match('#[\x00-\x1f\x7f]#', $path) === 1) {
            return false;
        }

        foreach (explode('/', $path) as $segment) {
            if ($segment === '.' || $segment === '..') {
                return false;
            }
        }

        $prefix = self::mediaPathPrefix();

        // A disk served from the site root would make every same-host path (`/api/...`) count as media: refuse.
        return $prefix !== '/' && str_starts_with($path, $prefix);
    }

    /** The URL path of the media disk, e.g. `/storage/`. Pure string work: dirname() is platform-dependent. */
    private static function mediaPathPrefix(): string
    {
        $path = parse_url((string) ImageManager::url('x'), PHP_URL_PATH);
        $path = is_string($path) ? $path : '/';

        return rtrim(substr($path, 0, (int) strrpos($path, '/')), '/').'/';
    }

    private static function config(): HtmlSanitizerConfig
    {
        $config = (new HtmlSanitizerConfig)
            // Length is validated upstream; 4 bytes per character so valid input is never silently truncated.
            ->withMaxInputLength(self::MAX_LENGTH * 4)
            ->allowLinkSchemes(['https', 'mailto', 'tel'])
            ->allowRelativeLinks()
            ->allowMediaSchemes(self::mediaSchemes())
            ->allowRelativeMedias()
            ->allowMediaHosts(self::mediaHosts())
            ->allowElement('a', ['href'])
            ->allowElement('img', ['src', 'alt'])
            ->forceAttribute('a', 'rel', 'noopener noreferrer');

        foreach (self::TEXT_ELEMENTS as $element) {
            $config = $config->allowElement($element);
        }

        return $config;
    }

    /** @return list<string> */
    private static function mediaSchemes(): array
    {
        // http is accepted only for local development; the host allowlist still restricts where from.
        $httpAllowed = app()->environment(['local', 'testing'])
            && str_starts_with((string) config('app.url'), 'http://');

        return $httpAllowed ? ['https', 'http'] : ['https'];
    }

    /** @return list<string> */
    private static function mediaHosts(): array
    {
        $hosts = [];

        foreach ([config('app.url'), ImageManager::url('x')] as $url) {
            $host = is_string($url) ? parse_url($url, PHP_URL_HOST) : null;

            if (is_string($host) && $host !== '') {
                $hosts[] = strtolower($host);
            }
        }

        return array_values(array_unique($hosts));
    }
}
