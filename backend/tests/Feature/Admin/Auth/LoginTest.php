<?php

namespace Tests\Feature\Admin\Auth;

use App\Models\Admin;
use Illuminate\Support\Facades\Hash;
use Mockery;
use Tests\TestCase;

class LoginTest extends TestCase
{
    private const URL = '/api/v1/admin/auth/login';

    public function test_login_returns_access_token_and_sets_http_only_strict_refresh_cookie(): void
    {
        $admin = Admin::factory()->create(['email' => 'a@x.test', 'password' => 'secret-pass-1']);

        $response = $this->postJson(self::URL, ['email' => 'A@x.test', 'password' => 'secret-pass-1'])
            ->assertOk()
            ->assertJsonPath('data.token_type', 'Bearer')
            ->assertJsonPath('data.expires_in', 900)
            ->assertJsonPath('data.admin.id', $admin->id)
            ->assertJsonStructure(['data' => ['access_token', 'admin' => ['id', 'email', 'roles', 'permissions', 'is_super_admin']]]);

        $cookie = $response->getCookie('yp_admin_refresh', false);
        $this->assertNotNull($cookie);
        $this->assertTrue($cookie->isHttpOnly());
        $this->assertSame('strict', $cookie->getSameSite());
        $this->assertSame('/api/v1/admin/auth', $cookie->getPath());
        $this->assertSame(64, strlen($cookie->getValue()));
        $this->assertStringNotContainsString($cookie->getValue(), $response->getContent());
        $this->assertNotNull($admin->fresh()->last_login_at);
    }

    public function test_wrong_password_unknown_email_and_invited_admin_get_same_401_message(): void
    {
        Admin::factory()->create(['email' => 'a@x.test', 'password' => 'secret-pass-1']);
        Admin::factory()->invited()->create(['email' => 'inv@x.test']);

        $messages = collect([
            ['a@x.test', 'wrong'],
            ['nobody@x.test', 'whatever'],
            ['inv@x.test', 'whatever'],
        ])->map(fn ($c) => $this->postJson(self::URL, ['email' => $c[0], 'password' => $c[1]])
            ->assertStatus(401)->assertJsonPath('code', 'UNAUTHENTICATED')->json('message'));

        $this->assertCount(1, $messages->unique());
        $this->assertSame(__('auth.failed'), $messages->first());
    }

    public function test_inactive_admin_gets_403(): void
    {
        Admin::factory()->inactive()->create(['email' => 'off@x.test', 'password' => 'secret-pass-1']);

        $this->postJson(self::URL, ['email' => 'off@x.test', 'password' => 'secret-pass-1'])
            ->assertStatus(403)->assertJsonPath('code', 'ACCOUNT_DISABLED');
    }

    public function test_login_is_throttled_per_email_and_ip(): void
    {
        for ($i = 0; $i < 5; $i++) {
            $this->postJson(self::URL, ['email' => 'a@x.test', 'password' => 'bad'])->assertStatus(401);
        }

        $this->postJson(self::URL, ['email' => 'A@x.test', 'password' => 'bad'])
            ->assertStatus(429)->assertJsonPath('code', 'TOO_MANY_REQUESTS')->assertHeader('Retry-After');

        // a different email from the same IP is not blocked by the per-email bucket
        $this->postJson(self::URL, ['email' => 'other@x.test', 'password' => 'bad'])->assertStatus(401);
    }

    public function test_every_failing_login_path_costs_exactly_one_hash_check_and_never_hashes(): void
    {
        Admin::factory()->create(['email' => 'a@x.test', 'password' => 'secret-pass-1']);
        Admin::factory()->invited()->create(['email' => 'inv@x.test']);

        foreach ([['a@x.test', 'wrong'], ['nobody@x.test', 'x'], ['inv@x.test', 'x']] as [$email, $password]) {
            Hash::shouldReceive('check')->once()->andReturn(false);
            Hash::shouldReceive('make')->never();

            $this->postJson(self::URL, ['email' => $email, 'password' => $password])->assertStatus(401);

            Mockery::close();
        }
    }

    public function test_dummy_hash_is_a_valid_cost_12_bcrypt_hash(): void
    {
        $info = password_get_info((string) config('admin_auth.dummy_hash'));

        $this->assertSame('bcrypt', $info['algoName']);
        $this->assertSame(12, $info['options']['cost']);
    }

    public function test_login_is_throttled_per_email_across_ips(): void
    {
        for ($i = 1; $i <= 20; $i++) {
            $this->withServerVariables(['REMOTE_ADDR' => "10.0.0.$i"])
                ->postJson(self::URL, ['email' => 'target@x.test', 'password' => 'bad'])->assertStatus(401);
        }

        $this->withServerVariables(['REMOTE_ADDR' => '10.0.1.1'])
            ->postJson(self::URL, ['email' => 'Target@x.test', 'password' => 'bad'])
            ->assertStatus(429)->assertJsonPath('code', 'TOO_MANY_REQUESTS');
    }

    public function test_login_validates_input(): void
    {
        $this->postJson(self::URL, [])->assertStatus(422)->assertJsonPath('code', 'VALIDATION_ERROR');
    }

    public function test_non_string_email_is_a_422_not_a_500(): void
    {
        $this->postJson(self::URL, ['email' => ['x'], 'password' => 'secret-pass-1'])->assertStatus(422)->assertJsonValidationErrors('email');
        $this->postJson(self::URL.'?email[]=x', ['password' => 'secret-pass-1'])->assertStatus(422);
    }
}
