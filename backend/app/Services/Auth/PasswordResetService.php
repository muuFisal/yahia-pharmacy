<?php

namespace App\Services\Auth;

use App\Enums\OtpPurpose;
use App\Exceptions\InvalidResetTokenException;
use App\Models\Admin;
use App\Repositories\Auth\AdminRepository;
use App\Repositories\Auth\AdminResetAuthorizationRepository;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class PasswordResetService
{
    public function __construct(
        private readonly AdminRepository $admins,
        private readonly AdminResetAuthorizationRepository $authorizations,
        private readonly OtpMailService $otp,
        private readonly SessionRevoker $revoker,
    ) {}

    /**
     * Always behaves the same from the caller's side: the limits are counted for every e-mail, and unknown, inactive or
     * trashed accounts are a silent no-op. The mail itself is queued, so response time does not depend on mail delivery.
     */
    public function request(string $email): void
    {
        $email = mb_strtolower($email);
        $admin = $this->admins->findByEmail($email);

        if ($admin === null || ! $admin->is_active) {
            $this->otp->throttle($email, OtpPurpose::PasswordReset);

            return;
        }

        $this->otp->send($admin, OtpPurpose::PasswordReset);
    }

    /**
     * @return string the plaintext single-use reset token
     *
     * @throws ValidationException
     */
    public function verify(string $email, string $code): string
    {
        $email = mb_strtolower($email);

        if (! $this->otp->verify($email, $code, OtpPurpose::PasswordReset)) {
            throw ValidationException::withMessages(['code' => [__('auth.invalid_otp')]]);
        }

        $token = Str::random(64);
        $this->authorizations->replace(
            $email,
            OtpPurpose::PasswordReset->value,
            hash('sha256', $token),
            now()->addMinutes((int) config('admin_otp.reset_authorization_minutes')),
        );

        return $token;
    }

    /** @throws InvalidResetTokenException */
    public function reset(string $email, string $resetToken, string $password): void
    {
        $email = mb_strtolower($email);

        DB::transaction(function () use ($email, $resetToken, $password): void {
            $authorization = $this->authorizations->lockUsable($email, OtpPurpose::PasswordReset->value, hash('sha256', $resetToken));
            $admin = $authorization === null ? null : $this->admins->findByEmail($email);

            if ($authorization === null || ! $admin instanceof Admin || ! $admin->is_active) {
                throw new InvalidResetTokenException;
            }

            $this->authorizations->consume($authorization);
            $this->admins->setPassword($admin, $password);
            $this->revoker->revokeAll($admin);
        });
    }
}
