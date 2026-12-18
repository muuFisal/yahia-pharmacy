<?php

namespace App\Support;

use App\Services\Settings\SettingService;
use Throwable;

/**
 * Single seam for the pharmacy brand name used in outgoing messages: the admin-editable
 * identity.brand_name, falling back to the translated default when it is unset or unreadable.
 */
class Branding
{
    public const DEFAULT_PRIMARY = '#C8262E';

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
