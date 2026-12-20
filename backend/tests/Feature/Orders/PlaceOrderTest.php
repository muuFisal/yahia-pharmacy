<?php

namespace Tests\Feature\Orders;

use App\Exceptions\Orders\OrderRejectedException;
use App\Models\AuditLog;
use App\Models\Category;
use App\Models\Customer;
use App\Models\Order;
use App\Models\OrderIdempotencyKey;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\Setting;
use App\Services\Settings\SettingService;
use Illuminate\Contracts\Debug\ExceptionHandler;
use Illuminate\Testing\TestResponse;
use Tests\Concerns\ActsAsStaff;
use Tests\TestCase;

class PlaceOrderTest extends TestCase
{
    use ActsAsStaff;

    private const URL = '/api/v1/storefront/orders';

    protected function setUp(): void
    {
        parent::setUp();
        $this->seedRoles();
        // Orders fail closed: a shop takes storefront orders only when enabled AND a WhatsApp number is set.
        $this->setting('orders_enabled', true);
        $this->setting('orders_whatsapp_phone', '+201001112223');
    }

    private function setting(string $key, mixed $value): void
    {
        Setting::query()->updateOrCreate(['group' => 'platform', 'key' => $key], ['value' => $value]);
        app(SettingService::class)->clearCache();
    }

    private function product(array $attributes = [], ?Category $category = null): Product
    {
        return Product::factory()->for($category ?? Category::factory()->create())->create($attributes);
    }

    /** @param  list<array{0: Product, 1: int}>  $lines */
    private function body(array $lines, array $overrides = []): array
    {
        return array_replace([
            'name' => 'Mona Ali',
            'phone' => '01012345678',
            'address' => '12 Tahrir St, Cairo',
            'notes' => 'Ring twice',
            'items' => array_map(fn (array $l): array => [
                'product_id' => $l[0]->id,
                'quantity' => $l[1],
                'expected_unit_price' => (string) $l[0]->price,
            ], $lines),
        ], $overrides);
    }

    private function place(array $body, array $headers = []): TestResponse
    {
        return $this->postJson(self::URL, $body, $headers);
    }

    public function test_places_an_order_at_database_prices(): void
    {
        $this->setting('default_delivery_fee', '25.00');
        $this->setting('currency_label', ['ar' => 'ج.م', 'en' => 'EGP']);
        $this->setting('orders_whatsapp_phone', '+201001112223');
        $a = $this->product(['price' => '10.10', 'name' => ['ar' => 'أ', 'en' => 'Alpha'], 'requires_prescription' => true]);
        $b = $this->product(['price' => '0.20']);

        $response = $this->place($this->body([[$a, 3], [$b, 1]]), ['Accept-Language' => 'en'])->assertCreated();

        $response->assertJsonPath('data.number', 'YP-000001')
            ->assertJsonPath('data.subtotal', '30.50')
            ->assertJsonPath('data.delivery_fee', '25.00')
            ->assertJsonPath('data.total', '55.50')
            ->assertJsonPath('data.customer.phone', '+201012345678')
            ->assertJsonPath('data.customer.name', 'Mona Ali')
            ->assertJsonPath('data.currency_label_display', 'EGP')
            ->assertJsonPath('data.orders_whatsapp_phone', '+201001112223')
            ->assertJsonPath('data.lines.0.name_display', 'Alpha')
            ->assertJsonPath('data.lines.0.unit_price', '10.10')
            ->assertJsonPath('data.lines.0.line_total', '30.30')
            ->assertJsonPath('data.lines.0.requires_prescription', true)
            ->assertJsonPath('data.lines.1.line_total', '0.20');

        $order = Order::query()->with('items')->sole();
        $this->assertSame('website', $order->source->value);
        $this->assertSame('new', $order->status->value);
        $this->assertSame('55.50', $order->total);
        $this->assertSame('+201012345678', $order->customer_phone);
        $this->assertSame(['ar' => 'أ', 'en' => 'Alpha'], $order->items[0]->product_name);
        $this->assertSame(1, Customer::query()->count());
        $this->assertSame($order->customer_id, Customer::query()->sole()->id);
    }

    public function test_phone_spellings_upsert_the_same_customer(): void
    {
        $p = $this->product();

        $this->place($this->body([[$p, 1]], ['name' => 'First', 'address' => 'Old address 1', 'phone' => '01012345678']))->assertCreated();
        $this->place($this->body([[$p, 1]], ['name' => 'Second', 'address' => 'New address 2', 'phone' => '+201012345678']))->assertCreated();
        $this->place($this->body([[$p, 1]], ['name' => 'Third', 'address' => 'Newest address 3', 'phone' => '٠١٠١٢٣٤٥٦٧٨']))->assertCreated();

        $customer = Customer::query()->sole();
        $this->assertSame('+201012345678', $customer->phone);
        $this->assertSame('Third', $customer->name);
        $this->assertSame('Newest address 3', $customer->last_address);
        $this->assertSame(
            ['First', 'Second', 'Third'],
            Order::query()->orderBy('id')->pluck('customer_name')->all(),
        );
        $this->assertSame('Old address 1', Order::query()->orderBy('id')->first()->address);
    }

    public function test_restores_a_soft_deleted_customer(): void
    {
        $customer = Customer::factory()->create(['phone' => '+201012345678']);
        $customer->delete();
        $p = $this->product();

        $this->place($this->body([[$p, 1]]))->assertCreated();

        $this->assertNull($customer->fresh()->deleted_at);
        $this->assertSame(1, Customer::query()->count());
    }

    public function test_client_price_is_never_stored(): void
    {
        $p = $this->product(['price' => '100.00']);
        $body = $this->body([[$p, 2]]);
        $body['items'][0]['expected_unit_price'] = '1.00';

        $this->place($body)->assertStatus(422)->assertJsonPath('data.code', 'PRICE_CHANGED');

        $this->assertSame(0, Order::query()->count());
        $this->assertSame(0, OrderItem::query()->count());
        $this->assertSame(0, Customer::query()->count());
    }

    public function test_price_changed_returns_422_with_per_line_diff_and_creates_nothing(): void
    {
        $a = $this->product(['price' => '50.00']);
        $b = $this->product(['price' => '20.00']);
        $body = $this->body([[$a, 1], [$b, 1]]);
        $body['items'][0]['expected_unit_price'] = '45';

        $response = $this->place($body)->assertStatus(422)
            ->assertJsonPath('status', false)
            ->assertJsonPath('code', 'PRICE_CHANGED')
            ->assertJsonPath('data.code', 'PRICE_CHANGED');

        $this->assertSame(
            [['product_id' => $a->id, 'expected_unit_price' => '45.00', 'unit_price' => '50.00']],
            $response->json('data.lines'),
        );
        $this->assertNotEmpty($response->json('message'));
        $this->assertSame(0, Order::query()->count());
        $this->assertSame(0, Customer::query()->count());

        // A trailing-zero difference is not a change.
        $body['items'][0]['expected_unit_price'] = '50';
        $this->place($body)->assertCreated();
    }

    public function test_unavailable_products_return_422_per_line(): void
    {
        $inactive = $this->product(['is_active' => false]);
        $trashed = $this->product();
        $trashed->delete();
        $outOfStock = $this->product(['in_stock' => false]);
        $hiddenCategory = $this->product([], Category::factory()->inactive()->create());
        $ok = $this->product();

        $body = $this->body([[$inactive, 1], [$trashed, 1], [$outOfStock, 1], [$hiddenCategory, 1], [$ok, 1]]);
        $body['items'][] = ['product_id' => 999999, 'quantity' => 1, 'expected_unit_price' => '1.00'];

        $response = $this->place($body)->assertStatus(422)->assertJsonPath('data.code', 'PRODUCTS_UNAVAILABLE');

        $this->assertSame([
            ['product_id' => $inactive->id, 'reason' => 'hidden'],
            ['product_id' => $trashed->id, 'reason' => 'hidden'],
            ['product_id' => $outOfStock->id, 'reason' => 'out_of_stock'],
            ['product_id' => $hiddenCategory->id, 'reason' => 'hidden'],
            ['product_id' => 999999, 'reason' => 'hidden'],
        ], $response->json('data.lines'));
        $this->assertSame(0, Order::query()->count());
    }

    public function test_quantity_bounds(): void
    {
        $items = [];
        foreach ([0, 100, -1, 1.5] as $quantity) {
            $items[] = ['product_id' => $this->product()->id, 'quantity' => $quantity, 'expected_unit_price' => '100.00'];
        }

        $response = $this->place($this->body([], ['items' => $items]))->assertStatus(422)->assertJsonPath('code', 'VALIDATION_ERROR');

        foreach (range(0, 3) as $i) {
            $this->assertArrayHasKey("items.$i.quantity", $response->json('errors'));
        }
        $this->assertSame(0, Order::query()->count());
    }

    public function test_price_expectation_format_and_bad_phone_are_rejected(): void
    {
        $p = $this->product();
        $body = $this->body([[$p, 1]], ['phone' => '0221234567']);
        $body['items'][0]['expected_unit_price'] = '1.234';

        $errors = $this->place($body)->assertStatus(422)->json('errors');

        $this->assertArrayHasKey('phone', $errors);
        $this->assertArrayHasKey('items.0.expected_unit_price', $errors);
    }

    public function test_duplicate_products_and_too_many_lines_are_rejected(): void
    {
        $p = $this->product();

        $this->assertArrayHasKey('items.1.product_id', $this->place($this->body([[$p, 1], [$p, 2]]))->assertStatus(422)->json('errors'));

        $many = [];
        for ($i = 1; $i <= 51; $i++) {
            $many[] = ['product_id' => $i, 'quantity' => 1, 'expected_unit_price' => '1.00'];
        }
        $this->assertArrayHasKey('items', $this->place($this->body([], ['items' => $many]))->assertStatus(422)->json('errors'));

        $this->assertArrayHasKey('items', $this->place($this->body([], ['items' => []]))->assertStatus(422)->json('errors'));
        $this->assertSame(0, Order::query()->count());
    }

    public function test_orders_disabled_returns_422_with_message(): void
    {
        $this->setting('orders_enabled', false);
        $this->setting('orders_disabled_message', ['ar' => 'مغلق حاليًا', 'en' => 'Closed for now']);
        $p = $this->product();

        $this->place($this->body([[$p, 1]]), ['Accept-Language' => 'en'])->assertStatus(422)
            ->assertJsonPath('code', 'ORDERS_DISABLED')
            ->assertJsonPath('data.code', 'ORDERS_DISABLED')
            ->assertJsonPath('message', 'Closed for now');

        $this->assertSame(0, Order::query()->count());
    }

    public function test_orders_fail_closed_when_the_switch_is_missing(): void
    {
        Setting::query()->where('group', 'platform')->where('key', 'orders_enabled')->delete();
        app(SettingService::class)->clearCache();
        $p = $this->product();

        $this->place($this->body([[$p, 1]]))->assertStatus(422)->assertJsonPath('code', 'ORDERS_DISABLED');
        $this->assertSame(0, Order::query()->count());
    }

    public function test_orders_fail_closed_without_a_whatsapp_number_even_when_enabled(): void
    {
        $p = $this->product();

        foreach ([null, ''] as $empty) {
            $this->setting('orders_whatsapp_phone', $empty);
            $this->place($this->body([[$p, 1]]))->assertStatus(422)->assertJsonPath('code', 'ORDERS_DISABLED');
        }

        Setting::query()->where('group', 'platform')->where('key', 'orders_whatsapp_phone')->delete();
        app(SettingService::class)->clearCache();
        $this->place($this->body([[$p, 1]]))->assertStatus(422)->assertJsonPath('code', 'ORDERS_DISABLED');
        $this->assertSame(0, Order::query()->count());
    }

    public function test_admin_manual_orders_do_not_depend_on_the_switch_or_the_number(): void
    {
        Setting::query()->where('group', 'platform')->whereIn('key', ['orders_enabled', 'orders_whatsapp_phone'])->delete();
        app(SettingService::class)->clearCache();
        $p = $this->product(['price' => '10.00']);

        $this->as($this->superAdmin())->postJson('/api/v1/admin/orders', [
            'name' => 'Phone Customer', 'phone' => '01012345678', 'address' => '12 Tahrir St, Cairo',
            'items' => [['product_id' => $p->id, 'quantity' => 1]],
        ])->assertCreated();
    }

    public function test_below_minimum_returns_422(): void
    {
        $this->setting('min_order_amount', '100.00');
        $p = $this->product(['price' => '40.00']);

        $this->place($this->body([[$p, 2]]))->assertStatus(422)
            ->assertJsonPath('data.code', 'BELOW_MINIMUM')
            ->assertJsonPath('data.minimum', '100.00')
            ->assertJsonPath('data.subtotal', '80.00');

        $this->assertSame(0, Order::query()->count());
        $this->assertSame(0, Customer::query()->count());
        $this->place($this->body([[$p, 3]]))->assertCreated();
    }

    public function test_html_in_text_fields_is_rejected(): void
    {
        $p = $this->product();
        $errors = $this->place($this->body([[$p, 1]], [
            'name' => '<b>x</b>y',
            'address' => '12 <script>alert(1)</script> street',
            'notes' => 'hi <img src=x>',
        ]))->assertStatus(422)->json('errors');

        $this->assertArrayHasKey('name', $errors);
        $this->assertArrayHasKey('address', $errors);
        $this->assertArrayHasKey('notes', $errors);
        $this->assertSame(0, Order::query()->count());
    }

    public function test_idempotency_key_replays_the_same_order_and_rejects_a_different_body(): void
    {
        $p = $this->product();
        $body = $this->body([[$p, 2]]);
        $headers = ['Idempotency-Key' => 'abcd-1234-efgh'];

        $first = $this->place($body, $headers)->assertCreated();
        $replay = $this->place($body, $headers)->assertOk();

        $this->assertSame($first->json('data.number'), $replay->json('data.number'));
        $this->assertSame($first->json('data'), $replay->json('data'));
        $this->assertSame(1, Order::query()->count());
        $this->assertSame(1, OrderIdempotencyKey::query()->count());

        $other = $this->body([[$p, 3]]);
        $this->place($other, $headers)->assertStatus(409)->assertJsonPath('data.code', 'IDEMPOTENCY_CONFLICT');
        $this->assertSame(1, Order::query()->count());

        // Same intent spelled differently (phone, price format) is the same fingerprint.
        $same = $body;
        $same['phone'] = '+201012345678';
        $same['items'][0]['expected_unit_price'] = '100';
        $this->place($same, $headers)->assertOk();
        $this->assertSame(1, Order::query()->count());
    }

    public function test_invalid_idempotency_key_is_rejected(): void
    {
        $p = $this->product();

        $this->place($this->body([[$p, 1]]), ['Idempotency-Key' => 'short'])->assertStatus(422);
        $this->place($this->body([[$p, 1]]), ['Idempotency-Key' => str_repeat('k', 101)])->assertStatus(422);
        $this->assertSame(0, Order::query()->count());
    }

    public function test_keyless_requests_create_separate_orders(): void
    {
        $p = $this->product();

        $this->place($this->body([[$p, 1]]))->assertCreated()->assertJsonPath('data.number', 'YP-000001');
        $this->place($this->body([[$p, 1]]))->assertCreated()->assertJsonPath('data.number', 'YP-000002');
    }

    public function test_throttle_returns_429(): void
    {
        for ($i = 0; $i < 5; $i++) {
            $this->place([])->assertStatus(422);
        }

        $this->place([])->assertStatus(429)->assertJsonPath('code', 'TOO_MANY_REQUESTS');
    }

    public function test_placement_query_count_is_constant_and_bounded(): void
    {
        $few = array_map(fn () => [$this->product(), 1], range(1, 3));
        $many = array_map(fn () => [$this->product(), 2], range(1, 30));
        // Warm what the first request would otherwise fill (settings payload, languages).
        $this->place($this->body($few, ['phone' => '01199999999']))->assertCreated();

        // New-customer path: a fresh phone per request.
        [$r3, $q3] = $this->countQueries(fn () => $this->place($this->body($few, ['phone' => '01011111111'])));
        [$r30, $q30] = $this->countQueries(fn () => $this->place($this->body($many, ['phone' => '01022222222'])));
        // Existing-customer path: the phones above now exist.
        [$e3, $eq3] = $this->countQueries(fn () => $this->place($this->body($few, ['phone' => '01011111111'])));
        [$e30, $eq30] = $this->countQueries(fn () => $this->place($this->body($many, ['phone' => '01022222222'])));

        foreach ([$r3, $r30, $e3, $e30] as $response) {
            $response->assertCreated();
        }
        $this->assertSame($q3, $q30, "new customer, 3 vs 30 lines: $q3 vs $q30");
        $this->assertSame($eq3, $eq30, "existing customer, 3 vs 30 lines: $eq3 vs $eq30");
        $this->assertLessThanOrEqual(13, max($q3, $q30, $eq3, $eq30), "queries: $q3 / $q30 / $eq3 / $eq30");
    }

    public function test_hourly_limit_returns_429_at_request_21(): void
    {
        for ($i = 1; $i <= 20; $i++) {
            $this->place([])->assertStatus(422);

            if ($i % 5 === 0) {
                $this->travel(61)->seconds();
            }
        }

        $this->place([])->assertStatus(429)->assertJsonPath('code', 'TOO_MANY_REQUESTS');
    }

    public function test_business_rejections_are_not_reported(): void
    {
        $this->assertFalse(app(ExceptionHandler::class)->shouldReport(new OrderRejectedException('PRICE_CHANGED')));
    }

    public function test_requires_prescription_is_snapshotted_on_the_line(): void
    {
        $p = $this->product(['requires_prescription' => true]);
        $headers = ['Idempotency-Key' => 'rx-snapshot-1'];

        $this->place($this->body([[$p, 1]]), $headers)->assertCreated()->assertJsonPath('data.lines.0.requires_prescription', true);

        $p->update(['requires_prescription' => false]);
        $this->place($this->body([[$p, 1]]), $headers)->assertOk()->assertJsonPath('data.lines.0.requires_prescription', true);

        $p->forceDelete();
        $this->place($this->body([[$p, 1]]), $headers)->assertOk()
            ->assertJsonPath('data.lines.0.requires_prescription', true)
            ->assertJsonPath('data.lines.0.product_id', null);
        $this->assertTrue(OrderItem::query()->sole()->requires_prescription);
    }

    public function test_creation_is_audited_with_the_lines(): void
    {
        $a = $this->product(['price' => '10.00']);
        $b = $this->product(['price' => '5.50']);

        $this->place($this->body([[$a, 2], [$b, 1]]))->assertCreated();

        $order = Order::query()->sole();
        $created = AuditLog::query()->where('auditable_type', $order->getMorphClass())->where('auditable_id', $order->id);
        $this->assertTrue((clone $created)->where('event', 'created')->exists());
        $lines = (clone $created)->where('event', 'lines_created')->sole()->new_values['lines'];
        $this->assertEquals([
            ['product_id' => $a->id, 'quantity' => 2, 'unit_price' => '10.00'],
            ['product_id' => $b->id, 'quantity' => 1, 'unit_price' => '5.50'],
        ], $lines);
    }
}
