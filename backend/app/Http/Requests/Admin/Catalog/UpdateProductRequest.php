<?php

namespace App\Http\Requests\Admin\Catalog;

use App\Models\Category;
use Illuminate\Validation\Rule;

class UpdateProductRequest extends StoreProductRequest
{
    /** @return array<string, array<int, mixed>> */
    protected function slugRules(): array
    {
        return ['slug' => ['sometimes', 'string', 'max:120', 'regex:'.Category::SLUG_PATTERN, Rule::unique('products', 'slug')->ignore((int) $this->route('id'))]];
    }
}
