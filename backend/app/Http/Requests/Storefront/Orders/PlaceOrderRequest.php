<?php

namespace App\Http\Requests\Storefront\Orders;

use App\Http\Requests\Concerns\ValidatesOrderInput;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Arr;

class PlaceOrderRequest extends FormRequest
{
    use ValidatesOrderInput;

    public function authorize(): bool
    {
        return true;
    }

    /** Arabic-Indic (٠-٩) and Persian (۰-۹) digits become ASCII before validation; the key header joins the validated data. */
    protected function prepareForValidation(): void
    {
        $this->merge([
            'phone' => $this->normalizedPhoneInput(),
            'idempotency_key' => $this->header('Idempotency-Key'),
        ]);
    }

    /** @return array<string, array<int, mixed>> */
    public function rules(): array
    {
        $rules = array_merge($this->customerRules(), $this->lineRules());
        $rules['items.*.expected_unit_price'] = ['required', self::MONEY];
        $rules['idempotency_key'] = ['nullable', 'string', 'regex:/^[\x21-\x7E]{8,100}$/D'];

        return $rules;
    }

    public function idempotencyKey(): ?string
    {
        $key = $this->validated('idempotency_key');

        return is_string($key) && $key !== '' ? $key : null;
    }

    /** @return array<string, mixed> the validated body without the Idempotency-Key header */
    public function payload(): array
    {
        return Arr::except($this->validated(), ['idempotency_key']);
    }
}
