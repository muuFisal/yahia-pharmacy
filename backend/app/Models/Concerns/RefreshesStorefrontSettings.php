<?php

namespace App\Models\Concerns;

use App\Services\Settings\SettingService;
use Illuminate\Support\Facades\DB;

/**
 * The public settings payload resolves menu links against live pages and categories, so every row change of such a
 * model invalidates it, whoever writes it (services, seeders, tinker, imports). Invalidation bumps a version
 * counter, so repeated calls are harmless. Bulk query-builder writes (no model events) must clear it themselves.
 * Intended: every save bumps the version, content-only edits included (cost: one cache rebuild per edit), because
 * telling menu-relevant changes (slug, publish/active state, trash) apart is not worth the risk of a stale menu.
 */
trait RefreshesStorefrontSettings
{
    protected static function bootRefreshesStorefrontSettings(): void
    {
        // After commit: a bump inside an open transaction would let a concurrent reader re-cache the pre-commit state
        // under the new version. Outside a transaction it runs at once.
        $clear = static fn () => DB::afterCommit(static fn () => app(SettingService::class)->clearCache());

        static::saved($clear);
        static::deleted($clear);
        static::restored($clear);
        static::forceDeleted($clear);
    }
}
