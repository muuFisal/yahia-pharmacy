<?php

namespace App\Http\Requests\Storefront\Catalog;

use Illuminate\Foundation\Http\FormRequest;

class CatalogFacetsRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, array<int, mixed>> */
    public function rules(): array
    {
        return [
            // Same limit as the product list filter: the facets describe exactly what that filter can return.
            'category' => ['nullable', 'string', 'max:120'],
        ];
    }
}
