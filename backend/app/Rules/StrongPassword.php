<?php

namespace App\Rules;

use Illuminate\Validation\Rules\Password;

/**
 * The single password policy of the admin area: min 10, mixed case, numbers, at most 72 bytes (bcrypt's limit).
 * Registered as `Password::defaults()` in AppServiceProvider, so every password-setting path (change-password,
 * reset-password, accept-invitation, the seeded super admin) and any `Password::defaults()` use share it.
 * No breached-password (HIBP) lookup: no outbound call on the auth path (Task 11 ruling).
 * Messages come from validation.min.string and validation.password.* (ar + en).
 */
final class StrongPassword
{
    public const MAX_BYTES = 72;

    public static function policy(): Password
    {
        return Password::min(10)->mixedCase()->numbers()->rules([new MaxBytes(self::MAX_BYTES)]);
    }

    public static function make(): Password
    {
        return Password::defaults();
    }
}
