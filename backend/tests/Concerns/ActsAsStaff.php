<?php

namespace Tests\Concerns;

use App\Models\Admin;
use App\Models\Role;
use App\Services\Auth\SessionRevoker;
use Database\Seeders\RoleSeeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Testing\TestResponse;

trait ActsAsStaff
{
    protected function seedRoles(): void
    {
        $this->seed(RoleSeeder::class);
    }

    protected function staffWithRole(string $role, array $attributes = []): Admin
    {
        $admin = Admin::factory()->create($attributes);
        $admin->syncRoles([Role::where('name', $role)->value('id')]);

        return $admin;
    }

    protected function superAdmin(array $attributes = []): Admin
    {
        return $this->staffWithRole('super-admin', $attributes);
    }

    /** Fresh bearer for the admin (real token, so revocation is observable) and a clean guard for the next request. */
    protected function as(Admin $admin): static
    {
        $this->app['auth']->forgetGuards();
        $token = $admin->createToken(SessionRevoker::accessTokenName((string) Str::uuid()), ['admin'])->plainTextToken;

        return $this->withToken($token);
    }

    /** @return array{0: TestResponse, 1: int} */
    protected function countQueries(callable $request): array
    {
        DB::flushQueryLog();
        DB::enableQueryLog();
        $response = $request();
        $count = count(DB::getQueryLog());
        DB::disableQueryLog();

        return [$response, $count];
    }
}
