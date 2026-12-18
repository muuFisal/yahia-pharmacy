<?php

namespace App\Http\Requests\Admin\Content;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class IndexFaqRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, array<int, mixed>> */
    public function rules(): array
    {
        return [
            'search' => ['nullable', 'string', 'max:100'],
            'status' => ['nullable', Rule::in(['active', 'trashed'])],
            'is_active' => ['nullable', 'boolean'],
            // A category id, or the literal `none` for the uncategorized FAQs.
            'faq_category_id' => $this->input('faq_category_id') === 'none'
                ? ['in:none']
                : ['nullable', 'integer', 'min:1', Rule::exists('faq_categories', 'id')],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ];
    }
}
