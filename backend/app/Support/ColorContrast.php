<?php

namespace App\Support;

/**
 * WCAG 2.x contrast helpers. Mirrors `frontend/src/theme/contrast.ts` exactly: the server-inlined first-paint
 * colours and the SPA runtime must pick the same on-colour for the same brand colour.
 */
class ColorContrast
{
    public const ON_LIGHT = '#FFFFFF';

    /** Near-black (slate-950): the dark on-colour for light brand colours. */
    public const ON_DARK = '#020617';

    private const HEX = '/^#[0-9A-Fa-f]{6}$/';

    public static function ratio(string $a, string $b): float
    {
        $first = self::luminance($a);
        $second = self::luminance($b);

        return (max($first, $second) + 0.05) / (min($first, $second) + 0.05);
    }

    /** The text colour (white or near-black) with the higher contrast on `$background`; null unless `#RRGGBB`. */
    public static function onColor(string $background): ?string
    {
        if (preg_match(self::HEX, $background) !== 1) {
            return null;
        }

        return self::ratio($background, self::ON_LIGHT) >= self::ratio($background, self::ON_DARK) ? self::ON_LIGHT : self::ON_DARK;
    }

    private static function luminance(string $hex): float
    {
        [$r, $g, $b] = array_map(
            fn (string $pair): float => self::channel(hexdec($pair)),
            str_split(substr($hex, 1), 2),
        );

        return 0.2126 * $r + 0.7152 * $g + 0.0722 * $b;
    }

    private static function channel(int|float $value): float
    {
        $c = $value / 255;

        return $c <= 0.04045 ? $c / 12.92 : (($c + 0.055) / 1.055) ** 2.4;
    }
}
