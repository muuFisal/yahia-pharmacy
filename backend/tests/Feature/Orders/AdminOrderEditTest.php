<?php

namespace Tests\Feature\Orders;

use App\Enums\DiscountType;
use App\Enums\OrderStatus;
use App\Models\AuditLog;
use App\Models\Order;
use App\Models\Product;
use Illuminate\Support\Facades\DB;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\Concerns\ActsAsStaff;
use Tests\Concerns\BuildsOrders;
use Tests\TestCase;

class AdminOrderEditTest extends TestCase
{
    use ActsAsStaff, BuildsOrders;

    private const BASE = '/api/v1/admin/orders';

    protected function setUp(): void
    {
        parent::setUp();
        $this->seedRoles();
    }

    /** @return array{order_item_id: int, quantity: int} the entry that keeps this order's line of the product */
    private function keep(Order $order, Product $product, int $quantity): array
    {
        return ['order_item_id' => $order->items()->where('product_id', $product->id)->value('id'), 'quantity' => $quantity];
    }

    private function admin(): static
    {
        return $this->as($this->superAdmin());
    }

    public function test_show_returns_the_full_detail(): void
    {
        $actor = $this->superAdmin(['name' => 'Dr Samy']);
        $a = $this->product(['price' => '10.00', 'name' => ['ar' => 'أ', 'en' => 'Alpha'], 'requires_prescription' => true]);
        $order = $this->orderWith([[$a, 2]], [
            'customer_phone' => '+201012345678', 'status' => OrderStatus::Confirmed,
            'confirmed_at' => now(), 'confirmed_by' => $actor->id, 'delivery_fee' => '5.00', 'total' => '25.00',
        ]);

        $response = $this->as($actor)->getJson(self::BASE."/{$order->id}", ['Accept-Language' => 'en'])->assertOk();

        $response->assertJsonPath('data.id', $order->id)
            ->assertJsonPath('data.number', $order->number)
            ->assertJsonPath('data.status.value', 'confirmed')
            ->assertJsonPath('data.subtotal', '20.00')
            ->assertJsonPath('data.delivery_fee', '5.00')
            ->assertJsonPath('data.total', '25.00')
            ->assertJsonPath('data.discount_type', null)
            ->assertJsonPath('data.customer.phone', '+201012345678')
            ->assertJsonPath('data.whatsapp_url', 'https://wa.me/201012345678')
            ->assertJsonPath('data.timeline.confirmed_by.id', $actor->id)
            ->assertJsonPath('data.timeline.confirmed_by.name', 'Dr Samy')
            ->assertJsonPath('data.timeline.delivered_at', null)
            ->assertJsonPath('data.allowed_transitions', ['delivered', 'cancelled'])
            ->assertJsonPath('data.items.0.name_display', 'Alpha')
            ->assertJsonPath('data.items.0.unit_price', '10.00')
            ->assertJsonPath('data.items.0.line_total', '20.00')
            ->assertJsonPath('data.items.0.product_available', true)
            ->assertJsonPath('data.items.0.requires_prescription', true);
        $this->assertIsString($response->json('data.total'));
    }

    public function test_show_flags_trashed_products_as_unavailable_and_404s_unknown_ids(): void
    {
        $p = $this->product();
        $order = $this->orderWith([[$p, 1]]);
        $p->delete();

        $this->admin()->getJson(self::BASE."/{$order->id}")->assertOk()->assertJsonPath('data.items.0.product_available', false);
        $this->admin()->getJson(self::BASE.'/999999')->assertNotFound();
    }

    public function test_show_query_count_does_not_grow_with_lines(): void
    {
        $staff = $this->superAdmin();
        $few = $this->orderWith([[$this->product(), 1]]);
        $many = $this->orderWith(array_map(fn () => [$this->product(), 1], range(1, 12)));
        $this->as($staff)->getJson(self::BASE."/{$few->id}")->assertOk();

        [, $small] = $this->countQueries(fn () => $this->as($staff)->getJson(self::BASE."/{$few->id}")->assertOk());
        [, $large] = $this->countQueries(fn () => $this->as($staff)->getJson(self::BASE."/{$many->id}")->assertOk());

        $this->assertSame($small, $large);
    }

    public function test_edit_happy_path_recomputes_totals_and_replaces_lines(): void
    {
        $a = $this->product(['price' => '10.00']);
        $b = $this->product(['price' => '5.50']);
        $c = $this->product(['price' => '7.25']);
        $order = $this->orderWith([[$a, 2], [$b, 1]]);

        $response = $this->admin()->putJson(self::BASE."/{$order->id}", [
            'items' => [$this->keep($order, $a, 3), ['product_id' => $c->id, 'quantity' => 1]],
            'discount_type' => 'fixed', 'discount_value' => '5.00', 'delivery_fee' => '15',
            'address' => '99 New Street, Giza', 'notes' => 'Call first', 'admin_notes' => 'VIP customer',
        ])->assertOk();

        $response->assertJsonPath('data.subtotal', '37.25')
            ->assertJsonPath('data.discount_type', 'fixed')
            ->assertJsonPath('data.discount_value', '5.00')
            ->assertJsonPath('data.discount_amount', '5.00')
            ->assertJsonPath('data.delivery_fee', '15.00')
            ->assertJsonPath('data.total', '47.25')
            ->assertJsonPath('data.address', '99 New Street, Giza')
            ->assertJsonPath('data.admin_notes', 'VIP customer')
            ->assertJsonCount(2, 'data.items');
        $this->assertEqualsCanonicalizing([$a->id, $c->id], $order->items()->pluck('product_id')->all());
        $this->assertSame('30.00', $order->items()->where('product_id', $a->id)->value('line_total'));

        $this->admin()->putJson(self::BASE."/{$order->id}", ['discount_type' => 'percent', 'discount_value' => '10'])
            ->assertOk()
            ->assertJsonPath('data.discount_amount', '3.73') // 3.725 rounds half-up
            ->assertJsonPath('data.total', '48.52');

        $this->admin()->putJson(self::BASE."/{$order->id}", ['discount_type' => null, 'discount_value' => null])
            ->assertOk()->assertJsonPath('data.discount_amount', '0.00')->assertJsonPath('data.total', '52.25')->assertJsonPath('data.discount_type', null);
    }

    public function test_partial_update_leaves_untouched_sections_alone(): void
    {
        $a = $this->product(['price' => '10.00']);
        $order = $this->orderWith([[$a, 2]], ['delivery_fee' => '5.00', 'address' => 'Old address 1']);

        $this->admin()->putJson(self::BASE."/{$order->id}", ['address' => 'New address 22'])->assertOk()
            ->assertJsonPath('data.total', '25.00')->assertJsonCount(1, 'data.items');

        $this->assertSame($a->id, $order->items()->first()->product_id);
    }

    public function test_boundary_discounts_are_allowed_and_totals_stay_exact(): void
    {
        $a = $this->product(['price' => '0.10']);
        $b = $this->product(['price' => '0.20']);
        $order = $this->orderWith([[$a, 1]], ['delivery_fee' => '12.00']);
        $items = [$this->keep($order, $a, 1), ['product_id' => $b->id, 'quantity' => 1]];

        $this->admin()->putJson(self::BASE."/{$order->id}", ['items' => $items, 'discount_type' => 'percent', 'discount_value' => '100'])
            ->assertOk()->assertJsonPath('data.subtotal', '0.30')->assertJsonPath('data.total', '12.00');

        $this->admin()->putJson(self::BASE."/{$order->id}", ['discount_type' => 'fixed', 'discount_value' => '0.30'])
            ->assertOk()->assertJsonPath('data.total', '12.00');

        $this->admin()->putJson(self::BASE."/{$order->id}", ['discount_type' => 'fixed', 'discount_value' => '0.31'])
            ->assertUnprocessable()->assertJsonValidationErrors('discount_value');
    }

    public function test_editing_items_revalidates_the_discount(): void
    {
        $a = $this->product(['price' => '40.00']);
        $b = $this->product(['price' => '20.00']);
        $order = $this->orderWith([[$a, 1], [$b, 1]], [
            'discount_type' => DiscountType::Fixed, 'discount_value' => '50.00', 'discount_amount' => '50.00', 'total' => '10.00',
        ]);

        $this->admin()->putJson(self::BASE."/{$order->id}", ['items' => [$this->keep($order, $b, 1)]])
            ->assertUnprocessable()->assertJsonValidationErrors('discount_value');

        $fresh = $order->fresh();
        $this->assertSame('60.00', $fresh->subtotal);
        $this->assertSame('10.00', $fresh->total);
        $this->assertSame(2, $fresh->items()->count());

        // Lowering the discount in the same request works.
        $this->admin()->putJson(self::BASE."/{$order->id}", ['items' => [$this->keep($order, $b, 1)], 'discount_type' => 'fixed', 'discount_value' => '20.00'])
            ->assertOk()->assertJsonPath('data.total', '0.00');
    }

    public function test_empty_or_duplicate_items_are_rejected(): void
    {
        $a = $this->product();
        $b = $this->product();
        $order = $this->orderWith([[$a, 1]]);
        $url = self::BASE."/{$order->id}";

        $this->admin()->putJson($url, ['items' => []])->assertUnprocessable()->assertJsonValidationErrors('items');
        $this->admin()->putJson($url, ['items' => [$this->keep($order, $a, 1), $this->keep($order, $a, 2)]])->assertUnprocessable()->assertJsonValidationErrors('items.1.order_item_id');
        $this->admin()->putJson($url, ['items' => [['product_id' => $b->id, 'quantity' => 1], ['product_id' => $b->id, 'quantity' => 2]]])->assertUnprocessable()->assertJsonValidationErrors('items.1.product_id');
        $this->admin()->putJson($url, ['items' => [['quantity' => 1]]])->assertUnprocessable()->assertJsonValidationErrors('items.0.order_item_id');
        $both = $this->keep($order, $a, 1) + ['product_id' => $b->id];
        $this->admin()->putJson($url, ['items' => [$both]])->assertUnprocessable();
        $this->admin()->putJson($url, ['items' => [$this->keep($order, $a, 0)]])->assertUnprocessable()->assertJsonValidationErrors('items.0.quantity');
        $this->admin()->putJson($url, ['items' => [$this->keep($order, $a, 100)]])->assertUnprocessable()->assertJsonValidationErrors('items.0.quantity');
        $this->admin()->putJson($url, ['delivery_fee' => 10001])->assertUnprocessable()->assertJsonValidationErrors('delivery_fee');
        $this->admin()->putJson($url, ['delivery_fee' => '-1'])->assertUnprocessable()->assertJsonValidationErrors('delivery_fee');
        $this->admin()->putJson($url, ['delivery_fee' => '1.005'])->assertUnprocessable()->assertJsonValidationErrors('delivery_fee');
        $this->admin()->putJson($url, ['address' => 'x'])->assertUnprocessable()->assertJsonValidationErrors('address');
        $this->assertSame(1, $order->items()->count());
    }

    public function test_existing_lines_keep_their_price_after_a_catalog_price_change(): void
    {
        $a = $this->product(['price' => '10.00']);
        $order = $this->orderWith([[$a, 1]]);
        $a->update(['price' => '99.00', 'name' => ['ar' => 'اسم جديد', 'en' => 'Renamed']]);

        $this->admin()->putJson(self::BASE."/{$order->id}", ['items' => [$this->keep($order, $a, 2)]])
            ->assertOk()->assertJsonPath('data.items.0.unit_price', '10.00')->assertJsonPath('data.items.0.line_total', '20.00')->assertJsonPath('data.subtotal', '20.00');

        $item = $order->items()->first();
        $this->assertSame('10.00', $item->unit_price);
        $this->assertNotSame('Renamed', $item->product_name['en'], 'the snapshot name is kept too');
    }

    public function test_kept_lines_survive_a_product_that_is_now_hidden_or_out_of_stock(): void
    {
        $hidden = $this->product(['price' => '10.00']);
        $gone = $this->product(['price' => '5.00']);
        $order = $this->orderWith([[$hidden, 1], [$gone, 1]]);
        $hidden->update(['is_active' => false]);
        $gone->update(['in_stock' => false]);

        $this->admin()->putJson(self::BASE."/{$order->id}", ['items' => [$this->keep($order, $hidden, 4), $this->keep($order, $gone, 2)]])
            ->assertOk()->assertJsonPath('data.subtotal', '50.00');
    }

    public function test_new_products_must_be_visible_and_in_stock(): void
    {
        $a = $this->product();
        $hidden = $this->product(['is_active' => false]);
        $soldOut = $this->product(['in_stock' => false]);
        $order = $this->orderWith([[$a, 1]]);

        $response = $this->admin()->putJson(self::BASE."/{$order->id}", ['items' => [
            $this->keep($order, $a, 1),
            ['product_id' => $hidden->id, 'quantity' => 1],
            ['product_id' => $soldOut->id, 'quantity' => 1],
            ['product_id' => 987654, 'quantity' => 1],
        ]])->assertUnprocessable();

        $response->assertJsonPath('code', 'PRODUCTS_UNAVAILABLE')->assertJsonPath('data.code', 'PRODUCTS_UNAVAILABLE');
        $this->assertEqualsCanonicalizing([
            ['product_id' => $hidden->id, 'reason' => 'hidden'],
            ['product_id' => $soldOut->id, 'reason' => 'out_of_stock'],
            ['product_id' => 987654, 'reason' => 'hidden'],
        ], $response->json('data.lines'));
        $this->assertSame(1, $order->items()->count());
    }

    #[DataProvider('lockedStatuses')]
    public function test_non_new_orders_are_immutable(OrderStatus $status): void
    {
        $a = $this->product(['price' => '10.00']);
        $order = $this->orderWith([[$a, 1]], ['status' => $status, 'address' => 'Original address']);
        $before = $order->fresh()->toArray();

        foreach ([['address' => 'Hacked address 1'], ['items' => [$this->keep($order, $a, 5)]], ['delivery_fee' => '0'], ['admin_notes' => 'x'], ['discount_type' => 'fixed', 'discount_value' => '1']] as $payload) {
            $this->admin()->putJson(self::BASE."/{$order->id}", $payload)
                ->assertUnprocessable()->assertJsonPath('code', 'ORDER_NOT_EDITABLE')->assertJsonPath('data.code', 'ORDER_NOT_EDITABLE');
        }

        $this->assertSame($before, $order->fresh()->toArray());
        $this->assertSame(1, $order->items()->first()->quantity);
    }

    /** @return array<string, array{0: OrderStatus}> */
    public static function lockedStatuses(): array
    {
        return ['confirmed' => [OrderStatus::Confirmed], 'delivered' => [OrderStatus::Delivered], 'cancelled' => [OrderStatus::Cancelled]];
    }

    public function test_unit_price_cannot_be_set(): void
    {
        $a = $this->product(['price' => '10.00']);
        $order = $this->orderWith([[$a, 1]]);

        $this->admin()->putJson(self::BASE."/{$order->id}", [
            'items' => [$this->keep($order, $a, 1) + ['unit_price' => '0.01']],
            'unit_price' => '0.01', 'total' => '0.01', 'subtotal' => '0.01', 'status' => 'delivered', 'number' => 'HACK',
        ])->assertOk()->assertJsonPath('data.items.0.unit_price', '10.00')->assertJsonPath('data.total', '10.00');

        $fresh = $order->fresh();
        $this->assertSame(OrderStatus::New, $fresh->status);
        $this->assertSame($order->number, $fresh->number);
    }

    public function test_edit_reloads_the_row_under_a_lock(): void
    {
        $order = $this->orderWith([[$this->product(), 1]]);
        $admin = $this->admin();

        DB::flushQueryLog();
        DB::enableQueryLog();
        $admin->putJson(self::BASE."/{$order->id}", ['address' => 'Locked address 1'])->assertOk();
        $locked = collect(DB::getQueryLog())->contains(fn (array $q): bool => str_contains($q['query'], 'from `orders`') && str_contains($q['query'], 'for update'));
        DB::disableQueryLog();

        $this->assertTrue($locked);
    }

    public function test_edit_writes_audit_rows_with_the_acting_admin(): void
    {
        $actor = $this->superAdmin();
        $a = $this->product(['price' => '10.00']);
        $b = $this->product(['price' => '4.00']);
        $order = $this->orderWith([[$a, 1]]);

        $this->as($actor)->putJson(self::BASE."/{$order->id}", ['items' => [['product_id' => $b->id, 'quantity' => 2]], 'admin_notes' => 'Swapped'])->assertOk();

        $lines = AuditLog::query()->where('auditable_type', (new Order)->getMorphClass())->where('auditable_id', $order->id)->where('event', 'lines_updated')->first();
        $this->assertNotNull($lines);
        $this->assertSame($actor->id, $lines->actor_id);
        $this->assertSame($a->id, $lines->old_values['lines'][0]['product_id']);
        $this->assertSame($b->id, $lines->new_values['lines'][0]['product_id']);
        $this->assertSame(2, $lines->new_values['lines'][0]['quantity']);

        $updated = AuditLog::query()->where('auditable_id', $order->id)->where('auditable_type', (new Order)->getMorphClass())->where('event', 'updated')->first();
        $this->assertNotNull($updated);
        $this->assertSame($actor->id, $updated->actor_id);
        $this->assertSame('Swapped', $updated->new_values['admin_notes']);
    }

    public function test_a_validation_failure_rolls_back_every_change(): void
    {
        $a = $this->product(['price' => '10.00']);
        $order = $this->orderWith([[$a, 1]]);

        $this->admin()->putJson(self::BASE."/{$order->id}", [
            'items' => [$this->keep($order, $a, 2)], 'address' => 'Changed address 1', 'discount_type' => 'percent', 'discount_value' => '101',
        ])->assertUnprocessable();

        $fresh = $order->fresh();
        $this->assertNotSame('Changed address 1', $fresh->address);
        $this->assertSame(1, $fresh->items()->first()->quantity);
    }

    public function test_unknown_order_ids_are_404(): void
    {
        $this->admin()->putJson(self::BASE.'/424242', ['address' => 'Nowhere at all'])->assertNotFound();
    }

    public function test_orphan_lines_survive_a_quantity_edit_and_can_be_removed_by_omission(): void
    {
        $a = $this->product(['price' => '10.00']);
        $b = $this->product(['price' => '4.00']);
        $order = $this->orderWith([[$a, 1], [$b, 2]]);
        $b->forceDelete(); // order_items.product_id is nulled by the FK
        $orphan = $order->items()->whereNull('product_id')->firstOrFail();
        $this->assertSame('4.00', $orphan->unit_price);

        $this->admin()->putJson(self::BASE."/{$order->id}", ['items' => [$this->keep($order, $a, 3), ['order_item_id' => $orphan->id, 'quantity' => 5]]])
            ->assertOk()->assertJsonPath('data.subtotal', '50.00')->assertJsonCount(2, 'data.items')
            ->assertJsonPath('data.items.1.product_id', null)->assertJsonPath('data.items.1.unit_price', '4.00')->assertJsonPath('data.items.1.product_available', false);

        $orphan = $order->items()->whereNull('product_id')->firstOrFail();
        $this->assertSame(5, $orphan->quantity);

        // Not naming the orphan removes it: an explicit admin choice.
        $this->admin()->putJson(self::BASE."/{$order->id}", ['items' => [$this->keep($order, $a, 3)]])
            ->assertOk()->assertJsonCount(1, 'data.items')->assertJsonPath('data.subtotal', '30.00');
        $this->assertSame(0, $order->items()->whereNull('product_id')->count());
    }

    public function test_a_line_id_of_another_order_is_rejected(): void
    {
        $a = $this->product();
        $mine = $this->orderWith([[$a, 1]]);
        $other = $this->orderWith([[$a, 1]]);
        $foreign = $other->items()->firstOrFail();

        $this->admin()->putJson(self::BASE."/{$mine->id}", ['items' => [['order_item_id' => $foreign->id, 'quantity' => 9]]])
            ->assertUnprocessable()->assertJsonValidationErrors('items.0.order_item_id');
        $this->admin()->putJson(self::BASE."/{$mine->id}", ['items' => [['order_item_id' => 987654, 'quantity' => 1]]])
            ->assertUnprocessable()->assertJsonValidationErrors('items.0.order_item_id');

        $this->assertSame(1, $other->items()->first()->quantity);
        $this->assertSame(1, $mine->items()->first()->quantity);
    }

    public function test_adding_a_product_that_is_already_a_line_is_rejected(): void
    {
        $a = $this->product();
        $order = $this->orderWith([[$a, 1]]);

        $this->admin()->putJson(self::BASE."/{$order->id}", ['items' => [$this->keep($order, $a, 1), ['product_id' => $a->id, 'quantity' => 2]]])
            ->assertUnprocessable()->assertJsonValidationErrors('items.1.product_id');
        $this->assertSame(1, $order->items()->count());
    }

    public function test_mixed_kept_removed_and_new_lines(): void
    {
        $a = $this->product(['price' => '10.00']);
        $b = $this->product(['price' => '5.00']);
        $c = $this->product(['price' => '2.50']);
        $order = $this->orderWith([[$a, 1], [$b, 1]]);

        $this->admin()->putJson(self::BASE."/{$order->id}", ['items' => [['product_id' => $c->id, 'quantity' => 4], $this->keep($order, $a, 2)]])
            ->assertOk()->assertJsonPath('data.subtotal', '30.00')
            ->assertJsonPath('data.items.0.product_id', $c->id)->assertJsonPath('data.items.1.product_id', $a->id);
        $this->assertSame([$c->id, $a->id], $order->items()->orderBy('id')->pluck('product_id')->all());
    }

    public function test_an_unchanged_line_set_skips_the_rewrite_and_the_lines_audit(): void
    {
        $a = $this->product(['price' => '10.00']);
        $order = $this->orderWith([[$a, 2]]);
        $itemId = $order->items()->value('id');

        $this->admin()->putJson(self::BASE."/{$order->id}", ['items' => [['order_item_id' => $itemId, 'quantity' => 2]], 'admin_notes' => 'Only a note'])->assertOk();

        $this->assertSame($itemId, $order->items()->value('id'), 'the row was not deleted and re-inserted');
        $this->assertSame(0, AuditLog::query()->where('auditable_id', $order->id)->where('auditable_type', (new Order)->getMorphClass())->where('event', 'lines_updated')->count());
    }

    public function test_product_available_follows_the_storefront_rule_plus_stock(): void
    {
        $ok = $this->product();
        $inactive = $this->product(['is_active' => false]);
        $soldOut = $this->product(['in_stock' => false]);
        $hiddenCategory = $this->product();
        $hiddenCategory->category->update(['is_active' => false]);
        $trashedCategory = $this->product();
        $trashedCategory->category->delete();
        $trashed = $this->product();
        $order = $this->orderWith([[$ok, 1], [$inactive, 1], [$soldOut, 1], [$hiddenCategory, 1], [$trashedCategory, 1], [$trashed, 1]]);
        $trashed->delete();

        $flags = collect($this->admin()->getJson(self::BASE."/{$order->id}")->assertOk()->json('data.items'))->pluck('product_available', 'product_id');

        $this->assertTrue($flags[$ok->id]);
        foreach ([$inactive, $soldOut, $hiddenCategory, $trashedCategory, $trashed] as $product) {
            $this->assertFalse($flags[$product->id], "product {$product->id}");
        }
    }
}
