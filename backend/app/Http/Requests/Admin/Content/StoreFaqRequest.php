<?php

namespace App\Http\Requests\Admin\Content;

use App\Traits\HasDynamicTranslations;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreFaqRequest extends FormRequest
{
    use HasDynamicTranslations;

    /** Plain text only: any tag-like sequence is rejected. */
    private const NO_HTML = 'not_regex:/<[^>]*>/';

    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, array<int, mixed>> */
    public function rules(): array
    {
        $question = $this->translatableRules('question', true, 300);
        $answer = $this->translatableRules('answer', true, 5000);
        $question['question.*'][] = self::NO_HTML;
        $answer['answer.*'][] = self::NO_HTML;

        return $question + $answer + [
            'faq_category_id' => ['nullable', 'integer', Rule::exists('faq_categories', 'id')->whereNull('deleted_at')],
            'is_active' => ['sometimes', 'boolean'],
            'sort_order' => ['sometimes', 'integer', 'min:0', 'max:65535'],
        ];
    }
}
