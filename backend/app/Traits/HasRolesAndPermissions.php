<?php

namespace App\Traits;

use App\Models\Permission;
use App\Models\Role;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

/** RBAC for the Admin model. Soft-deleted roles grant nothing (global scope on the relation). */
trait HasRolesAndPermissions
{
    /** @var list<string>|null */
    protected ?array $permissionNamesCache = null;

    public function roles(): BelongsToMany
    {
        return $this->belongsToMany(Role::class, 'admin_has_roles', 'admin_id', 'role_id');
    }

    public function isSuperAdmin(): bool
    {
        $this->loadMissing('roles');

        return $this->roles->contains(fn (Role $role) => $role->is_super_admin);
    }

    public function hasPermission(string $name): bool
    {
        return $this->isSuperAdmin() || in_array($name, $this->permissionNames(), true);
    }

    /** @param  list<string>  $names */
    public function hasAnyPermission(array $names): bool
    {
        if ($this->isSuperAdmin()) {
            return true;
        }

        return array_intersect($names, $this->permissionNames()) !== [];
    }

    /** @return list<string> Memoized per instance (per request); a super admin holds every permission. */
    public function permissionNames(): array
    {
        if ($this->permissionNamesCache !== null) {
            return $this->permissionNamesCache;
        }

        if ($this->isSuperAdmin()) {
            return $this->permissionNamesCache = Permission::query()->pluck('name')->all();
        }

        $this->loadMissing('roles.permissions');

        return $this->permissionNamesCache = $this->roles
            ->flatMap(fn (Role $role) => $role->permissions->pluck('name'))
            ->unique()
            ->values()
            ->all();
    }

    /** @param  list<int>  $roleIds */
    public function syncRoles(array $roleIds): void
    {
        $this->roles()->sync($roleIds);
        $this->forgetPermissionCache();
    }

    /** Drops the memoized permission names and the loaded roles so the next check reads fresh data. */
    public function forgetPermissionCache(): void
    {
        $this->permissionNamesCache = null;
        $this->unsetRelation('roles');
    }

    /** A refreshed model must not keep answering from stale roles/permissions. */
    public function refresh()
    {
        $this->forgetPermissionCache();

        return parent::refresh();
    }
}
