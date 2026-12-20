<?php

namespace App\Support;

use App\Services\Settings\SettingService;
use Carbon\CarbonImmutable;
use DateTimeZone;
use Throwable;

/**
 * Single seam for the business timezone used by every business window (KPI "today" / "this month", date filters):
 * the admin-editable platform.business_timezone, then config('app.business_timezone'), then UTC.
 * Stored times stay UTC; only window boundaries are computed in this zone.
 */
class BusinessClock
{
    public static function timezone(): string
    {
        try {
            $setting = app(SettingService::class)->businessTimezone();
        } catch (Throwable) {
            $setting = null;
        }

        foreach ([$setting, config('app.business_timezone')] as $candidate) {
            if (self::isValid($candidate)) {
                return $candidate;
            }
        }

        return 'UTC';
    }

    public static function now(): CarbonImmutable
    {
        return CarbonImmutable::now(self::timezone());
    }

    /** @phpstan-assert-if-true non-empty-string $zone */
    private static function isValid(mixed $zone): bool
    {
        return is_string($zone) && $zone !== '' && in_array($zone, DateTimeZone::listIdentifiers(), true);
    }
}
