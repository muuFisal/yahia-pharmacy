<?php

namespace App\Traits;

use App\Rules\DynamicTranslationRule;

trait HasDynamicTranslations
{
    /**
     * Validation rules for a translatable attribute without hardcoding any language code.
     * The "attribute.*" rule keeps every submitted active translation in $request->validated().
     *
     * @return array<string, array<int, mixed>>
     */
    protected function translatableRules(string $attribute, bool $required = true, int $max = 255): array
    {
        return [
            $attribute => [$required ? 'required' : 'sometimes', 'array', new DynamicTranslationRule($required)],
            "{$attribute}.*" => ['nullable', 'string', "max:{$max}"],
        ];
    }
}
