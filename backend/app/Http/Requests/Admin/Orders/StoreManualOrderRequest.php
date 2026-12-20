<?php

namespace App\Http\Requests\Admin\Orders;

use App\Http\Requests\Concerns\ValidatesOrderInput;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Arr;

/** Phone-in order: the storefront customer fields and lines (no expected prices) plus the admin-only pricing and notes. */
class StoreManualOrderRequest extends FormRequest
{
    use ValidatesOrderInput;

    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $this->merge(['phone' => $this->normalizedPhoneInput(), 'idempotency_key' => $this->header('Idempotency-Key')]);
    }

    /** @return array<string, array<int, mixed>> */
    public function rules(): array
    {
        return [
            ...$this->customerRules(),
            ...$this->lineRules(),
            ...$this->adminPricingRules(partial: false),
            'admin_notes' => ['nullable', 'string', 'max:2000', self::PLAIN_TEXT],
            'idempotency_key' => ['nullable', 'string', 'regex:/^[\x21-\x7E]{8,100}$/D'],
        ];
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
