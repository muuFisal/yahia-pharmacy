<?php

namespace App\Http\Requests\Admin\Catalog;

use App\Services\Catalog\ProductImageService;
use Illuminate\Foundation\Http\FormRequest;

/** Set equality with the product's gallery is checked once, in the service, inside the transaction. */
class ReorderProductImagesRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, array<int, mixed>> */
    public function rules(): array
    {
        return [
            'ids' => ['required', 'array', 'min:1', 'max:'.ProductImageService::MAX_IMAGES],
            'ids.*' => ['required', 'integer', 'min:1', 'distinct'],
        ];
    }
}
