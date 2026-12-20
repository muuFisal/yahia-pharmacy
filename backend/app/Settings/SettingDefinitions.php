<?php

namespace App\Settings;

use App\Enums\ProductSort;
use App\Enums\SettingGroup;

/**
 * The single catalogue of editable settings: type drives validation, storage and storefront output.
 *
 * Rule options (`rules`): required, max, min (strings/lists/numbers), nullable.
 * Types: string, translatable, bool, decimal, phone, url, email, color_map, font, image,
 *        string_list, translatable_list, social_map, seo_pages, structured (carries a `schema`, see StructuredSchema),
 *        timezone (PHP identifier), page_slug (published CMS page), key_order (ordered subset of `options`, completed).
 * Translatable rule `placeholders`: the only `{name}` tokens the text may contain ([] = no braces at all).
 *
 * Backend defaults are neutral: no client copy, currency, timezone or palette lives here (SettingSeeder seeds them).
 */
final class SettingDefinitions
{
    public const COLOR_KEYS = ['primary', 'primaryContainer', 'secondary', 'secondaryContainer', 'background', 'surface', 'onBackground', 'onSurface', 'error'];

    public const SOCIAL_KEYS = ['facebook', 'instagram', 'tiktok', 'youtube', 'x', 'linkedin', 'whatsapp'];

    public const SEO_PAGES = ['home', 'products', 'about', 'contact', 'faq'];

    public const FONTS = ['cairo', 'tajawal', 'inter'];

    /** Home sections the storefront knows how to render, in their default order. */
    public const HOME_SECTIONS = ['hero', 'categories_section', 'offers_section', 'prescription_banner', 'products_section', 'about', 'trust_features'];

    public const CURRENCY_REGEX = '/^[A-Z]{3}$/';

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
                'logo_icon' => self::def('image'),
                'favicon' => self::def('image'),
                'footer_credit' => self::def('translatable', ['max' => 120]),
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
                'page_title' => self::def('translatable', ['max' => 120]),
                'page_subtitle' => self::def('translatable', ['max' => 300]),
                'whatsapp_card_title' => self::def('translatable', ['max' => 120]),
                'whatsapp_card_subtitle' => self::def('translatable', ['max' => 300]),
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
                'orders_enabled' => self::def('bool', [], false), // fail closed until an admin enables it (with a number)
                'orders_disabled_message' => self::def('translatable', ['max' => 300]),
                'currency_code' => self::def('string', ['nullable' => true, 'regex' => self::CURRENCY_REGEX, 'max' => 3]),
                'business_timezone' => self::def('timezone'),
                'delivery_note' => self::def('translatable', ['max' => 300]),
                'estimate_note' => self::def('translatable', ['max' => 300]),
                'stock_label' => self::def('translatable', ['max' => 40]),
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
                'offers_section' => self::structured(self::offersSectionSchema()),
                'products_section' => self::structured(self::productsSectionSchema()),
                'sections_order' => self::def('key_order', ['options' => self::HOME_SECTIONS], self::HOME_SECTIONS),
            ],
            SettingGroup::Navigation->value => [
                'header_links' => self::structured(['items' => ['list', 8, self::linkSchema()]]),
                'footer_columns' => self::structured(['items' => ['list', 4, ['title' => ['t', 40], 'links' => ['list', 8, self::linkSchema()]]]]),
            ],
            SettingGroup::Messaging->value => [
                'prescription_message' => self::def('translatable', ['max' => 1000, 'placeholders' => ['brand']]),
                'consultation_message' => self::def('translatable', ['max' => 1000, 'placeholders' => ['brand']]),
                'contact_greeting' => self::def('translatable', ['max' => 500, 'placeholders' => ['brand', 'name']]),
                'order_greeting' => self::def('translatable', ['max' => 500, 'placeholders' => ['brand', 'number']]),
                'order_prescription_line' => self::def('translatable', ['max' => 300, 'placeholders' => []]),
                'floating_label' => self::def('translatable', ['max' => 40, 'placeholders' => []]),
            ],
            SettingGroup::Privacy->value => [
                'consent_enabled' => self::def('bool', [], false),
                'consent_text' => self::def('translatable', ['max' => 300]),
                'accept_label' => self::def('translatable', ['max' => 40]),
                'decline_label' => self::def('translatable', ['max' => 40]),
                'policy_page' => self::def('page_slug', ['max' => 200]),
            ],
        ];
    }

    /** @return array<string, array{type: string, public: bool, rules: array<string, mixed>, default: mixed}> */
    public static function group(SettingGroup $group): array
    {
        return self::all()[$group->value];
    }

    /**
     * Neutral slate palette used until a client palette is saved (the client palette is seeded by SettingSeeder).
     *
     * @return array<string, array<string, string>>
     */
    public static function defaultColors(): array
    {
        return [
            'light' => [
                'primary' => '#475569', 'primaryContainer' => '#334155',
                'secondary' => '#64748B', 'secondaryContainer' => '#475569',
                'background' => '#F8FAFC', 'surface' => '#FFFFFF',
                'onBackground' => '#0F172A', 'onSurface' => '#0F172A',
                'error' => '#DC2626',
            ],
            'dark' => [
                'primary' => '#CBD5E1', 'primaryContainer' => '#475569',
                'secondary' => '#94A3B8', 'secondaryContainer' => '#334155',
                'background' => '#0F172A', 'surface' => '#1E293B',
                'onBackground' => '#F8FAFC', 'onSurface' => '#F8FAFC',
                'error' => '#F87171',
            ],
        ];
    }

    /**
     * One menu link: label + type (route|page|url) + value checked against the type + optional icon (see MenuLink).
     *
     * @return array<string, array<int, mixed>>
     */
    public static function linkSchema(): array
    {
        return [
            'label' => ['t', 40, true],
            'type' => ['in', MenuLink::TYPES, true],
            'value' => ['link', MenuLink::URL_MAX],
            'icon' => ['icon'],
        ];
    }

    /** @return array<string, array<int, mixed>> */
    public static function offersSectionSchema(): array
    {
        return self::catalogSectionSchema(['badge' => ['t', 40], 'limit' => ['int', 4, 24]]);
    }

    /** @return array<string, array<int, mixed>> */
    public static function productsSectionSchema(): array
    {
        return self::catalogSectionSchema([
            'cta_label' => ['t', 40],
            'limit' => ['int', 4, 24],
            'sort' => ['in', array_column(ProductSort::cases(), 'value')],
        ]);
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
