<?php

namespace Tests\Feature\Orders;

use App\Enums\DiscountType;
use App\Enums\OrderSource;
use App\Enums\OrderStatus;
use App\Models\Admin;
use App\Models\Customer;
use App\Models\Order;
use App\Models\OrderIdempotencyKey;
use App\Models\OrderItem;
use App\Models\Product;
use App\Services\System\NumberSequenceService;
use Database\Seeders\NumberSequenceSeeder;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\QueryException;
use Tests\TestCase;

class OrderModelTest extends TestCase
{
    public function test_status_machine_table(): void
    {
        $allowed = [
            'new' => ['confirmed', 'cancelled'],
            'confirmed' => ['delivered', 'cancelled'],
            'delivered' => [],
            'cancelled' => [],
        ];

        foreach (OrderStatus::cases() as $from) {
            foreach (OrderStatus::cases() as $to) {
                $this->assertSame(
                    in_array($to->value, $allowed[$from->value], true),
                    $from->canTransitionTo($to),
                    "{$from->value} -> {$to->value}"
                );
            }
        }
    }

    public function test_only_new_orders_are_editable(): void
    {
        foreach (OrderStatus::cases() as $status) {
            $this->assertSame($status === OrderStatus::New, $status->isEditable());
        }
    }

    public function test_casts_round_trip_as_strings_and_enums(): void
    {
        $admin = Admin::factory()->create();
        $order = Order::factory()->create([
            'status' => OrderStatus::Confirmed,
            'source' => OrderSource::Manual,
            'created_by_admin_id' => $admin->id,
            'discount_type' => DiscountType::Percent,
            'discount_value' => '12.5',
            'subtotal' => '100',
            'discount_amount' => '12.5',
            'delivery_fee' => '20',
            'total' => '107.5',
            'confirmed_at' => now(),
            'confirmed_by' => $admin->id,
        ]);

        $fresh = Order::query()->findOrFail($order->id);
        $this->assertSame(OrderStatus::Confirmed, $fresh->status);
        $this->assertSame(OrderSource::Manual, $fresh->source);
        $this->assertSame(DiscountType::Percent, $fresh->discount_type);
        $this->assertSame('12.50', $fresh->discount_value);
        $this->assertSame('100.00', $fresh->subtotal);
        $this->assertSame('12.50', $fresh->discount_amount);
        $this->assertSame('20.00', $fresh->delivery_fee);
        $this->assertSame('107.50', $fresh->total);
        $this->assertNotNull($fresh->confirmed_at);
        $this->assertTrue($fresh->createdBy->is($admin));
    }

    public function test_relations_and_item_casts(): void
    {
        $order = Order::factory()->create();
        $product = Product::factory()->create();
        $item = OrderItem::factory()->create([
            'order_id' => $order->id,
            'product_id' => $product->id,
            'unit_price' => '19.99',
            'quantity' => 3,
            'line_total' => '59.97',
        ]);

        $fresh = OrderItem::query()->findOrFail($item->id);
        $this->assertSame('19.99', $fresh->unit_price);
        $this->assertSame('59.97', $fresh->line_total);
        $this->assertSame(3, $fresh->quantity);
        $this->assertIsArray($fresh->product_name);
        $this->assertCount(1, $order->items);
        $this->assertTrue($order->customer->is(Customer::query()->findOrFail($order->customer_id)));
        $this->assertTrue($item->order->is($order));
    }

    public function test_deleting_a_product_keeps_the_order_line_snapshot(): void
    {
        $product = Product::factory()->create();
        $item = OrderItem::factory()->create(['product_id' => $product->id]);

        $product->forceDelete();

        $this->assertNull($item->fresh()->product_id);
        $this->assertNotEmpty($item->fresh()->product_name);
    }

    public function test_customers_soft_delete_and_orders_do_not(): void
    {
        $customer = Customer::factory()->create();
        $customer->delete();
        $this->assertSoftDeleted($customer);

        $this->assertFalse(in_array(SoftDeletes::class, class_uses_recursive(Order::class), true));
    }

    public function test_a_customer_with_orders_cannot_be_force_deleted(): void
    {
        $order = Order::factory()->create();

        $this->expectException(QueryException::class);
        $order->customer()->withTrashed()->first()->forceDelete();
    }

    public function test_order_and_customer_mutations_are_audited(): void
    {
        $order = Order::factory()->create();

        $this->assertDatabaseHas('audit_logs', ['auditable_type' => $order->getMorphClass(), 'auditable_id' => $order->id, 'event' => 'created']);

        $order->update(['status' => OrderStatus::Confirmed]);
        $this->assertDatabaseHas('audit_logs', ['auditable_type' => $order->getMorphClass(), 'auditable_id' => $order->id, 'event' => 'updated']);
    }

    public function test_order_number_sequence_uses_the_configured_prefix(): void
    {
        $this->seed(NumberSequenceSeeder::class);
        $service = app(NumberSequenceService::class);

        $this->assertSame('YP-000001', $service->next('order'));
        $this->assertSame('YP-000002', $service->next('order'));
    }

    public function test_idempotency_keys_are_prunable_after_48_hours(): void
    {
        $order = Order::factory()->create();
        $make = fn (string $key, $at) => OrderIdempotencyKey::query()->create([
            'key' => $key, 'fingerprint' => str_repeat('a', 64), 'order_id' => $order->id, 'created_at' => $at,
        ]);
        $old = $make('old', now()->subHours(49));
        $recent = $make('recent', now()->subHours(47));

        $ids = (new OrderIdempotencyKey)->prunable()->pluck('id')->all();
        $this->assertSame([$old->id], $ids);
        $this->assertNotContains($recent->id, $ids);
    }

    public function test_order_enums_are_exposed_with_localized_labels(): void
    {
        $expected = [
            'order_statuses' => [4, 'new', 'جديد', 'New'],
            'order_sources' => [2, 'manual', 'يدوي', 'Manual'],
            'discount_types' => [2, 'fixed', 'مبلغ ثابت', 'Fixed amount'],
        ];

        foreach ($expected as $name => [$count, $value, $ar, $en]) {
            foreach (['ar' => $ar, 'en' => $en] as $locale => $label) {
                $response = $this->withHeader('Accept-Language', $locale)
                    ->getJson("/api/v1/system/enums/{$name}")
                    ->assertOk()
                    ->assertJsonCount($count, 'data');

                $option = collect($response->json('data'))->firstWhere('value', $value);
                $this->assertSame($label, $option['label'], "{$name} {$locale}");
            }
        }

        $this->assertSame('مؤكَّد', OrderStatus::Confirmed->label('ar'));
        $this->assertSame('تم التسليم', OrderStatus::Delivered->label('ar'));
        $this->assertSame('ملغي', OrderStatus::Cancelled->label('ar'));
        $this->assertSame('الموقع', OrderSource::Website->label('ar'));
        $this->assertSame('نسبة مئوية', DiscountType::Percent->label('ar'));
    }

    public function test_business_timezone_has_no_client_default_in_code(): void
    {
        $config = (string) file_get_contents(config_path('app.php'));

        $this->assertStringNotContainsString('Africa/Cairo', $config);
        $this->assertStringContainsString("env('APP_BUSINESS_TIMEZONE')", $config);
    }
}
