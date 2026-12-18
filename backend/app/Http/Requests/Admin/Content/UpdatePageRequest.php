<?php

namespace App\Http\Requests\Admin\Content;

use App\Models\Page;
use Illuminate\Validation\Rule;

class UpdatePageRequest extends StorePageRequest
{
    /** @return array<string, array<int, mixed>> */
    protected function slugRules(): array
    {
        return ['slug' => ['sometimes', 'string', 'max:80', 'regex:'.Page::SLUG_PATTERN, Rule::unique('pages', 'slug')->ignore((int) $this->route('id'))]];
    }
}
