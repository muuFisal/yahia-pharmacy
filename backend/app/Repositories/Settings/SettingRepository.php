<?php

namespace App\Repositories\Settings;

use App\Models\Setting;
use Illuminate\Support\Collection;

class SettingRepository
{
    /** @return Collection<string, Setting> keyed by setting key */
    public function forGroup(string $group): Collection
    {
        return Setting::query()->where('group', $group)->get()->keyBy('key');
    }

    /**
     * The group's rows locked FOR UPDATE until the transaction ends, so concurrent saves of one group serialize and
     * every check (stale images, orders switch) runs on current values.
     *
     * @return Collection<string, Setting> keyed by setting key
     */
    public function forGroupForUpdate(string $group): Collection
    {
        return Setting::query()->where('group', $group)->lockForUpdate()->get()->keyBy('key');
    }

    /** @return Collection<string, Collection<string, Setting>> group => (key => row) */
    public function all(): Collection
    {
        return Setting::query()->get()->groupBy('group')->map(fn (Collection $rows) => $rows->keyBy('key'));
    }

    public function value(string $group, string $key): mixed
    {
        return Setting::query()->where('group', $group)->where('key', $key)->first()?->value;
    }

    public function save(string $group, string $key, mixed $value, ?int $adminId, ?Setting $existing = null): Setting
    {
        if ($existing !== null) {
            $existing->fill(['value' => $value, 'updated_by' => $adminId])->save();

            return $existing;
        }

        // A concurrent request may have inserted the row since it was read: insert-or-update on the (group, key) unique
        // key instead of failing with a constraint violation (Eloquent createOrFirst runs it in a savepoint).
        return Setting::query()->updateOrCreate(['group' => $group, 'key' => $key], ['value' => $value, 'updated_by' => $adminId]);
    }
}
