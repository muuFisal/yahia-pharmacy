<?php

namespace App\Support;

use App\Services\Settings\SettingService;
use Throwable;

/**
 * Single seam for the brand used in outgoing messages (e-mail subject, body and from-name): the admin-editable
 * identity settings, falling back to neutral defaults ("Pharmacy" / the neutral palette) when unset or unreadable.
 */
class Branding
{
    /** Neutral fallback: the light primary of SettingDefinitions::defaultColors() (client colours are seeded). */
    public const DEFAULT_PRIMARY = '#475569';

    public static function name(string $locale): string
    {
        try {
            $name = app(SettingService::class)->brandName($locale);
        } catch (Throwable) {
            $name = null;
        }

        return $name ?? __('auth.brand', [], $locale);
    }

    /** Admin-editable brand primary colour, safe to print into inline CSS (strict #RRGGBB), else the default. */
    public static function primaryColor(): string
    {
        try {
            $color = app(SettingService::class)->primaryColor();
        } catch (Throwable) {
            $color = null;
        }

        return $color !== null && preg_match('/^#[0-9A-Fa-f]{6}$/', $color) === 1 ? $color : self::DEFAULT_PRIMARY;
    }

    /** Absolute logo URL for e-mails, or null when no logo is set. */
    public static function logoUrl(): ?string
    {
        try {
            $url = app(SettingService::class)->logoUrl();
        } catch (Throwable) {
            return null;
        }

        if ($url === null || $url === '') {
            return null;
        }

        return preg_match('#^https?://#i', $url) === 1
            ? $url
            : rtrim((string) config('app.url'), '/').'/'.ltrim($url, '/');
    }
}
