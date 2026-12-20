<?php

namespace Tests\Feature\Admin\Staff;

use App\Models\Permission;
use App\Models\Role;
use App\Repositories\Staff\RoleRepository;
use Tests\Concerns\ActsAsStaff;
use Tests\TestCase;

class RoleCrudTest extends TestCase
{
    use ActsAsStaff;

    private const BASE = '/api/v1/admin/roles';

    protected function setUp(): void
    {
        parent::setUp();
        $this->seedRoles();
    }

    private function payload(array $override = []): array
    {
        return $override + [
            'display_name' => ['ar' => 'مشرف مخزون', 'en' => 'Stock supervisor'],
            'description' => ['en' => 'Handles stock'],
            'permission_names' => ['dashboard.overview.view', 'staff.staff.list'],
        ];
    }

    public function test_create_with_permissions_generates_a_unique_slug(): void
    {
        $super = $this->superAdmin();

        $response = $this->as($super)->postJson(self::BASE, $this->payload())->assertCreated();

        $response->assertJsonPath('data.is_system', false)
            ->assertJsonPath('data.permission_names', ['dashboard.overview.view', 'staff.staff.list'])
            ->assertJsonPath('data.translations.display_name.en', 'Stock supervisor');
        $slug = $response->json('data.name');
        $this->assertNotSame('', $slug);

        // Same name again: suffix, never an error; trashed slugs stay reserved too.
        $second = $this->as($super)->postJson(self::BASE, $this->payload())->assertCreated()->json('data');
        $this->assertSame("{$slug}-2", $second['name']);
        Role::find($second['id'])->delete();
        $this->assertSame("{$slug}-3", $this->as($super)->postJson(self::BASE, $this->payload())->json('data.name'));
    }

    public function test_client_cannot_choose_the_slug_or_system_flags(): void
    {
        $super = $this->superAdmin();

        $id = $this->as($super)->postJson(self::BASE, $this->payload(['name' => 'super-admin', 'is_super_admin' => true, 'is_system' => true]))
            ->assertCreated()->json('data.id');

        $role = Role::findOrFail($id);
        $this->assertNotSame('super-admin', $role->name);
        $this->assertFalse($role->is_super_admin);
        $this->assertFalse($role->is_system);
    }

    public function test_create_validates_default_locale_name_and_permissions(): void
    {
        $super = $this->superAdmin();

        $this->as($super)->postJson(self::BASE, $this->payload(['display_name' => ['en' => 'No arabic']]))->assertStatus(422)->assertJsonValidationErrors('display_name');
        $this->as($super)->postJson(self::BASE, [])->assertStatus(422)->assertJsonValidationErrors(['display_name', 'permission_names']);
    }

    public function test_unknown_permission_name_is_rejected(): void
    {
        $super = $this->superAdmin();

        $this->as($super)->postJson(self::BASE, $this->payload(['permission_names' => ['dashboard.overview.view', 'nope.nothing.do']]))
            ->assertStatus(422)->assertJsonValidationErrors('permission_names.1');
        $this->assertSame(0, Role::where('name', 'like', 'stock%')->count());
    }

    public function test_update_replaces_permissions_and_translations(): void
    {
        $super = $this->superAdmin();
        $role = Role::where('name', 'pharmacist')->first();

        $this->as($super)->putJson(self::BASE."/{$role->id}", $this->payload(['permission_names' => ['settings.seo.view']]))
            ->assertOk()->assertJsonPath('data.permission_names', ['settings.seo.view']);

        $this->assertSame('pharmacist', $role->refresh()->name, 'slug is stable across renames');
        $this->assertSame('Stock supervisor', $role->getTranslation('display_name', 'en'));
    }

    public function test_show_list_and_filters(): void
    {
        $super = $this->superAdmin();

        $this->as($super)->getJson(self::BASE)->assertOk()->assertJsonCount(3, 'data');
        $this->as($super)->getJson(self::BASE.'?search=pharmacist')->assertJsonCount(1, 'data');
        Role::create(['name' => 'night', 'display_name' => ['ar' => 'وردية', 'en' => 'Night Shift'], 'is_system' => false, 'is_super_admin' => false]);
        $this->as($super)->getJson(self::BASE.'?search=nIGHT%20sHIFT')->assertJsonCount(1, 'data')->assertJsonPath('data.0.name', 'night');
        Role::where('name', 'night')->forceDelete();
        $this->as($super)->getJson(self::BASE.'?status=trashed')->assertJsonCount(1, 'data')->assertJsonPath('data.0.name', 'archived-role');
        $role = Role::where('name', 'pharmacist')->first();
        $this->as($super)->getJson(self::BASE."/{$role->id}")->assertOk()->assertJsonPath('data.permission_names', ['dashboard.overview.view']);
    }

    public function test_system_role_is_immutable(): void
    {
        $super = $this->superAdmin();
        $role = Role::where('name', 'super-admin')->first();

        $this->as($super)->putJson(self::BASE."/{$role->id}", $this->payload())->assertStatus(422);
        $this->as($super)->deleteJson(self::BASE."/{$role->id}")->assertStatus(422);
        $custom = Role::create(['name' => 'sys', 'display_name' => ['ar' => 'ن', 'en' => 'Sys'], 'is_system' => true, 'is_super_admin' => false]);
        $custom->delete();
        $this->as($super)->deleteJson(self::BASE."/{$custom->id}/force")->assertStatus(422);
        $this->assertSame(Permission::count(), $role->permissions()->count());
    }

    public function test_role_in_use_cannot_be_deleted(): void
    {
        $super = $this->superAdmin();
        $role = Role::where('name', 'pharmacist')->first();
        $member = $this->staffWithRole('pharmacist');

        $this->as($super)->deleteJson(self::BASE."/{$role->id}")->assertStatus(422);
        $this->assertNull($role->refresh()->deleted_at);

        $member->delete();
        $this->as($super)->deleteJson(self::BASE."/{$role->id}")->assertOk();
    }

    public function test_delete_restore_force_flow(): void
    {
        $super = $this->superAdmin();
        $role = Role::where('name', 'pharmacy-manager')->first();

        $this->as($super)->deleteJson(self::BASE."/{$role->id}/force")->assertStatus(422);
        $this->as($super)->postJson(self::BASE."/{$role->id}/restore")->assertStatus(404);
        $this->as($super)->deleteJson(self::BASE."/{$role->id}")->assertOk();
        $this->as($super)->postJson(self::BASE."/{$role->id}/restore")->assertOk();
        $this->as($super)->deleteJson(self::BASE."/{$role->id}")->assertOk();
        $this->as($super)->deleteJson(self::BASE."/{$role->id}/force")->assertOk();
        $this->assertDatabaseMissing('roles', ['id' => $role->id]);
    }

    public function test_trashed_role_grants_nothing_to_holders(): void
    {
        $member = $this->staffWithRole('pharmacy-manager');
        $this->assertTrue($member->hasPermission('settings.seo.update'));

        Role::where('name', 'pharmacy-manager')->first()->delete();

        $this->assertFalse($member->refresh()->hasPermission('settings.seo.update'));
    }

    public function test_cannot_grant_permissions_the_actor_does_not_hold(): void
    {
        $roleManager = $this->staffWithRole('pharmacist');
        $roleManager->roles()->attach(Role::create([
            'name' => 'role-editor', 'display_name' => ['ar' => 'م', 'en' => 'Editor'], 'is_system' => false, 'is_super_admin' => false,
        ])->id);
        $editor = Role::where('name', 'role-editor')->first();
        $editor->permissions()->sync(Permission::whereIn('name', ['staff.roles.create', 'staff.roles.update', 'dashboard.overview.view'])->pluck('id')->all());
        $roleManager->forgetPermissionCache();

        $this->as($roleManager)->postJson(self::BASE, $this->payload(['permission_names' => ['staff.staff.force_delete']]))->assertStatus(403);
        $this->as($roleManager)->postJson(self::BASE, $this->payload(['permission_names' => ['dashboard.overview.view']]))->assertCreated();
    }

    private function elevatedRole(): Role
    {
        $role = Role::create(['name' => 'elevated', 'display_name' => ['ar' => 'مرتفع', 'en' => 'Elevated'], 'is_system' => false, 'is_super_admin' => false]);
        $role->permissions()->sync(Permission::whereIn('name', ['staff.roles.create', 'dashboard.overview.view'])->pluck('id')->all());

        return $role;
    }

    public function test_actor_cannot_update_delete_restore_or_force_delete_a_role_holding_permissions_they_lack(): void
    {
        $super = $this->superAdmin();
        $elevated = $this->elevatedRole();
        // An actor with role management rights but without staff.roles.create itself.
        $editorRole = Role::create(['name' => 'editor', 'display_name' => ['ar' => 'م', 'en' => 'E'], 'is_system' => false, 'is_super_admin' => false]);
        $editorRole->permissions()->sync(Permission::whereIn('name', ['staff.roles.update', 'staff.roles.delete', 'staff.roles.restore', 'staff.roles.force_delete', 'dashboard.overview.view'])->pluck('id')->all());
        $actor = $this->staffWithRole('editor');

        $this->as($actor)->putJson(self::BASE."/{$elevated->id}", $this->payload(['permission_names' => ['dashboard.overview.view']]))->assertStatus(403);
        $this->as($actor)->deleteJson(self::BASE."/{$elevated->id}")->assertStatus(403);
        $elevated->delete();
        $this->as($actor)->postJson(self::BASE."/{$elevated->id}/restore")->assertStatus(403);
        $this->as($actor)->deleteJson(self::BASE."/{$elevated->id}/force")->assertStatus(403);
        $this->assertSoftDeleted($elevated);

        $this->as($super)->postJson(self::BASE."/{$elevated->id}/restore")->assertOk();
    }

    public function test_actor_can_manage_a_role_within_their_own_permissions(): void
    {
        $editorRole = Role::create(['name' => 'editor', 'display_name' => ['ar' => 'م', 'en' => 'E'], 'is_system' => false, 'is_super_admin' => false]);
        $editorRole->permissions()->sync(Permission::whereIn('name', ['staff.roles.update', 'staff.roles.delete', 'staff.roles.restore', 'dashboard.overview.view'])->pluck('id')->all());
        $actor = $this->staffWithRole('editor');
        $pharmacist = Role::where('name', 'pharmacist')->first();

        $this->as($actor)->putJson(self::BASE."/{$pharmacist->id}", $this->payload(['permission_names' => ['dashboard.overview.view']]))->assertOk();
        $this->as($actor)->deleteJson(self::BASE."/{$pharmacist->id}")->assertOk();
        $this->as($actor)->postJson(self::BASE."/{$pharmacist->id}/restore")->assertOk();
    }

    public function test_slug_collision_between_check_and_insert_is_retried(): void
    {
        $super = $this->superAdmin();
        $real = app(RoleRepository::class);
        $calls = 0;
        // The first existence check lies (a concurrent create "won" the slug in between); later checks tell the truth.
        $this->partialMock(RoleRepository::class, function ($mock) use ($real, &$calls): void {
            $mock->shouldReceive('slugExists')->andReturnUsing(function (string $slug) use ($real, &$calls): bool {
                return ++$calls === 1 ? false : $real->slugExists($slug);
            });
        });
        Role::create(['name' => 'stock-supervisor', 'display_name' => ['ar' => 'س', 'en' => 'Other'], 'is_system' => false, 'is_super_admin' => false]);
        Role::query()->where('name', 'stock-supervisor')->update(['name' => 'stock-supervisor']);

        $response = $this->as($super)->postJson(self::BASE, $this->payload(['display_name' => ['ar' => 'Stock Supervisor', 'en' => 'Stock supervisor']]))->assertCreated();

        $this->assertSame('stock-supervisor-2', $response->json('data.name'));
    }

    public function test_slug_conflict_that_never_resolves_is_a_422(): void
    {
        $super = $this->superAdmin();
        Role::create(['name' => 'always-taken', 'display_name' => ['ar' => 'س', 'en' => 'T'], 'is_system' => false, 'is_super_admin' => false]);
        $this->partialMock(RoleRepository::class, function ($mock): void {
            $mock->shouldReceive('slugExists')->andReturn(false);
        });

        $this->as($super)->postJson(self::BASE, $this->payload(['display_name' => ['ar' => 'always taken', 'en' => 'x']]))
            ->assertStatus(422)->assertJsonValidationErrors('display_name');
    }

    public function test_permissions_endpoint_groups_match_config(): void
    {
        $super = $this->superAdmin();

        $data = $this->as($super)->getJson('/api/v1/admin/permissions')->assertOk()->json('data');

        $this->assertSame(array_keys(config('permissions.modules')), array_column($data, 'group'));
        foreach ($data as $group) {
            $expected = collect(config('permissions.modules')[$group['group']]['actions'])->map(fn ($a) => "{$group['group']}.{$a}")->all();
            $this->assertSame($expected, array_column($group['permissions'], 'name'));
            $this->assertNotSame('', $group['group_label']);
            $this->assertNotSame('', $group['permissions'][0]['label']);
        }
    }

    public function test_permissions_endpoint_accepts_any_of_the_role_permissions(): void
    {
        $viewer = $this->staffWithRole('pharmacist');
        $role = Role::create(['name' => 'creator', 'display_name' => ['ar' => 'م', 'en' => 'C'], 'is_system' => false, 'is_super_admin' => false]);
        $role->permissions()->sync(Permission::where('name', 'staff.roles.create')->pluck('id')->all());
        $viewer->syncRoles([$role->id]);

        $this->as($viewer)->getJson('/api/v1/admin/permissions')->assertOk();
    }

    public function test_roles_index_query_budget_is_flat(): void
    {
        $super = $this->superAdmin();
        $all = Permission::pluck('id')->all();
        foreach (range(1, 3) as $i) {
            Role::create(['name' => "r{$i}", 'display_name' => ['ar' => "د{$i}", 'en' => "R{$i}"], 'is_system' => false, 'is_super_admin' => false])->permissions()->sync($all);
        }
        [, $small] = $this->countQueries(fn () => $this->as($super)->getJson(self::BASE.'?per_page=100')->assertOk());

        foreach (range(4, 30) as $i) {
            Role::create(['name' => "r{$i}", 'display_name' => ['ar' => "د{$i}", 'en' => "R{$i}"], 'is_system' => false, 'is_super_admin' => false])->permissions()->sync($all);
        }
        [$response, $large] = $this->countQueries(fn () => $this->as($super)->getJson(self::BASE.'?per_page=100')->assertOk());

        $this->assertGreaterThan(30, count($response->json('data')));
        $this->assertSame($small, $large);
    }
}
