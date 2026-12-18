<?php

namespace App\Rules;

use Illuminate\Validation\Rules\Password;

/**
 * The single password policy of the admin area. Reused by change-password, reset-password and accept-invitation.
 * Messages come from validation.password.* (ar + en).
 */
final class StrongPassword
{
    public static function make(): Password
    {
        return Password::min(8)->mixedCase()->numbers();
    }
}
