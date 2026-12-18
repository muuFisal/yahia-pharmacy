<?php

namespace Database\Seeders;

use App\Models\Language;
use App\Models\Permission;
use App\Models\Role;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Str;

class RoleSeeder extends Seeder
{
    public function run(): void
    {
        Artisan::call('permissions:sync');

        $all = Permission::query()->get(['id', 'name']);

        $manager = $all->reject(fn (Permission $p) => Str::startsWith($p->name, 'staff.roles.') || Str::endsWith($p->name, '.force_delete'));
        $pharmacist = $all->where('name', 'dashboard.overview.view');

        $this->role('pharmacy-manager', $manager->pluck('id')->all());
        $this->role('pharmacist', $pharmacist->pluck('id')->all());

        // Edge case: a retired role that is soft-deleted but still exists.
        $this->role('archived-role', $pharmacist->pluck('id')->all())->delete();
    }

    /** @param  list<int>  $permissionIds */
    private function role(string $name, array $permissionIds): Role
    {
        $codes = Language::getActiveCodes();
        $labels = fn (string $key) => collect($codes)->mapWithKeys(fn (string $c) => [$c => __($key, [], $c)])->all();

        $role = Role::withTrashed()->firstOrNew(['name' => $name]);
        $role->fill([
            'display_name' => $labels("permissions.roles.{$name}.name"),
            'description' => $labels("permissions.roles.{$name}.description"),
            'is_system' => false,
            'is_super_admin' => false,
        ]);
        $role->deleted_at = null;
        $role->save();
        $role->permissions()->sync($permissionIds);

        return $role;
    }
}
