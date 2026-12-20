<?php

namespace App\Services\Settings;

use App\Enums\SettingGroup;
use App\Models\Admin;
use App\Models\Language;
use App\Models\Page;
use App\Models\Setting;
use App\Repositories\Catalog\CategoryRepository;
use App\Repositories\Content\PageRepository;
use App\Repositories\Settings\SettingRepository;
use App\Services\Seo\SitemapService;
use App\Settings\MenuLink;
use App\Settings\SettingDefinitions as Defs;
use App\Settings\StructuredSchema;
use App\Utils\ImageManager;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Throwable;

class SettingService
{
    private const CACHE_PREFIX = 'settings.public.v1';

    /** Monotonic counter baked into every cache key: bumping it orphans all cached payloads at once. */
    private const CACHE_VERSION = 'settings.public.version';

    public function __construct(
        private readonly SettingRepository $settings,
        private readonly ImageManager $images,
        private readonly PageRepository $pages,
        private readonly CategoryRepository $categories,
    ) {}

    /**
     * Admin view of one group: every definition merged with its stored value (full translation maps).
     * Images are exposed as `{key}` (stored path) and `{key}_url`.
     *
     * @return array<string, mixed>
     */
    public function group(SettingGroup $group): array
    {
        $stored = $this->settings->forGroup($group->value);
        $out = [];

        foreach (Defs::group($group) as $key => $definition) {
            $value = $this->effective($definition, $stored->get($key)?->value);
            $out[$key] = $definition['type'] === 'structured'
                ? StructuredSchema::forAdmin($definition['schema'], $value)
                : $this->asJsonObject($definition['type'], $value);

            if ($definition['type'] === 'image') {
                $out["{$key}_url"] = ImageManager::url($value);
            }
        }

        return $out;
    }

    /**
     * @param  array<string, mixed>  $validated
     * @return array<string, mixed> the group after the update
     */
    public function update(SettingGroup $group, array $validated, Admin $by): array
    {
        $uploaded = [];
        $stale = [];

        try {
            // File I/O first, outside the transaction, so the group's row locks are never held during an upload.
            foreach (Defs::group($group) as $key => $definition) {
                if ($definition['type'] === 'image' && ($validated[$key] ?? null) instanceof UploadedFile) {
                    $uploaded[$key] = $this->images->upload(Defs::IMAGE_DIRECTORY, $validated[$key]);
                }
            }

            DB::transaction(function () use ($group, $validated, $by, $uploaded, &$stale): void {
                $existing = $this->settings->forGroupForUpdate($group->value);
                $this->assertOrdersCanBeEnabled($group, $validated, $existing);

                foreach (Defs::group($group) as $key => $definition) {
                    $row = $existing->get($key);

                    if ($definition['type'] === 'image') {
                        $remove = filter_var($validated["{$key}_remove"] ?? false, FILTER_VALIDATE_BOOLEAN);

                        if (isset($uploaded[$key])) {
                            $value = $uploaded[$key];
                        } elseif ($remove) {
                            $value = null;
                        } else {
                            continue;
                        }

                        if (is_string($row?->value)) {
                            $stale[] = $row->value;
                        }
                    } elseif (array_key_exists($key, $validated)) {
                        $value = $definition['type'] === 'structured'
                            ? StructuredSchema::normalize($definition['schema'], $validated[$key])
                            : $this->normalize($definition['type'], $validated[$key]);
                    } else {
                        continue;
                    }

                    if ($definition['type'] === 'color_map' && is_array($row?->value)) {
                        $value = array_replace_recursive($row->value, $value);
                    }

                    if (($row === null && $value === null) || ($row !== null && $row->value === $value)) {
                        continue;
                    }

                    $this->settings->save($group->value, $key, $value, $by->getKey(), $row);
                }
            });
        } catch (Throwable $e) {
            // The write rolled back: do not leave orphan uploads behind.
            foreach ($uploaded as $path) {
                $this->images->delete($path);
            }

            throw $e;
        }

        // Old files are removed only after the commit, so a rollback never loses the current image.
        foreach ($stale as $path) {
            $this->images->delete($path);
        }

        $this->clearCache();

        if (in_array($group, [SettingGroup::Seo, SettingGroup::Identity], true)) {
            SitemapService::clearCache();
        }

        return $this->group($group);
    }

    /**
     * Orders can only be enabled while a WhatsApp number exists: an order must never be recorded when the
     * customer cannot send it. Checked on the merged (stored + incoming) values so one-key updates are covered.
     *
     * @param  array<string, mixed>  $validated
     * @param  Collection<string, Setting>  $existing
     */
    private function assertOrdersCanBeEnabled(SettingGroup $group, array $validated, $existing): void
    {
        if ($group !== SettingGroup::Platform) {
            return;
        }

        $definitions = Defs::group($group);
        $enabled = array_key_exists('orders_enabled', $validated)
            ? $this->normalize($definitions['orders_enabled']['type'], $validated['orders_enabled'])
            : $this->effective($definitions['orders_enabled'], $existing->get('orders_enabled')?->value);
        $phone = array_key_exists('orders_whatsapp_phone', $validated)
            ? $this->normalize($definitions['orders_whatsapp_phone']['type'], $validated['orders_whatsapp_phone'])
            : $this->effective($definitions['orders_whatsapp_phone'], $existing->get('orders_whatsapp_phone')?->value);

        if ($enabled === true && (! is_string($phone) || trim($phone) === '')) {
            throw ValidationException::withMessages(['orders_enabled' => [__('settings.orders_need_phone')]]);
        }
    }

    /**
     * Locale-resolved payload of the public keys only. Cached per locale for a day (a bumped version orphans it earlier).
     *
     * @return array<string, array<string, mixed>>
     */
    public function publicPayload(?string $locale = null): array
    {
        $locale ??= app()->getLocale();
        if (! in_array($locale, Language::getActiveCodes(), true)) {
            $locale = Language::getDefaultCode();
        }

        // A reader that started before an update can only write under the version it read, which is never served again.
        $version = (int) Cache::get(self::CACHE_VERSION, 1);

        return Cache::remember(self::CACHE_PREFIX.".{$version}.{$locale}", now()->addDay(), fn (): array => $this->buildPublic($locale));
    }

    /**
     * The public `platform` group in the request locale (orders_enabled, default_delivery_fee, min_order_amount,
     * orders_whatsapp_phone, currency_label_display, orders_disabled_message_display).
     *
     * @return array<string, mixed>
     */
    public function platform(): array
    {
        return $this->publicPayload()[SettingGroup::Platform->value] ?? [];
    }

    public function clearCache(): void
    {
        Cache::add(self::CACHE_VERSION, 1);
        Cache::increment(self::CACHE_VERSION);
    }

    /** Brand name in the locale (default-locale fallback); null when no usable value is stored. */
    public function brandName(string $locale): ?string
    {
        $map = $this->settings->value(SettingGroup::Identity->value, 'brand_name');
        $name = is_array($map) ? $this->localize($map, $locale) : '';

        return $name !== '' ? $name : null;
    }

    /** Stored light-mode brand primary colour (e-mails render on a light surface); null when unset or malformed. */
    public function primaryColor(): ?string
    {
        $colors = $this->settings->value(SettingGroup::Identity->value, 'colors');
        $color = is_array($colors) ? ($colors['light']['primary'] ?? null) : null;

        return is_string($color) && preg_match(Defs::COLOR_REGEX, $color) === 1 ? $color : null;
    }

    /**
     * Stored business timezone (platform.business_timezone); null when unset. One indexed lookup, cached under the
     * settings version (so any settings update invalidates it). '' is the cached "unset" marker.
     */
    public function businessTimezone(): ?string
    {
        $version = (int) Cache::get(self::CACHE_VERSION, 1);
        $zone = Cache::remember(self::CACHE_PREFIX.".{$version}.business_timezone", now()->addDay(), function (): string {
            $value = $this->settings->value(SettingGroup::Platform->value, 'business_timezone');

            return is_string($value) ? $value : '';
        });

        return is_string($zone) && $zone !== '' ? $zone : null;
    }

    /** Public URL of the light-mode brand logo; null when none is stored. */
    public function logoUrl(): ?string
    {
        $path = $this->settings->value(SettingGroup::Identity->value, 'logo_light');

        return is_string($path) ? ImageManager::url($path) : null;
    }

    /** @return array<string, array<string, mixed>> */
    private function buildPublic(string $locale): array
    {
        $all = $this->settings->all();
        $payload = [];
        [$livePages, $liveCategories] = $this->liveLinkTargets($all);
        $href = fn (mixed $type, mixed $value): ?string => MenuLink::href($type, $value, $livePages, $liveCategories);

        foreach (SettingGroup::cases() as $group) {
            $stored = $all->get($group->value);
            $section = [];

            foreach (Defs::group($group) as $key => $definition) {
                if (! $definition['public']) {
                    continue;
                }

                $value = $this->effective($definition, $stored?->get($key)?->value);

                switch ($definition['type']) {
                    case 'translatable':
                        $section["{$key}_display"] = $this->localize($value, $locale);
                        break;
                    case 'translatable_list':
                        $section["{$key}_display"] = array_values(array_filter(
                            array_map(fn (array $item): string => $this->localize($item, $locale), $value),
                            fn (string $text): bool => $text !== '',
                        ));
                        break;
                    case 'seo_pages':
                        $section["{$key}_display"] = $this->resolvePages($value, $locale);
                        break;
                    case 'structured':
                        $section[$key] = StructuredSchema::resolve($definition['schema'], $value, $locale, $href);
                        break;
                    case 'page_slug':
                        // `policy_page` => also `policy_path`: the storefront path, null once the page is not published.
                        $section[$key] = $value;
                        $section[preg_replace('/_page$/', '', $key).'_path'] = is_string($value) && isset($livePages[$value]) ? Page::pathFor($value) : null;
                        break;
                    case 'image':
                        $section["{$key}_url"] = ImageManager::url($value);
                        break;
                    default:
                        $section[$key] = $this->asJsonObject($definition['type'], $value);
                }
            }

            $payload[$group->value] = $section;
        }

        return $payload;
    }

    /**
     * Live CMS pages and catalog categories referenced by menu links and page settings: one whereIn per repository
     * (none when nothing is referenced), so a link to a page or category that is gone is never published.
     *
     * @param  Collection<string, Collection<string, Setting>>  $all
     * @return array{0: array<string, true>, 1: array<string, true>}
     */
    private function liveLinkTargets(Collection $all): array
    {
        $navigation = $all->get(SettingGroup::Navigation->value);
        $targets = MenuLink::targets([
            $navigation?->get('header_links')?->value,
            $navigation?->get('footer_columns')?->value,
        ]);

        $pages = $targets['pages'];
        foreach (Defs::all() as $group => $definitions) {
            foreach ($definitions as $key => $definition) {
                $slug = $all->get($group)?->get($key)?->value;
                if ($definition['type'] === 'page_slug' && is_string($slug) && $slug !== '') {
                    $pages[] = $slug;
                }
            }
        }

        return [
            array_fill_keys($this->pages->publishedSlugs(array_values(array_unique($pages))), true),
            array_fill_keys($this->categories->activeSlugs($targets['categories']), true),
        ];
    }

    /** Key => value maps must stay JSON objects even when empty (PHP would encode an empty array as []). */
    private function asJsonObject(string $type, mixed $value): mixed
    {
        return in_array($type, ['translatable', 'social_map', 'seo_pages', 'color_map'], true) && $value === []
            ? new \stdClass
            : $value;
    }

    /**
     * The stored order first (unknown or repeated keys dropped), then every known key it left out in default order,
     * so a section added later is never silently hidden.
     *
     * @param  list<string>  $options
     * @return list<string>
     */
    private function completeOrder(array $options, array $order): array
    {
        $known = array_values(array_unique(array_filter($order, fn (mixed $key): bool => in_array($key, $options, true))));

        return array_values(array_merge($known, array_diff($options, $known)));
    }

    /** @param  array{type: string, public: bool, rules: array<string, mixed>, default: mixed}  $definition */
    private function effective(array $definition, mixed $stored): mixed
    {
        $default = $definition['default'];

        if (in_array($definition['type'], ['translatable', 'translatable_list', 'string_list', 'social_map', 'seo_pages', 'structured'], true)) {
            return is_array($stored) ? $stored : ($default ?? []);
        }

        if ($definition['type'] === 'color_map') {
            return array_replace_recursive($default ?? [], is_array($stored) ? $stored : []);
        }

        if ($definition['type'] === 'key_order') {
            return $this->completeOrder($definition['rules']['options'], is_array($stored) ? $stored : []);
        }

        return $stored ?? $default;
    }

    /**
     * @param  array<string, mixed>  $map
     * @return array<string, array{title: string, description: string}>
     */
    private function resolvePages(array $pages, string $locale): array
    {
        $out = [];
        foreach (Defs::SEO_PAGES as $page) {
            $out[$page] = [
                'title' => $this->localize((array) ($pages[$page]['title'] ?? []), $locale),
                'description' => $this->localize((array) ($pages[$page]['description'] ?? []), $locale),
            ];
        }

        return $out;
    }

    /** @param  array<string, mixed>  $map */
    private function localize(array $map, string $locale): string
    {
        foreach ([$locale, Language::getDefaultCode()] as $code) {
            $text = $map[$code] ?? null;
            if (is_string($text) && trim($text) !== '') {
                return $text;
            }
        }

        return '';
    }

    private function normalize(string $type, mixed $value): mixed
    {
        return match ($type) {
            'translatable' => $this->cleanMap($value),
            'translatable_list' => array_values(array_filter(
                array_map(fn (mixed $item): array => $this->cleanMap($item), (array) $value),
                fn (array $item): bool => $item !== [],
            )),
            'bool' => filter_var($value, FILTER_VALIDATE_BOOLEAN),
            'decimal' => number_format((float) $value, 2, '.', ''),
            'string_list' => array_values(array_filter(array_map('trim', (array) $value), fn (string $v): bool => $v !== '')),
            'social_map' => array_filter(array_map(fn (mixed $v): ?string => $this->blankToNull($v), (array) $value)),
            'seo_pages' => $this->cleanPages((array) $value),
            'color_map' => array_map(fn (mixed $mode): array => (array) $mode, (array) $value),
            'key_order' => array_values(array_unique(array_map('strval', (array) $value))),
            default => $this->blankToNull($value),
        };
    }

    /** @return array<string, string> */
    private function cleanMap(mixed $map): array
    {
        return array_filter(
            array_map(fn (mixed $v): string => is_string($v) ? trim($v) : '', (array) $map),
            fn (string $v): bool => $v !== '',
        );
    }

    /** @return array<string, array<string, array<string, string>>> */
    private function cleanPages(array $pages): array
    {
        $out = [];
        foreach ($pages as $page => $fields) {
            foreach (['title', 'description'] as $field) {
                $map = $this->cleanMap($fields[$field] ?? []);
                if ($map !== []) {
                    $out[$page][$field] = $map;
                }
            }
        }

        return $out;
    }

    private function blankToNull(mixed $value): ?string
    {
        return is_string($value) && trim($value) !== '' ? trim($value) : null;
    }
}
