<?php

namespace App\Services\Staff;

use App\Models\Admin;
use App\Models\Language;
use App\Models\Permission;
use App\Models\Role;
use App\Repositories\Staff\PermissionRepository;
use App\Repositories\Staff\RoleRepository;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class RoleService
{
    private const SLUG_ATTEMPTS = 3;

    public function __construct(private readonly RoleRepository $roles, private readonly PermissionRepository $permissions, private readonly PrivilegeGuard $guard) {}

    /** @param  array<string, mixed>  $filters */
    public function paginate(array $filters, int $perPage): LengthAwarePaginator
    {
        return $this->roles->paginate($filters, min(max($perPage, 1), 100));
    }

    public function find(int $id): Role
    {
        return $this->roles->findWithTrashed($id) ?? throw new ModelNotFoundException;
    }

    /**
     * @param  array<string, mixed>  $data  display_name (translations), description?, permission_names
     *
     * @throws AuthorizationException
     * @throws ValidationException
     */
    public function create(array $data, Admin $actor): Role
    {
        $permissionIds = $this->resolvePermissions($data['permission_names'], $actor);

        // The slug is computed from a read, so a concurrent create can still win the unique index: retry with the next suffix.
        for ($attempt = 1; $attempt <= self::SLUG_ATTEMPTS; $attempt++) {
            try {
                return DB::transaction(function () use ($data, $permissionIds): Role {
                    $role = $this->roles->create([
                        'name' => $this->uniqueSlug($data['display_name']),
                        'display_name' => $data['display_name'],
                        'description' => $data['description'] ?? null,
                        'is_system' => false,
                        'is_super_admin' => false,
                    ]);

                    $role->permissions()->sync($permissionIds);
                    $role->recordAuditEvent('permissions_synced', ['permission_ids' => $permissionIds]);

                    return $this->roles->findWithTrashed($role->id);
                });
            } catch (UniqueConstraintViolationException) {
                // next attempt recomputes the slug against the now-visible row
            }
        }

        throw ValidationException::withMessages(['display_name' => [__('staff.role_slug_conflict')]]);
    }

    /**
     * @param  array<string, mixed>  $data
     *
     * @throws AuthorizationException
     * @throws ValidationException
     */
    public function update(int $id, array $data, Admin $actor): Role
    {
        $role = $this->findActive($id);
        $this->assertMutable($role);
        $this->guard->assertCanManageRole($actor, $role);
        $permissionIds = $this->resolvePermissions($data['permission_names'], $actor);

        return DB::transaction(function () use ($role, $data, $permissionIds): Role {
            $this->roles->update($role, [
                'display_name' => $data['display_name'],
                'description' => $data['description'] ?? null,
            ]);

            $role->permissions()->sync($permissionIds);
            $role->recordAuditEvent('permissions_synced', ['permission_ids' => $permissionIds]);

            return $this->roles->findWithTrashed($role->id);
        });
    }

    /** @throws ValidationException */
    public function delete(int $id, Admin $actor): void
    {
        $role = $this->findActive($id);
        $this->assertMutable($role);
        $this->guard->assertCanManageRole($actor, $role);

        if ($this->roles->isInUse($role)) {
            throw ValidationException::withMessages(['role' => [__('staff.role_in_use')]]);
        }

        $role->delete();
    }

    public function restore(int $id, Admin $actor): Role
    {
        $role = $this->find($id);
        $this->guard->assertCanManageRole($actor, $role);

        if (! $role->trashed()) {
            throw new ModelNotFoundException;
        }

        $role->restore();

        return $this->roles->findWithTrashed($id);
    }

    /** @throws ValidationException */
    public function forceDelete(int $id, Admin $actor): void
    {
        $role = $this->find($id);
        $this->guard->assertCanManageRole($actor, $role);

        if (! $role->trashed()) {
            throw ValidationException::withMessages(['role' => [__('staff.role_not_trashed')]]);
        }

        $this->assertMutable($role);
        $role->forceDelete();
    }

    /**
     * Permission catalogue grouped by module, in config order.
     *
     * @return Collection<int, array{group: string, group_label: string, permissions: list<array{name: string, label: string}>}>
     */
    public function permissionGroups(): Collection
    {
        $byGroup = $this->permissions->all()->groupBy('group');

        return collect(array_keys(config('permissions.modules')))
            ->filter(fn (string $module) => $byGroup->has($module))
            ->map(fn (string $module) => [
                'group' => $module,
                'group_label' => __('permissions.groups.'.$module),
                'permissions' => $byGroup->get($module)->sortBy('id')->map(fn (Permission $p) => [
                    'name' => $p->name,
                    'label' => $p->display_name,
                ])->values()->all(),
            ])
            ->values();
    }

    private function findActive(int $id): Role
    {
        $role = $this->find($id);

        return $role->trashed() ? throw new ModelNotFoundException : $role;
    }

    /** @throws ValidationException */
    private function assertMutable(Role $role): void
    {
        if ($role->is_system || $role->is_super_admin) {
            throw ValidationException::withMessages(['role' => [__('staff.role_is_system')]]);
        }
    }

    /**
     * @param  list<string>  $names
     * @return list<int>
     *
     * @throws AuthorizationException
     * @throws ValidationException
     */
    private function resolvePermissions(array $names, Admin $actor): array
    {
        $names = array_values(array_unique($names));
        $found = $this->roles->permissionIdsByName($names);

        if ($found->count() !== count($names)) {
            throw ValidationException::withMessages(['permission_names' => [__('staff.unknown_permission')]]);
        }

        // No privilege escalation through role editing.
        if (! $actor->isSuperAdmin() && array_diff($names, $actor->permissionNames()) !== []) {
            throw new AuthorizationException(__('staff.cannot_grant_permission'));
        }

        return $found->pluck('id')->all();
    }

    /** Slug of the default-locale name, made unique across trashed roles too (-2, -3, ...). Never client-supplied. */
    private function uniqueSlug(array $displayName): string
    {
        $source = (string) ($displayName[Language::getDefaultCode()] ?? '');
        $base = Str::slug($source) ?: __('staff.default_role_slug');
        $slug = $base;

        for ($i = 2; $this->roles->slugExists($slug); $i++) {
            $slug = "{$base}-{$i}";
        }

        return $slug;
    }
}
