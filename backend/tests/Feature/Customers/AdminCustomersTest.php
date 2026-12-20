<?php

namespace Tests\Feature\Customers;

use App\Enums\OrderStatus;
use App\Models\Customer;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\Concerns\ActsAsStaff;
use Tests\Concerns\BuildsOrders;
use Tests\TestCase;

class AdminCustomersTest extends TestCase
{
    use ActsAsStaff, BuildsOrders;

    private const BASE = '/api/v1/admin/customers';

    protected function setUp(): void
    {
        parent::setUp();
        $this->seedRoles();
    }

    /** @return array<string, array{0: string}> */
    public static function routes(): array
    {
        return ['list' => [''], 'show' => ['/1']];
    }

    #[DataProvider('routes')]
    public function test_unauthenticated_requests_get_401(string $path): void
    {
        $this->getJson(self::BASE.$path)->assertUnauthorized();
    }

    #[DataProvider('routes')]
    public function test_staff_without_the_permission_gets_403(string $path): void
    {
        $this->as($this->staffWith(['orders.orders.list']))->getJson(self::BASE.$path)->assertForbidden();
    }

    public function test_list_and_view_have_their_own_permissions(): void
    {
        $customer = Customer::factory()->create();

        $this->as($this->staffWith(['customers.customers.list']))->getJson(self::BASE)->assertOk();
        $this->as($this->staffWith(['customers.customers.list']))->getJson(self::BASE."/{$customer->id}")->assertForbidden();
        $this->as($this->staffWith(['customers.customers.view']))->getJson(self::BASE."/{$customer->id}")->assertOk();
        $this->as($this->staffWith(['customers.customers.view']))->getJson(self::BASE)->assertForbidden();
    }

    /** @return array{0: Customer, 1: Customer} a customer with mixed orders, and one with none */
    private function seedAggregates(): array
    {
        $product = $this->product(['price' => '100.00']);
        $busy = Customer::factory()->create(['name' => 'Busy Buyer', 'phone' => '+201022222222']);
        $none = Customer::factory()->create(['name' => 'Aaa Idle', 'phone' => '+201011111111']);

        $this->orderWith([[$product, 1]], ['customer_id' => $busy->id, 'status' => OrderStatus::Delivered, 'delivery_fee' => '10.00', 'created_at' => '2026-01-01 10:00:00']);
        $this->orderWith([[$product, 2]], ['customer_id' => $busy->id, 'status' => OrderStatus::Delivered, 'created_at' => '2026-02-01 10:00:00']);
        $this->orderWith([[$product, 3]], ['customer_id' => $busy->id, 'status' => OrderStatus::Cancelled, 'created_at' => '2026-03-01 10:00:00']);
        $this->orderWith([[$product, 1]], ['customer_id' => $busy->id, 'status' => OrderStatus::New, 'created_at' => '2026-04-01 10:00:00']);

        return [$busy, $none];
    }

    public function test_list_returns_aggregates_over_delivered_orders_only(): void
    {
        [$busy, $none] = $this->seedAggregates();

        $rows = collect($this->as($this->superAdmin())->getJson(self::BASE)->assertOk()->json('data'))->keyBy('id');

        $this->assertSame(4, $rows[$busy->id]['orders_count']);
        $this->assertSame(2, $rows[$busy->id]['delivered_count']);
        $this->assertSame('310.00', $rows[$busy->id]['delivered_total']);
        $this->assertStringStartsWith('2026-04-01', $rows[$busy->id]['last_order_at']);

        $this->assertSame(0, $rows[$none->id]['orders_count']);
        $this->assertSame(0, $rows[$none->id]['delivered_count']);
        $this->assertSame('0.00', $rows[$none->id]['delivered_total']);
        $this->assertNull($rows[$none->id]['last_order_at']);
    }

    /** @return array<string, array{0: string}> */
    public static function sortColumns(): array
    {
        return array_combine(
            ['name', 'phone', 'orders_count', 'delivered_count', 'delivered_total', 'last_order_at'],
            array_map(fn (string $c): array => [$c], ['name', 'phone', 'orders_count', 'delivered_count', 'delivered_total', 'last_order_at']),
        );
    }

    #[DataProvider('sortColumns')]
    public function test_each_sort_column_orders_ascending_and_descending(string $column): void
    {
        [$busy, $none] = $this->seedAggregates();
        $admin = $this->as($this->superAdmin());

        $asc = collect($admin->getJson(self::BASE."?sort={$column}&direction=asc")->assertOk()->json('data'))->pluck('id')->all();
        $desc = collect($admin->getJson(self::BASE."?sort={$column}&direction=desc")->assertOk()->json('data'))->pluck('id')->all();

        // "Aaa Idle" / the customer with no orders sorts first ascending for every column.
        $this->assertSame([$none->id, $busy->id], $asc, $column);
        $this->assertSame([$busy->id, $none->id], $desc, $column);
    }

    public function test_default_sort_is_latest_order_first_and_ties_are_stable(): void
    {
        [$busy] = $this->seedAggregates();
        $a = Customer::factory()->create();
        $b = Customer::factory()->create();

        $ids = collect($this->as($this->superAdmin())->getJson(self::BASE)->json('data'))->pluck('id')->all();

        $this->assertSame($busy->id, $ids[0]);
        $this->assertSame([$b->id, $a->id], array_slice($ids, 1, 2));
    }

    public function test_unknown_sort_or_direction_is_422(): void
    {
        $admin = $this->as($this->superAdmin());

        $admin->getJson(self::BASE.'?sort=password')->assertStatus(422)->assertJsonValidationErrors('sort');
        $admin->getJson(self::BASE.'?sort=name&direction=sideways')->assertStatus(422)->assertJsonValidationErrors('direction');
        $admin->getJson(self::BASE.'?per_page=1000')->assertStatus(422)->assertJsonValidationErrors('per_page');
    }

    public function test_search_matches_name_and_any_phone_spelling_with_literal_wildcards(): void
    {
        $mona = Customer::factory()->create(['name' => 'Mona Ali', 'phone' => '+201012345678']);
        Customer::factory()->create(['name' => 'Karim 100%', 'phone' => '+201198765432']);
        Customer::factory()->create(['name' => 'Karim 1000', 'phone' => '+201098765432']);
        $admin = $this->as($this->superAdmin());
        $ids = fn (string $q): array => collect($admin->getJson(self::BASE.'?search='.urlencode($q))->assertOk()->json('data'))->pluck('id')->all();

        $this->assertSame([$mona->id], $ids('mona'));
        foreach (['01012345678', '+201012345678', '00201012345678', '+20 101 234 5678', '1012345678'] as $spelling) {
            $this->assertSame([$mona->id], $ids($spelling), $spelling);
        }
        $this->assertCount(1, $ids('100%'));
        $this->assertSame([], $ids('zzz'));
    }

    public function test_trashed_customers_are_hidden_from_list_and_details(): void
    {
        $customer = Customer::factory()->create();
        $customer->delete();
        $admin = $this->as($this->superAdmin());

        $this->assertSame([], $admin->getJson(self::BASE)->json('data'));
        $admin->getJson(self::BASE."/{$customer->id}")->assertNotFound();
    }

    public function test_details_return_aggregates_and_paginated_orders_of_that_customer_only(): void
    {
        [$busy, $none] = $this->seedAggregates();
        $product = $this->product();
        $this->orderWith([[$product, 1]], ['customer_id' => $none->id]);
        $admin = $this->as($this->superAdmin());

        $first = $admin->getJson(self::BASE."/{$busy->id}?per_page=3")->assertOk();
        $first->assertJsonPath('data.id', $busy->id)
            ->assertJsonPath('data.orders_count', 4)
            ->assertJsonPath('data.delivered_total', '310.00')
            ->assertJsonPath('data.last_address', $busy->last_address)
            ->assertJsonPath('pagination.total', 4)
            ->assertJsonPath('pagination.last_page', 2)
            ->assertJsonCount(3, 'data.orders');
        $this->assertSame(['id', 'number', 'status', 'source', 'customer_name', 'customer_phone', 'items_count', 'total', 'created_at'], array_keys($first->json('data.orders.0')));

        $second = $admin->getJson(self::BASE."/{$busy->id}?per_page=3&page=2")->assertOk();
        $second->assertJsonCount(1, 'data.orders');
        $this->assertNotContains($second->json('data.orders.0.id'), collect($first->json('data.orders'))->pluck('id')->all());

        $admin->getJson(self::BASE.'/999999')->assertNotFound();
    }

    public function test_details_validate_only_their_own_pagination_parameters(): void
    {
        $customer = Customer::factory()->create();
        $admin = $this->as($this->superAdmin());

        // List-only parameters are not part of the details contract: they are ignored, not validated.
        $admin->getJson(self::BASE."/{$customer->id}?sort=password&direction=sideways&search=".str_repeat('x', 300))->assertOk();
        $admin->getJson(self::BASE."/{$customer->id}?per_page=1000")->assertStatus(422)->assertJsonValidationErrors('per_page');
        $admin->getJson(self::BASE."/{$customer->id}?page=0")->assertStatus(422)->assertJsonValidationErrors('page');
    }

    public function test_list_query_count_is_constant(): void
    {
        $admin = $this->as($this->superAdmin());
        $product = $this->product();
        $make = function (int $n) use ($product): void {
            foreach (Customer::factory()->count($n)->create() as $customer) {
                $this->orderWith([[$product, 1]], ['customer_id' => $customer->id, 'status' => OrderStatus::Delivered]);
            }
        };

        $make(5);
        $admin->getJson(self::BASE)->assertOk(); // warm the permission cache so only the endpoint is measured
        [, $small] = $this->countQueries(fn () => $admin->getJson(self::BASE.'?per_page=50')->assertOk());
        $make(35);
        [$response, $large] = $this->countQueries(fn () => $admin->getJson(self::BASE.'?per_page=50')->assertOk());

        $this->assertCount(40, $response->json('data'));
        $this->assertSame($small, $large);
    }
}
