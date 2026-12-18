<?php

namespace App\Repositories\Auth;

use App\Models\AdminResetAuthorization;
use Carbon\CarbonInterface;

class AdminResetAuthorizationRepository
{
    public function replace(string $email, string $purpose, string $tokenHash, CarbonInterface $expiresAt): AdminResetAuthorization
    {
        AdminResetAuthorization::query()->where('email', $email)->where('purpose', $purpose)->whereNull('consumed_at')->delete();

        return AdminResetAuthorization::query()->create([
            'email' => $email, 'purpose' => $purpose, 'token_hash' => $tokenHash, 'expires_at' => $expiresAt,
        ]);
    }

    /** Row-locked lookup of a usable (unconsumed, unexpired) authorization bound to the e-mail. Call inside a transaction. */
    public function lockUsable(string $email, string $purpose, string $tokenHash): ?AdminResetAuthorization
    {
        return AdminResetAuthorization::query()
            ->where('token_hash', $tokenHash)
            ->where('email', $email)
            ->where('purpose', $purpose)
            ->whereNull('consumed_at')
            ->where('expires_at', '>', now())
            ->lockForUpdate()
            ->first();
    }

    public function consume(AdminResetAuthorization $authorization): void
    {
        $authorization->forceFill(['consumed_at' => now()])->save();
    }
}
