<?php

namespace Tests\Feature\Admin\Staff;

use App\Enums\OtpPurpose;
use App\Models\Admin;
use App\Models\Role;
use App\Notifications\AdminOtpNotification;
use App\Services\Auth\OtpMailService;
use Fisal\Otp\Otp;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Notification;
use RuntimeException;
use Tests\Concerns\ActsAsStaff;
use Tests\TestCase;

class InvitationTest extends TestCase
{
    use ActsAsStaff;

    private const ACCEPT = '/api/v1/admin/auth/accept-invitation';

    protected function setUp(): void
    {
        parent::setUp();
        $this->seedRoles();
        Notification::fake();
    }

    /** @return array{0: Admin, 1: string} */
    private function invited(array $attributes = []): array
    {
        $super = $this->superAdmin();
        $email = $attributes['email'] ?? 'invitee@x.test';
        $this->as($super)->postJson('/api/v1/admin/staff', [
            'name' => 'Invitee', 'email' => $email, 'role_ids' => [Role::where('name', 'pharmacist')->value('id')],
        ] + ($attributes['payload'] ?? []))->assertCreated();

        $admin = Admin::where('email', $email)->firstOrFail();
        $code = null;
        Notification::assertSentTo($admin, AdminOtpNotification::class, function (AdminOtpNotification $n) use (&$code): bool {
            $code = $n->code;

            return true;
        });

        return [$admin, (string) $code];
    }

    private function body(string $email, string $code, string $password = 'Welcome12345'): array
    {
        return ['email' => $email, 'code' => $code, 'password' => $password, 'password_confirmation' => $password];
    }

    public function test_invited_staff_sets_password_and_is_logged_in(): void
    {
        [$admin, $code] = $this->invited();

        $response = $this->postJson(self::ACCEPT, $this->body('Invitee@X.test', $code))->assertOk();

        $this->assertNotEmpty($response->json('data.access_token'));
        $this->assertNotNull($response->getCookie('yp_admin_refresh', false));
        $this->assertSame($admin->id, $response->json('data.admin.id'));
        $this->assertNotNull($admin->refresh()->password_set_at);
        $this->assertNotNull($admin->last_login_at);
        $this->app['auth']->forgetGuards();
        $this->postJson('/api/v1/admin/auth/login', ['email' => 'invitee@x.test', 'password' => 'Welcome12345'])->assertOk();
    }

    public function test_invitation_code_cannot_be_used_twice(): void
    {
        [, $code] = $this->invited();

        $this->postJson(self::ACCEPT, $this->body('invitee@x.test', $code))->assertOk();
        $this->postJson(self::ACCEPT, $this->body('invitee@x.test', $code, 'Another12345'))->assertStatus(422)
            ->assertJsonPath('message', __('auth.invalid_otp'));
        $this->postJson('/api/v1/admin/auth/login', ['email' => 'invitee@x.test', 'password' => 'Another12345'])->assertStatus(401);
    }

    public function test_wrong_code_and_weak_password_are_rejected(): void
    {
        [$admin, $code] = $this->invited();
        $wrong = $code === '000000' ? '111111' : '000000';

        $this->postJson(self::ACCEPT, $this->body('invitee@x.test', $wrong))->assertStatus(422)->assertJsonPath('message', __('auth.invalid_otp'));
        $this->postJson(self::ACCEPT, $this->body('invitee@x.test', $code, 'weak'))->assertStatus(422)->assertJsonValidationErrors('password');
        $this->assertNull($admin->refresh()->password_set_at);
        // the right code still works after a validation failure (it was never consumed)
        $this->postJson(self::ACCEPT, $this->body('invitee@x.test', $code))->assertOk();
    }

    public function test_code_locks_after_max_attempts(): void
    {
        [, $code] = $this->invited();
        $wrong = $code === '000000' ? '111111' : '000000';

        for ($i = 0; $i < 5; $i++) {
            $this->postJson(self::ACCEPT, $this->body('invitee@x.test', $wrong))->assertStatus(422);
        }

        $this->postJson(self::ACCEPT, $this->body('invitee@x.test', $code))->assertStatus(422);
    }

    public function test_accept_invitation_rejected_for_account_that_already_has_password(): void
    {
        $admin = Admin::factory()->create(['email' => 'active@x.test', 'password' => 'KeepMe12345']);
        app(OtpMailService::class)->send($admin, OtpPurpose::StaffInvitation);
        $code = null;
        Notification::assertSentTo($admin, AdminOtpNotification::class, function (AdminOtpNotification $n) use (&$code): bool {
            $code = $n->code;

            return true;
        });

        $this->postJson(self::ACCEPT, $this->body('active@x.test', (string) $code, 'Takeover12345'))->assertStatus(422);
        $this->postJson('/api/v1/admin/auth/login', ['email' => 'active@x.test', 'password' => 'Takeover12345'])->assertStatus(401);
        $this->postJson('/api/v1/admin/auth/login', ['email' => 'active@x.test', 'password' => 'KeepMe12345'])->assertOk();
    }

    public function test_inactive_invited_staff_cannot_accept(): void
    {
        [$admin, $code] = $this->invited();
        $admin->update(['is_active' => false]);

        $this->postJson(self::ACCEPT, $this->body('invitee@x.test', $code))->assertStatus(422);
        $this->assertNull($admin->refresh()->password_set_at);
    }

    public function test_trashed_and_unknown_accounts_look_like_a_wrong_code(): void
    {
        [$admin, $code] = $this->invited();
        $admin->delete();

        $this->postJson(self::ACCEPT, $this->body('invitee@x.test', $code))->assertStatus(422)->assertJsonPath('message', __('auth.invalid_otp'));
        $this->postJson(self::ACCEPT, $this->body('ghost@x.test', '123456'))->assertStatus(422)->assertJsonPath('message', __('auth.invalid_otp'));
    }

    public function test_resent_invitation_invalidates_the_previous_code(): void
    {
        [$admin, $first] = $this->invited();
        $this->travel(61)->seconds();
        $this->as(Admin::query()->whereHas('roles', fn ($q) => $q->where('is_super_admin', true))->first())
            ->postJson("/api/v1/admin/staff/{$admin->id}/resend-invitation")->assertOk();

        $codes = [];
        Notification::assertSentTo($admin, AdminOtpNotification::class, function (AdminOtpNotification $n) use (&$codes): bool {
            $codes[] = $n->code;

            return true;
        });
        $latest = end($codes);

        if ($latest !== $first) {
            $this->postJson(self::ACCEPT, $this->body('invitee@x.test', $first))->assertStatus(422);
        }
        $this->postJson(self::ACCEPT, $this->body('invitee@x.test', $latest))->assertOk();
    }

    public function test_send_throws_and_logs_when_the_code_cannot_be_generated(): void
    {
        $admin = Admin::factory()->invited()->create();
        $this->mock(Otp::class, fn ($mock) => $mock->shouldReceive('generate')->once()->andReturn((object) ['status' => false, 'message' => 'boom']));
        Log::shouldReceive('error')->once();

        try {
            app(OtpMailService::class)->send($admin, OtpPurpose::StaffInvitation, true);
            $this->fail('Expected a RuntimeException.');
        } catch (RuntimeException) {
            Notification::assertNothingSent();
        }
    }
}
