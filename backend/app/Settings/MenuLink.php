<?php

namespace App\Settings;

use App\Models\Category;
use App\Models\Page;

/**
 * Admin-entered menu links (navigation group). A link is one of:
 * - `route`: a fixed storefront path from the allow-list, or `/categories/{slug}` of an active category;
 * - `page`: the slug of a published CMS page (its public path comes from Page::pathFor);
 * - `url`: an absolute `https://` URL (never javascript:, data:, http: or protocol-relative).
 *
 * Page and category targets are checked against the live CMS / catalog both on save and when the public
 * payload is built: a link whose target is gone gets no href and is dropped from the public menu.
 */
final class MenuLink
{
    public const TYPES = ['route', 'page', 'url'];

    /** Storefront paths a `route` link may point at (besides a category). */
    public const ROUTES = ['/', '/products', '/about', '/contact', '/faq', '/cart'];

    public const URL_MAX = 500;

    public const HTTPS_URL = '/^https:\/\/[^\s<>"\'\\\\]+$/i';

    /** The category slug of a `/categories/{slug}` route, or null for any other value. */
    public static function categorySlug(string $value): ?string
    {
        if (! str_starts_with($value, '/categories/')) {
            return null;
        }

        $slug = substr($value, strlen('/categories/'));

        return preg_match(Category::SLUG_PATTERN, $slug) === 1 ? $slug : null;
    }

    /**
     * Every page slug and category slug referenced by link items anywhere inside `$data` (any nesting).
     *
     * @return array{pages: list<string>, categories: list<string>}
     */
    public static function targets(mixed $data): array
    {
        $pages = [];
        $categories = [];

        $walk = function (mixed $node) use (&$walk, &$pages, &$categories): void {
            if (! is_array($node)) {
                return;
            }

            $type = $node['type'] ?? null;
            $value = $node['value'] ?? null;
            if (is_string($type) && is_string($value)) {
                if ($type === 'page' && preg_match(Page::SLUG_PATTERN, $value) === 1) {
                    $pages[$value] = true;
                } elseif ($type === 'route' && ($slug = self::categorySlug($value)) !== null) {
                    $categories[$slug] = true;
                }
            }

            foreach ($node as $child) {
                $walk($child);
            }
        };
        $walk($data);

        return ['pages' => array_keys($pages), 'categories' => array_keys($categories)];
    }

    /**
     * Public href of a stored link; null when the pair is not a valid link or its page / category is not live.
     * The live sets are slug => true maps; null skips the existence check (shape only).
     *
     * @param  array<string, true>|null  $livePages
     * @param  array<string, true>|null  $liveCategories
     */
    public static function href(mixed $type, mixed $value, ?array $livePages = null, ?array $liveCategories = null): ?string
    {
        if (! is_string($type) || ! is_string($value) || $value === '') {
            return null;
        }

        return match ($type) {
            'route' => self::routeHref($value, $liveCategories),
            'page' => preg_match(Page::SLUG_PATTERN, $value) === 1 && ($livePages === null || isset($livePages[$value]))
                ? Page::pathFor($value)
                : null,
            'url' => preg_match(self::HTTPS_URL, $value) === 1 ? $value : null,
            default => null,
        };
    }

    /** @param  array<string, true>|null  $liveCategories */
    private static function routeHref(string $value, ?array $liveCategories): ?string
    {
        if (in_array($value, self::ROUTES, true)) {
            return $value;
        }

        $slug = self::categorySlug($value);

        return $slug !== null && ($liveCategories === null || isset($liveCategories[$slug])) ? $value : null;
    }
}
