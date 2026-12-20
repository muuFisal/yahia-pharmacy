<?php

namespace App\Http\Requests\Admin\Catalog;

use App\Enums\DosageForm;
use App\Enums\TargetGroup;
use App\Models\Category;
use App\Traits\HasDynamicTranslations;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreProductRequest extends FormRequest
{
    use HasDynamicTranslations;

    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, array<int, mixed>> */
    public function rules(): array
    {
        $description = $this->translatableRules('description', false, 5000);
        // Plain text only: markup is rejected, never sanitized.
        $description['description.*'][] = 'not_regex:/<[^>]*>/';

        return $this->slugRules()
            + $this->translatableRules('name', true, 200)
            + $description
            + $this->translatableRules('active_ingredient', false, 200)
            + $this->translatableRules('brand', false, 100)
            + [
                // A trashed category is not selectable: the product would be invisible from day one.
                'category_id' => ['required', 'integer', Rule::exists('categories', 'id')->whereNull('deleted_at')],
                'price' => ['required', 'decimal:0,2', 'min:0.01', 'max:99999999.99'],
                'compare_at_price' => ['sometimes', 'nullable', 'decimal:0,2', 'gt:price', 'max:99999999.99'],
                'dosage_form' => ['required', Rule::enum(DosageForm::class)],
                'target_group' => ['required', Rule::enum(TargetGroup::class)],
                'requires_prescription' => ['sometimes', 'boolean'],
                'in_stock' => ['sometimes', 'boolean'],
                'is_best_seller' => ['sometimes', 'boolean'],
                'is_new' => ['sometimes', 'boolean'],
                'is_active' => ['sometimes', 'boolean'],
                'image' => ['sometimes', 'nullable', 'file', 'image', 'mimes:jpg,jpeg,png,webp', 'extensions:jpg,jpeg,png,webp', 'max:4096'],
                'remove_image' => ['sometimes', 'boolean'],
            ];
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return ['compare_at_price.gt' => __('catalog.compare_at_must_exceed_price')];
    }

    /** @return array<string, array<int, mixed>> */
    protected function slugRules(): array
    {
        // Unique across trashed products too: a soft-deleted slug stays reserved until it is force-deleted.
        return ['slug' => ['required', 'string', 'max:120', 'regex:'.Category::SLUG_PATTERN, Rule::unique('products', 'slug')]];
    }
}
