<?php

namespace App\Http\Requests\Admin\Auth;

use App\Rules\StrongPassword;
use Illuminate\Foundation\Http\FormRequest;

class ResetPasswordRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, array<int, mixed>> */
    public function rules(): array
    {
        return [
            'email' => ['required', 'string', 'email', 'max:255'],
            'reset_token' => ['required', 'string', 'max:128'],
            'password' => ['required', 'string', 'max:255', 'confirmed', StrongPassword::make()],
        ];
    }
}
