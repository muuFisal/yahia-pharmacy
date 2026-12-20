<?php

namespace App\Settings;

use App\Models\Language;
use App\Rules\DynamicTranslationRule;
use App\Rules\MenuLinkValueRule;
use Illuminate\Validation\Rule;

/**
 * Declarative field schema behind the `structured` setting type.
 *
 * Field specs:
 * - ['t', max, required?] translatable plain text (required = the default locale must be filled);
 * - ['s', max] plain string; ['bool']; ['icon'] (Material Symbols name);
 * - ['int', min, max] bounded integer; ['in', [values], required?] one of a fixed set;
 * - ['link', max] menu-link value checked against the sibling `type` field (MenuLink); resolved items gain `href`,
 *   and a list item whose link has no href (invalid, or its page / category is gone) is dropped from the public shape;
 * - ['list', maxItems, [field => spec]]: lists nest at most MAX_LIST_DEPTH levels (a list of lists of leaves).
 * Every top-level structured value also carries `visible` (bool, default true).
 */
final class StructuredSchema
{
    public const PLAIN_TEXT = 'not_regex:/<[^>]*>/';

    public const ICON_REGEX = '/^[a-z0-9_]{1,40}$/';

    /** A list may hold one more list (e.g. footer columns of links), never a third level. */
    public const MAX_LIST_DEPTH = 2;

    /**
     * @param  array<string, array<int, mixed>>  $schema
     * @return array<string, array<int, mixed>>
     */
    public static function rules(string $attribute, array $schema): array
    {
        self::assertDepth($schema);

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
        self::assertDepth($schema);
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
     * `$href` maps a link's (type, value) to its public href (default: MenuLink::href, shape check only).
     *
     * @param  array<string, array<int, mixed>>  $schema
     * @param  (callable(mixed, mixed): ?string)|null  $href
     * @return array<string, mixed>
     */
    public static function resolve(array $schema, mixed $value, string $locale, ?callable $href = null): array
    {
        $normalized = self::normalize($schema, $value);
        $out = ['visible' => $normalized['visible']];
        $href ??= fn (mixed $type, mixed $link): ?string => MenuLink::href($type, $link);

        foreach ($schema as $field => $spec) {
            $out[$field] = self::resolveField($spec, $normalized[$field], $locale, $href);
        }

        return $out;
    }

    /** @return array<string, array<int, mixed>> */
    private static function fieldRules(string $path, array $spec): array
    {
        return match ($spec[0]) {
            't' => ($spec[2] ?? false) === true
                ? [
                    $path => ['required', 'array', new DynamicTranslationRule(true)],
                    "{$path}.*" => ['nullable', 'string', 'max:'.$spec[1], self::PLAIN_TEXT],
                ]
                : [
                    $path => ['sometimes', 'nullable', 'array', new DynamicTranslationRule(false)],
                    "{$path}.*" => ['nullable', 'string', 'max:'.$spec[1], self::PLAIN_TEXT],
                ],
            's' => [$path => ['sometimes', 'nullable', 'string', 'max:'.$spec[1], self::PLAIN_TEXT]],
            'bool' => [$path => ['sometimes', 'boolean']],
            'icon' => [$path => ['sometimes', 'nullable', 'string', 'regex:'.self::ICON_REGEX]],
            'int' => [$path => ['sometimes', 'nullable', 'integer', 'min:'.$spec[1], 'max:'.$spec[2]]],
            'in' => [$path => [($spec[2] ?? false) === true ? 'required' : 'sometimes', 'nullable', 'string', Rule::in($spec[1])]],
            'link' => [$path => ['required', 'string', 'max:'.$spec[1], new MenuLinkValueRule]],
            'list' => self::listRules($path, $spec),
        };
    }

    /**
     * Rules, normalisation and resolution recurse into lists; the definition is bounded so a payload can never fan out:
     * fail loudly on a schema that nests lists deeper than MAX_LIST_DEPTH.
     *
     * @param  array<string, array<int, mixed>>  $schema
     */
    private static function assertDepth(array $schema, int $depth = 0): void
    {
        foreach ($schema as $field => $spec) {
            if (($spec[0] ?? null) !== 'list') {
                continue;
            }

            if ($depth + 1 > self::MAX_LIST_DEPTH) {
                throw new \LogicException("Structured setting list field [{$field}] nests lists deeper than ".self::MAX_LIST_DEPTH.' levels.');
            }

            self::assertDepth((array) ($spec[2] ?? []), $depth + 1);
        }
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
            's', 'icon', 'in', 'link' => self::cleanString($value),
            'bool' => filter_var($value, FILTER_VALIDATE_BOOLEAN),
            'int' => is_numeric($value) ? (int) $value : null,
            'list' => self::normalizeList($spec[2], $value),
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

    /** @param  callable(mixed, mixed): ?string  $href */
    private static function resolveField(array $spec, mixed $value, string $locale, callable $href): mixed
    {
        if ($spec[0] !== 'list') {
            return match ($spec[0]) {
                't' => self::localize((array) $value, $locale),
                's', 'icon', 'in', 'link', 'int' => $value,
                'bool' => (bool) $value,
            };
        }

        $rows = [];
        foreach ((array) $value as $item) {
            $row = [];
            $dead = false;
            foreach ($spec[2] as $field => $sub) {
                $row[$field] = self::resolveField($sub, $item[$field] ?? null, $locale, $href);

                if ($sub[0] === 'link') {
                    $row['href'] = $href($item['type'] ?? null, $row[$field]);
                    $dead = $row['href'] === null;
                }
            }

            if (! $dead) {
                $rows[] = $row;
            }
        }

        return $rows;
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
