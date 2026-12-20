<?php

namespace App\Support\Orders;

use App\Enums\DiscountType;
use Illuminate\Validation\ValidationException;
use InvalidArgumentException;

/** Pure bcmath order maths (no floats). All inputs are non-negative decimal strings / ints. */
final class OrderTotals
{
    private const SCALE = 2;

    /** Non-negative, at most 2 decimals, fits decimal(12,2). */
    private const MONEY_PATTERN = '/^\d{1,10}(\.\d{1,2})?$/';

    private const MIN_QUANTITY = 1;

    private const MAX_QUANTITY = 99;

    /**
     * @param  list<array{unit_price: string, quantity: int}>  $lines
     *
     * @throws ValidationException (field `discount_value`) when the discount is malformed, incomplete or out of range.
     * @throws ValidationException (field `items`) when the subtotal or total does not fit decimal(12,2).
     * @throws InvalidArgumentException when a line price, quantity or the delivery fee is malformed (programmer error).
     */
    public static function calculate(array $lines, ?DiscountType $type, ?string $value, string $deliveryFee): TotalsResult
    {
        $subtotal = self::money('0');
        $lineTotals = [];

        $deliveryFee = self::assertMoney($deliveryFee, 'delivery_fee');

        foreach ($lines as $line) {
            $unitPrice = self::assertMoney($line['unit_price'], 'unit_price');
            $quantity = $line['quantity'];

            if (! is_int($quantity) || $quantity < self::MIN_QUANTITY || $quantity > self::MAX_QUANTITY) {
                throw new InvalidArgumentException('quantity must be an integer between 1 and 99.');
            }

            $lineTotal = self::money(bcmul($unitPrice, (string) $quantity, 4));
            $lineTotals[] = ['line_total' => $lineTotal];
            $subtotal = bcadd($subtotal, $lineTotal, self::SCALE);
        }

        $discount = self::discountAmount($subtotal, $type, $value);
        $fee = self::money($deliveryFee);
        $total = bcadd(bcsub($subtotal, $discount, self::SCALE), $fee, self::SCALE);

        // The stored columns are decimal(12,2): refuse anything that would not fit.
        foreach ([$subtotal, $total] as $amount) {
            if (bccomp($amount, '9999999999.99', self::SCALE) > 0) {
                throw ValidationException::withMessages(['items' => [__('orders.total_too_large')]]);
            }
        }

        return new TotalsResult($subtotal, $discount, $fee, $total, $lineTotals);
    }

    private static function discountAmount(string $subtotal, ?DiscountType $type, ?string $value): string
    {
        if ($type === null && $value === null) {
            return self::money('0');
        }

        if ($type === null || $value === null) {
            throw ValidationException::withMessages(['discount_value' => [__('orders.discount_incomplete')]]);
        }

        $number = trim($value);

        if (preg_match(self::MONEY_PATTERN, $number) !== 1) {
            throw self::outOfRange();
        }

        if ($type === DiscountType::Percent) {
            if (bccomp($number, '100', self::SCALE) > 0) {
                throw self::outOfRange();
            }

            // value has at most 2 decimals, so subtotal x value is exact at scale 4; round half-up afterwards.
            return self::money(bcdiv(bcmul($subtotal, $number, 4), '100', 6));
        }

        if (bccomp($number, $subtotal, self::SCALE) > 0) {
            throw self::outOfRange();
        }

        return self::money($number);
    }

    private static function assertMoney(string $value, string $field): string
    {
        if (preg_match(self::MONEY_PATTERN, $value) !== 1) {
            throw new InvalidArgumentException("{$field} must be a non-negative decimal with at most 2 decimals.");
        }

        return $value;
    }

    /** Half-up rounding to 2 decimals for non-negative values (bcdiv/bcadd truncate, so add 0.005 first). */
    private static function money(string $value): string
    {
        return bcadd(bcadd($value, '0.005', 6), '0', self::SCALE);
    }

    private static function outOfRange(): ValidationException
    {
        return ValidationException::withMessages(['discount_value' => [__('orders.discount_out_of_range')]]);
    }
}
