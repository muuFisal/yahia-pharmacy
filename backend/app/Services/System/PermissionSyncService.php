<?php

namespace App\Services\System;

use App\Models\Language;
use App\Models\Permission;
use App\Repositories\Staff\PermissionRepository;
use App\Repositories\Staff\RoleRepository;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Lang;
use Illuminate\Support\Str;

class PermissionSyncService
{
    public const SUPER_ADMIN_ROLE = 'super-admin';

    public function __construct(private readonly PermissionRepository $permissions, private readonly RoleRepository $roles) {}

    /**
     * @param  array{modules: array<string, array{actions: list<string>}>}  $config
     * @return array{total: int, created: int, updated: int, pruned: int}
     */
    public function sync(array $config): array
    {
        return DB::transaction(function () use ($config): array {
            $desired = $this->desired($config['modules'] ?? []);
            $existing = $this->permissions->allWithTrashedKeyedByName();
            $created = $updated = 0;

            foreach ($desired as $name => $attributes) {
                $permission = $existing->get($name);

                if ($permission === null) {
                    $this->permissions->create(['name' => $name] + $attributes);
                    $created++;

                    continue;
                }

                $changed = $permission->trashed()
                    || $permission->group !== $attributes['group']
                    || $permission->getTranslations('display_name') != $attributes['display_name'];

                if ($changed) {
                    $this->permissions->reviveWith($permission, $attributes);
                    $updated++;
                }
            }

            $stale = $existing->keys()->diff(array_keys($desired));
            if ($stale->isNotEmpty()) {
                // Hard delete: the pivot rows cascade, so no role keeps a dead permission.
                $this->permissions->forceDeleteByNames($stale->all());
            }

            $this->ensureSuperAdminRole();

            return [
                'total' => count($desired),
                'created' => $created,
                'updated' => $updated,
                'pruned' => $stale->count(),
            ];
        });
    }

    /** @return array<string, array{group: string, display_name: array<string, string>}> */
    private function desired(array $modules): array
    {
        $codes = Language::getActiveCodes();
        $desired = [];

        foreach ($modules as $module => $definition) {
            foreach ($definition['actions'] as $action) {
                $labels = [];
                foreach ($codes as $code) {
                    $labels[$code] = $this->label('permissions.actions.'.$action, $action, $code)
                        .' ('.$this->label('permissions.groups.'.$module, $module, $code).')';
                }

                $desired["{$module}.{$action}"] = ['group' => $module, 'display_name' => $labels];
            }
        }

        return $desired;
    }

    /** The translation, or a readable headline of the raw name when the key is missing (never the key itself). */
    private function label(string $key, string $name, string $code): string
    {
        return Lang::has($key, $code, false) ? (string) __($key, [], $code) : Str::headline(str_replace('.', ' ', $name));
    }

    private function ensureSuperAdminRole(): void
    {
        $codes = Language::getActiveCodes();
        $role = $this->roles->firstOrNewWithTrashedByName(self::SUPER_ADMIN_ROLE);

        $this->roles->reviveWith($role, [
            'display_name' => $this->labels('permissions.roles.super-admin.name', $codes),
            'description' => $this->labels('permissions.roles.super-admin.description', $codes),
            'is_system' => true,
            'is_super_admin' => true,
        ]);

        $this->roles->syncPermissions($role, $this->permissions->allIds());
    }

    /** @return array<string, string> */
    private function labels(string $key, array $codes): array
    {
        return collect($codes)->mapWithKeys(fn (string $code) => [$code => __($key, [], $code)])->all();
    }
}
