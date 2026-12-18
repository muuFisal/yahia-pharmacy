<?php

namespace App\Services\Staff;

use App\Enums\OtpPurpose;
use App\Models\Admin;
use App\Repositories\Auth\AdminRepository;
use App\Services\Auth\AdminAuthService;
use App\Services\Auth\OtpMailService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class InvitationService
{
    public function __construct(
        private readonly AdminRepository $admins,
        private readonly OtpMailService $otp,
        private readonly AdminAuthService $auth,
    ) {}

    /**
     * Activates an invited account: validates the code, sets the first password and signs the member in.
     * Every failure (unknown e-mail, already activated, inactive, trashed, wrong or expired code) is the same 422.
     *
     * @return array{admin: Admin, access_token: string, expires_in: int, refresh: string}
     *
     * @throws ValidationException
     */
    public function accept(string $email, string $code, string $password, Request $request): array
    {
        $invalid = fn () => ValidationException::withMessages(['code' => [__('auth.invalid_otp')]]);

        if (! $this->eligible($this->admins->findByEmail($email))) {
            throw $invalid();
        }

        // Verified outside the transaction: a rolled-back transaction must never undo the package's attempt counter.
        if (! $this->otp->verify($email, $code, OtpPurpose::StaffInvitation)) {
            throw $invalid();
        }

        $admin = DB::transaction(function () use ($email, $password): ?Admin {
            $admin = $this->admins->findByEmailForUpdate($email);

            if (! $this->eligible($admin)) {
                return null;
            }

            $this->admins->setPassword($admin, $password);
            $this->admins->touchLastLogin($admin);

            return $admin;
        });

        if (! $admin instanceof Admin) {
            throw $invalid();
        }

        return $this->auth->issueSession($admin, $request);
    }

    private function eligible(?Admin $admin): bool
    {
        return $admin !== null && $admin->is_active && $admin->password_set_at === null;
    }
}
