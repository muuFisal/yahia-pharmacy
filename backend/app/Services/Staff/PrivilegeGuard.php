<?php

namespace App\Services\Staff;

use App\Models\Admin;
use App\Models\Role;
use Illuminate\Auth\Access\AuthorizationException;

/**
 * Subset rule: a non-super actor may only act on an account or role whose CURRENT effective permissions are a subset
 * of their own. Super admins bypass. New roles/permissions being granted are checked separately by the services.
 */
class PrivilegeGuard
{
    /** @throws AuthorizationException */
    public function assertCanManageAdmin(Admin $actor, Admin $target): void
    {
        if ($actor->isSuperAdmin()) {
            return;
        }

        // Soft-deleted roles are included: a temporarily trashed role must not hide the target's privileges.
        $roles = $target->roles()->withTrashed()->with('permissions')->get();

        // A super admin is never manageable by a non-super actor, even one that holds every permission.
        if ($roles->contains(fn (Role $role) => $role->is_super_admin)) {
            throw new AuthorizationException(__('staff.cannot_manage_higher_privileged'));
        }

        $this->assertSubset($roles->flatMap(fn (Role $role) => $role->permissions->pluck('name'))->unique()->values()->all(), $actor);
    }

    /** @throws AuthorizationException */
    public function assertCanManageRole(Admin $actor, Role $role): void
    {
        if ($actor->isSuperAdmin()) {
            return;
        }

        $role->loadMissing('permissions');
        $this->assertSubset($role->permissions->pluck('name')->all(), $actor);
    }

    /**
     * @param  list<string>  $needed
     *
     * @throws AuthorizationException
     */
    private function assertSubset(array $needed, Admin $actor): void
    {
        if (array_diff($needed, $actor->permissionNames()) !== []) {
            throw new AuthorizationException(__('staff.cannot_manage_higher_privileged'));
        }
    }
}
