<?php

namespace App\Models;

use App\Services\Settings\SettingService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Schema;
use Spatie\Translatable\HasTranslations;

/**
 * The single owner of every locale cache key (active codes, default code, directions).
 */
class Language extends Model
{
    use HasTranslations, SoftDeletes;

    private const CACHE_ACTIVE = 'languages.active_codes';

    private const CACHE_DEFAULT = 'languages.default_code';

    private const CACHE_DIRECTION = 'languages.direction.';

    private const CACHE_OG_LOCALES = 'languages.og_locales';

    private const TTL = 86400;

    public array $translatable = ['name'];

    protected $fillable = ['code', 'name', 'native_name', 'direction', 'og_locale', 'is_active', 'is_default', 'sort_order'];

    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
            'is_default' => 'boolean',
            'sort_order' => 'integer',
        ];
    }

    public function scopeActive(Builder $query): Builder
    {
        return $query->where('is_active', true)->orderBy('sort_order')->orderBy('id');
    }

    public function scopeDefault(Builder $query): Builder
    {
        return $query->where('is_default', true);
    }

    /** @return array<int, string> */
    public static function getActiveCodes(): array
    {
        $cached = Cache::get(self::CACHE_ACTIVE);
        if (is_array($cached) && $cached !== []) {
            return $cached;
        }

        $codes = array_keys(self::loadActive());

        return $codes === [] ? [self::installLocale()] : $codes;
    }

    public static function getDefaultCode(): string
    {
        $cached = Cache::get(self::CACHE_DEFAULT);
        if (is_string($cached) && $cached !== '') {
            return $cached;
        }

        $code = self::fromTable(fn (): ?string => static::default()->value('code') ?: static::active()->value('code'));

        if (! is_string($code) || $code === '') {
            return self::installLocale();
        }

        Cache::put(self::CACHE_DEFAULT, $code, self::TTL);

        return $code;
    }

    public static function directionOf(string $code): string
    {
        return Cache::remember(self::CACHE_DIRECTION.$code, self::TTL, function () use ($code): string {
            $direction = self::fromTable(fn () => static::query()->where('code', $code)->value('direction'));

            return in_array($direction, ['rtl', 'ltr'], true)
                ? $direction
                : (in_array($code, ['ar', 'fa', 'ur', 'he'], true) ? 'rtl' : 'ltr');
        });
    }

    /**
     * Open Graph locale of every active language, in display order (code => og_locale; the code itself when unset).
     *
     * @return array<string, string>
     */
    public static function ogLocales(): array
    {
        $cached = Cache::get(self::CACHE_OG_LOCALES);
        if (is_array($cached) && $cached !== []) {
            return $cached;
        }

        $locales = self::loadActive();

        return $locales === [] ? [self::installLocale() => self::installLocale()] : $locales;
    }

    /**
     * One query feeds both the active-codes and the og-locales caches (the SPA head needs both per request).
     *
     * @return array<string, string> code => og_locale (the code itself when unset); [] when nothing is readable
     */
    private static function loadActive(): array
    {
        $rows = self::fromTable(fn (): array => static::active()->get(['code', 'og_locale'])->all()) ?? [];
        $locales = [];
        foreach ($rows as $row) {
            $code = (string) $row->code;
            $locales[$code] = is_string($row->og_locale) && $row->og_locale !== '' ? $row->og_locale : $code;
        }

        if ($locales !== []) {
            Cache::put(self::CACHE_ACTIVE, array_keys($locales), self::TTL);
            Cache::put(self::CACHE_OG_LOCALES, $locales, self::TTL);
        }

        return $locales;
    }

    public static function clearLocaleCache(): void
    {
        Cache::forget(self::CACHE_ACTIVE);
        Cache::forget(self::CACHE_DEFAULT);
        Cache::forget(self::CACHE_OG_LOCALES);

        $codes = self::fromTable(fn (): array => static::withTrashed()->pluck('code')->all()) ?? [];
        foreach ($codes as $code) {
            Cache::forget(self::CACHE_DIRECTION.$code);
        }

        // The public settings payload is locale-resolved, so any language change invalidates it.
        app(SettingService::class)->clearCache();
    }

    protected static function booted(): void
    {
        static::saved(fn () => static::clearLocaleCache());
        static::deleted(fn () => static::clearLocaleCache());
        static::restored(fn () => static::clearLocaleCache());
    }

    /** Runs a read, or yields null while the table does not exist yet (fresh install / migrations). */
    private static function fromTable(callable $read): mixed
    {
        try {
            return Schema::hasTable('languages') ? $read() : null;
        } catch (\Throwable) {
            return null;
        }
    }

    private static function installLocale(): string
    {
        return (string) config('app.locale');
    }
}
