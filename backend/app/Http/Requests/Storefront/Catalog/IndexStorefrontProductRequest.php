<?php

namespace App\Http\Requests\Storefront\Catalog;

use App\Enums\DosageForm;
use App\Enums\PrescriptionFilter;
use App\Enums\ProductSort;
use App\Enums\TargetGroup;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class IndexStorefrontProductRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, array<int, mixed>> */
    public function rules(): array
    {
        $maxPrice = ['nullable', 'numeric', 'min:0', 'max:99999999.99'];

        if ($this->filled('min_price')) {
            $maxPrice[] = 'gte:min_price';
        }

        return [
            'category' => ['nullable', 'string', 'max:120'],
            'dosage_form' => ['nullable', 'array', 'max:'.count(DosageForm::cases())],
            'dosage_form.*' => ['required', 'string', Rule::enum(DosageForm::class)],
            'target_group' => ['nullable', 'array', 'max:'.count(TargetGroup::cases())],
            'target_group.*' => ['required', 'string', Rule::enum(TargetGroup::class)],
            'prescription' => ['nullable', Rule::enum(PrescriptionFilter::class)],
            'offers' => ['nullable', 'boolean'],
            'min_price' => ['nullable', 'numeric', 'min:0', 'max:99999999.99'],
            'max_price' => $maxPrice,
            'search' => ['nullable', 'string', 'max:100'],
            'sort' => ['nullable', 'string', Rule::enum(ProductSort::class)],
            'page' => ['nullable', 'integer', 'min:1', 'max:100000'],
            // Larger values are capped by the service, not rejected.
            'per_page' => ['nullable', 'integer', 'min:1'],
        ];
    }
}
