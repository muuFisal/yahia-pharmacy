<?php

namespace Tests\Feature\Rbac;

use App\Models\Admin;
use App\Models\Permission;
use App\Models\Role;
use App\Services\System\PermissionSyncService;
use Illuminate\Support\Facades\Route;
use Laravel\Sanctum\PersonalAccessToken;
use Laravel\Sanctum\Sanctum;
use Tests\Fixtures\OtherTokenable;
use Tests\TestCase;

class CheckPermissionMiddlewareTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        app(PermissionSyncService::class)->sync(config('permissions'));

        Route::middleware(['api', 'auth:admin', 'admin.active', 'permission:staff.staff.list'])
            ->get('/api/_test/single', fn () => response()->json(['ok' => true]));
        Route::middleware(['api', 'auth:admin', 'admin.active', 'permission:staff.staff.create|staff.roles.list'])
            ->get('/api/_test/any', fn () => response()->json(['ok' => true]));
        Route::middleware(['api', 'auth:admin', 'admin.active'])
            ->get('/api/_test/open', fn () => response()->json(['ok' => true]));
    }

    /** Mirrors a real login token: Sanctum guard, ability `admin`. */
    private function actingAsAdmin(Admin $admin): static
    {
        Sanctum::actingAs($admin, ['admin'], 'admin');

        return $this;
    }

    private function adminWith(array $permissions): Admin
    {
        $admin = Admin::factory()->create();
        $role = Role::create(['name' => 'r-'.uniqid(), 'display_name' => ['ar' => 'ر', 'en' => 'R']]);
        $role->permissions()->sync(Permission::whereIn('name', $permissions)->pluck('id'));
        $admin->syncRoles([$role->id]);

        return $admin->fresh();
    }

    public function test_guest_gets_401_envelope(): void
    {
        $this->getJson('/api/_test/single')
            ->assertStatus(401)
            ->assertJson(['status' => false, 'code' => 'UNAUTHENTICATED']);
    }

    public function test_admin_without_permission_gets_403_without_listing_the_required_permissions(): void
    {
        $admin = $this->adminWith(['settings.seo.view']);

        $this->actingAsAdmin($admin)->getJson('/api/_test/single')
            ->assertStatus(403)
            ->assertJson([
                'status' => false,
                'code' => 'FORBIDDEN',
                'message' => __('auth.forbidden'),
            ])
            ->assertJsonPath('data', [])
            ->assertJsonMissingPath('data.required_permissions');
    }

    public function test_admin_with_permission_passes(): void
    {
        $admin = $this->adminWith(['staff.staff.list']);

        $this->actingAsAdmin($admin)->getJson('/api/_test/single')->assertOk();
    }

    public function test_any_of_pipe_syntax(): void
    {
        $this->actingAsAdmin($this->adminWith(['staff.roles.list']))->getJson('/api/_test/any')->assertOk();
        $this->actingAsAdmin($this->adminWith(['staff.staff.create']))->getJson('/api/_test/any')->assertOk();
        $this->actingAsAdmin($this->adminWith(['settings.seo.view']))->getJson('/api/_test/any')
            ->assertStatus(403)
            ->assertJsonPath('data', []);
    }

    public function test_comma_separated_arguments_are_any_of_too(): void
    {
        Route::middleware(['api', 'auth:admin', 'admin.active', 'permission:staff.staff.create,staff.roles.list'])
            ->get('/api/_test/comma', fn () => response()->json(['ok' => true]));

        $this->actingAsAdmin($this->adminWith(['staff.roles.list']))->getJson('/api/_test/comma')->assertOk();
        $this->actingAsAdmin($this->adminWith(['settings.seo.view']))->getJson('/api/_test/comma')
            ->assertStatus(403)
            ->assertJsonPath('data', []);
    }

    public function test_a_permission_middleware_without_arguments_fails_closed(): void
    {
        Route::middleware(['api', 'auth:admin', 'admin.active', 'permission'])
            ->get('/api/_test/none', fn () => response()->json(['ok' => true]));

        $this->actingAsAdmin($this->adminWith(['staff.staff.list']))->getJson('/api/_test/none')
            ->assertStatus(403)
            ->assertJsonPath('data', []);
    }

    public function test_super_admin_bypasses(): void
    {
        $admin = Admin::factory()->create();
        $admin->syncRoles([Role::where('name', 'super-admin')->value('id')]);

        $this->actingAsAdmin($admin->fresh())->getJson('/api/_test/single')->assertOk();
        $this->actingAsAdmin($admin->fresh())->getJson('/api/_test/any')->assertOk();
    }

    public function test_inactive_admin_is_rejected_and_tokens_revoked(): void
    {
        $admin = $this->adminWith(['staff.staff.list']);
        $token = $admin->createToken('t')->plainTextToken;
        $admin->createToken('t2');
        $admin->update(['is_active' => false]);

        $this->withToken($token)->getJson('/api/_test/single')
            ->assertStatus(403)
            ->assertJson(['code' => 'ACCOUNT_DISABLED', 'message' => __('auth.account_disabled')]);

        $this->assertSame(0, PersonalAccessToken::where('tokenable_id', $admin->id)->count());
    }

    public function test_soft_deleted_admin_is_rejected_and_tokens_revoked(): void
    {
        $admin = $this->adminWith(['staff.staff.list']);
        $token = $admin->createToken('t')->plainTextToken;
        $admin->delete();

        // A trashed admin no longer resolves at all: the guard answers 401 and the token is useless.
        $this->withToken($token)->getJson('/api/_test/single')->assertStatus(401);
        $this->assertSame(0, PersonalAccessToken::where('tokenable_id', $admin->id)->count());
    }

    public function test_active_admin_passes_active_check(): void
    {
        $admin = Admin::factory()->create();

        $this->withToken($admin->createToken('t')->plainTextToken)->getJson('/api/_test/open')->assertOk();
    }

    public function test_customer_like_token_of_other_model_is_rejected_by_admin_guard(): void
    {
        $other = OtherTokenable::create(['name' => 'customer']);
        $token = $other->createToken('t')->plainTextToken;

        $this->withToken($token)->getJson('/api/_test/open')
            ->assertStatus(401)
            ->assertJson(['code' => 'UNAUTHENTICATED']);
    }

    public function test_permission_names_are_memoized_per_instance(): void
    {
        $admin = $this->adminWith(['staff.staff.list']);

        $queries = 0;
        \DB::listen(function () use (&$queries) {
            $queries++;
        });
        $admin->hasPermission('staff.staff.list');
        $first = $queries;
        $admin->hasPermission('staff.staff.create');
        $admin->hasAnyPermission(['x.y.z']);

        $this->assertSame($first, $queries);
    }
}
