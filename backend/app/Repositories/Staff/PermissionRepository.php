<?php

namespace App\Repositories\Staff;

use App\Models\Permission;
use Illuminate\Database\Eloquent\Collection;

class PermissionRepository
{
    /** @return Collection<int, Permission> */
    public function all(): Collection
    {
        return Permission::query()->get();
    }

    /** @return list<int> */
    public function allIds(): array
    {
        return Permission::query()->pluck('id')->all();
    }

    /** Every permission including soft-deleted ones, keyed by name. */
    public function allWithTrashedKeyedByName(): Collection
    {
        return Permission::withTrashed()->get()->keyBy('name');
    }

    /** @param  array<string, mixed>  $attributes */
    public function create(array $attributes): Permission
    {
        return Permission::create($attributes);
    }

    /** Updates a permission and un-deletes it. @param  array<string, mixed>  $attributes */
    public function reviveWith(Permission $permission, array $attributes): Permission
    {
        // replaceTranslations: labels of locales that are no longer active are dropped, not merged in.
        $permission->replaceTranslations('display_name', $attributes['display_name']);
        $permission->fill(array_diff_key($attributes, ['display_name' => true]));
        $permission->deleted_at = null;
        $permission->save();

        return $permission;
    }

    /** @param  list<string>  $names */
    public function forceDeleteByNames(array $names): void
    {
        Permission::withTrashed()->whereIn('name', $names)->forceDelete();
    }
}
