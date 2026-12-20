<?php

namespace App\Repositories\Staff;

use App\Models\Language;
use App\Models\Permission;
use App\Models\Role;
use App\Repositories\Concerns\SearchesTranslations;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Pagination\LengthAwarePaginator;

/** Reads eager-load `permissions` and count the (non-trashed) admins, so roles with many permissions stay flat. */
class RoleRepository
{
    use SearchesTranslations;

    /** @param  array{search?: string|null, status?: string|null}  $filters */
    public function paginate(array $filters, int $perPage): LengthAwarePaginator
    {
        return $this->query()
            ->when(($filters['status'] ?? 'active') === 'trashed', fn (Builder $q) => $q->onlyTrashed())
            ->when(filled($filters['search'] ?? null), function (Builder $q) use ($filters): void {
                $term = self::likeTerm((string) $filters['search']);
                $q->where(function (Builder $w) use ($term): void {
                    $w->where('name', 'like', $term);
                    foreach (Language::getActiveCodes() as $code) {
                        self::orWhereTranslationLike($w, 'display_name', $code, $term);
                    }
                });
            })
            ->orderBy('id')
            ->paginate($perPage);
    }

    public function findWithTrashed(int $id): ?Role
    {
        return $this->query()->withTrashed()->find($id);
    }

    public function slugExists(string $slug): bool
    {
        return Role::withTrashed()->where('name', $slug)->exists();
    }

    public function isInUse(Role $role): bool
    {
        return $role->admins()->exists();
    }

    /** @param  list<string>  $names */
    public function permissionIdsByName(array $names): Collection
    {
        return Permission::query()->whereIn('name', $names)->get(['id', 'name']);
    }

    /** @param  list<int>  $ids */
    public function withPermissionsByIds(array $ids): Collection
    {
        return Role::query()->whereKey($ids)->with('permissions')->get();
    }

    /** @param  list<int>  $ids */
    public function anySuperAdmin(array $ids): bool
    {
        return Role::query()->whereKey($ids)->where('is_super_admin', true)->exists();
    }

    public function firstOrNewWithTrashedByName(string $name): Role
    {
        return Role::withTrashed()->firstOrNew(['name' => $name]);
    }

    /** Persists a role and un-deletes it. @param  array<string, mixed>  $attributes */
    public function reviveWith(Role $role, array $attributes): Role
    {
        $role->fill($attributes);
        $role->deleted_at = null;
        $role->save();

        return $role;
    }

    /** @param  list<int>  $permissionIds */
    public function syncPermissions(Role $role, array $permissionIds): void
    {
        $role->permissions()->sync($permissionIds);
    }

    /** @param  array<string, mixed>  $attributes */
    public function create(array $attributes): Role
    {
        return Role::query()->create($attributes);
    }

    /** @param  array<string, mixed>  $attributes */
    public function update(Role $role, array $attributes): Role
    {
        $role->fill($attributes)->save();

        return $role;
    }

    /** @return Builder<Role> */
    private function query(): Builder
    {
        return Role::query()->with('permissions')->withCount('admins');
    }
}
