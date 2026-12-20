<?php

namespace App\Rules;

use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

/**
 * Caps a string by its UTF-8 byte length, not its character count. Used for passwords: bcrypt ignores everything
 * after byte 72, and an Arabic letter is 2 bytes, so a 40-letter Arabic passphrase would silently lose its tail.
 */
final class MaxBytes implements ValidationRule
{
    public function __construct(private readonly int $max, private readonly string $messageKey = 'validation.password.max_bytes') {}

    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        if (is_string($value) && strlen($value) > $this->max) {
            $fail($this->messageKey)->translate(['max' => $this->max]);
        }
    }
}
