<?php

namespace Tests\Feature\Admin\Staff;

use App\Enums\OtpPurpose;
use App\Models\Admin;
use App\Models\Permission;
use App\Models\Role;
use App\Notifications\AdminOtpNotification;
use App\Services\Auth\OtpMailService;
use Illuminate\Support\Facades\Notification;
use Laravel\Sanctum\PersonalAccessToken;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\Concerns\ActsAsStaff;
use Tests\TestCase;

class StaffCrudTest extends TestCase
{
    use ActsAsStaff;

    private const BASE = '/api/v1/admin/staff';

    protected function setUp(): void
    {
        parent::setUp();
        $this->seedRoles();
        Notification::fake();
    }

    private function roleId(string $name): int
    {
        return (int) Role::where('name', $name)->value('id');
    }

    private function payload(array $override = []): array
    {
        return $override + [
            'name' => 'New Pharmacist',
            'email' => 'new.pharmacist@x.test',
            'phone' => '01012345678',
            'role_ids' => [$this->roleId('pharmacist')],
        ];
    }

    public function test_create_invites_staff_without_a_password_and_sends_the_code(): void
    {
        $super = $this->superAdmin();

        $response = $this->as($super)->postJson(self::BASE, $this->payload(['email' => '  New.Pharmacist@X.test ']))->assertCreated();

        $response->assertJsonPath('data.status', 'invited')
            ->assertJsonPath('data.email', 'new.pharmacist@x.test')
            ->assertJsonPath('data.roles.0.display_name', Role::where('name', 'pharmacist')->first()->display_name);
        $this->assertArrayNotHasKey('password', $response->json('data'));

        $admin = Admin::where('email', 'new.pharmacist@x.test')->firstOrFail();
        $this->assertNull($admin->password);
        $this->assertNull($admin->password_set_at);
        $this->assertNotNull($admin->invited_at);
        Notification::assertSentTo($admin, AdminOtpNotification::class, fn (AdminOtpNotification $n) => $n->expiryMinutes === 2880);
    }

    public function test_email_locked_follows_password_set_at_not_status(): void
    {
        $super = $this->superAdmin();
        $neverAccepted = $this->staffWithRole('pharmacist', ['password_set_at' => null, 'is_active' => false]);
        $accepted = $this->staffWithRole('pharmacist', ['password_set_at' => now()]);

        $rows = collect($this->as($super)->getJson(self::BASE)->assertOk()->json('data'))->keyBy('id');

        $this->assertSame('inactive', $rows[$neverAccepted->id]['status']);
        $this->assertFalse($rows[$neverAccepted->id]['email_locked']);
        $this->assertTrue($rows[$accepted->id]['email_locked']);
        $this->as($super)->getJson(self::BASE.'/'.$neverAccepted->id)->assertJsonPath('data.email_locked', false);
    }

    public function test_create_validates_input(): void
    {
        $super = $this->superAdmin(['email' => 'taken@x.test']);

        $this->as($super)->postJson(self::BASE, [])->assertStatus(422)->assertJsonValidationErrors(['name', 'email', 'role_ids']);
        $this->as($super)->postJson(self::BASE, $this->payload(['email' => 'TAKEN@x.test']))->assertStatus(422)->assertJsonValidationErrors('email');
        $this->as($super)->postJson(self::BASE, $this->payload(['role_ids' => [999999]]))->assertStatus(422)->assertJsonValidationErrors('role_ids.0');
        $this->as($super)->postJson(self::BASE, $this->payload(['role_ids' => [$this->roleId('archived-role')]]))->assertStatus(422);
        $this->as($super)->postJson(self::BASE, $this->payload(['phone' => 'abc']))->assertStatus(422)->assertJsonValidationErrors('phone');
    }

    public function test_phone_is_stored_as_e164_whatever_the_spelling_and_found_by_any_spelling(): void
    {
        $super = $this->superAdmin();
        $id = $this->as($super)->postJson(self::BASE, $this->payload(['phone' => '00201012345678']))->assertCreated()->json('data.id');
        $this->assertSame('+201012345678', Admin::findOrFail($id)->phone);

        $this->as($super)->putJson(self::BASE."/{$id}", ['name' => 'New Pharmacist', 'phone' => '01112223334', 'role_ids' => [$this->roleId('pharmacist')]])->assertOk();
        $this->assertSame('+201112223334', Admin::findOrFail($id)->phone);

        foreach (['01112223334', '+201112223334', '0020 111 222 3334'] as $spelling) {
            $this->assertSame([$id], collect($this->as($super)->getJson(self::BASE.'?search='.urlencode($spelling))->assertOk()->json('data'))->pluck('id')->all(), $spelling);
        }
    }

    public function test_list_filters(): void
    {
        $super = $this->superAdmin(['name' => 'Boss']);
        $ali = $this->staffWithRole('pharmacist', ['name' => 'Ali Hassan', 'email' => 'ali@x.test', 'phone' => '01111111111']);
        $this->staffWithRole('pharmacy-manager', ['name' => 'Mona', 'email' => 'mona@x.test', 'is_active' => false]);
        $gone = $this->staffWithRole('pharmacist', ['name' => 'Gone']);
        $gone->delete();

        $names = fn ($r) => collect($r->json('data'))->pluck('name')->sort()->values()->all();

        $this->assertSame(['Ali Hassan', 'Boss', 'Mona'], $names($this->as($super)->getJson(self::BASE)->assertOk()));
        $this->assertSame(['Ali Hassan'], $names($this->as($super)->getJson(self::BASE.'?search=ali@x')));
        $this->assertSame(['Ali Hassan'], $names($this->as($super)->getJson(self::BASE.'?search=01111111111')));
        $this->assertSame(['Ali Hassan'], $names($this->as($super)->getJson(self::BASE.'?role_id='.$this->roleId('pharmacist'))));
        $this->assertSame(['Mona'], $names($this->as($super)->getJson(self::BASE.'?is_active=0')));
        $this->assertSame(['Gone'], $names($this->as($super)->getJson(self::BASE.'?status=trashed')));
        $this->as($super)->getJson(self::BASE.'?per_page=101')->assertStatus(422);
        $this->assertSame($ali->id, $this->as($super)->getJson(self::BASE.'?search=Ali')->json('data.0.id'));
        $this->as($super)->getJson(self::BASE)->assertJsonPath('pagination.per_page', 15);
    }

    public function test_show_and_update(): void
    {
        $super = $this->superAdmin();
        $staff = $this->staffWithRole('pharmacist', ['name' => 'Old']);

        $this->as($super)->getJson(self::BASE."/{$staff->id}")->assertOk()->assertJsonPath('data.status', 'active');

        $this->as($super)->putJson(self::BASE."/{$staff->id}", [
            'name' => 'Renamed', 'phone' => '01299999999', 'role_ids' => [$this->roleId('pharmacy-manager')],
        ])->assertOk()->assertJsonPath('data.name', 'Renamed')->assertJsonPath('data.roles.0.id', $this->roleId('pharmacy-manager'));

        $this->assertTrue($staff->refresh()->hasPermission('settings.identity.update'));
        $this->as($super)->getJson(self::BASE.'/999999')->assertStatus(404);
    }

    public function test_delete_restore_and_force_delete_flow(): void
    {
        $super = $this->superAdmin();
        $staff = $this->staffWithRole('pharmacist');

        $this->as($super)->deleteJson(self::BASE."/{$staff->id}/force")->assertStatus(422);
        $this->as($super)->postJson(self::BASE."/{$staff->id}/restore")->assertStatus(404);

        $this->as($super)->deleteJson(self::BASE."/{$staff->id}")->assertOk();
        $this->assertSoftDeleted($staff);
        $this->as($super)->putJson(self::BASE."/{$staff->id}", ['name' => 'x'])->assertStatus(404);

        $this->as($super)->postJson(self::BASE."/{$staff->id}/restore")->assertOk()->assertJsonPath('data.deleted_at', null);
        $this->as($super)->deleteJson(self::BASE."/{$staff->id}")->assertOk();
        $this->as($super)->deleteJson(self::BASE."/{$staff->id}/force")->assertOk();
        $this->assertDatabaseMissing('admins', ['id' => $staff->id]);
    }

    public function test_resend_invitation_only_for_pending_accounts(): void
    {
        $super = $this->superAdmin();
        $invited = $this->staffWithRole('pharmacist', ['password' => null, 'password_set_at' => null, 'invited_at' => now()]);
        $active = $this->staffWithRole('pharmacist');

        $this->as($super)->postJson(self::BASE."/{$invited->id}/resend-invitation")->assertOk();
        Notification::assertSentTo($invited, AdminOtpNotification::class);
        $this->as($super)->postJson(self::BASE."/{$active->id}/resend-invitation")->assertStatus(422);
        // cooldown applies to invitations too
        $this->as($super)->postJson(self::BASE."/{$invited->id}/resend-invitation")->assertStatus(429);
    }

    public function test_cannot_deactivate_or_delete_super_admin(): void
    {
        $super = $this->superAdmin();
        $other = $this->superAdmin();

        $this->as($super)->putJson(self::BASE."/{$other->id}", ['is_active' => false])->assertStatus(422);
        $this->as($super)->deleteJson(self::BASE."/{$other->id}")->assertStatus(422);
        $this->assertTrue($other->refresh()->is_active);
        $this->assertNull($other->deleted_at);
    }

    public function test_cannot_deactivate_or_delete_self(): void
    {
        $manager = $this->staffWithRole('pharmacy-manager');

        $this->as($manager)->putJson(self::BASE."/{$manager->id}", ['is_active' => false])->assertStatus(422);
        $this->as($manager)->deleteJson(self::BASE."/{$manager->id}")->assertStatus(422);
        $this->assertTrue($manager->refresh()->is_active);
    }

    public function test_email_locked_after_acceptance(): void
    {
        $super = $this->superAdmin();
        $active = $this->staffWithRole('pharmacist', ['email' => 'locked@x.test']);

        $this->as($super)->putJson(self::BASE."/{$active->id}", ['email' => 'changed@x.test'])
            ->assertStatus(422)->assertJsonValidationErrors('email');
        $this->as($super)->putJson(self::BASE."/{$active->id}", ['email' => 'LOCKED@x.test', 'name' => 'Same mail'])->assertOk();
        $this->assertSame('locked@x.test', $active->refresh()->email);
    }

    public function test_invited_email_can_change_and_gets_a_new_invitation(): void
    {
        $super = $this->superAdmin();
        $invited = $this->staffWithRole('pharmacist', ['email' => 'typo@x.test', 'password' => null, 'password_set_at' => null, 'invited_at' => now()]);

        $this->as($super)->putJson(self::BASE."/{$invited->id}", ['email' => 'fixed@x.test'])->assertOk();

        $this->assertSame('fixed@x.test', $invited->refresh()->email);
        Notification::assertSentTo($invited, AdminOtpNotification::class);
    }

    public function test_deactivating_staff_revokes_their_sessions(): void
    {
        $super = $this->superAdmin();
        $staff = $this->staffWithRole('pharmacist');
        $login = $this->postJson('/api/v1/admin/auth/login', ['email' => $staff->email, 'password' => 'password-123'])->assertOk();
        $access = $login->json('data.access_token');
        $this->assertNotNull(PersonalAccessToken::findToken($access));

        $this->as($super)->putJson(self::BASE."/{$staff->id}", ['is_active' => false])->assertOk()->assertJsonPath('data.status', 'inactive');

        $this->assertNull(PersonalAccessToken::findToken($access));
        $this->assertSame(0, $staff->tokens()->count());
        $this->app['auth']->forgetGuards();
        $this->withToken($access)->getJson('/api/v1/admin/auth/me')->assertStatus(401);
        $this->assertDatabaseMissing('admin_refresh_tokens', ['admin_id' => $staff->id, 'revoked_at' => null]);
    }

    public function test_deleting_staff_revokes_their_sessions(): void
    {
        $super = $this->superAdmin();
        $staff = $this->staffWithRole('pharmacist');
        $access = $this->postJson('/api/v1/admin/auth/login', ['email' => $staff->email, 'password' => 'password-123'])->json('data.access_token');

        $this->as($super)->deleteJson(self::BASE."/{$staff->id}")->assertOk();

        $this->assertNull(PersonalAccessToken::findToken($access));
        $this->assertDatabaseMissing('admin_refresh_tokens', ['admin_id' => $staff->id, 'revoked_at' => null]);
    }

    public function test_non_super_admin_cannot_assign_super_admin_role_or_edit_a_super_admin(): void
    {
        $manager = $this->staffWithRole('pharmacy-manager');
        $super = $this->superAdmin();
        $staff = $this->staffWithRole('pharmacist');

        $this->as($manager)->postJson(self::BASE, $this->payload(['role_ids' => [$this->roleId('super-admin')]]))->assertStatus(403);
        $this->as($manager)->putJson(self::BASE."/{$staff->id}", ['role_ids' => [$this->roleId('super-admin')]])->assertStatus(403);
        $this->as($manager)->putJson(self::BASE."/{$super->id}", ['name' => 'Hacked'])->assertStatus(403);
        $this->assertNotSame('Hacked', $super->refresh()->name);
        $this->assertFalse($staff->refresh()->isSuperAdmin());
    }

    public function test_cannot_hand_out_a_role_with_permissions_the_actor_lacks(): void
    {
        $manager = $this->staffWithRole('pharmacy-manager');
        // pharmacy-manager lacks staff.roles.* and *.force_delete. Build a role that has them.
        $wide = Role::create(['name' => 'wide', 'display_name' => ['ar' => 'واسع', 'en' => 'Wide'], 'is_system' => false, 'is_super_admin' => false]);
        $wide->permissions()->sync(Permission::where('name', 'staff.roles.create')->pluck('id')->all());

        $this->as($manager)->postJson(self::BASE, $this->payload(['role_ids' => [$wide->id]]))->assertStatus(403);
    }

    public function test_last_super_admin_cannot_be_demoted(): void
    {
        $super = $this->superAdmin();
        $this->assertSame(1, Admin::query()->count());
        $second = $this->superAdmin();

        // Demoting one while another remains is allowed...
        $this->as($super)->putJson(self::BASE."/{$second->id}", ['role_ids' => [$this->roleId('pharmacist')]])->assertOk();
        // ...but the sole remaining super admin cannot be demoted (by themselves or anyone).
        $this->as($super)->putJson(self::BASE."/{$super->id}", ['role_ids' => [$this->roleId('pharmacist')]])
            ->assertStatus(422)->assertJsonValidationErrors('role_ids');
    }

    private function elevatedRole(): Role
    {
        $role = Role::create(['name' => 'elevated', 'display_name' => ['ar' => 'مرتفع', 'en' => 'Elevated'], 'is_system' => false, 'is_super_admin' => false]);
        $role->permissions()->sync(Permission::whereIn('name', ['staff.roles.create', 'dashboard.overview.view'])->pluck('id')->all());

        return $role;
    }

    public function test_manager_cannot_redirect_a_higher_privileged_invitation_to_another_email(): void
    {
        $manager = $this->staffWithRole('pharmacy-manager');
        $victim = Admin::factory()->invited()->create(['email' => 'victim@x.test']);
        $victim->syncRoles([$this->elevatedRole()->id]);
        Notification::fake();

        $this->as($manager)->putJson(self::BASE."/{$victim->id}", ['email' => 'attacker@x.test'])->assertStatus(403);

        $this->assertSame('victim@x.test', $victim->refresh()->email);
        Notification::assertNothingSent();
    }

    public function test_manager_cannot_deactivate_delete_demote_or_resend_to_a_higher_privileged_admin(): void
    {
        $manager = $this->staffWithRole('pharmacy-manager');
        $target = Admin::factory()->create();
        $elevated = $this->elevatedRole();
        $target->syncRoles([$elevated->id]);
        $pending = Admin::factory()->invited()->create();
        $pending->syncRoles([$elevated->id]);

        $this->as($manager)->putJson(self::BASE."/{$target->id}", ['is_active' => false])->assertStatus(403);
        $this->as($manager)->putJson(self::BASE."/{$target->id}", ['role_ids' => [$this->roleId('pharmacist')]])->assertStatus(403);
        $this->as($manager)->putJson(self::BASE."/{$target->id}", ['name' => 'x'])->assertStatus(403);
        $this->as($manager)->deleteJson(self::BASE."/{$target->id}")->assertStatus(403);
        $this->as($manager)->postJson(self::BASE."/{$pending->id}/resend-invitation")->assertStatus(403);

        $target->refresh();
        $this->assertTrue($target->is_active);
        $this->assertNull($target->deleted_at);
        $this->assertSame(['elevated'], $target->roles->pluck('name')->all());
    }

    public function test_manager_cannot_restore_or_force_delete_a_higher_privileged_trashed_admin(): void
    {
        $super = $this->superAdmin();
        $manager = $this->staffWithRole('pharmacy-manager');
        $target = Admin::factory()->create();
        $target->syncRoles([$this->elevatedRole()->id]);
        $target->delete();

        $this->as($manager)->postJson(self::BASE."/{$target->id}/restore")->assertStatus(403);
        $this->as($manager)->deleteJson(self::BASE."/{$target->id}/force")->assertStatus(403);
        $this->assertSoftDeleted($target);
        $this->as($super)->postJson(self::BASE."/{$target->id}/restore")->assertOk();
    }

    public function test_manager_can_still_manage_equal_or_lower_privileged_staff(): void
    {
        $manager = $this->staffWithRole('pharmacy-manager');
        $peer = $this->staffWithRole('pharmacy-manager');
        $lower = $this->staffWithRole('pharmacist');

        $this->as($manager)->putJson(self::BASE."/{$peer->id}", ['name' => 'Peer renamed'])->assertOk();
        $this->as($manager)->putJson(self::BASE."/{$lower->id}", ['is_active' => false])->assertOk();
        $this->as($manager)->deleteJson(self::BASE."/{$lower->id}")->assertOk();
        $this->as($manager)->postJson(self::BASE."/{$lower->id}/restore")->assertOk();
    }

    public function test_demotion_guard_counts_only_accepted_active_super_admins(): void
    {
        $super = $this->superAdmin();
        $second = $this->superAdmin();
        // A pending (never accepted) super admin cannot take over if the others are demoted.
        $pending = Admin::factory()->invited()->create();
        $pending->syncRoles([$this->roleId('super-admin')]);

        $this->as($super)->putJson(self::BASE."/{$second->id}", ['role_ids' => [$this->roleId('pharmacist')]])->assertOk();
        $this->as($super)->putJson(self::BASE."/{$super->id}", ['role_ids' => [$this->roleId('pharmacist')]])->assertStatus(422);
    }

    public function test_otp_throttle_429_on_create_leaves_no_account_behind(): void
    {
        $super = $this->superAdmin();
        app(OtpMailService::class)->throttle('burst@x.test', OtpPurpose::StaffInvitation);

        $this->as($super)->postJson(self::BASE, $this->payload(['email' => 'burst@x.test']))->assertStatus(429);

        $this->assertDatabaseMissing('admins', ['email' => 'burst@x.test']);
        Notification::assertNothingSent();
    }

    public function test_non_super_actor_with_every_permission_still_cannot_manage_a_super_admin(): void
    {
        $everything = Role::create(['name' => 'everything', 'display_name' => ['ar' => 'كل', 'en' => 'All'], 'is_system' => false, 'is_super_admin' => false]);
        $everything->permissions()->sync(Permission::pluck('id')->all());
        $actor = $this->staffWithRole('everything');
        $super = $this->superAdmin();
        $trashedSuper = $this->superAdmin();
        $trashedSuper->delete();
        $pendingSuper = Admin::factory()->invited()->create();
        $pendingSuper->syncRoles([$this->roleId('super-admin')]);

        $this->as($actor)->postJson(self::BASE."/{$trashedSuper->id}/restore")->assertStatus(403);
        $this->as($actor)->deleteJson(self::BASE."/{$trashedSuper->id}/force")->assertStatus(403);
        $this->as($actor)->postJson(self::BASE."/{$pendingSuper->id}/resend-invitation")->assertStatus(403);
        $this->as($actor)->putJson(self::BASE."/{$super->id}", ['name' => 'x'])->assertStatus(403);
        $this->as($actor)->deleteJson(self::BASE."/{$super->id}")->assertStatus(403);
        $this->assertSoftDeleted($trashedSuper);
    }

    public function test_a_trashed_role_cannot_hide_the_targets_privileges(): void
    {
        $manager = $this->staffWithRole('pharmacy-manager');
        $elevated = $this->elevatedRole();
        $target = Admin::factory()->create();
        $target->syncRoles([$elevated->id, $this->roleId('pharmacist')]);
        $elevated->delete();

        $this->as($manager)->putJson(self::BASE."/{$target->id}", ['name' => 'x'])->assertStatus(403);
        $this->as($manager)->deleteJson(self::BASE."/{$target->id}")->assertStatus(403);
    }

    public function test_email_change_hitting_the_otp_throttle_is_a_429_and_changes_nothing(): void
    {
        $super = $this->superAdmin();
        $invited = Admin::factory()->invited()->create(['email' => 'old@x.test', 'name' => 'Before']);
        $invited->syncRoles([$this->roleId('pharmacist')]);
        app(OtpMailService::class)->throttle('new@x.test', OtpPurpose::StaffInvitation);

        $this->as($super)->putJson(self::BASE."/{$invited->id}", ['email' => 'new@x.test', 'name' => 'After'])->assertStatus(429);

        $invited->refresh();
        $this->assertSame('old@x.test', $invited->email);
        $this->assertSame('Before', $invited->name);
        Notification::assertNothingSent();
    }

    #[DataProvider('routes')]
    public function test_pharmacist_without_permission_gets_403_on_every_endpoint(string $method, string $uri, array $body): void
    {
        $pharmacist = $this->staffWithRole('pharmacist');

        $this->as($pharmacist)->json($method, $uri, $body)->assertStatus(403)->assertJsonPath('code', 'FORBIDDEN');
    }

    /** @return array<string, array{0: string, 1: string, 2: array<string, mixed>}> */
    public static function routes(): array
    {
        return [
            'list' => ['GET', self::BASE, []],
            'create' => ['POST', self::BASE, ['name' => 'x']],
            'show' => ['GET', self::BASE.'/1', []],
            'update' => ['PUT', self::BASE.'/1', ['name' => 'x']],
            'delete' => ['DELETE', self::BASE.'/1', []],
            'restore' => ['POST', self::BASE.'/1/restore', []],
            'force' => ['DELETE', self::BASE.'/1/force', []],
            'resend' => ['POST', self::BASE.'/1/resend-invitation', []],
            'roles list' => ['GET', '/api/v1/admin/roles', []],
            'roles create' => ['POST', '/api/v1/admin/roles', []],
            'roles show' => ['GET', '/api/v1/admin/roles/1', []],
            'roles update' => ['PUT', '/api/v1/admin/roles/1', []],
            'roles delete' => ['DELETE', '/api/v1/admin/roles/1', []],
            'roles restore' => ['POST', '/api/v1/admin/roles/1/restore', []],
            'roles force' => ['DELETE', '/api/v1/admin/roles/1/force', []],
            'permissions' => ['GET', '/api/v1/admin/permissions', []],
        ];
    }

    public function test_unauthenticated_requests_are_401(): void
    {
        $this->getJson(self::BASE)->assertStatus(401);
        $this->postJson(self::BASE, [])->assertStatus(401);
    }

    public function test_staff_index_query_count_is_flat(): void
    {
        $super = $this->superAdmin();
        Admin::factory()->count(4)->create()->each(fn (Admin $a) => $a->syncRoles([$this->roleId('pharmacist'), $this->roleId('pharmacy-manager')]));
        [, $small] = $this->countQueries(fn () => $this->as($super)->getJson(self::BASE)->assertOk());

        Admin::factory()->count(36)->create()->each(fn (Admin $a) => $a->syncRoles([$this->roleId('pharmacist'), $this->roleId('pharmacy-manager')]));
        [$response, $large] = $this->countQueries(fn () => $this->as($super)->getJson(self::BASE.'?per_page=100')->assertOk());

        $this->assertCount(41, $response->json('data'));
        $this->assertSame($small, $large);
    }
}
