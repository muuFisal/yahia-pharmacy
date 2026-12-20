<?php

namespace Tests\Unit;

use App\Enums\DiscountType;
use App\Support\Orders\OrderTotals;
use App\Support\Orders\TotalsResult;
use Illuminate\Validation\ValidationException;
use InvalidArgumentException;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class OrderTotalsTest extends TestCase
{
    /** @param list<array{unit_price: string, quantity: int}> $lines */
    private function calc(array $lines, ?DiscountType $type = null, ?string $value = null, string $fee = '0.00'): TotalsResult
    {
        return OrderTotals::calculate($lines, $type, $value, $fee);
    }

    public function test_sums_are_exact(): void
    {
        $r = $this->calc([['unit_price' => '19.99', 'quantity' => 3]]);
        $this->assertSame('59.97', $r->subtotal);
        $this->assertSame('59.97', $r->lines[0]['line_total']);
        $this->assertSame('59.97', $r->total);

        $r = $this->calc([['unit_price' => '0.10', 'quantity' => 1], ['unit_price' => '0.20', 'quantity' => 1]]);
        $this->assertSame('0.30', $r->subtotal);
        $this->assertSame('0.30', $r->total);
    }

    public function test_no_discount_gives_zero_amount(): void
    {
        $r = $this->calc([['unit_price' => '10.00', 'quantity' => 2]]);
        $this->assertSame('0.00', $r->discount_amount);
        $this->assertSame('0.00', $r->delivery_fee);
    }

    public function test_percent_discounts(): void
    {
        $lines = [['unit_price' => '80.00', 'quantity' => 1]];

        $this->assertSame('0.00', $this->calc($lines, DiscountType::Percent, '0')->discount_amount);
        $this->assertSame('10.00', $this->calc($lines, DiscountType::Percent, '12.5')->discount_amount);

        $full = $this->calc($lines, DiscountType::Percent, '100', '15.00');
        $this->assertSame('80.00', $full->discount_amount);
        $this->assertSame('15.00', $full->total);
    }

    public function test_percent_rounds_half_up(): void
    {
        $r = $this->calc([['unit_price' => '10.05', 'quantity' => 1]], DiscountType::Percent, '50');
        $this->assertSame('5.03', $r->discount_amount);
        $this->assertSame('5.02', $r->total);
    }

    public function test_fixed_discount_equal_to_subtotal_is_allowed(): void
    {
        $r = $this->calc([['unit_price' => '25.50', 'quantity' => 2]], DiscountType::Fixed, '51.00', '10.00');
        $this->assertSame('51.00', $r->discount_amount);
        $this->assertSame('10.00', $r->total);
    }

    public function test_fixed_discount_above_subtotal_is_rejected(): void
    {
        $this->assertDiscountRejected(fn () => $this->calc([['unit_price' => '25.50', 'quantity' => 2]], DiscountType::Fixed, '51.01'));
    }

    public function test_percent_above_100_is_rejected(): void
    {
        $this->assertDiscountRejected(fn () => $this->calc([['unit_price' => '10.00', 'quantity' => 1]], DiscountType::Percent, '101'));
    }

    public function test_negative_discount_is_rejected(): void
    {
        $this->assertDiscountRejected(fn () => $this->calc([['unit_price' => '10.00', 'quantity' => 1]], DiscountType::Fixed, '-1'));
    }

    public function test_delivery_fee_is_added_after_the_discount(): void
    {
        $r = $this->calc([['unit_price' => '100.00', 'quantity' => 1]], DiscountType::Percent, '10', '20.00');
        $this->assertSame('100.00', $r->subtotal);
        $this->assertSame('10.00', $r->discount_amount);
        $this->assertSame('20.00', $r->delivery_fee);
        $this->assertSame('110.00', $r->total);
    }

    public function test_discount_without_a_type_or_value_is_ignored(): void
    {
        $r = $this->calc([['unit_price' => '10.00', 'quantity' => 1]], null, null);
        $this->assertSame('0.00', $r->discount_amount);
    }

    public function test_type_without_value_or_value_without_type_is_rejected(): void
    {
        foreach ([[DiscountType::Fixed, null], [null, '5.00']] as [$type, $value]) {
            try {
                $this->calc([['unit_price' => '10.00', 'quantity' => 1]], $type, $value);
                $this->fail('Expected ValidationException');
            } catch (ValidationException $e) {
                $this->assertSame(__('orders.discount_incomplete'), $e->errors()['discount_value'][0]);
            }
        }
    }

    /** @return array<string, array{string}> */
    public static function badDiscountValues(): array
    {
        return ['three decimals' => ['1.005'], 'percent epsilon' => ['100.0000001'], 'letters' => ['abc'], 'empty' => [''], 'exponent' => ['1e2'], 'oversized' => ['12345678901'], 'trailing dot' => ['5.']];
    }

    #[DataProvider('badDiscountValues')]
    public function test_malformed_discount_values_are_rejected(string $value): void
    {
        foreach ([DiscountType::Fixed, DiscountType::Percent] as $type) {
            $this->assertDiscountRejected(fn () => $this->calc([['unit_price' => '10.00', 'quantity' => 1]], $type, $value));
        }
    }

    /** @return array<string, array{string, int}> */
    public static function badLines(): array
    {
        return [
            'negative price' => ['-1.00', 1],
            'three decimals' => ['1.005', 1],
            'letters' => ['abc', 1],
            'empty price' => ['', 1],
            'oversized price' => ['12345678901.00', 1],
            'zero quantity' => ['1.00', 0],
            'negative quantity' => ['1.00', -1],
            'quantity 100' => ['1.00', 100],
        ];
    }

    #[DataProvider('badLines')]
    public function test_malformed_lines_throw_invalid_argument(string $price, int $quantity): void
    {
        $this->expectException(InvalidArgumentException::class);
        $this->calc([['unit_price' => $price, 'quantity' => $quantity]]);
    }

    public function test_non_integer_quantity_throws(): void
    {
        $this->expectException(InvalidArgumentException::class);
        $this->calc([['unit_price' => '1.00', 'quantity' => '2']]);
    }

    /** @return array<string, array{string}> */
    public static function badFees(): array
    {
        return ['negative' => ['-5.00'], 'three decimals' => ['1.005'], 'letters' => ['x'], 'oversized' => ['99999999999.00']];
    }

    #[DataProvider('badFees')]
    public function test_malformed_delivery_fee_throws(string $fee): void
    {
        $this->expectException(InvalidArgumentException::class);
        $this->calc([['unit_price' => '1.00', 'quantity' => 1]], null, null, $fee);
    }

    public function test_half_cent_boundary_on_a_percent_discount_rounds_up(): void
    {
        // 0.01 x 50% = 0.005 -> 0.01 (half-up); 0.03 x 50% = 0.015 -> 0.02.
        $this->assertSame('0.01', $this->calc([['unit_price' => '0.01', 'quantity' => 1]], DiscountType::Percent, '50')->discount_amount);
        $this->assertSame('0.02', $this->calc([['unit_price' => '0.03', 'quantity' => 1]], DiscountType::Percent, '50')->discount_amount);
        $this->assertSame('0.00', $this->calc([['unit_price' => '0.01', 'quantity' => 1]], DiscountType::Percent, '49.99')->discount_amount);
    }

    public function test_values_near_the_cap_are_exact(): void
    {
        $r = $this->calc([['unit_price' => '9999999999.99', 'quantity' => 1]], null, null, '0.00');
        $this->assertSame('9999999999.99', $r->total);

        $r = $this->calc([['unit_price' => '99999999.99', 'quantity' => 99]], DiscountType::Fixed, '0.01', '0.01');
        $this->assertSame('9899999999.01', $r->subtotal);
        $this->assertSame('9899999999.01', $r->total);
    }

    public function test_totals_that_overflow_the_column_are_a_validation_error_on_items(): void
    {
        try {
            $this->calc([['unit_price' => '99999999.99', 'quantity' => 99], ['unit_price' => '99999999.99', 'quantity' => 99]]);
            $this->fail('Expected ValidationException');
        } catch (ValidationException $e) {
            $this->assertSame(__('orders.total_too_large'), $e->errors()['items'][0]);
        }
    }

    public function test_new_order_messages_exist_in_both_locales(): void
    {
        foreach (['discount_incomplete', 'discount_out_of_range', 'total_too_large'] as $key) {
            foreach (['ar', 'en'] as $locale) {
                $this->assertNotSame("orders.{$key}", trans("orders.{$key}", [], $locale), "{$key} {$locale}");
            }
        }
    }

    private function assertDiscountRejected(callable $call): void
    {
        try {
            $call();
            $this->fail('Expected ValidationException');
        } catch (ValidationException $e) {
            $this->assertArrayHasKey('discount_value', $e->errors());
            $this->assertSame(__('orders.discount_out_of_range'), $e->errors()['discount_value'][0]);
        }
    }
}
