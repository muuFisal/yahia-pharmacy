<?php

namespace App\Settings;

use App\Enums\SettingGroup;

/**
 * The single catalogue of editable settings: type drives validation, storage and storefront output.
 *
 * Rule options (`rules`): required, max, min (strings/lists/numbers), nullable.
 * Types: string, translatable, bool, decimal, phone, url, email, color_map, font, image,
 *        string_list, translatable_list, social_map, seo_pages, structured (carries a `schema`, see StructuredSchema).
 */
final class SettingDefinitions
{
    public const COLOR_KEYS = ['primary', 'primaryContainer', 'secondary', 'secondaryContainer', 'background', 'surface', 'onBackground', 'onSurface', 'error'];

    public const SOCIAL_KEYS = ['facebook', 'instagram', 'tiktok', 'youtube', 'x', 'linkedin', 'whatsapp'];

    public const SEO_PAGES = ['home', 'products', 'about', 'contact', 'faq'];

    public const FONTS = ['cairo', 'tajawal', 'inter'];

    public const IMAGE_DIRECTORY = 'settings';

    public const COLOR_REGEX = '/^#[0-9A-Fa-f]{6}$/';

    /** Egyptian number: 0 / +20 / 20 prefix, then 9-10 digits (mobile 01x..., landline with area code). */
    public const PHONE_REGEX = '/^(?:\+?20|0)[1-9]\d{8,9}$/';

    /** Egyptian mobile only (orders WhatsApp number). */
    public const MOBILE_REGEX = '/^(\\+20|0020|0)?1[0125]\\d{8}$/';

    /** @return array<string, array<string, array{type: string, public: bool, rules: array<string, mixed>, default: mixed}>> */
    public static function all(): array
    {
        return [
            SettingGroup::Identity->value => [
                'brand_name' => self::def('translatable', ['required' => true, 'max' => 80]),
                'short_description' => self::def('translatable', ['max' => 200]),
                'tagline' => self::def('translatable', ['max' => 80]),
                'logo_light' => self::def('image'),
                'logo_dark' => self::def('image'),
                'favicon' => self::def('image'),
                'colors' => self::def('color_map', [], self::defaultColors()),
                'font' => self::def('font', [], 'cairo'),
                'roundness' => self::def('string', ['nullable' => true, 'regex' => '/^\d+(\.\d+)?(px|rem)$/'], '0.75rem'),
            ],
            SettingGroup::Contact->value => [
                'phones' => self::def('string_list', ['max' => 5], []),
                'email' => self::def('email', ['max' => 120]),
                'address' => self::def('translatable', ['max' => 300]),
                'map_url' => self::def('url', ['max' => 2048]),
                'working_hours' => self::def('translatable', ['max' => 200]),
                'social' => self::def('social_map', [], []),
            ],
            SettingGroup::Seo->value => [
                'title_template' => self::def('translatable', ['max' => 120, 'contains' => '%s']),
                'default_title' => self::def('translatable', ['max' => 120]),
                'default_description' => self::def('translatable', ['max' => 300]),
                'og_image' => self::def('image'),
                'pages' => self::def('seo_pages', [], []),
                'google_analytics_id' => self::def('string', ['nullable' => true, 'regex' => '/^G-[A-Z0-9]+$/', 'max' => 30]),
                'search_console_verification' => self::def('string', ['nullable' => true, 'regex' => '/^[A-Za-z0-9_\-]+$/', 'max' => 100]),
            ],
            SettingGroup::Platform->value => [
                'orders_whatsapp_phone' => self::def('phone'),
                'default_delivery_fee' => self::def('decimal', ['min' => 0, 'max' => 10000], '0.00'),
                'min_order_amount' => self::def('decimal', ['min' => 0, 'max' => 1000000], '0.00'),
                'currency_label' => self::def('translatable', ['max' => 20]),
                'orders_enabled' => self::def('bool', [], true),
                'orders_disabled_message' => self::def('translatable', ['max' => 300]),
            ],
            SettingGroup::Announcement->value => [
                'enabled' => self::def('bool', [], false),
                'items' => self::def('translatable_list', ['max' => 10, 'item_max' => 200], []),
            ],
            SettingGroup::Home->value => [
                'hero' => self::structured(self::heroSchema()),
                'hero_image' => self::def('image'),
                'prescription_banner' => self::structured(self::prescriptionSchema()),
                'trust_features' => self::structured(self::trustSchema()),
                'about' => self::structured(self::aboutSchema()),
                'about_image' => self::def('image'),
                'categories_section' => self::structured(self::catalogSectionSchema()),
                'offers_section' => self::structured(self::catalogSectionSchema(['badge' => ['t', 40]])),
                'products_section' => self::structured(self::catalogSectionSchema(['cta_label' => ['t', 40]])),
            ],
        ];
    }

    /** @return array<string, array{type: string, public: bool, rules: array<string, mixed>, default: mixed}> */
    public static function group(SettingGroup $group): array
    {
        return self::all()[$group->value];
    }

    /** @return array<string, array<string, string>> */
    public static function defaultColors(): array
    {
        return [
            'light' => [
                'primary' => '#C8262E', 'primaryContainer' => '#A91F27',
                'secondary' => '#173E73', 'secondaryContainer' => '#24558F',
                'background' => '#F8FAFC', 'surface' => '#FFFFFF',
                'onBackground' => '#172033', 'onSurface' => '#172033',
                'error' => '#DC2626',
            ],
            'dark' => [
                'primary' => '#F0525B', 'primaryContainer' => '#C8262E',
                'secondary' => '#6EA1D8', 'secondaryContainer' => '#294F7D',
                'background' => '#0C1420', 'surface' => '#131E2B',
                'onBackground' => '#F8FAFC', 'onSurface' => '#F8FAFC',
                'error' => '#F87171',
            ],
        ];
    }

    /** @return array<string, array<int, mixed>> */
    public static function heroSchema(): array
    {
        return [
            'badge' => ['t', 60], 'title_line1' => ['t', 80], 'title_line2' => ['t', 80], 'subtitle' => ['t', 300],
            'cta_primary_label' => ['t', 40], 'cta_secondary_label' => ['t', 40],
            'highlights' => ['list', 4, ['icon' => ['icon'], 'title' => ['t', 40], 'subtitle' => ['t', 40]]],
            'card_title' => ['t', 60], 'card_description' => ['t', 120],
            'trusted_value' => ['s', 20], 'trusted_label' => ['t', 40],
        ];
    }

    /** @return array<string, array<int, mixed>> */
    public static function prescriptionSchema(): array
    {
        return [
            'pill' => ['t', 40], 'title' => ['t', 100], 'subtitle' => ['t', 300],
            'checks' => ['list', 5, ['text' => ['t', 80]]],
            'cta_label' => ['t', 40],
        ];
    }

    /**
     * Copy of one home catalog section (categories / offers / products); `$extra` adds the per-section label.
     *
     * @param  array<string, array<int, mixed>>  $extra
     * @return array<string, array<int, mixed>>
     */
    public static function catalogSectionSchema(array $extra = []): array
    {
        return ['pill' => ['t', 40], 'title' => ['t', 120], 'subtitle' => ['t', 300]] + $extra;
    }

    /** @return array<string, array<int, mixed>> */
    public static function trustSchema(): array
    {
        return ['items' => ['list', 8, ['icon' => ['icon'], 'title' => ['t', 60], 'description' => ['t', 200]]]];
    }

    /** @return array<string, array<int, mixed>> */
    public static function aboutSchema(): array
    {
        return [
            'pill' => ['t', 40], 'title' => ['t', 120], 'subtitle' => ['t', 300], 'description' => ['t', 2000],
            'years_value' => ['s', 10], 'years_title' => ['t', 60], 'years_subtitle' => ['t', 80],
            'badge' => ['t', 40], 'cta_label' => ['t', 40],
            'stats' => ['list', 6, ['value' => ['s', 20], 'label' => ['t', 60]]],
            'features' => ['list', 6, ['icon' => ['icon'], 'title' => ['t', 60], 'description' => ['t', 200]]],
        ];
    }

    /**
     * @param  array<string, array<int, mixed>>  $schema
     * @return array{type: string, public: bool, rules: array<string, mixed>, default: mixed, schema: array<string, array<int, mixed>>}
     */
    private static function structured(array $schema): array
    {
        return self::def('structured', [], []) + ['schema' => $schema];
    }

    /** @return array{type: string, public: bool, rules: array<string, mixed>, default: mixed} */
    private static function def(string $type, array $rules = [], mixed $default = null, bool $public = true): array
    {
        return ['type' => $type, 'public' => $public, 'rules' => $rules, 'default' => $default];
    }
}
