<?php

namespace Tests\Feature\Admin\Auth;

use App\Models\Admin;
use App\Models\AdminRefreshToken;
use Laravel\Sanctum\PersonalAccessToken;
use Tests\TestCase;

class RefreshTokenTest extends TestCase
{
    private const LOGIN = '/api/v1/admin/auth/login';

    private const REFRESH = '/api/v1/admin/auth/refresh';

    /** @return array{0: Admin, 1: string, 2: string} admin, access token, refresh token */
    private function login(array $attributes = []): array
    {
        $admin = Admin::factory()->create($attributes + ['email' => 'a@x.test', 'password' => 'secret-pass-1']);
        $response = $this->postJson(self::LOGIN, ['email' => 'a@x.test', 'password' => 'secret-pass-1'])->assertOk();

        return [$admin, $response->json('data.access_token'), $response->getCookie('yp_admin_refresh', false)->getValue()];
    }

    private function refreshWith(string $token)
    {
        return $this->withCredentials()->withUnencryptedCookie('yp_admin_refresh', $token)->postJson(self::REFRESH);
    }

    public function test_refresh_rotates_cookie_and_returns_new_access_token(): void
    {
        [, $access, $refresh] = $this->login();

        $response = $this->refreshWith($refresh)->assertOk()->assertJsonStructure(['data' => ['access_token', 'expires_in', 'admin']]);

        $new = $response->getCookie('yp_admin_refresh', false);
        $this->assertNotSame($refresh, $new->getValue());
        $this->assertTrue($new->isHttpOnly());
        $this->assertNotSame($access, $response->json('data.access_token'));
        $this->assertStringNotContainsString($new->getValue(), $response->getContent());
        $this->assertSame(1, AdminRefreshToken::query()->distinct()->count('family'));
        $this->assertNotNull(PersonalAccessToken::findToken($access), 'previous access token lives until its TTL (multi-tab)');
        $this->assertNotNull(PersonalAccessToken::findToken($response->json('data.access_token')));
    }

    public function test_reusing_a_rotated_refresh_token_revokes_every_session(): void
    {
        [$admin, $access, $old] = $this->login();
        $newCookie = $this->refreshWith($old)->assertOk()->getCookie('yp_admin_refresh', false)->getValue();
        $this->travel(11)->seconds(); // outside the concurrent-refresh grace window

        $this->refreshWith($old)->assertStatus(401)->assertJsonPath('code', 'UNAUTHENTICATED');
        $this->refreshWith($newCookie)->assertStatus(401);

        $this->assertSame(0, $admin->tokens()->count());
        $this->assertSame(0, AdminRefreshToken::whereNull('revoked_at')->count());
        $this->assertNull(PersonalAccessToken::findToken($access));
    }

    public function test_expired_refresh_token_is_rejected_and_cookie_expired(): void
    {
        [, , $refresh] = $this->login();
        AdminRefreshToken::query()->update(['expires_at' => now()->subMinute()]);

        $response = $this->refreshWith($refresh)->assertStatus(401);

        $cookie = $response->getCookie('yp_admin_refresh', false);
        $this->assertNotNull($cookie);
        $this->assertTrue($cookie->isCleared());
    }

    public function test_refresh_ignores_token_sent_in_body_or_bearer(): void
    {
        [, $access, $refresh] = $this->login();

        $this->postJson(self::REFRESH, ['refresh_token' => $refresh, 'yp_admin_refresh' => $refresh])->assertStatus(401);
        $this->withToken($refresh)->postJson(self::REFRESH)->assertStatus(401);
        $this->withToken($access)->postJson(self::REFRESH)->assertStatus(401);
    }

    public function test_deactivated_admin_is_rejected_on_next_request_and_cannot_refresh(): void
    {
        [$admin, $access, $refresh] = $this->login();
        $admin->update(['is_active' => false]);

        $this->withToken($access)->getJson('/api/v1/admin/auth/me')
            ->assertStatus(403)->assertJsonPath('code', 'ACCOUNT_DISABLED');

        // the middleware already revoked every session, so the refresh token is dead
        $this->refreshWith($refresh)->assertStatus(401);
        $this->assertSame(0, AdminRefreshToken::whereNull('revoked_at')->count());
    }

    public function test_deactivated_admin_cannot_refresh_even_before_any_other_request(): void
    {
        [$admin, , $refresh] = $this->login();
        $admin->update(['is_active' => false]);

        $this->refreshWith($refresh)->assertStatus(403)->assertJsonPath('code', 'ACCOUNT_DISABLED');
        $this->assertSame(0, $admin->tokens()->count());
    }

    public function test_trashed_admin_cannot_refresh_and_all_sessions_are_revoked(): void
    {
        [$admin, , $refresh] = $this->login();
        $admin->delete();

        $this->refreshWith($refresh)->assertStatus(401);
        $this->assertSame(0, AdminRefreshToken::whereNull('revoked_at')->count());
    }

    public function test_refresh_without_cookie_is_401(): void
    {
        $this->postJson(self::REFRESH)->assertStatus(401);
    }

    public function test_only_a_hash_of_the_refresh_token_is_stored(): void
    {
        [, , $refresh] = $this->login();

        $this->assertDatabaseMissing('admin_refresh_tokens', ['token_hash' => $refresh]);
        $this->assertDatabaseHas('admin_refresh_tokens', ['token_hash' => hash('sha256', $refresh)]);
    }

    public function test_previous_access_token_stays_valid_after_refresh_until_ttl(): void
    {
        [, $access, $refresh] = $this->login();
        $new = $this->refreshWith($refresh)->assertOk()->json('data.access_token');

        $this->app['auth']->forgetGuards();
        $this->withToken($access)->getJson('/api/v1/admin/auth/me')->assertOk();
        $this->app['auth']->forgetGuards();
        $this->withToken($new)->getJson('/api/v1/admin/auth/me')->assertOk();
    }

    public function test_two_tabs_keep_their_access_tokens_across_rotations_and_logout_kills_both(): void
    {
        [, $tabA, $refresh] = $this->login();
        $first = $this->refreshWith($refresh)->assertOk();
        $tabB = $first->json('data.access_token');
        $second = $this->refreshWith($first->getCookie('yp_admin_refresh', false)->getValue())->assertOk();
        $cookie = $second->getCookie('yp_admin_refresh', false)->getValue();

        foreach ([$tabA, $tabB] as $token) {
            $this->app['auth']->forgetGuards();
            $this->withToken($token)->getJson('/api/v1/admin/auth/me')->assertOk();
        }

        $this->app['auth']->forgetGuards();
        $this->withToken($second->json('data.access_token'))->withCredentials()->withUnencryptedCookie('yp_admin_refresh', $cookie)
            ->postJson('/api/v1/admin/auth/logout')->assertSuccessful();

        $this->assertNull(PersonalAccessToken::findToken($tabA));
        $this->assertNull(PersonalAccessToken::findToken($tabB));
    }

    public function test_replay_within_grace_window_is_401_without_revoking_the_winner(): void
    {
        [$admin, , $old] = $this->login();
        $winner = $this->refreshWith($old)->assertOk();
        $winnerCookie = $winner->getCookie('yp_admin_refresh', false)->getValue();

        $loser = $this->refreshWith($old)->assertStatus(401);
        $this->assertNull($loser->getCookie('yp_admin_refresh', false), 'must not clear the winner cookie');

        $this->assertSame(1, AdminRefreshToken::whereNull('revoked_at')->whereNull('used_at')->count());
        $this->refreshWith($winnerCookie)->assertOk();
    }

    public function test_replay_after_grace_window_revokes_everything(): void
    {
        [$admin, , $old] = $this->login();
        $newCookie = $this->refreshWith($old)->assertOk()->getCookie('yp_admin_refresh', false)->getValue();

        $this->travel(11)->seconds();

        $this->refreshWith($old)->assertStatus(401);
        $this->assertSame(0, AdminRefreshToken::whereNull('revoked_at')->count());
        $this->refreshWith($newCookie)->assertStatus(401);
    }

    public function test_replay_within_grace_window_after_successor_was_used_revokes_everything(): void
    {
        [, , $old] = $this->login();
        $second = $this->refreshWith($old)->assertOk()->getCookie('yp_admin_refresh', false)->getValue();
        $third = $this->refreshWith($second)->assertOk()->getCookie('yp_admin_refresh', false)->getValue();

        // `old` was used moments ago, but its successor `second` has been used too: this is not a race.
        $this->refreshWith($old)->assertStatus(401);

        $this->assertSame(0, AdminRefreshToken::whereNull('revoked_at')->count());
        $this->refreshWith($third)->assertStatus(401);
    }

    public function test_refresh_limiter_is_keyed_by_cookie_so_other_sessions_on_the_same_ip_are_unaffected(): void
    {
        config(['admin_auth.refresh_per_minute' => 2]);

        foreach (range(1, 2) as $_) {
            $this->refreshWith('noisy-cookie')->assertStatus(401);
        }
        $this->refreshWith('noisy-cookie')->assertStatus(429);

        [, , $refresh] = $this->login();
        $this->refreshWith($refresh)->assertOk();
    }

    public function test_refresh_limiter_has_an_ip_ceiling_against_sprayed_cookies(): void
    {
        config(['admin_auth.refresh_ip_per_minute' => 3]);

        foreach (range(1, 3) as $n) {
            $this->refreshWith("made-up-cookie-{$n}")->assertStatus(401);
        }
        $this->refreshWith('made-up-cookie-4')->assertStatus(429);
    }
}
