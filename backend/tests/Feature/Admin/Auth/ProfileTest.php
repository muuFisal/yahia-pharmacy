<?php

namespace Tests\Feature\Admin\Auth;

use App\Models\Admin;
use App\Models\Language;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\PersonalAccessToken;
use Laravel\Sanctum\Sanctum;
use RuntimeException;
use Tests\TestCase;

class ProfileTest extends TestCase
{
    private const PROFILE = '/api/v1/admin/auth/profile';

    private const AVATAR = '/api/v1/admin/auth/profile/avatar';

    private const CHANGE = '/api/v1/admin/auth/change-password';

    private function actingAdmin(array $attributes = []): Admin
    {
        $admin = Admin::factory()->create($attributes);
        Sanctum::actingAs($admin, ['admin'], 'admin');

        return $admin;
    }

    public function test_update_profile_ignores_email(): void
    {
        $admin = $this->actingAdmin(['email' => 'keep@x.test']);

        $this->putJson(self::PROFILE, ['name' => 'New Name', 'phone' => '01012345678', 'email' => 'hacker@x.test'])
            ->assertOk()
            ->assertJsonPath('data.name', 'New Name')
            ->assertJsonPath('data.email', 'keep@x.test');

        $admin->refresh();
        $this->assertSame('keep@x.test', $admin->email);
        $this->assertSame('+201012345678', $admin->phone, 'stored normalized as E.164');
    }

    public function test_update_profile_validates_phone_and_locale(): void
    {
        $this->actingAdmin();

        $this->putJson(self::PROFILE, ['name' => 'X', 'phone' => '12345', 'locale' => 'zz'])
            ->assertStatus(422)->assertJsonValidationErrors(['phone', 'locale']);

        $code = Language::getActiveCodes()[0];
        $this->putJson(self::PROFILE, ['name' => 'X', 'phone' => null, 'locale' => $code])->assertOk();
    }

    public function test_profile_endpoints_require_authentication(): void
    {
        $this->putJson(self::PROFILE, ['name' => 'X'])->assertStatus(401);
        $this->postJson(self::AVATAR)->assertStatus(401);
        $this->postJson(self::CHANGE)->assertStatus(401);
    }

    public function test_avatar_upload_replaces_and_deletes_old_file(): void
    {
        Storage::fake('public');
        $this->actingAdmin();

        $first = $this->postJson(self::AVATAR, ['avatar' => UploadedFile::fake()->image('a.png', 100, 100)])->assertOk();
        $this->assertNotNull($first->json('data.avatar_url'));
        $oldPath = Admin::query()->first()->avatar;
        $this->assertStringStartsWith('avatars/admins/', $oldPath);
        Storage::disk('public')->assertExists($oldPath);

        $this->postJson(self::AVATAR, ['avatar' => UploadedFile::fake()->image('b.jpg', 100, 100)])->assertOk();

        $newPath = Admin::query()->first()->avatar;
        $this->assertNotSame($oldPath, $newPath);
        Storage::disk('public')->assertMissing($oldPath);
        Storage::disk('public')->assertExists($newPath);
    }

    public function test_avatar_db_failure_deletes_the_new_upload_and_keeps_the_old_file(): void
    {
        Storage::fake('public');
        $admin = $this->actingAdmin();
        $this->postJson(self::AVATAR, ['avatar' => UploadedFile::fake()->image('a.png', 100, 100)])->assertOk();
        $oldPath = Admin::query()->first()->avatar;
        $before = Storage::disk('public')->allFiles();

        Admin::updating(fn () => throw new RuntimeException('db down'));

        $this->postJson(self::AVATAR, ['avatar' => UploadedFile::fake()->image('b.jpg', 100, 100)])->assertStatus(500);

        $this->assertSame($before, Storage::disk('public')->allFiles());
        Storage::disk('public')->assertExists($oldPath);
    }

    public function test_rejects_oversized_or_non_image_avatar(): void
    {
        Storage::fake('public');
        $this->actingAdmin();

        $this->postJson(self::AVATAR, ['avatar' => UploadedFile::fake()->image('big.png')->size(2049)])
            ->assertStatus(422)->assertJsonValidationErrors('avatar');
        $this->postJson(self::AVATAR, ['avatar' => UploadedFile::fake()->create('x.pdf', 10, 'application/pdf')])
            ->assertStatus(422)->assertJsonValidationErrors('avatar');
        $this->postJson(self::AVATAR, ['avatar' => UploadedFile::fake()->image('x.gif')])
            ->assertStatus(422)->assertJsonValidationErrors('avatar');
        $this->postJson(self::AVATAR, [])->assertStatus(422);
    }

    public function test_change_password_requires_current_password(): void
    {
        $this->actingAdmin(['password' => 'OldPass123']);

        $this->postJson(self::CHANGE, ['current_password' => 'WrongPass1', 'password' => 'NewPass123', 'password_confirmation' => 'NewPass123'])
            ->assertStatus(422)->assertJsonValidationErrors('current_password');
    }

    public function test_change_password_enforces_policy(): void
    {
        $this->actingAdmin(['password' => 'OldPass123']);

        foreach (['short1A', 'alllowercase1', 'NoNumbersHere'] as $weak) {
            $this->postJson(self::CHANGE, ['current_password' => 'OldPass123', 'password' => $weak, 'password_confirmation' => $weak])
                ->assertStatus(422)->assertJsonValidationErrors('password');
        }

        $this->postJson(self::CHANGE, ['current_password' => 'OldPass123', 'password' => 'OldPass123', 'password_confirmation' => 'OldPass123'])
            ->assertStatus(422)->assertJsonValidationErrors('password');
        $this->postJson(self::CHANGE, ['current_password' => 'OldPass123', 'password' => 'NewPass123', 'password_confirmation' => 'Mismatch123'])
            ->assertStatus(422)->assertJsonValidationErrors('password');
    }

    public function test_change_password_revokes_other_sessions_and_issues_new_pair(): void
    {
        $admin = Admin::factory()->create(['email' => 'a@x.test', 'password' => 'OldPass123']);
        $login = fn () => $this->postJson('/api/v1/admin/auth/login', ['email' => 'a@x.test', 'password' => 'OldPass123'])->assertOk();

        $device1 = $login();
        $device2 = $login();
        $oldAccess = $device1->json('data.access_token');
        $otherAccess = $device2->json('data.access_token');
        $oldRefresh = $device1->getCookie('yp_admin_refresh', false)->getValue();
        $otherRefresh = $device2->getCookie('yp_admin_refresh', false)->getValue();

        $response = $this->withToken($oldAccess)
            ->postJson(self::CHANGE, ['current_password' => 'OldPass123', 'password' => 'NewPass123', 'password_confirmation' => 'NewPass123'])
            ->assertOk()
            ->assertJsonStructure(['data' => ['access_token', 'token_type', 'expires_in', 'admin']]);

        $newAccess = $response->json('data.access_token');
        $newCookie = $response->getCookie('yp_admin_refresh', false);
        $this->assertTrue($newCookie->isHttpOnly());
        $this->assertNotSame($oldRefresh, $newCookie->getValue());
        $this->assertStringNotContainsString($newCookie->getValue(), $response->getContent());

        $this->assertNull(PersonalAccessToken::findToken($oldAccess));
        $this->assertNull(PersonalAccessToken::findToken($otherAccess));
        $this->assertNotNull(PersonalAccessToken::findToken($newAccess));
        $this->assertNotNull($admin->refresh()->password_set_at);

        $this->flushHeaders();
        $this->app['auth']->forgetGuards();
        $this->withToken($oldAccess)->getJson('/api/v1/admin/auth/me')->assertStatus(401);
        $this->app['auth']->forgetGuards();
        $this->withToken($newAccess)->getJson('/api/v1/admin/auth/me')->assertOk();

        foreach ([$oldRefresh, $otherRefresh] as $stale) {
            $this->flushHeaders();
            $this->withCredentials()->withUnencryptedCookie('yp_admin_refresh', $stale)->postJson('/api/v1/admin/auth/refresh')->assertStatus(401);
        }

        $this->flushHeaders();
        $this->withCredentials()->withUnencryptedCookie('yp_admin_refresh', $newCookie->getValue())->postJson('/api/v1/admin/auth/refresh')->assertOk();

        $this->flushHeaders();
        $this->postJson('/api/v1/admin/auth/login', ['email' => 'a@x.test', 'password' => 'OldPass123'])->assertStatus(401);
        $this->postJson('/api/v1/admin/auth/login', ['email' => 'a@x.test', 'password' => 'NewPass123'])->assertOk();
    }

    public function test_png_disguised_as_html_is_rejected_as_avatar(): void
    {
        Storage::fake('public');
        $this->actingAdmin();
        $evil = UploadedFile::fake()->createWithContent('evil.html', base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==').'<script>alert(1)</script>');

        $this->post(self::AVATAR, ['avatar' => $evil], ['Accept' => 'application/json'])->assertStatus(422);
        $this->assertSame([], Storage::disk('public')->allFiles());
    }
}
