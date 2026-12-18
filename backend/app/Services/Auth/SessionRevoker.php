<?php

namespace App\Services\Auth;

use App\Models\Admin;
use App\Repositories\Auth\AdminRefreshTokenRepository;
use Laravel\Sanctum\PersonalAccessToken;

/** The single place that ends sessions: access tokens (bound to a refresh family by name) and refresh families. */
class SessionRevoker
{
    public const ACCESS_PREFIX = 'admin-access:';

    public function __construct(private readonly AdminRefreshTokenRepository $refreshTokens) {}

    public static function accessTokenName(string $family): string
    {
        return self::ACCESS_PREFIX.$family;
    }

    public function revokeAll(Admin $admin): void
    {
        $admin->tokens()->delete();
        $this->refreshTokens->revokeAllForAdmin($admin->id);
    }

    /** One device/session: its refresh family and every access token minted inside it. */
    public function revokeFamily(string $family): void
    {
        $this->refreshTokens->revokeFamily($family);
        $this->deleteAccessTokens($family);
    }

    /** Only the access tokens of a family. */
    public function deleteAccessTokens(string $family): void
    {
        PersonalAccessToken::query()->where('name', self::accessTokenName($family))->delete();
    }
}
