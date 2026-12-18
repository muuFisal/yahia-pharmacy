<?php

namespace App\Repositories\Auth;

use App\Models\AdminRefreshToken;
use Carbon\CarbonInterface;

class AdminRefreshTokenRepository
{
    /** @param  array<string, mixed>  $attributes */
    public function create(array $attributes): AdminRefreshToken
    {
        return AdminRefreshToken::create($attributes);
    }

    /** Row-locks the token; must run inside a transaction. */
    public function lockByHash(string $hash): ?AdminRefreshToken
    {
        return AdminRefreshToken::query()->where('token_hash', $hash)->lockForUpdate()->first();
    }

    public function findByHash(string $hash): ?AdminRefreshToken
    {
        return AdminRefreshToken::query()->where('token_hash', $hash)->first();
    }

    /** The next token of the same family (rotation order), if any. */
    public function successorOf(AdminRefreshToken $token): ?AdminRefreshToken
    {
        return AdminRefreshToken::query()->where('family', $token->family)->where('id', '>', $token->id)->orderBy('id')->first();
    }

    public function markUsed(AdminRefreshToken $token): void
    {
        $token->forceFill(['used_at' => now()])->save();
    }

    public function revokeFamily(string $family, ?CarbonInterface $at = null): void
    {
        AdminRefreshToken::query()->where('family', $family)->whereNull('revoked_at')->update(['revoked_at' => $at ?? now()]);
    }

    public function revokeAllForAdmin(int $adminId): void
    {
        AdminRefreshToken::query()->where('admin_id', $adminId)->whereNull('revoked_at')->update(['revoked_at' => now()]);
    }
}
