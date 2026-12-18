<?php

namespace App\Enums\Concerns;

use Illuminate\Support\Str;

/**
 * Localization helpers for string-backed enums. Labels live in lang/{locale}/enums.php under
 * `enums.{snake_enum_class}.{value}`.
 *
 * @property-read string $value
 */
trait HasLocalizedEnum
{
    public function label(?string $locale = null): string
    {
        $key = 'enums.'.Str::snake(class_basename(static::class)).'.'.$this->value;
        $translation = __($key, [], $locale);

        return $translation !== $key ? $translation : ucfirst(str_replace('_', ' ', $this->value));
    }

    /** @return array<int, string> */
    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }

    /** @return array<int, array{value: string, label: string}> */
    public static function options(?string $locale = null): array
    {
        return array_map(fn (self $case): array => [
            'value' => $case->value,
            'label' => $case->label($locale),
        ], self::cases());
    }
}
