<?php

namespace Tests\Feature\Seeding;

use App\Models\Admin;
use Database\Seeders\AdminSeeder;
use Database\Seeders\RoleSeeder;
use Illuminate\Support\Facades\Hash;
use RuntimeException;
use Tests\TestCase;

class AdminSeederTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
        config(['seeding.admin.email' => 'root@yahia.test', 'seeding.admin.password' => 'Real-Secret-1', 'seeding.admin.name' => 'Root']);
    }

    private function setEnv(string $env): void
    {
        $this->app['env'] = $env;
    }

    public function test_production_refuses_the_placeholder_password(): void
    {
        $this->setEnv('production');
        config(['seeding.admin.password' => 'change-me-now']);

        $this->expectException(RuntimeException::class);
        (new AdminSeeder)->run();
    }

    public function test_production_refuses_the_example_placeholder_password(): void
    {
        $this->setEnv('production');
        config(['seeding.admin.password' => 'ChangeMe-Now1']);

        $this->expectException(RuntimeException::class);
        $this->expectExceptionMessage('placeholder');
        (new AdminSeeder)->run();
    }

    public function test_weak_password_is_rejected_in_every_environment(): void
    {
        config(['seeding.admin.password' => 'change-me-now']);

        $this->expectException(RuntimeException::class);
        $this->expectExceptionMessage('password policy');
        (new AdminSeeder)->run();
    }

    public function test_non_string_password_is_rejected(): void
    {
        config(['seeding.admin.password' => ['x']]);

        $this->expectException(RuntimeException::class);
        (new AdminSeeder)->run();
    }

    public function test_staging_creates_only_the_super_admin(): void
    {
        $this->setEnv('staging');
        (new AdminSeeder)->run();

        $this->assertSame(1, Admin::withTrashed()->count());
    }

    public function test_production_creates_only_the_super_admin(): void
    {
        $this->setEnv('production');
        (new AdminSeeder)->run();

        $this->assertSame(['root@yahia.test'], Admin::withTrashed()->pluck('email')->all());
    }

    public function test_non_production_creates_demo_and_edge_case_admins(): void
    {
        (new AdminSeeder)->run();

        $this->assertSame(5, Admin::withTrashed()->count());
    }

    public function test_rerun_does_not_reset_an_existing_super_admin_password(): void
    {
        (new AdminSeeder)->run();
        Admin::where('email', 'root@yahia.test')->first()->update(['password' => 'Changed-By-Owner9']);

        (new AdminSeeder)->run();

        $this->assertTrue(Hash::check('Changed-By-Owner9', Admin::where('email', 'root@yahia.test')->first()->password));
    }
}
