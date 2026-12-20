<?php

namespace App\Http\Requests\Admin\Catalog;

use App\Models\Category;
use App\Traits\HasDynamicTranslations;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreCategoryRequest extends FormRequest
{
    use HasDynamicTranslations;

    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, array<int, mixed>> */
    public function rules(): array
    {
        $description = $this->translatableRules('description', false, 300);
        // Plain text only: markup is rejected, never sanitized.
        $description['description.*'][] = 'not_regex:/<[^>]*>/';

        return $this->slugRules()
            + $this->translatableRules('name', true, 120)
            + $description
            + [
                'is_active' => ['sometimes', 'boolean'],
                'sort_order' => ['sometimes', 'integer', 'min:0', 'max:65535'],
                'image' => ['sometimes', 'nullable', 'file', 'image', 'mimes:jpg,jpeg,png,webp', 'extensions:jpg,jpeg,png,webp', 'max:2048'],
                'remove_image' => ['sometimes', 'boolean'],
            ];
    }

    /** @return array<string, array<int, mixed>> */
    protected function slugRules(): array
    {
        // Unique across trashed categories too: a soft-deleted slug stays reserved until it is force-deleted.
        return ['slug' => ['required', 'string', 'max:120', 'regex:'.Category::SLUG_PATTERN, Rule::unique('categories', 'slug')]];
    }
}
