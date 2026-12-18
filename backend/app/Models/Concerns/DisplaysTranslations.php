<?php

namespace App\Models\Concerns;

use App\Models\Language;

/** Reads a translatable attribute in the request locale, falling back to the default locale. */
trait DisplaysTranslations
{
    /** The translatable attribute in the request locale, falling back to the default locale; '' when empty. */
    public function display(string $attribute): string
    {
        $translations = $this->getTranslations($attribute);

        foreach ([app()->getLocale(), Language::getDefaultCode()] as $code) {
            $text = $translations[$code] ?? null;

            if (is_string($text) && trim($text) !== '') {
                return $text;
            }
        }

        return '';
    }
}
