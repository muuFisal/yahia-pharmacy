<?php

namespace App\Settings;

use App\Models\Language;
use App\Rules\DynamicTranslationRule;

/**
 * Declarative field schema behind the `structured` setting type.
 *
 * Field specs: ['t', max] translatable plain text, ['s', max] plain string, ['bool'],
 * ['icon'] (Material Symbols name) or ['list', maxItems, [field => spec]] (one level of nesting).
 * Every top-level structured value also carries `visible` (bool, default true).
 */
final class StructuredSchema
{
    public const PLAIN_TEXT = 'not_regex:/<[^>]*>/';

    public const ICON_REGEX = '/^[a-z0-9_]{1,40}$/';

    /**
     * @param  array<string, array<int, mixed>>  $schema
     * @return array<string, array<int, mixed>>
     */
    public static function rules(string $attribute, array $schema): array
    {
        $rules = [
            $attribute => ['sometimes', 'array'],
            "{$attribute}.visible" => ['sometimes', 'boolean'],
        ];

        foreach ($schema as $field => $spec) {
            $rules += self::fieldRules("{$attribute}.{$field}", $spec);
        }

        return $rules;
    }

    /**
     * Storage shape: schema order, unknown keys dropped, strings trimmed, empty leaves removed.
     *
     * @param  array<string, array<int, mixed>>  $schema
     * @return array<string, mixed>
     */
    public static function normalize(array $schema, mixed $value): array
    {
        $value = is_array($value) ? $value : [];
        $out = ['visible' => array_key_exists('visible', $value) ? filter_var($value['visible'], FILTER_VALIDATE_BOOLEAN) : true];

        foreach ($schema as $field => $spec) {
            $out[$field] = self::normalizeField($spec, $value[$field] ?? null);
        }

        return $out;
    }

    /**
     * Admin shape: the full structure with complete translation maps (empty maps stay JSON objects).
     *
     * @param  array<string, array<int, mixed>>  $schema
     * @return array<string, mixed>
     */
    public static function forAdmin(array $schema, mixed $value): array
    {
        $normalized = self::normalize($schema, $value);

        return ['visible' => $normalized['visible']] + self::objectify($schema, $normalized);
    }

    /**
     * Public shape: same field names, translatable leaves resolved to the locale (default-locale fallback).
     *
     * @param  array<string, array<int, mixed>>  $schema
     * @return array<string, mixed>
     */
    public static function resolve(array $schema, mixed $value, string $locale): array
    {
        $normalized = self::normalize($schema, $value);
        $out = ['visible' => $normalized['visible']];

        foreach ($schema as $field => $spec) {
            $out[$field] = self::resolveField($spec, $normalized[$field], $locale);
        }

        return $out;
    }

    /** @return array<string, array<int, mixed>> */
    private static function fieldRules(string $path, array $spec): array
    {
        return match ($spec[0]) {
            't' => [
                $path => ['sometimes', 'nullable', 'array', new DynamicTranslationRule(false)],
                "{$path}.*" => ['nullable', 'string', 'max:'.$spec[1], self::PLAIN_TEXT],
            ],
            's' => [$path => ['sometimes', 'nullable', 'string', 'max:'.$spec[1], self::PLAIN_TEXT]],
            'bool' => [$path => ['sometimes', 'boolean']],
            'icon' => [$path => ['sometimes', 'nullable', 'string', 'regex:'.self::ICON_REGEX]],
            'list' => self::listRules($path, self::assertFlatList($spec)),
        };
    }

    /**
     * Lists nest one level only (rules, normalisation and resolution all assume it): fail loudly on a bad definition.
     *
     * @param  array<int, mixed>  $spec
     * @return array<int, mixed>
     */
    private static function assertFlatList(array $spec): array
    {
        foreach ((array) ($spec[2] ?? []) as $field => $sub) {
            if (($sub[0] ?? null) === 'list') {
                throw new \LogicException("Structured setting list field [{$field}] cannot contain a nested list.");
            }
        }

        return $spec;
    }

    /** @return array<string, array<int, mixed>> */
    private static function listRules(string $path, array $spec): array
    {
        $rules = [
            $path => ['sometimes', 'nullable', 'array', 'max:'.$spec[1]],
            "{$path}.*" => ['array'],
        ];

        foreach ($spec[2] as $field => $sub) {
            $rules += self::fieldRules("{$path}.*.{$field}", $sub);
        }

        return $rules;
    }

    private static function normalizeField(array $spec, mixed $value): mixed
    {
        return match ($spec[0]) {
            't' => self::cleanMap($value),
            's', 'icon' => self::cleanString($value),
            'bool' => filter_var($value, FILTER_VALIDATE_BOOLEAN),
            'list' => self::normalizeList(self::assertFlatList($spec)[2], $value),
        };
    }

    /** @return array<int, array<string, mixed>> */
    private static function normalizeList(array $itemSchema, mixed $value): array
    {
        $items = [];
        foreach (is_array($value) ? $value : [] as $item) {
            if (! is_array($item)) {
                continue;
            }

            $clean = [];
            foreach ($itemSchema as $field => $spec) {
                $clean[$field] = self::normalizeField($spec, $item[$field] ?? null);
            }

            if (array_filter($clean, fn (mixed $v): bool => $v !== null && $v !== [] && $v !== false) !== []) {
                $items[] = $clean;
            }
        }

        return $items;
    }

    private static function resolveField(array $spec, mixed $value, string $locale): mixed
    {
        return match ($spec[0]) {
            't' => self::localize((array) $value, $locale),
            's', 'icon' => $value,
            'bool' => (bool) $value,
            'list' => array_map(function (array $item) use ($spec, $locale): array {
                $row = [];
                foreach ($spec[2] as $field => $sub) {
                    $row[$field] = self::resolveField($sub, $item[$field] ?? null, $locale);
                }

                return $row;
            }, (array) $value),
        };
    }

    /**
     * @param  array<string, array<int, mixed>>  $schema
     * @param  array<string, mixed>  $normalized
     * @return array<string, mixed>
     */
    private static function objectify(array $schema, array $normalized): array
    {
        $out = [];
        foreach ($schema as $field => $spec) {
            $out[$field] = self::objectifyField($spec, $normalized[$field]);
        }

        return $out;
    }

    private static function objectifyField(array $spec, mixed $value): mixed
    {
        return match ($spec[0]) {
            't' => $value === [] ? new \stdClass : $value,
            'list' => array_map(fn (array $item): array => self::objectify($spec[2], $item), (array) $value),
            default => $value,
        };
    }

    /** @return array<string, string> */
    private static function cleanMap(mixed $map): array
    {
        return array_filter(
            array_map(fn (mixed $v): string => is_string($v) ? trim($v) : '', is_array($map) ? $map : []),
            fn (string $v): bool => $v !== '',
        );
    }

    private static function cleanString(mixed $value): ?string
    {
        return is_string($value) && trim($value) !== '' ? trim($value) : null;
    }

    /** @param  array<string, mixed>  $map */
    private static function localize(array $map, string $locale): ?string
    {
        foreach ([$locale, Language::getDefaultCode()] as $code) {
            $text = $map[$code] ?? null;
            if (is_string($text) && trim($text) !== '') {
                return $text;
            }
        }

        return null;
    }
}
