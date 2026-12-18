<?php

namespace App\Rules;

use App\Models\Language;
use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

class DynamicTranslationRule implements ValidationRule
{
    public function __construct(protected bool $required = true) {}

    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        if (! is_array($value)) {
            $fail('validation.array')->translate();

            return;
        }

        $activeCodes = Language::getActiveCodes();
        $defaultCode = Language::getDefaultCode();

        // The default language is the fallback every other language resolves to, so a required text always has it.
        if ($this->required) {
            $default = $value[$defaultCode] ?? null;

            if (! is_string($default) || trim($default) === '') {
                $fail('validation.required')->translate(['attribute' => "{$attribute}.{$defaultCode}"]);

                return;
            }
        }

        foreach (array_keys($value) as $code) {
            if (! in_array((string) $code, $activeCodes, true)) {
                $fail('validation.in')->translate(['attribute' => "{$attribute}.{$code}"]);

                return;
            }
        }
    }
}
