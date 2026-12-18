<?php

namespace Tests\Feature\Admin\Auth;

use App\Models\Admin;
use App\Models\AdminRefreshToken;
use App\Models\Permission;
use App\Models\Role;
use App\Services\System\PermissionSyncService;
use Illuminate\Support\Facades\DB;
use Laravel\Sanctum\PersonalAccessToken;
use Tests\TestCase;

class MeLogoutTest extends TestCase
{
    private function loginAs(Admin $admin): array
    {
        $response = $this->postJson('/api/v1/admin/auth/login', ['email' => $admin->email, 'password' => 'password-123'])->assertOk();

        return [$response->json('data.access_token'), $response->getCookie('yp_admin_refresh', false)->getValue()];
    }

    private function adminWithRoles(int $roles): Admin
    {
        app(PermissionSyncService::class)->sync(config('permissions'));
        $admin = Admin::factory()->create();
        $ids = [];
        for ($i = 0; $i < $roles; $i++) {
            $role = Role::create(['name' => 'r'.$i.uniqid(), 'display_name' => ['ar' => 'ر', 'en' => 'R']]);
            $role->permissions()->sync(Permission::query()->skip($i * 3)->take(3)->pluck('id'));
            $ids[] = $role->id;
        }
        $admin->syncRoles($ids);

        return $admin->fresh();
    }

    private function queryCount(string $token): int
    {
        app('auth')->forgetGuards(); // the guard memoizes the user across requests inside one test
        $count = 0;
        DB::listen(function () use (&$count): void {
            $count++;
        });
        $this->withToken($token)->getJson('/api/v1/admin/auth/me')->assertOk();

        return $count;
    }

    public function test_me_returns_profile_with_permissions(): void
    {
        $admin = $this->adminWithRoles(2);
        [$access] = $this->loginAs($admin);

        $this->withToken($access)->getJson('/api/v1/admin/auth/me')
            ->assertOk()
            ->assertJsonPath('data.id', $admin->id)
            ->assertJsonPath('data.is_super_admin', false)
            ->assertJsonCount(2, 'data.roles')
            ->assertJsonCount(6, 'data.permissions')
            ->assertJsonStructure(['data' => ['name', 'email', 'phone', 'avatar_url', 'locale', 'last_login_at', 'roles' => [['id', 'name', 'display_name']]]]);
    }

    public function test_me_query_count_does_not_grow_with_roles_and_permissions(): void
    {
        [$tokenOne] = $this->loginAs($this->adminWithRoles(1));
        $one = $this->queryCount($tokenOne);

        Admin::query()->delete();
        [$tokenFive] = $this->loginAs($this->adminWithRoles(5));
        $five = $this->queryCount($tokenFive);

        $this->assertSame($one, $five);
        $this->assertLessThanOrEqual(5, $five, 'me query budget ceiling');
    }

    public function test_super_admin_gets_full_permission_list(): void
    {
        app(PermissionSyncService::class)->sync(config('permissions'));
        $admin = Admin::factory()->create();
        $admin->syncRoles([Role::create(['name' => 'sa', 'display_name' => ['ar' => 'س', 'en' => 'S'], 'is_super_admin' => true])->id]);
        [$access] = $this->loginAs($admin->fresh());

        $this->withToken($access)->getJson('/api/v1/admin/auth/me')
            ->assertOk()->assertJsonPath('data.is_super_admin', true)
            ->assertJsonCount(Permission::count(), 'data.permissions');
    }

    public function test_logout_revokes_access_and_refresh_family(): void
    {
        $admin = Admin::factory()->create();
        [$access, $refresh] = $this->loginAs($admin);

        $response = $this->withToken($access)->withCredentials()->withUnencryptedCookie('yp_admin_refresh', $refresh)
            ->postJson('/api/v1/admin/auth/logout')->assertOk();

        $this->assertTrue($response->getCookie('yp_admin_refresh', false)->isCleared());
        $this->assertNull(PersonalAccessToken::findToken($access));
        $this->assertSame(0, AdminRefreshToken::whereNull('revoked_at')->count());
        $this->withCredentials()->withUnencryptedCookie('yp_admin_refresh', $refresh)->postJson('/api/v1/admin/auth/refresh')->assertStatus(401);
    }

    public function test_logout_kills_every_access_token_of_the_family_but_not_another_device(): void
    {
        $admin = Admin::factory()->create();
        [$deviceOne, $refreshOne] = $this->loginAs($admin);
        [$deviceTwo, $refreshTwo] = $this->loginAs($admin);

        $family = AdminRefreshToken::where('token_hash', hash('sha256', $refreshOne))->value('family');
        $extra = $admin->createToken('admin-access:'.$family, ['admin'])->plainTextToken;

        $this->app['auth']->forgetGuards();
        $this->withToken($deviceOne)->postJson('/api/v1/admin/auth/logout')->assertOk();

        foreach ([$deviceOne, $extra] as $token) {
            $this->app['auth']->forgetGuards();
            $this->withToken($token)->getJson('/api/v1/admin/auth/me')->assertStatus(401);
        }

        $this->app['auth']->forgetGuards();
        $this->withToken($deviceTwo)->getJson('/api/v1/admin/auth/me')->assertOk();
        $this->withCredentials()->withUnencryptedCookie('yp_admin_refresh', $refreshTwo)->postJson('/api/v1/admin/auth/refresh')->assertOk();
    }

    public function test_logout_works_with_only_the_refresh_cookie_when_access_token_is_expired(): void
    {
        $admin = Admin::factory()->create();
        [$access, $refresh] = $this->loginAs($admin);
        PersonalAccessToken::findToken($access)->forceFill(['expires_at' => now()->subMinute()])->save();

        $this->app['auth']->forgetGuards();
        $response = $this->withToken($access)->withCredentials()->withUnencryptedCookie('yp_admin_refresh', $refresh)
            ->postJson('/api/v1/admin/auth/logout')->assertOk();

        $this->assertTrue($response->getCookie('yp_admin_refresh', false)->isCleared());
        $this->assertSame(0, AdminRefreshToken::whereNull('revoked_at')->count());
        $this->assertSame(0, $admin->tokens()->count());
    }

    public function test_logout_with_cookie_alone_and_no_bearer(): void
    {
        $admin = Admin::factory()->create();
        [, $refresh] = $this->loginAs($admin);

        $this->withCredentials()->withUnencryptedCookie('yp_admin_refresh', $refresh)
            ->postJson('/api/v1/admin/auth/logout')->assertOk();

        $this->assertSame(0, AdminRefreshToken::whereNull('revoked_at')->count());
        $this->assertSame(0, $admin->tokens()->count());
    }

    public function test_logout_with_no_valid_credentials_is_401(): void
    {
        $this->postJson('/api/v1/admin/auth/logout')->assertStatus(401);
        $this->withCredentials()->withUnencryptedCookie('yp_admin_refresh', str_repeat('a', 64))
            ->postJson('/api/v1/admin/auth/logout')->assertStatus(401);
    }

    public function test_refresh_style_or_foreign_tokens_cannot_call_me(): void
    {
        $admin = Admin::factory()->create();
        $noAbility = $admin->createToken('x', ['something-else'])->plainTextToken;
        $this->withToken($noAbility)->getJson('/api/v1/admin/auth/me')->assertStatus(401);

        $this->withToken('not-a-token')->getJson('/api/v1/admin/auth/me')->assertStatus(401);
        $this->getJson('/api/v1/admin/auth/me')->assertStatus(401);
    }

    public function test_expired_access_token_is_rejected(): void
    {
        $admin = Admin::factory()->create();
        $token = $admin->createToken('x', ['admin'], now()->subMinute())->plainTextToken;

        $this->withToken($token)->getJson('/api/v1/admin/auth/me')->assertStatus(401);
    }
}
