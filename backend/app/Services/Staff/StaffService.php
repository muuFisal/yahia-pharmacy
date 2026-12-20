<?php

namespace App\Services\Staff;

use App\Enums\OtpPurpose;
use App\Models\Admin;
use App\Models\Language;
use App\Models\Role;
use App\Repositories\Staff\RoleRepository;
use App\Repositories\Staff\StaffRepository;
use App\Services\Auth\OtpMailService;
use App\Services\Auth\SessionRevoker;
use App\Support\EgyptianPhone;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class StaffService
{
    public function __construct(
        private readonly StaffRepository $staff,
        private readonly RoleRepository $roles,
        private readonly OtpMailService $otp,
        private readonly SessionRevoker $revoker,
        private readonly PrivilegeGuard $guard,
    ) {}

    /** @param  array<string, mixed>  $filters */
    public function paginate(array $filters, int $perPage): LengthAwarePaginator
    {
        return $this->staff->paginate($filters, min(max($perPage, 1), 100));
    }

    public function find(int $id): Admin
    {
        return $this->staff->findWithTrashed($id) ?? throw new ModelNotFoundException;
    }

    /**
     * Creates an invited account (no password) and mails the invitation code once the transaction commits.
     *
     * @param  array<string, mixed>  $data
     *
     * @throws AuthorizationException
     */
    public function create(array $data, Admin $actor): Admin
    {
        $roleIds = $data['role_ids'];
        $this->assertCanAssign($roleIds, $actor);
        // Throttle first: a 429 must not roll back (or half-apply) the account creation.
        $this->otp->throttle($data['email'], OtpPurpose::StaffInvitation);

        return DB::transaction(function () use ($data, $roleIds): Admin {
            $admin = $this->staff->create([
                'name' => $data['name'],
                'email' => $data['email'],
                'phone' => EgyptianPhone::toE164OrNull($data['phone'] ?? null),
                'locale' => $data['locale'] ?? Language::getDefaultCode(),
                'is_active' => $data['is_active'] ?? true,
                'invited_at' => now(),
            ]);

            $this->syncRoles($admin, $roleIds);
            $this->otp->send($admin, OtpPurpose::StaffInvitation, alreadyThrottled: true);

            return $admin->load('roles');
        });
    }

    /**
     * @param  array<string, mixed>  $data
     *
     * @throws AuthorizationException
     * @throws ValidationException
     */
    public function update(int $id, array $data, Admin $actor): Admin
    {
        $admin = $this->findActive($id);
        $wasSuper = $admin->isSuperAdmin();

        if ($wasSuper && ! $actor->isSuperAdmin()) {
            throw new AuthorizationException;
        }

        $this->guard->assertCanManageAdmin($actor, $admin);

        $newRoleIds = array_key_exists('role_ids', $data) ? $data['role_ids'] : null;
        $emailChanged = array_key_exists('email', $data) && $data['email'] !== $admin->email;

        if ($emailChanged && $admin->password_set_at !== null) {
            throw ValidationException::withMessages(['email' => [__('staff.email_locked')]]);
        }

        if (array_key_exists('is_active', $data) && ! $data['is_active'] && $admin->is_active) {
            $this->assertCanDeactivate($admin, $actor);
        }

        if ($newRoleIds !== null) {
            $this->assertCanAssign($newRoleIds, $actor);

        }

        if ($emailChanged) {
            $this->otp->throttle($data['email'], OtpPurpose::StaffInvitation);
        }

        $demotingSuper = $wasSuper && $newRoleIds !== null && ! $this->containsSuperAdminRole($newRoleIds);

        return DB::transaction(function () use ($admin, $data, $newRoleIds, $emailChanged, $demotingSuper): Admin {
            if ($demotingSuper) {
                $this->assertAnotherSuperAdminRemains($admin);
            }

            $deactivating = $admin->is_active && array_key_exists('is_active', $data) && ! $data['is_active'];

            $attributes = array_intersect_key($data, array_flip(['name', 'email', 'phone', 'locale', 'is_active']));
            if (array_key_exists('phone', $attributes)) {
                $attributes['phone'] = EgyptianPhone::toE164OrNull($attributes['phone']);
            }

            $this->staff->update($admin, $attributes);

            if ($newRoleIds !== null) {
                $this->syncRoles($admin, $newRoleIds);
            }

            if ($deactivating) {
                $this->revoker->revokeAll($admin);
            }

            if ($emailChanged) {
                // The pending invitation belonged to the old address; the new one gets its own code.
                $this->otp->send($admin, OtpPurpose::StaffInvitation, alreadyThrottled: true);
            }

            return $admin->load('roles');
        });
    }

    /** @throws ValidationException */
    public function delete(int $id, Admin $actor): void
    {
        $admin = $this->findActive($id);
        $this->guard->assertCanManageAdmin($actor, $admin);
        $this->assertCanRemove($admin, $actor, 'staff.cannot_delete_self');

        // Through the model, never the query builder: the `deleted` hook revokes every session.
        $admin->delete();
    }

    public function restore(int $id, Admin $actor): Admin
    {
        $admin = $this->find($id);
        $this->guard->assertCanManageAdmin($actor, $admin);

        if (! $admin->trashed()) {
            throw new ModelNotFoundException;
        }

        $admin->restore();

        return $admin->load('roles');
    }

    /** @throws ValidationException */
    public function forceDelete(int $id, Admin $actor): void
    {
        $admin = $this->find($id);
        $this->guard->assertCanManageAdmin($actor, $admin);

        if (! $admin->trashed()) {
            throw ValidationException::withMessages(['staff' => [__('staff.not_trashed')]]);
        }

        $this->assertCanRemove($admin, $actor, 'staff.cannot_delete_self');

        $admin->forceDelete();
    }

    /** @throws ValidationException */
    public function resendInvitation(int $id, Admin $actor): void
    {
        $admin = $this->findActive($id);
        $this->guard->assertCanManageAdmin($actor, $admin);

        if ($admin->password_set_at !== null || ! $admin->is_active) {
            throw ValidationException::withMessages(['staff' => [__('staff.not_invited')]]);
        }

        $this->otp->send($admin, OtpPurpose::StaffInvitation);
    }

    private function findActive(int $id): Admin
    {
        $admin = $this->find($id);

        return $admin->trashed() ? throw new ModelNotFoundException : $admin;
    }

    /** @param  list<int>  $roleIds */
    private function syncRoles(Admin $admin, array $roleIds): void
    {
        $admin->syncRoles($roleIds);
        $admin->recordAuditEvent('roles_synced', ['role_ids' => array_values($roleIds)]);
    }

    /**
     * @param  list<int>  $roleIds
     *
     * @throws AuthorizationException
     */
    private function assertCanAssign(array $roleIds, Admin $actor): void
    {
        if ($actor->isSuperAdmin()) {
            return;
        }

        if ($this->containsSuperAdminRole($roleIds)) {
            throw new AuthorizationException(__('staff.cannot_assign_super_admin_role'));
        }

        // No privilege escalation: a role can only be handed out if the actor already holds all of its permissions.
        $held = $actor->permissionNames();
        $granted = $this->roles->withPermissionsByIds($roleIds)
            ->flatMap(fn (Role $role) => $role->permissions->pluck('name'));

        if ($granted->diff($held)->isNotEmpty()) {
            throw new AuthorizationException(__('staff.cannot_grant_permission'));
        }
    }

    /** @param  list<int>  $roleIds */
    private function containsSuperAdminRole(array $roleIds): bool
    {
        return $this->roles->anySuperAdmin($roleIds);
    }

    /** @throws ValidationException */
    private function assertCanDeactivate(Admin $admin, Admin $actor): void
    {
        $this->assertCanRemove($admin, $actor, 'staff.cannot_deactivate_self');
    }

    /** @throws ValidationException */
    private function assertCanRemove(Admin $admin, Admin $actor, string $selfMessage): void
    {
        if ($admin->is($actor)) {
            throw ValidationException::withMessages(['staff' => [__($selfMessage)]]);
        }

        if ($admin->isSuperAdmin()) {
            throw ValidationException::withMessages(['staff' => [__('staff.super_admin_protected')]]);
        }
    }

    /** @throws ValidationException */
    private function assertAnotherSuperAdminRemains(Admin $admin): void
    {
        if ($this->staff->countOtherAcceptedActiveSuperAdminsForUpdate($admin->id) < 1) {
            throw ValidationException::withMessages(['role_ids' => [__('staff.last_super_admin')]]);
        }
    }
}
