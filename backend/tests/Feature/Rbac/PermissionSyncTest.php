<?php

namespace Tests\Feature\Rbac;

use App\Models\Admin;
use App\Models\Permission;
use App\Models\Role;
use App\Services\System\PermissionSyncService;
use Illuminate\Support\Facades\Artisan;
use Tests\TestCase;

class PermissionSyncTest extends TestCase
{
    private function expectedTotal(): int
    {
        return collect(config('permissions.modules'))->sum(fn (array $m) => count($m['actions']));
    }

    public function test_sync_creates_all_configured_permissions(): void
    {
        $result = app(PermissionSyncService::class)->sync(config('permissions'));

        $this->assertSame($this->expectedTotal(), $result['total']);
        $this->assertSame($this->expectedTotal(), $result['created']);
        $this->assertSame($this->expectedTotal(), Permission::count());
        $this->assertDatabaseHas('permissions', ['name' => 'staff.roles.force_delete', 'group' => 'staff.roles']);
        $this->assertDatabaseHas('permissions', ['name' => 'system.audit_logs.list']);

        $permission = Permission::where('name', 'staff.staff.create')->firstOrFail();
        $this->assertNotEmpty($permission->getTranslation('display_name', 'ar'));
        $this->assertNotEmpty($permission->getTranslation('display_name', 'en'));
    }

    public function test_sync_is_idempotent(): void
    {
        $service = app(PermissionSyncService::class);
        $service->sync(config('permissions'));
        $second = $service->sync(config('permissions'));

        $this->assertSame(0, $second['created']);
        $this->assertSame(0, $second['pruned']);
        $this->assertSame($this->expectedTotal(), Permission::count());
    }

    public function test_sync_prunes_removed_permissions_and_keeps_custom_roles(): void
    {
        $service = app(PermissionSyncService::class);
        $service->sync(config('permissions'));

        $custom = Role::create(['name' => 'custom', 'display_name' => ['ar' => 'مخصص', 'en' => 'Custom']]);
        $custom->permissions()->sync(Permission::whereIn('name', ['staff.staff.list', 'settings.seo.view'])->pluck('id'));

        $reduced = config('permissions');
        unset($reduced['modules']['settings.seo']);
        $result = $service->sync($reduced);

        $this->assertSame(2, $result['pruned']);
        $this->assertNull(Permission::where('name', 'settings.seo.view')->first());
        $this->assertNotNull(Role::where('name', 'custom')->first());
        $this->assertSame(['staff.staff.list'], $custom->fresh()->permissions()->pluck('name')->all());
    }

    public function test_sync_restores_soft_deleted_permissions(): void
    {
        $service = app(PermissionSyncService::class);
        $service->sync(config('permissions'));
        Permission::where('name', 'staff.staff.list')->first()->delete();

        $service->sync(config('permissions'));

        $this->assertNotNull(Permission::where('name', 'staff.staff.list')->first());
    }

    public function test_sync_drops_labels_of_locales_that_are_no_longer_active(): void
    {
        $service = app(PermissionSyncService::class);
        $service->sync(config('permissions'));
        $permission = Permission::where('name', 'staff.staff.list')->firstOrFail();
        $permission->setTranslation('display_name', 'fr', 'Liste')->save();

        $first = $service->sync(config('permissions'));
        $second = $service->sync(config('permissions'));

        $this->assertSame(['ar', 'en'], array_keys($permission->fresh()->getTranslations('display_name')));
        $this->assertSame(1, $first['updated']);
        $this->assertSame(0, $second['updated'], 'a stale locale must not make every later sync report an update');
    }

    public function test_an_untranslated_action_or_group_gets_a_readable_label_not_a_translation_key(): void
    {
        $config = ['modules' => ['reports.exports' => ['actions' => ['download_csv']]]];

        app(PermissionSyncService::class)->sync($config);

        $label = Permission::where('name', 'reports.exports.download_csv')->firstOrFail()->getTranslation('display_name', 'en');
        $this->assertStringNotContainsString('permissions.', $label);
        $this->assertSame('Download Csv (Reports Exports)', $label);
    }

    public function test_super_admin_role_gets_every_permission(): void
    {
        app(PermissionSyncService::class)->sync(config('permissions'));

        $role = Role::where('name', 'super-admin')->firstOrFail();
        $this->assertTrue($role->is_system);
        $this->assertTrue($role->is_super_admin);
        $this->assertSame($this->expectedTotal(), $role->permissions()->count());
    }

    public function test_command_prints_counts(): void
    {
        Artisan::call('permissions:sync');

        $this->assertStringContainsString('created', Artisan::output());
        $this->assertSame($this->expectedTotal(), Permission::count());
    }

    public function test_has_permission_semantics(): void
    {
        app(PermissionSyncService::class)->sync(config('permissions'));
        $role = Role::create(['name' => 'viewer', 'display_name' => ['ar' => 'م', 'en' => 'V']]);
        $role->permissions()->sync(Permission::where('name', 'staff.staff.list')->pluck('id'));

        $admin = Admin::factory()->create();
        $admin->syncRoles([$role->id]);
        $admin = $admin->fresh();

        $this->assertTrue($admin->hasPermission('staff.staff.list'));
        $this->assertFalse($admin->hasPermission('staff.staff.create'));
        $this->assertTrue($admin->hasAnyPermission(['staff.staff.create', 'staff.staff.list']));
        $this->assertFalse($admin->isSuperAdmin());

        $role->delete();
        $this->assertFalse($admin->fresh()->hasPermission('staff.staff.list'), 'soft-deleted roles grant nothing');
    }
}
