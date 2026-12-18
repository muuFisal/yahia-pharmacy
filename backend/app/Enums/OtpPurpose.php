<?php

namespace App\Enums;

use App\Enums\Concerns\HasLocalizedEnum;

enum OtpPurpose: string
{
    use HasLocalizedEnum;

    case PasswordReset = 'password_reset';
    case StaffInvitation = 'staff_invitation';

    public function expiryMinutes(): int
    {
        return (int) match ($this) {
            self::PasswordReset => config('admin_otp.reset_expiry_minutes'),
            self::StaffInvitation => config('admin_otp.invitation_expiry_minutes'),
        };
    }
}
