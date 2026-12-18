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
    public static function name(string $locale): string
    {
        try {
            $name = app(SettingService::class)->brandName($locale);
        } catch (Throwable) {
            $name = null;
        }

        return $name ?? __('auth.brand', [], $locale);
    }
}
