<?php

namespace Tests\Feature\Orders;

use App\Enums\OrderSource;
use App\Enums\OrderStatus;
use App\Models\AuditLog;
use App\Models\Customer;
use App\Models\Order;
use App\Models\Product;
use App\Models\Setting;
use App\Services\Settings\SettingService;
use Tests\Concerns\ActsAsStaff;
use Tests\Concerns\BuildsOrders;
use Tests\TestCase;

class AdminManualOrderTest extends TestCase
{
    use ActsAsStaff, BuildsOrders;

    private const URL = '/api/v1/admin/orders';

    protected function setUp(): void
    {
        parent::setUp();
        $this->seedRoles();
    }

    private function setting(string $key, mixed $value): void
    {
        Setting::query()->updateOrCreate(['group' => 'platform', 'key' => $key], ['value' => $value]);
        app(SettingService::class)->clearCache();
    }

    /** @param  list<array{0: Product, 1: int}>  $lines */
    private function body(array $lines, array $overrides = []): array
    {
        return array_replace([
            'name' => 'Walk In Customer',
            'phone' => '010 1234 5678',
            'address' => '5 Phone Order St, Cairo',
            'notes' => 'By phone',
            'items' => array_map(fn (array $l): array => ['product_id' => $l[0]->id, 'quantity' => $l[1]], $lines),
        ], $overrides);
    }

    public function test_creates_a_manual_order_attributed_to_the_admin(): void
    {
        $this->setting('default_delivery_fee', '20.00');
        $actor = $this->superAdmin();
        $a = $this->product(['price' => '10.10']);
        $b = $this->product(['price' => '0.20']);

        $response = $this->as($actor)->postJson(self::URL, $this->body([[$a, 3], [$b, 1]], ['admin_notes' => 'Phoned in']))->assertCreated();

        $response->assertJsonPath('data.source', 'manual')
            ->assertJsonPath('data.status.value', 'new')
            ->assertJsonPath('data.subtotal', '30.50')
            ->assertJsonPath('data.delivery_fee', '20.00')
            ->assertJsonPath('data.total', '50.50')
            ->assertJsonPath('data.customer.phone', '+201012345678')
            ->assertJsonPath('data.admin_notes', 'Phoned in')
            ->assertJsonCount(2, 'data.items');

        $order = Order::query()->findOrFail($response->json('data.id'));
        $this->assertSame(OrderSource::Manual, $order->source);
        $this->assertSame($actor->id, $order->created_by_admin_id);
        $this->assertSame('Phoned in', $order->admin_notes);
        $this->assertSame(1, Customer::query()->where('phone', '+201012345678')->count());
        $this->assertSame($actor->id, AuditLog::query()->where('auditable_type', $order->getMorphClass())->where('auditable_id', $order->id)->where('event', 'created')->value('actor_id'));
    }

    public function test_fee_and_discount_can_be_set_at_creation(): void
    {
        $this->setting('default_delivery_fee', '20.00');
        $a = $this->product(['price' => '100.00']);
        $admin = $this->as($this->superAdmin());

        $admin->postJson(self::URL, $this->body([[$a, 1]], ['delivery_fee' => '0', 'discount_type' => 'percent', 'discount_value' => '15']))
            ->assertCreated()->assertJsonPath('data.delivery_fee', '0.00')->assertJsonPath('data.discount_amount', '15.00')->assertJsonPath('data.total', '85.00');

        $admin->postJson(self::URL, $this->body([[$a, 1]], ['discount_type' => 'fixed', 'discount_value' => '101']))
            ->assertUnprocessable()->assertJsonValidationErrors('discount_value');
        $admin->postJson(self::URL, $this->body([[$a, 1]], ['delivery_fee' => '10001']))->assertUnprocessable()->assertJsonValidationErrors('delivery_fee');
    }

    public function test_bypasses_orders_enabled_minimum_and_expected_prices(): void
    {
        $this->setting('orders_enabled', false);
        $this->setting('min_order_amount', '1000.00');
        $a = $this->product(['price' => '10.00']);

        $this->as($this->superAdmin())->postJson(self::URL, $this->body([[$a, 1]]))->assertCreated()->assertJsonPath('data.subtotal', '10.00');
    }

    public function test_still_rejects_hidden_and_out_of_stock_products(): void
    {
        $hidden = $this->product(['is_active' => false]);
        $soldOut = $this->product(['in_stock' => false]);
        $admin = $this->as($this->superAdmin());

        $response = $admin->postJson(self::URL, $this->body([[$hidden, 1], [$soldOut, 1]]))->assertUnprocessable();

        $response->assertJsonPath('data.code', 'PRODUCTS_UNAVAILABLE');
        $this->assertEqualsCanonicalizing([
            ['product_id' => $hidden->id, 'reason' => 'hidden'],
            ['product_id' => $soldOut->id, 'reason' => 'out_of_stock'],
        ], $response->json('data.lines'));
        $this->assertSame(0, Order::query()->count());
    }

    public function test_customer_fields_follow_the_storefront_rules(): void
    {
        $a = $this->product();
        $admin = $this->as($this->superAdmin());

        $admin->postJson(self::URL, $this->body([[$a, 1]], ['phone' => '0221234567']))->assertUnprocessable()->assertJsonValidationErrors('phone');
        $admin->postJson(self::URL, $this->body([[$a, 1]], ['name' => '<b>x</b>']))->assertUnprocessable()->assertJsonValidationErrors('name');
        $admin->postJson(self::URL, $this->body([[$a, 1]], ['address' => 'abc']))->assertUnprocessable()->assertJsonValidationErrors('address');
        $admin->postJson(self::URL, $this->body([[$a, 1]], ['items' => []]))->assertUnprocessable()->assertJsonValidationErrors('items');
        $admin->postJson(self::URL, $this->body([[$a, 1], [$a, 2]]))->assertUnprocessable()->assertJsonValidationErrors('items.1.product_id');
        $admin->postJson(self::URL, $this->body([[$a, 100]]))->assertUnprocessable()->assertJsonValidationErrors('items.0.quantity');
        // Arabic-Indic digits are normalized exactly like the storefront.
        $admin->postJson(self::URL, $this->body([[$a, 1]], ['phone' => '٠١٠١٢٣٤٥٦٧٨']))->assertCreated()->assertJsonPath('data.customer.phone', '+201012345678');
    }

    public function test_the_client_cannot_inject_source_status_or_prices(): void
    {
        $a = $this->product(['price' => '10.00']);

        $response = $this->as($this->superAdmin())->postJson(self::URL, $this->body([[$a, 1]], [
            'source' => 'website', 'status' => 'delivered', 'total' => '0.01', 'created_by_admin_id' => 9999, 'number' => 'HACK-1',
        ]))->assertCreated();

        $order = Order::query()->findOrFail($response->json('data.id'));
        $this->assertSame(OrderSource::Manual, $order->source);
        $this->assertSame(OrderStatus::New, $order->status);
        $this->assertSame('10.00', $order->subtotal);
        $this->assertStringStartsWith('YP-', $order->number);
    }

    public function test_idempotency_key_replays_the_same_order_and_rejects_a_different_body(): void
    {
        $a = $this->product(['price' => '10.00']);
        $actor = $this->superAdmin();
        $headers = ['Idempotency-Key' => 'manual-key-0001'];

        $first = $this->as($actor)->postJson(self::URL, $this->body([[$a, 1]]), $headers)->assertCreated();
        $replay = $this->as($actor)->postJson(self::URL, $this->body([[$a, 1]]), $headers)->assertOk();

        $this->assertSame($first->json('data.id'), $replay->json('data.id'));
        $this->assertSame($first->json('data.number'), $replay->json('data.number'));
        $this->assertSame(1, Order::query()->count());

        // A different body, including admin-only fields, is a conflict and creates nothing.
        $this->as($actor)->postJson(self::URL, $this->body([[$a, 2]]), $headers)->assertStatus(409)->assertJsonPath('data.code', 'IDEMPOTENCY_CONFLICT');
        $this->as($actor)->postJson(self::URL, $this->body([[$a, 1]], ['delivery_fee' => '99']), $headers)->assertStatus(409);
        $this->assertSame(1, Order::query()->count());
    }

    public function test_idempotency_keys_are_scoped_per_admin_and_apart_from_the_storefront(): void
    {
        $a = $this->product(['price' => '10.00']);
        $headers = ['Idempotency-Key' => 'shared-key-0001'];

        $one = $this->as($this->superAdmin())->postJson(self::URL, $this->body([[$a, 1]]), $headers)->assertCreated();
        // Another admin reusing the same key string gets its own order, not the first admin's.
        $two = $this->as($this->superAdmin())->postJson(self::URL, $this->body([[$a, 1]]), $headers)->assertCreated();
        // So does the public checkout (which, unlike manual orders, needs orders enabled with a number).
        $this->setting('orders_enabled', true);
        $this->setting('orders_whatsapp_phone', '+201001112223');
        $store = $this->postJson('/api/v1/storefront/orders', [
            'name' => 'Web Customer', 'phone' => '01012345678', 'address' => '12 Tahrir St, Cairo',
            'items' => [['product_id' => $a->id, 'quantity' => 1, 'expected_unit_price' => '10.00']],
        ], $headers)->assertCreated();

        $numbers = [$one->json('data.number'), $two->json('data.number'), $store->json('data.number')];
        $this->assertNotContains(null, $numbers);
        $this->assertCount(3, array_unique($numbers), 'three distinct orders');
        $this->assertNotSame($one->json('data.id'), $two->json('data.id'));
        $this->assertSame(3, Order::query()->count());
    }

    public function test_a_malformed_idempotency_key_is_rejected(): void
    {
        $a = $this->product();

        $this->as($this->superAdmin())->postJson(self::URL, $this->body([[$a, 1]]), ['Idempotency-Key' => 'short'])
            ->assertUnprocessable()->assertJsonValidationErrors('idempotency_key');
    }
}
