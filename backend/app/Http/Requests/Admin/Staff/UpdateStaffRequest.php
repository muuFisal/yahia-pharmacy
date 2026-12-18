<?php

namespace App\Http\Requests\Admin\Staff;

use App\Models\Language;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateStaffRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        if (is_string($this->input('email'))) {
            $this->merge(['email' => mb_strtolower(trim($this->input('email')))]);
        }
    }

    /** @return array<string, array<int, mixed>> */
    public function rules(): array
    {
        return [
            'name' => ['sometimes', 'required', 'string', 'max:150'],
            'email' => ['sometimes', 'required', 'string', 'email', 'max:255', Rule::unique('admins', 'email')->ignore((int) $this->route('id'))],
            'phone' => ['sometimes', 'nullable', 'string', 'regex:/^(\+20|0020|0)?1[0125]\d{8}$/'],
            'locale' => ['sometimes', 'required', 'string', Rule::in(Language::getActiveCodes())],
            'is_active' => ['sometimes', 'boolean'],
            'role_ids' => ['sometimes', 'required', 'array', 'min:1', 'max:20'],
            'role_ids.*' => ['integer', 'distinct', Rule::exists('roles', 'id')->whereNull('deleted_at')],
        ];
    }
}
