<?php

namespace App\Http\Requests\Admin\Auth;

use App\Models\Language;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateProfileRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, array<int, mixed>> */
    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:150'],
            'phone' => ['nullable', 'string', 'regex:/^(\+20|0020|0)?1[0125]\d{8}$/'],
            'locale' => ['sometimes', 'required', 'string', Rule::in(Language::getActiveCodes())],
        ];
    }
}
