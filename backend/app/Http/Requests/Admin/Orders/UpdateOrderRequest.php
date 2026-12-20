<?php

namespace App\Http\Requests\Admin\Orders;

use App\Http\Requests\Concerns\ValidatesOrderInput;
use Illuminate\Foundation\Http\FormRequest;

/** Every section is optional; a section that is sent replaces the stored one. There is no unit_price field: prices are never edited. */
class UpdateOrderRequest extends FormRequest
{
    use ValidatesOrderInput;

    public function authorize(): bool
    {
        return true;
    }

    /**
     * Each entry names either a stored line (`order_item_id`, only its quantity changes) or a product to add (`product_id`).
     *
     * @return array<string, array<int, mixed>>
     */
    private function editLineRules(): array
    {
        return [
            'items' => ['sometimes', 'array', 'min:1', 'max:'.self::MAX_LINES],
            'items.*' => ['required', 'array'],
            'items.*.order_item_id' => ['nullable', 'integer', 'min:1', 'distinct', 'required_without:items.*.product_id', 'prohibits:items.*.product_id'],
            'items.*.product_id' => ['nullable', 'integer', 'min:1', 'distinct', 'required_without:items.*.order_item_id'],
            'items.*.quantity' => ['required', 'integer', 'min:1', 'max:99'],
        ];
    }

    /** @return array<string, array<int, mixed>> */
    public function rules(): array
    {
        return [
            ...$this->editLineRules(),
            ...$this->adminPricingRules(partial: true),
            'address' => ['sometimes', 'required', 'string', 'min:5', 'max:500', self::PLAIN_TEXT],
            'notes' => ['sometimes', 'nullable', 'string', 'max:1000', self::PLAIN_TEXT],
            'admin_notes' => ['sometimes', 'nullable', 'string', 'max:2000', self::PLAIN_TEXT],
        ];
    }
}
