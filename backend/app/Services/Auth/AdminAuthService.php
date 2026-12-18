<?php

namespace App\Services\Auth;

use App\Exceptions\AccountDisabledException;
use App\Models\Admin;
use App\Repositories\Auth\AdminRepository;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Laravel\Sanctum\PersonalAccessToken;

/**
 * @phpstan-type Session array{admin: Admin, access_token: string, expires_in: int, refresh: string}
 */
class AdminAuthService
{
    public function __construct(
        private readonly AdminRepository $admins,
        private readonly RefreshTokenService $refreshTokens,
        private readonly SessionRevoker $revoker,
    ) {}

    /**
     * @return Session
     *
     * @throws AuthenticationException
     * @throws AccountDisabledException
     */
    public function login(string $email, string $password, Request $request): array
    {
        $admin = $this->admins->findByEmail($email);

        // Exactly one Hash::check on every path (unknown, invited, wrong password) so timing does not reveal the account.
        $valid = Hash::check($password, $admin?->password ?? (string) config('admin_auth.dummy_hash'));

        if ($admin === null || $admin->password === null || ! $valid) {
            throw new AuthenticationException(__('auth.failed'));
        }

        if (! $admin->is_active) {
            throw new AccountDisabledException;
        }

        $this->admins->touchLastLogin($admin);

        return $this->issueSession($admin, $request);
    }

    /**
     * New access token + refresh token. Pass an existing $family to stay in it; null starts a new family.
     * Reused by change-password and accept-invitation.
     *
     * @return Session
     */
    public function issueSession(Admin $admin, Request $request, ?string $family = null): array
    {
        $family ??= (string) Str::uuid();

        return $this->session($admin, $this->refreshTokens->issue($admin, $family, $request), $family);
    }

    /**
     * @return Session
     *
     * @throws AuthenticationException
     * @throws AccountDisabledException
     */
    public function refresh(string $plain, Request $request): array
    {
        $rotated = $this->refreshTokens->rotate($plain, $request);

        return $this->session($rotated['admin'], $rotated['refresh'], $rotated['family']);
    }

    /**
     * Ends the session identified by the bearer token and/or the refresh cookie (either is enough).
     * Returns false when neither identified anything.
     */
    public function logout(?Admin $admin, ?string $plainRefresh): bool
    {
        $revoked = false;
        $current = $admin?->currentAccessToken();

        if ($current instanceof PersonalAccessToken) {
            $current->delete();
            $revoked = true;

            if (str_starts_with($current->name, SessionRevoker::ACCESS_PREFIX)) {
                $this->revoker->revokeFamily(substr($current->name, strlen(SessionRevoker::ACCESS_PREFIX)));
            }
        }

        if ($plainRefresh !== null && $plainRefresh !== '' && $this->refreshTokens->revokeFamilyOfToken($plainRefresh)) {
            $revoked = true;
        }

        return $revoked;
    }

    /** @return Session */
    private function session(Admin $admin, string $refresh, string $family): array
    {
        $ttl = (int) config('admin_auth.access_ttl_minutes');
        $token = $admin->createToken(SessionRevoker::accessTokenName($family), ['admin'], now()->addMinutes($ttl));

        return [
            'admin' => $admin,
            'access_token' => $token->plainTextToken,
            'expires_in' => $ttl * 60,
            'refresh' => $refresh,
        ];
    }
}
