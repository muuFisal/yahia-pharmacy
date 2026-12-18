<?php

namespace App\Repositories\Staff;

use App\Models\Admin;
use App\Models\Role;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Pagination\LengthAwarePaginator;

/** Every read eager-loads `roles`, which is all StaffResource needs, so list/show cost a flat number of queries. */
class StaffRepository
{
    /** @param  array{search?: string|null, role_id?: int|null, is_active?: bool|null, status?: string|null}  $filters */
    public function paginate(array $filters, int $perPage): LengthAwarePaginator
    {
        return Admin::query()
            ->with('roles')
            ->when(($filters['status'] ?? 'active') === 'trashed', fn (Builder $q) => $q->onlyTrashed())
            ->when(filled($filters['search'] ?? null), function (Builder $q) use ($filters): void {
                $term = '%'.addcslashes((string) $filters['search'], '%_\\').'%';
                $q->where(fn (Builder $w) => $w->where('name', 'like', $term)->orWhere('email', 'like', $term)->orWhere('phone', 'like', $term));
            })
            ->when(isset($filters['role_id']), fn (Builder $q) => $q->whereHas('roles', fn (Builder $r) => $r->whereKey($filters['role_id'])))
            ->when(isset($filters['is_active']), fn (Builder $q) => $q->where('is_active', (bool) $filters['is_active']))
            ->orderByDesc('id')
            ->paginate($perPage);
    }

    public function findWithTrashed(int $id): ?Admin
    {
        return Admin::withTrashed()->with('roles')->find($id);
    }

    /**
     * Counts ACCEPTED (password set), active, non-trashed super admins other than $exceptId. Locks those rows, so call
     * it inside the transaction that performs the demotion: two concurrent demotions cannot both pass.
     */
    public function countOtherAcceptedActiveSuperAdminsForUpdate(int $exceptId): int
    {
        // Single mutex: locking only the counted rows leaves a write skew (two admins demoting each other concurrently
        // lock disjoint sets), so every demotion first serializes on the super-admin role row.
        Role::query()->where('is_super_admin', true)->lockForUpdate()->first();

        return Admin::query()
            ->where('is_active', true)
            ->whereNotNull('password_set_at')
            ->whereKeyNot($exceptId)
            ->whereHas('roles', fn (Builder $r) => $r->where('is_super_admin', true))
            ->lockForUpdate()
            ->pluck('id')
            ->count();
    }

    /** @param  array<string, mixed>  $attributes */
    public function create(array $attributes): Admin
    {
        return Admin::query()->create($attributes);
    }

    /** @param  array<string, mixed>  $attributes */
    public function update(Admin $admin, array $attributes): Admin
    {
        $admin->fill($attributes)->save();

        return $admin;
    }
}
