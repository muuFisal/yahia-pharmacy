<?php

namespace App\Http\Requests\Concerns;

use App\Enums\DiscountType;
use App\Support\EgyptianPhone;
use Closure;
use Illuminate\Validation\Rule;

/** Customer and cart-line rules shared by the storefront checkout and the admin manual order. */
trait ValidatesOrderInput
{
    public const MAX_LINES = 50;

    public const PLAIN_TEXT = 'not_regex:/<[^>]*>/';

    public const MONEY = 'regex:/^\d{1,10}(\.\d{1,2})?$/';

    /** Arabic-Indic (٠-٩) and Persian (۰-۹) digits become ASCII so the phone validates and normalizes. */
    protected function normalizedPhoneInput(): mixed
    {
        $phone = $this->input('phone');

        return is_string($phone) ? strtr($phone, [
            '٠' => '0', '١' => '1', '٢' => '2', '٣' => '3', '٤' => '4', '٥' => '5', '٦' => '6', '٧' => '7', '٨' => '8', '٩' => '9',
            '۰' => '0', '۱' => '1', '۲' => '2', '۳' => '3', '۴' => '4', '۵' => '5', '۶' => '6', '۷' => '7', '۸' => '8', '۹' => '9',
        ]) : $phone;
    }

    /** @return array<string, array<int, mixed>> */
    protected function customerRules(): array
    {
        return [
            'name' => ['required', 'string', 'min:2', 'max:120', self::PLAIN_TEXT],
            'phone' => ['required', 'string', 'max:30', function (string $attribute, mixed $value, Closure $fail): void {
                if (! is_string($value) || ! EgyptianPhone::isValid($value)) {
                    $fail(__('orders.invalid_phone'));
                }
            }],
            'address' => ['required', 'string', 'min:5', 'max:500', self::PLAIN_TEXT],
            'notes' => ['nullable', 'string', 'max:1000', self::PLAIN_TEXT],
        ];
    }

    /**
     * @param  bool  $required  false makes the whole `items` section optional (partial updates)
     * @return array<string, array<int, mixed>>
     */
    protected function lineRules(bool $required = true): array
    {
        return [
            'items' => [$required ? 'required' : 'sometimes', 'array', 'min:1', 'max:'.self::MAX_LINES],
            'items.*' => ['required', 'array'],
            'items.*.product_id' => ['required', 'integer', 'min:1', 'distinct'],
            'items.*.quantity' => ['required', 'integer', 'min:1', 'max:99'],
        ];
    }

    /**
     * Admin-set money sections. The discount range itself is checked against the subtotal by OrderTotals.
     *
     * @return array<string, array<int, mixed>>
     */
    protected function adminPricingRules(bool $partial): array
    {
        $fee = $partial ? ['sometimes', 'required'] : ['nullable'];

        return [
            'delivery_fee' => [...$fee, 'numeric', 'between:0,10000', self::MONEY],
            'discount_type' => [...($partial ? ['sometimes'] : []), 'nullable', Rule::enum(DiscountType::class)],
            'discount_value' => [...($partial ? ['sometimes'] : []), 'nullable', self::MONEY],
        ];
    }
}
