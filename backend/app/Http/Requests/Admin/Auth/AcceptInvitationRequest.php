<?php

namespace App\Http\Requests\Admin\Auth;

use App\Rules\StrongPassword;
use Illuminate\Foundation\Http\FormRequest;

class AcceptInvitationRequest extends FormRequest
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
            'code' => ['required', 'string', 'digits:'.config('admin_otp.length')],
            'password' => ['required', 'string', 'max:255', 'confirmed', StrongPassword::make()],
        ];
    }
}
