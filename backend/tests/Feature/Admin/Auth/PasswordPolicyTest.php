<?php

namespace Tests\Feature\Admin\Auth;

use App\Models\Admin;
use App\Rules\StrongPassword;
use Illuminate\Support\Facades\Validator;
use Illuminate\Testing\TestResponse;
use Illuminate\Validation\Rules\Password;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * Task 11 S-4: one central admin password policy (Password::defaults): min 10, mixed case, numbers, at most 72 bytes
 * (bcrypt silently ignores everything after byte 72), applied on every path that sets a password.
 */
class PasswordPolicyTest extends TestCase
{
    /** 37 Arabic letters (2 bytes each) + "Aa1": 40 characters but 77 bytes. */
    private function longArabic(): string
    {
        return str_repeat('ب', 37).'Aa1';
    }

    /**
     * @return array<string, array{0: string, 1: array<string, mixed>}>
     */
    private function paths(): array
    {
        return [
            'accept-invitation' => ['/api/v1/admin/auth/accept-invitation', ['email' => 'new@x.test', 'code' => str_repeat('1', (int) config('admin_otp.length'))]],
            'reset-password' => ['/api/v1/admin/auth/reset-password', ['email' => 'new@x.test', 'reset_token' => str_repeat('a', 64)]],
            'change-password' => ['/api/v1/admin/auth/change-password', ['current_password' => 'Current-Pass1']],
        ];
    }

    private function submitPassword(string $uri, array $base, string $password): TestResponse
    {
        Sanctum::actingAs(Admin::factory()->create(['password' => 'Current-Pass1']), ['admin'], 'admin');

        return $this->postJson($uri, $base + ['password' => $password, 'password_confirmation' => $password]);
    }

    public function test_every_password_setting_path_rejects_a_nine_character_password(): void
    {
        foreach ($this->paths() as $name => [$uri, $base]) {
            $this->submitPassword($uri, $base, 'Abcdefg12')->assertStatus(422)->assertJsonValidationErrors('password', 'errors');
        }
    }

    public function test_every_password_setting_path_rejects_more_than_72_bytes_counted_in_bytes_not_characters(): void
    {
        $this->assertSame(40, mb_strlen($this->longArabic()));
        $this->assertGreaterThan(72, strlen($this->longArabic()));

        foreach ($this->paths() as $name => [$uri, $base]) {
            $response = $this->submitPassword($uri, $base, $this->longArabic())->assertStatus(422);
            $this->assertSame(1, preg_grep('/72/', (array) $response->json('errors.password')) === [] ? 0 : 1, $name.': no byte-limit error');
        }
    }

    public function test_a_valid_password_passes_the_policy_on_every_path(): void
    {
        foreach ($this->paths() as $name => [$uri, $base]) {
            $response = $this->submitPassword($uri, $base, 'Valid-Pass12');
            $this->assertArrayNotHasKey('password', (array) $response->json('errors'), $name);
        }
    }

    public function test_the_policy_is_the_central_default_and_exactly_72_bytes_is_allowed(): void
    {
        $this->assertEquals(StrongPassword::policy(), Password::defaults());

        $exactly72 = str_repeat('ب', 34).'Aa1A';
        $this->assertSame(72, strlen($exactly72));
        $this->assertTrue(Validator::make(['password' => $exactly72], ['password' => [StrongPassword::make()]])->passes());

        foreach (['Abcdefg12', 'abcdefghij1', 'ABCDEFGHIJ1', 'Abcdefghijk'] as $weak) {
            $this->assertTrue(Validator::make(['password' => $weak], ['password' => [StrongPassword::make()]])->fails(), $weak);
        }
    }

    public function test_the_byte_limit_message_is_localized(): void
    {
        foreach (['ar', 'en'] as $locale) {
            $this->assertNotSame('validation.password.max_bytes', trans('validation.password.max_bytes', [], $locale), $locale);
        }
    }
}
