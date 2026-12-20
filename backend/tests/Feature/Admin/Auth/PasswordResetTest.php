<?php

namespace Tests\Feature\Admin\Auth;

use App\Enums\OtpPurpose;
use App\Models\Admin;
use App\Notifications\AdminOtpNotification;
use App\Services\Auth\OtpMailService;
use Illuminate\Contracts\Queue\ShouldBeEncrypted;
use Illuminate\Http\Exceptions\ThrottleRequestsException;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\RateLimiter;
use Laravel\Sanctum\PersonalAccessToken;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class PasswordResetTest extends TestCase
{
    private const FORGOT = '/api/v1/admin/auth/forgot-password';

    private const RESEND = '/api/v1/admin/auth/resend-otp';

    private const VERIFY = '/api/v1/admin/auth/verify-otp';

    private const RESET = '/api/v1/admin/auth/reset-password';

    protected function setUp(): void
    {
        parent::setUp();
        Notification::fake();
    }

    /** @return array{0: Admin, 1: string} */
    private function adminWithCode(string $email = 'staff@x.test'): array
    {
        $admin = Admin::factory()->create(['email' => $email, 'password' => 'OldPass123']);
        $this->postJson(self::FORGOT, ['email' => $email])->assertOk();

        $code = null;
        Notification::assertSentTo($admin, AdminOtpNotification::class, function (AdminOtpNotification $n) use (&$code): bool {
            $code = $n->code;

            return true;
        });

        return [$admin, (string) $code];
    }

    private function resetToken(string $email, string $code): string
    {
        return (string) $this->postJson(self::VERIFY, ['email' => $email, 'code' => $code])->assertOk()->json('data.reset_token');
    }

    public function test_forgot_password_sends_otp_to_existing_active_admin(): void
    {
        [$admin, $code] = $this->adminWithCode();

        $this->assertMatchesRegularExpression('/^\d{6}$/', $code);
        Notification::assertSentToTimes($admin, AdminOtpNotification::class, 1);
        $mail = (new AdminOtpNotification($code, OtpPurpose::PasswordReset, 10, 'ar'))->toMail($admin);
        $html = (string) $mail->render();
        $this->assertStringContainsString('dir="rtl"', $html);
        $this->assertStringContainsString($code, $html);
    }

    public function test_english_mail_is_ltr_and_invitation_purpose_is_supported(): void
    {
        $admin = Admin::factory()->create(['locale' => 'en']);

        app(OtpMailService::class)->send($admin, OtpPurpose::StaffInvitation);

        Notification::assertSentTo($admin, AdminOtpNotification::class, function (AdminOtpNotification $n) use ($admin): bool {
            $mail = $n->toMail($admin);

            return $n->expiryMinutes === 2880
                && str_contains((string) $mail->render(), 'dir="ltr"')
                && str_contains($mail->subject, 'invited');
        });
    }

    public function test_forgot_password_response_is_identical_for_unknown_email(): void
    {
        Admin::factory()->create(['email' => 'real@x.test']);
        Admin::factory()->inactive()->create(['email' => 'off@x.test']);

        $known = $this->postJson(self::FORGOT, ['email' => 'real@x.test']);
        $unknown = $this->postJson(self::FORGOT, ['email' => 'nobody@x.test']);
        $inactive = $this->postJson(self::FORGOT, ['email' => 'off@x.test']);

        $this->assertSame($known->getStatusCode(), $unknown->getStatusCode());
        $this->assertSame($known->getContent(), $unknown->getContent());
        $this->assertSame($known->getContent(), $inactive->getContent());
        Notification::assertSentTimes(AdminOtpNotification::class, 1);

        // A soft-deleted admin looks exactly like an unknown e-mail too, body and headers alike.
        Admin::factory()->create(['email' => 'gone@x.test'])->delete();
        $trashed = $this->postJson(self::FORGOT, ['email' => 'gone@x.test']);
        $this->assertSame($known->getStatusCode(), $trashed->getStatusCode());
        $this->assertSame($known->getContent(), $trashed->getContent());
        Notification::assertSentTimes(AdminOtpNotification::class, 1);

        $headers = fn ($response): array => collect($response->headers->all())->except(['date', 'x-ratelimit-remaining', 'set-cookie'])->sortKeys()->all();
        $this->assertSame($headers($known), $headers($unknown));
        $this->assertSame($headers($known), $headers($trashed));
    }

    public function test_verify_returns_single_use_reset_token(): void
    {
        [, $code] = $this->adminWithCode();

        $token = $this->resetToken('staff@x.test', $code);
        $this->assertSame(64, strlen($token));

        // the OTP is consumed
        $this->postJson(self::VERIFY, ['email' => 'staff@x.test', 'code' => $code])->assertStatus(422);
    }

    public function test_reset_changes_password_and_revokes_sessions(): void
    {
        [$admin, $code] = $this->adminWithCode();
        $access = $admin->createToken('x', ['admin'])->plainTextToken;
        $token = $this->resetToken('staff@x.test', $code);

        $response = $this->postJson(self::RESET, [
            'email' => 'staff@x.test', 'reset_token' => $token, 'password' => 'BrandNew123', 'password_confirmation' => 'BrandNew123',
        ])->assertOk();

        $this->assertNull($response->getCookie('yp_admin_refresh', false));
        $this->assertNull($response->json('data.access_token'));
        $this->assertNull(PersonalAccessToken::findToken($access));
        $this->assertNotNull($admin->refresh()->password_set_at);
        $this->postJson('/api/v1/admin/auth/login', ['email' => 'staff@x.test', 'password' => 'OldPass123'])->assertStatus(401);
        $this->postJson('/api/v1/admin/auth/login', ['email' => 'staff@x.test', 'password' => 'BrandNew123'])->assertOk();
    }

    public function test_reset_enforces_password_policy(): void
    {
        [, $code] = $this->adminWithCode();
        $token = $this->resetToken('staff@x.test', $code);

        $this->postJson(self::RESET, ['email' => 'staff@x.test', 'reset_token' => $token, 'password' => 'weak', 'password_confirmation' => 'weak'])
            ->assertStatus(422)->assertJsonValidationErrors('password');
    }

    public function test_reset_token_cannot_be_reused_or_used_for_other_email(): void
    {
        [, $code] = $this->adminWithCode();
        Admin::factory()->create(['email' => 'other@x.test', 'password' => 'OtherPass123']);
        $token = $this->resetToken('staff@x.test', $code);
        $body = fn (string $email) => ['email' => $email, 'reset_token' => $token, 'password' => 'BrandNew123', 'password_confirmation' => 'BrandNew123'];

        $this->postJson(self::RESET, $body('other@x.test'))->assertStatus(403)->assertJsonPath('message', __('auth.invalid_reset_token'));
        $this->postJson('/api/v1/admin/auth/login', ['email' => 'other@x.test', 'password' => 'BrandNew123'])->assertStatus(401);

        $this->postJson(self::RESET, $body('staff@x.test'))->assertOk();
        $this->postJson(self::RESET, $body('staff@x.test'))->assertStatus(403);
        $this->postJson(self::RESET, ['email' => 'staff@x.test', 'reset_token' => 'garbage', 'password' => 'BrandNew123', 'password_confirmation' => 'BrandNew123'])->assertStatus(403);
    }

    public function test_otp_locks_after_max_attempts(): void
    {
        [, $code] = $this->adminWithCode();
        $wrong = $code === '000000' ? '111111' : '000000';

        for ($i = 0; $i < 5; $i++) {
            $this->postJson(self::VERIFY, ['email' => 'staff@x.test', 'code' => $wrong])->assertStatus(422);
        }

        $this->postJson(self::VERIFY, ['email' => 'staff@x.test', 'code' => $code])->assertStatus(422);
    }

    public function test_verify_for_unknown_email_looks_like_a_wrong_code(): void
    {
        $this->postJson(self::VERIFY, ['email' => 'nobody@x.test', 'code' => '123456'])
            ->assertStatus(422)->assertJsonPath('message', __('auth.invalid_otp'));
    }

    public function test_resend_is_rate_limited(): void
    {
        $this->adminWithCode();

        $this->postJson(self::RESEND, ['email' => 'staff@x.test'])->assertStatus(429)->assertHeader('Retry-After');
        // unknown e-mails are limited the same way, so a 429 never reveals existence
        $this->postJson(self::FORGOT, ['email' => 'nobody@x.test'])->assertOk();
        $this->postJson(self::RESEND, ['email' => 'nobody@x.test'])->assertStatus(429);

        $this->travel(61)->seconds();
        $this->postJson(self::RESEND, ['email' => 'staff@x.test'])->assertOk();
    }

    public function test_hourly_send_cap(): void
    {
        Admin::factory()->create(['email' => 'cap@x.test']);

        for ($i = 0; $i < 5; $i++) {
            $this->postJson(self::FORGOT, ['email' => 'cap@x.test'])->assertOk();
            $this->travel(61)->seconds();
        }

        $this->postJson(self::FORGOT, ['email' => 'cap@x.test'])->assertStatus(429);
    }

    public function test_daily_send_cap(): void
    {
        $service = app(OtpMailService::class);
        $admin = Admin::factory()->create(['email' => 'daily@x.test']);

        // Hourly (5) and cooldown limits are cleared between sends; only the daily counter keeps accumulating.
        for ($i = 0; $i < 10; $i++) {
            RateLimiter::clear('otp:cooldown:password_reset:'.hash('sha256', 'daily@x.test'));
            RateLimiter::clear('otp:hourly:password_reset:'.hash('sha256', 'daily@x.test'));
            $service->send($admin, OtpPurpose::PasswordReset);
        }

        RateLimiter::clear('otp:cooldown:password_reset:'.hash('sha256', 'daily@x.test'));
        RateLimiter::clear('otp:hourly:password_reset:'.hash('sha256', 'daily@x.test'));
        $this->postJson(self::FORGOT, ['email' => 'daily@x.test'])->assertStatus(429)->assertHeader('Retry-After');
    }

    public function test_daily_cap_is_shared_across_purposes(): void
    {
        $service = app(OtpMailService::class);
        $admin = Admin::factory()->create(['email' => 'mixed@x.test']);
        $hash = hash('sha256', 'mixed@x.test');

        foreach ([OtpPurpose::PasswordReset, OtpPurpose::StaffInvitation] as $purpose) {
            for ($i = 0; $i < 5; $i++) {
                RateLimiter::clear("otp:cooldown:{$purpose->value}:{$hash}");
                $service->send($admin, $purpose);
            }
        }

        RateLimiter::clear("otp:cooldown:password_reset:{$hash}");
        RateLimiter::clear("otp:hourly:password_reset:{$hash}");
        $this->expectException(ThrottleRequestsException::class);
        $service->send($admin, OtpPurpose::PasswordReset);
    }

    public function test_limits_are_enforced_by_the_hit_count_not_a_separate_check(): void
    {
        $service = app(OtpMailService::class);
        $service->throttle('burst@x.test', OtpPurpose::PasswordReset);

        // A second hit inside the cooldown exceeds the cap even though no "tooManyAttempts" pre-check ran first.
        $this->expectException(ThrottleRequestsException::class);
        $service->throttle('BURST@x.test ', OtpPurpose::PasswordReset);
    }

    public function test_email_is_stored_normalized_and_otp_works_with_any_casing(): void
    {
        $admin = Admin::factory()->create(['email' => '  Mixed.Case@X.test ']);
        $this->assertSame('mixed.case@x.test', $admin->refresh()->email);

        $this->postJson(self::FORGOT, ['email' => 'MIXED.case@x.test'])->assertOk();
        $code = null;
        Notification::assertSentTo($admin, AdminOtpNotification::class, function (AdminOtpNotification $n) use (&$code): bool {
            $code = $n->code;

            return true;
        });

        $this->postJson(self::VERIFY, ['email' => 'Mixed.Case@x.test', 'code' => $code])->assertOk();
    }

    public function test_otp_notification_is_encrypted_on_the_queue(): void
    {
        $this->assertInstanceOf(ShouldBeEncrypted::class, new AdminOtpNotification('123456', OtpPurpose::PasswordReset, 10, 'ar'));
    }

    public function test_expired_reset_authorization_is_rejected(): void
    {
        [, $code] = $this->adminWithCode();
        $token = $this->resetToken('staff@x.test', $code);

        $this->travel(16)->minutes();

        $this->postJson(self::RESET, ['email' => 'staff@x.test', 'reset_token' => $token, 'password' => 'BrandNew123', 'password_confirmation' => 'BrandNew123'])
            ->assertStatus(403);
    }

    public function test_expired_otp_is_rejected(): void
    {
        [, $code] = $this->adminWithCode();

        $this->travel(11)->minutes();

        $this->postJson(self::VERIFY, ['email' => 'staff@x.test', 'code' => $code])->assertStatus(422);
    }

    public function test_deactivated_admin_cannot_reset_with_a_prior_token(): void
    {
        [$admin, $code] = $this->adminWithCode();
        $token = $this->resetToken('staff@x.test', $code);
        $admin->forceFill(['is_active' => false])->save();

        $this->postJson(self::RESET, ['email' => 'staff@x.test', 'reset_token' => $token, 'password' => 'BrandNew123', 'password_confirmation' => 'BrandNew123'])
            ->assertStatus(403);
    }

    public function test_change_password_is_limited_to_five_per_minute(): void
    {
        $admin = Admin::factory()->create(['password' => 'OldPass123']);
        Sanctum::actingAs($admin, ['admin'], 'admin');
        RateLimiter::clear('admin:'.$admin->id);

        for ($i = 0; $i < 5; $i++) {
            $this->postJson('/api/v1/admin/auth/change-password', ['current_password' => 'Wrong1234', 'password' => 'NewPass123', 'password_confirmation' => 'NewPass123'])
                ->assertStatus(422);
        }

        $this->postJson('/api/v1/admin/auth/change-password', ['current_password' => 'Wrong1234', 'password' => 'NewPass123', 'password_confirmation' => 'NewPass123'])
            ->assertStatus(429);
    }

    public function test_validation_and_ip_throttle(): void
    {
        $this->postJson(self::FORGOT, ['email' => 'not-an-email'])->assertStatus(422);
        $this->postJson(self::VERIFY, ['email' => 'a@x.test', 'code' => 'abc'])->assertStatus(422);

        for ($i = 0; $i < 8; $i++) {
            $this->postJson(self::VERIFY, ['email' => 'a@x.test', 'code' => '123456']);
        }
        $this->postJson(self::VERIFY, ['email' => 'a@x.test', 'code' => '123456'])->assertStatus(429);
    }
}
