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

        return Setting::query()->create(['group' => $group, 'key' => $key, 'value' => $value, 'updated_by' => $adminId]);
    }
}
