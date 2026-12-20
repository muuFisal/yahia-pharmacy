<?php

namespace App\Http\Requests\Admin\Settings;

use App\Enums\SettingGroup;
use App\Repositories\Content\PageRepository;
use App\Rules\DynamicTranslationRule;
use App\Settings\SettingDefinitions as Defs;
use App\Settings\StructuredSchema;
use App\Traits\HasDynamicTranslations;
use Closure;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * Rules are generated from the setting definitions of the group in the route, strictly per type.
 * Every key is optional (`sometimes`): a request updates only the keys it sends.
 */
class UpdateSettingGroupRequest extends FormRequest
{
    use HasDynamicTranslations;

    private const PLAIN_TEXT = 'not_regex:/<[^>]*>/';

    private const HTTPS_URL = '/^https:\/\/[^\s<>"\'\\\\]+$/i';

    private const WA_ME_URL = '~^https://wa\.me/\+?\d{8,15}(\?[^\s<>"\']*)?$~i';

    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, array<int, mixed>> */
    public function rules(): array
    {
        $group = SettingGroup::tryFrom((string) $this->route('group'));
        if ($group === null) {
            return [];
        }

        $rules = [];
        foreach (Defs::group($group) as $key => $definition) {
            $rules += $definition['type'] === 'structured'
                ? StructuredSchema::rules($key, $definition['schema'])
                : $this->rulesFor($key, $definition['type'], $definition['rules']);
        }

        return $rules;
    }

    /** @param  array<string, mixed>  $o
     * @return array<string, array<int, mixed>> */
    private function rulesFor(string $key, string $type, array $o): array
    {
        return match ($type) {
            'string' => [$key => array_values(array_filter([
                'sometimes', 'nullable', 'string',
                isset($o['max']) ? 'max:'.$o['max'] : null,
                isset($o['regex']) ? 'regex:'.$o['regex'] : null,
            ]))],
            'translatable' => $this->translatableFieldRules($key, (bool) ($o['required'] ?? false), (int) ($o['max'] ?? 255), $o['contains'] ?? null, $o['placeholders'] ?? null),
            'bool' => [$key => ['sometimes', 'boolean']],
            'decimal' => [$key => ['sometimes', 'numeric', 'decimal:0,2', 'min:'.($o['min'] ?? 0), 'max:'.($o['max'] ?? 10000)]],
            'phone' => [$key => ['sometimes', 'nullable', 'string', 'regex:'.Defs::MOBILE_REGEX]],
            'url' => [$key => ['sometimes', 'nullable', 'string', 'max:'.($o['max'] ?? 2048), 'url:https', 'regex:'.self::HTTPS_URL]],
            'email' => [$key => ['sometimes', 'nullable', 'string', 'max:'.($o['max'] ?? 120), 'email:rfc']],
            'font' => [$key => ['sometimes', 'string', Rule::in(Defs::FONTS)]],
            'image' => $this->imageRules($key),
            'string_list' => [
                $key => ['sometimes', 'array', 'max:'.($o['max'] ?? 5)],
                "{$key}.*" => ['string', 'distinct', 'regex:'.Defs::PHONE_REGEX],
            ],
            'color_map' => $this->colorRules($key),
            'social_map' => $this->socialRules($key),
            'seo_pages' => $this->seoPages($key),
            'translatable_list' => $this->translatableListRules($key, (int) ($o['max'] ?? 10), (int) ($o['item_max'] ?? 200)),
            'timezone' => [$key => ['sometimes', 'nullable', 'string', 'max:64', 'timezone:all']],
            'page_slug' => [$key => ['sometimes', 'nullable', 'string', 'max:'.($o['max'] ?? 200), function (string $attribute, mixed $value, Closure $fail): void {
                if (is_string($value) && ! app(PageRepository::class)->publishedSlugExists($value)) {
                    $fail('settings.invalid_link_page')->translate();
                }
            }]],
            'key_order' => [
                $key => ['sometimes', 'array', 'max:'.count($o['options'])],
                "{$key}.*" => ['required', 'string', 'distinct', Rule::in($o['options'])],
            ],
        };
    }

    /**
     * @param  list<string>|null  $placeholders  allow-list of `{name}` tokens (null = free text, [] = no braces at all)
     * @return array<string, array<int, mixed>>
     */
    private function translatableFieldRules(string $key, bool $required, int $max, ?string $contains = null, ?array $placeholders = null): array
    {
        $rules = $this->translatableRules($key, $required, $max);
        if ($required) {
            array_unshift($rules[$key], 'sometimes');
        }
        $rules["{$key}.*"][] = self::PLAIN_TEXT;

        if ($contains !== null) {
            $rules["{$key}.*"][] = function (string $attribute, mixed $value, Closure $fail) use ($contains): void {
                if (is_string($value) && $value !== '' && substr_count($value, $contains) !== 1) {
                    $fail('settings.must_contain_placeholder')->translate(['placeholder' => $contains]);
                }
            };
        }

        if ($placeholders !== null) {
            $rules["{$key}.*"][] = function (string $attribute, mixed $value, Closure $fail) use ($placeholders): void {
                if (! is_string($value)) {
                    return;
                }

                // Remove every allowed token; any brace left over is an unknown, empty or malformed placeholder.
                $rest = $placeholders === [] ? $value : (string) preg_replace('/\{(?:'.implode('|', array_map('preg_quote', $placeholders)).')\}/', '', $value);
                if (str_contains($rest, '{') || str_contains($rest, '}')) {
                    $placeholders === []
                        ? $fail('settings.no_placeholders')->translate()
                        : $fail('settings.unknown_placeholder')->translate(['allowed' => implode(', ', array_map(fn (string $p): string => '{'.$p.'}', $placeholders))]);
                }
            };
        }

        return $rules;
    }

    /** @return array<string, array<int, mixed>> */
    private function translatableListRules(string $key, int $max, int $itemMax): array
    {
        return [
            $key => ['sometimes', 'array', "max:{$max}"],
            "{$key}.*" => ['array', new DynamicTranslationRule(true)],
            "{$key}.*.*" => ['nullable', 'string', "max:{$itemMax}", self::PLAIN_TEXT],
        ];
    }

    /** SVG is intentionally not accepted: served from the app origin it would be an XSS vector. */
    private function imageRules(string $key): array
    {
        $mimes = $key === 'favicon' ? 'ico,png' : 'png,jpg,jpeg,webp,ico';
        // The client file name must also carry an image extension (a PNG named evil.html is rejected).

        return [
            $key => ['sometimes', 'file', "mimes:{$mimes}", "extensions:{$mimes}", 'max:2048'],
            "{$key}_remove" => ['sometimes', 'boolean'],
        ];
    }

    /** @return array<string, array<int, mixed>> */
    private function colorRules(string $key): array
    {
        $rules = [$key => ['sometimes', 'array']];
        foreach (['light', 'dark'] as $mode) {
            $rules["{$key}.{$mode}"] = ['sometimes', 'array'];
            foreach (Defs::COLOR_KEYS as $color) {
                $rules["{$key}.{$mode}.{$color}"] = ['sometimes', 'string', 'regex:'.Defs::COLOR_REGEX];
            }
        }

        return $rules;
    }

    /** @return array<string, array<int, mixed>> */
    private function socialRules(string $key): array
    {
        $rules = [$key => ['sometimes', 'array']];
        foreach (Defs::SOCIAL_KEYS as $network) {
            $rules["{$key}.{$network}"] = $network === 'whatsapp'
                ? ['sometimes', 'nullable', 'string', 'max:2048', function (string $attribute, mixed $value, Closure $fail): void {
                    if (is_string($value) && $value !== '' && preg_match(Defs::PHONE_REGEX, $value) !== 1 && preg_match(self::WA_ME_URL, $value) !== 1) {
                        $fail('settings.invalid_whatsapp')->translate();
                    }
                }]
                : ['sometimes', 'nullable', 'string', 'max:2048', 'url:https', 'regex:'.self::HTTPS_URL];
        }

        return $rules;
    }

    /** @return array<string, array<int, mixed>> */
    private function seoPages(string $key): array
    {
        $rules = [$key => ['sometimes', 'array']];
        foreach (Defs::SEO_PAGES as $page) {
            $rules["{$key}.{$page}"] = ['sometimes', 'array'];
            foreach (['title' => 120, 'description' => 300] as $field => $max) {
                $rules += $this->translatableFieldRules("{$key}.{$page}.{$field}", false, $max);
            }
        }

        return $rules;
    }
}
