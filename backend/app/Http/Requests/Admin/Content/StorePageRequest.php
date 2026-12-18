<?php

namespace App\Http\Requests\Admin\Content;

use App\Models\Page;
use App\Support\HtmlSanitizer;
use App\Traits\HasDynamicTranslations;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StorePageRequest extends FormRequest
{
    use HasDynamicTranslations;

    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, array<int, mixed>> */
    public function rules(): array
    {
        return $this->slugRules()
            + $this->translatableRules('title', true, 150)
            + $this->translatableRules('content', false, HtmlSanitizer::MAX_LENGTH)
            + $this->translatableRules('meta_title', false, 160)
            + $this->translatableRules('meta_description', false, 320)
            + $this->commonRules();
    }

    /** @return array<string, array<int, mixed>> */
    protected function slugRules(): array
    {
        // Unique across trashed pages too: a soft-deleted slug stays reserved until it is force-deleted.
        return ['slug' => ['required', 'string', 'max:80', 'regex:'.Page::SLUG_PATTERN, Rule::unique('pages', 'slug')]];
    }

    /** @return array<string, array<int, mixed>> */
    protected function commonRules(): array
    {
        return [
            'is_published' => ['sometimes', 'boolean'],
            'sort_order' => ['sometimes', 'integer', 'min:0', 'max:65535'],
            'og_image' => ['sometimes', 'nullable', 'file', 'image', 'mimes:jpg,jpeg,png,webp', 'extensions:jpg,jpeg,png,webp', 'max:2048'],
            'og_image_remove' => ['sometimes', 'boolean'],
        ];
    }
}
