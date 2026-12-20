<?php

namespace App\Support;

use App\Settings\SettingDefinitions;
use InvalidArgumentException;

/** Single owner of Egyptian mobile normalization: every accepted spelling resolves to `+201XXXXXXXXX`. */
final class EgyptianPhone
{
    public static function isValid(string $phone): bool
    {
        return preg_match(SettingDefinitions::MOBILE_REGEX, self::clean($phone)) === 1;
    }

    /** @throws InvalidArgumentException when the number is not an Egyptian mobile. */
    public static function toE164(string $phone): string
    {
        $clean = self::clean($phone);

        if (preg_match(SettingDefinitions::MOBILE_REGEX, $clean) !== 1) {
            throw new InvalidArgumentException('Not a valid Egyptian mobile number.');
        }

        // The regex guarantees the number ends with `1[0125]` + 8 digits (10 digits in total).
        return '+20'.substr($clean, -10);
    }

    /** Optional phone fields (staff, profile): null/blank stays null, anything else is stored as E.164. */
    public static function toE164OrNull(?string $phone): ?string
    {
        return $phone === null || trim($phone) === '' ? null : self::toE164($phone);
    }

    /** `+201012345678` becomes `201012345678`, the form `https://wa.me/<digits>` expects. */
    public static function toWhatsAppDigits(string $e164): string
    {
        return preg_replace('/\D+/', '', $e164) ?? '';
    }

    /**
     * The part of a phone-like search term after the country/trunk prefix (`+20 101…`, `0101…` and `0020101…` agree),
     * or null when the term is not phone-like or too short (under 4 digits) to match on.
     */
    public static function searchDigits(string $search): ?string
    {
        if (preg_match('/^[\d+\s\-]+$/', $search) !== 1) {
            return null;
        }

        $digits = preg_replace('/\D+/', '', $search) ?? '';
        $national = match (true) {
            str_starts_with($digits, '0020') => substr($digits, 4),
            str_starts_with($digits, '20') && strlen($digits) >= 10 => substr($digits, 2),
            str_starts_with($digits, '0') => substr($digits, 1),
            default => $digits,
        };

        return strlen($national) >= 4 ? $national : null;
    }

    private static function clean(string $phone): string
    {
        return preg_replace('/[\s\-]+/', '', trim($phone)) ?? '';
    }
}
