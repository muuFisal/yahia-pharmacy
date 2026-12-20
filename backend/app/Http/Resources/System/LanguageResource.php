<?php

namespace App\Http\Resources\System;

use App\Models\Language;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Language */
class LanguageResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'code' => $this->code,
            'name' => $this->getTranslation('name', app()->getLocale()),
            'native_name' => $this->native_name,
            'direction' => $this->direction,
            'og_locale' => $this->og_locale,
            'is_default' => $this->is_default,
        ];
    }
}
