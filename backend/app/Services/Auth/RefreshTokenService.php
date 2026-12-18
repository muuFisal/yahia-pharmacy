<?php

namespace App\Services\Auth;

use App\Exceptions\AccountDisabledException;
use App\Exceptions\RefreshRaceException;
use App\Models\Admin;
use App\Repositories\Auth\AdminRefreshTokenRepository;
use App\Repositories\Auth\AdminRepository;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class RefreshTokenService
{
    public function __construct(
        private readonly AdminRefreshTokenRepository $tokens,
        private readonly AdminRepository $admins,
        private readonly SessionRevoker $revoker,
    ) {}

    public static function hash(string $plain): string
    {
        return hash('sha256', $plain);
    }

    /** Returns the plaintext token (shown once, never stored). */
    public function issue(Admin $admin, ?string $family, Request $request): string
    {
        $plain = Str::random(64);

        $this->tokens->create([
            'admin_id' => $admin->id,
            'family' => $family ?? (string) Str::uuid(),
            'token_hash' => self::hash($plain),
            'expires_at' => now()->addDays((int) config('admin_auth.refresh_ttl_days')),
            'ip_address' => $request->ip(),
            'user_agent' => $request->userAgent() !== null ? mb_substr($request->userAgent(), 0, 255) : null,
        ]);

        return $plain;
    }

    /**
     * Single-use rotation. Replaying an already-used token is treated as theft: every session of the admin is revoked.
     * Revocations are committed before the exception is raised (never throw inside the transaction).
     *
     * Grace window: a replay of a token rotated less than `reuse_grace_seconds` ago whose successor is still unused
     * is almost always two tabs refreshing at once, not theft. It gets a plain 401 (RefreshRaceException) with no
     * revocation, so the winner keeps its session. Trade-off: an attacker replaying a stolen token inside that window
     * is also only rejected, not detected, but cannot obtain a session either (the successor is never revealed to
     * them). Outside the window, or once the successor has been used, a replay revokes everything.
     *
     * @return array{admin: Admin, refresh: string, family: string}
     *
     * @throws AuthenticationException
     * @throws AccountDisabledException
     */
    public function rotate(string $plain, Request $request): array
    {
        $outcome = DB::transaction(function () use ($plain, $request): array {
            $row = $this->tokens->lockByHash(self::hash($plain));

            if ($row === null || $row->revoked_at !== null || $row->expires_at->isPast()) {
                return ['status' => 'invalid'];
            }

            $admin = $this->admins->findWithTrashed($row->admin_id);

            if ($row->used_at !== null) {
                $successor = $this->tokens->successorOf($row);
                $withinGrace = $row->used_at->gt(now()->subSeconds((int) config('admin_auth.reuse_grace_seconds')));

                if ($withinGrace && $successor !== null && $successor->used_at === null && $successor->revoked_at === null) {
                    return ['status' => 'race'];
                }

                if ($admin !== null) {
                    $this->revoker->revokeAll($admin);
                }

                return ['status' => 'reuse'];
            }

            if ($admin === null || ! $admin->is_active || $admin->trashed()) {
                if ($admin !== null) {
                    $this->revoker->revokeAll($admin);
                }

                return ['status' => 'disabled'];
            }

            $this->tokens->markUsed($row);
            // Access tokens are NOT deleted here: tabs of one browser share this family but each holds its own in-memory
            // access token, so they simply expire by TTL. Logout / revokeFamily / revokeAll delete them all.

            return ['status' => 'ok', 'admin' => $admin, 'family' => $row->family, 'refresh' => $this->issue($admin, $row->family, $request)];
        });

        return match ($outcome['status']) {
            'ok' => ['admin' => $outcome['admin'], 'refresh' => $outcome['refresh'], 'family' => $outcome['family']],
            'race' => throw new RefreshRaceException,
            'disabled' => throw new AccountDisabledException,
            default => throw new AuthenticationException,
        };
    }

    public function revokeAll(Admin $admin): void
    {
        $this->revoker->revokeAll($admin);
    }

    public function revokeFamily(string $family): void
    {
        $this->revoker->revokeFamily($family);
    }

    /** The refresh cookie is itself the credential: revokes the session it belongs to. False if unknown. */
    public function revokeFamilyOfToken(string $plain): bool
    {
        $row = $this->tokens->findByHash(self::hash($plain));

        if ($row === null) {
            return false;
        }

        $this->revoker->revokeFamily($row->family);

        return true;
    }
}
