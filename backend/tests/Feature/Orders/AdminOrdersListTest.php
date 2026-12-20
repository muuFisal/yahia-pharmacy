<?php

namespace Tests\Feature\Orders;

use App\Enums\OrderSource;
use App\Enums\OrderStatus;
use App\Models\Customer;
use App\Models\Permission;
use App\Models\Setting;
use App\Services\Settings\SettingService;
use Illuminate\Support\Facades\DB;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\Concerns\ActsAsStaff;
use Tests\Concerns\BuildsOrders;
use Tests\TestCase;

class AdminOrdersListTest extends TestCase
{
    use ActsAsStaff, BuildsOrders;

    private const BASE = '/api/v1/admin/orders';

    protected function setUp(): void
    {
        parent::setUp();
        $this->seedRoles();
    }

    /** @return array<string, array{0: string, 1: string}> */
    public static function routes(): array
    {
        return [
            'metrics' => ['GET', '/metrics'],
            'new-count' => ['GET', '/new-count'],
            'list' => ['GET', ''],
            'create' => ['POST', ''],
            'show' => ['GET', '/1'],
            'update' => ['PUT', '/1'],
            'confirm' => ['POST', '/1/confirm'],
            'deliver' => ['POST', '/1/deliver'],
            'cancel' => ['POST', '/1/cancel'],
        ];
    }

    #[DataProvider('routes')]
    public function test_unauthenticated_requests_get_401(string $method, string $path): void
    {
        $this->json($method, self::BASE.$path)->assertUnauthorized();
    }

    #[DataProvider('routes')]
    public function test_staff_without_the_permission_gets_403(string $method, string $path): void
    {
        $this->as($this->staffWith(['dashboard.overview.view']))->json($method, self::BASE.$path)->assertForbidden();
    }

    public function test_each_route_requires_its_own_granular_permission(): void
    {
        $order = $this->orderWith([[$this->product(), 1]]);
        $map = [
            ['GET', '/metrics', 'view_stats'], ['GET', '/new-count', 'list'], ['GET', '', 'list'],
            ['GET', "/{$order->id}", 'view'], ['PUT', "/{$order->id}", 'update'],
            ['POST', "/{$order->id}/confirm", 'confirm'], ['POST', "/{$order->id}/deliver", 'deliver'], ['POST', "/{$order->id}/cancel", 'cancel'],
        ];

        foreach ($map as [$method, $path, $action]) {
            $others = array_map(fn (string $a) => "orders.orders.{$a}", array_diff(['list', 'view', 'create', 'update', 'confirm', 'deliver', 'cancel', 'view_stats'], [$action]));
            $this->as($this->staffWith($others))->json($method, self::BASE.$path)->assertForbidden();
            $this->assertNotSame(403, $this->as($this->staffWith(["orders.orders.{$action}"]))->json($method, self::BASE.$path)->status(), "{$method} {$path}");
        }
    }

    public function test_there_is_no_delete_permission_and_no_delete_route(): void
    {
        $this->assertNull(Permission::where('name', 'orders.orders.delete')->first());

        $order = $this->orderWith([[$this->product(), 1]]);
        $status = $this->as($this->superAdmin())->deleteJson(self::BASE."/{$order->id}")->status();

        $this->assertContains($status, [404, 405]);
        $this->assertDatabaseHas('orders', ['id' => $order->id]);
    }

    public function test_list_filters_by_status_source_search_and_customer(): void
    {
        $admin = $this->as($this->superAdmin());
        $customer = Customer::factory()->create();
        $p = $this->product();
        $new = $this->orderWith([[$p, 1]], ['number' => 'YP-000101', 'customer_name' => 'Mona Ali', 'customer_phone' => '+201012345678', 'customer_id' => $customer->id]);
        $manual = $this->orderWith([[$p, 1]], ['number' => 'YP-000102', 'source' => OrderSource::Manual, 'status' => OrderStatus::Confirmed, 'customer_name' => 'Karim Samy', 'customer_phone' => '+201198765432']);

        $ids = fn (string $query): array => collect($admin->getJson(self::BASE.$query)->assertOk()->json('data'))->pluck('id')->all();

        $this->assertEqualsCanonicalizing([$new->id, $manual->id], $ids(''));
        $this->assertSame([$manual->id], $ids('?status=confirmed'));
        $this->assertSame([$manual->id], $ids('?source=manual'));
        $this->assertSame([$new->id], $ids('?customer_id='.$customer->id));
        $this->assertSame([$new->id], $ids('?search=YP-000101'));
        $this->assertSame([$new->id], $ids('?search=01012345678'), 'local phone spelling');
        $this->assertSame([$new->id], $ids('?search=%2B201012345678'), 'E.164 spelling');
        $this->assertSame([$manual->id], $ids('?search=karim'));
        $this->assertSame([], $ids('?search=nobody'));
        $admin->getJson(self::BASE.'?status=bogus')->assertUnprocessable();
        $admin->getJson(self::BASE.'?per_page=101')->assertUnprocessable();
    }

    public function test_search_treats_like_wildcards_literally(): void
    {
        $this->orderWith([[$this->product(), 1]], ['customer_name' => 'Plain Name']);

        $this->as($this->superAdmin())->getJson(self::BASE.'?search=%25')->assertOk()->assertJsonCount(0, 'data');
    }

    /** The business timezone comes from the platform setting, never from a code default. */
    private function businessTimezone(?string $zone): void
    {
        config(['app.business_timezone' => null]);
        Setting::query()->updateOrCreate(['group' => 'platform', 'key' => 'business_timezone'], ['value' => $zone]);
        app(SettingService::class)->clearCache();
    }

    public function test_date_range_uses_the_business_timezone_near_midnight_utc(): void
    {
        $this->businessTimezone('Africa/Cairo');
        $this->travelTo('2026-12-20 12:00:00');
        $admin = $this->as($this->superAdmin());
        $p = $this->product();
        // Cairo is UTC+2 in December: 22:30 UTC on the 10th is 00:30 on the 11th in Cairo.
        $lateUtc = $this->orderWith([[$p, 1]], ['created_at' => '2026-12-10 22:30:00']);
        $earlyUtc = $this->orderWith([[$p, 1]], ['created_at' => '2026-12-10 21:30:00']);

        $ids = fn (string $query): array => collect($admin->getJson(self::BASE.$query)->assertOk()->json('data'))->pluck('id')->all();

        $this->assertSame([$lateUtc->id], $ids('?date_from=2026-12-11&date_to=2026-12-11'));
        $this->assertSame([$earlyUtc->id], $ids('?date_from=2026-12-10&date_to=2026-12-10'));
        $this->assertEqualsCanonicalizing([$lateUtc->id, $earlyUtc->id], $ids('?date_from=2026-12-10&date_to=2026-12-11'));
        $this->assertSame([], $ids('?date_from=2026-12-12'));
        $admin->getJson(self::BASE.'?date_from=2026-12-12&date_to=2026-12-01')->assertUnprocessable();
    }

    public function test_list_items_have_the_documented_shape_and_newest_first(): void
    {
        $p = $this->product();
        $old = $this->orderWith([[$p, 2]], ['created_at' => now()->subDay()]);
        $recent = $this->orderWith([[$p, 1], [$this->product(), 3]]);

        $response = $this->as($this->superAdmin())->getJson(self::BASE)->assertOk();

        $response->assertJsonPath('data.0.id', $recent->id)->assertJsonPath('data.1.id', $old->id)
            ->assertJsonPath('data.0.items_count', 2)
            ->assertJsonPath('data.0.status.value', 'new')
            ->assertJsonPath('data.0.source', 'website')
            ->assertJsonStructure(['data' => [['id', 'number', 'status' => ['value', 'label'], 'source', 'customer_name', 'customer_phone', 'items_count', 'total', 'created_at']], 'pagination']);
        $this->assertIsString($response->json('data.0.total'));
        $this->assertArrayNotHasKey('items', $response->json('data.0'));
    }

    public function test_list_query_count_is_constant(): void
    {
        $staff = $this->superAdmin();
        $p = $this->product();
        foreach (range(1, 5) as $i) {
            $this->orderWith([[$p, 1], [$p, 2]]);
        }
        $this->as($staff)->getJson(self::BASE)->assertOk();
        [, $small] = $this->countQueries(fn () => $this->as($staff)->getJson(self::BASE.'?per_page=100')->assertOk());

        foreach (range(1, 35) as $i) {
            $this->orderWith([[$p, 1], [$p, 2]]);
        }
        [$response, $large] = $this->countQueries(fn () => $this->as($staff)->getJson(self::BASE.'?per_page=100')->assertOk());

        $this->assertCount(40, $response->json('data'));
        $this->assertSame($small, $large);
    }

    public function test_new_count_counts_only_new_orders(): void
    {
        $p = $this->product();
        $this->orderWith([[$p, 1]]);
        $this->orderWith([[$p, 1]]);
        $this->orderWith([[$p, 1]], ['status' => OrderStatus::Confirmed]);

        $this->as($this->superAdmin())->getJson(self::BASE.'/new-count')->assertOk()->assertJsonPath('data.count', 2);
    }

    public function test_metrics_use_the_business_day_and_month_and_report_revenue_as_a_string(): void
    {
        // Cairo is UTC+2: 2026-12-20 23:30 UTC is already the 21st in Cairo.
        $this->businessTimezone('Africa/Cairo');
        $this->travelTo('2026-12-20 23:30:00');
        $p = $this->product();

        $this->orderWith([[$p, 1]], ['created_at' => '2026-12-20 21:59:00']);                     // 20th Cairo (yesterday)
        $this->orderWith([[$p, 1]], ['created_at' => '2026-12-20 22:01:00']);                     // 21st Cairo (today)
        $this->orderWith([[$p, 1]], ['status' => OrderStatus::Confirmed, 'created_at' => '2026-12-20 23:00:00']); // today
        $this->orderWith([[$p, 1]], ['status' => OrderStatus::Delivered, 'total' => '100.10', 'delivered_at' => '2026-12-20 22:30:00']); // this Cairo month
        $this->orderWith([[$p, 1]], ['status' => OrderStatus::Delivered, 'total' => '200.20', 'delivered_at' => '2026-12-01 00:30:00']); // Dec 1st 02:30 Cairo: in month
        $this->orderWith([[$p, 1]], ['status' => OrderStatus::Delivered, 'total' => '999.00', 'delivered_at' => '2026-11-30 21:59:00']); // Nov 30 23:59 Cairo: out
        $this->orderWith([[$p, 1]], ['status' => OrderStatus::Cancelled, 'total' => '555.00', 'delivered_at' => null]);

        $response = $this->as($this->superAdmin())->getJson(self::BASE.'/metrics')->assertOk();

        // Today in Cairo: the two explicit ones plus the four created "now" (23:30 UTC = 01:30 Cairo on the 21st).
        $response->assertJsonPath('data.today_count', 6)
            ->assertJsonPath('data.new_count', 2)
            ->assertJsonPath('data.delivered_this_month', 2)
            ->assertJsonPath('data.delivered_revenue_this_month', '300.30');
        $this->assertIsString($response->json('data.delivered_revenue_this_month'));
    }

    public function test_kpis_and_filters_follow_a_changed_timezone_setting(): void
    {
        // New York is UTC-5 in December: 2026-12-21 03:00 UTC is still the 20th there.
        $this->travelTo('2026-12-21 03:00:00');
        $p = $this->product();
        $order = $this->orderWith([[$p, 1]], ['created_at' => '2026-12-20 06:00:00']); // 20th in both zones
        $late = $this->orderWith([[$p, 1]], ['created_at' => '2026-12-21 01:00:00']);  // 21st UTC, 20th New York
        $admin = $this->as($this->superAdmin());
        $ids = fn (string $query): array => collect($admin->getJson(self::BASE.$query)->assertOk()->json('data'))->pluck('id')->all();

        $this->businessTimezone(null);
        $this->assertSame([$late->id], $ids('?date_from=2026-12-21&date_to=2026-12-21'));
        $admin->getJson(self::BASE.'/metrics')->assertOk()->assertJsonPath('data.today_count', 1);

        $this->businessTimezone('America/New_York');
        $this->assertSame([], $ids('?date_from=2026-12-21&date_to=2026-12-21'));
        $this->assertEqualsCanonicalizing([$order->id, $late->id], $ids('?date_from=2026-12-20&date_to=2026-12-20'));
        $admin->getJson(self::BASE.'/metrics')->assertOk()->assertJsonPath('data.today_count', 2);
    }

    public function test_metrics_revenue_is_zero_string_when_nothing_was_delivered_and_runs_a_single_orders_query(): void
    {
        $admin = $this->as($this->superAdmin());
        $this->orderWith([[$this->product(), 1]]);

        DB::flushQueryLog();
        DB::enableQueryLog();
        $response = $admin->getJson(self::BASE.'/metrics')->assertOk();
        $orderQueries = collect(DB::getQueryLog())->filter(fn (array $q): bool => str_contains($q['query'], 'from `orders`'))->count();
        DB::disableQueryLog();

        $response->assertJsonPath('data.delivered_revenue_this_month', '0.00');
        $this->assertSame(1, $orderQueries);
    }

    public function test_metrics_query_filters_on_bare_indexed_columns_only(): void
    {
        $admin = $this->as($this->superAdmin());
        $this->orderWith([[$this->product(), 1]]);

        DB::flushQueryLog();
        DB::enableQueryLog();
        $admin->getJson(self::BASE.'/metrics')->assertOk();
        $metrics = collect(DB::getQueryLog())->first(fn (array $q): bool => str_contains($q['query'], 'from `orders`'));
        DB::disableQueryLog();

        $this->assertNotNull($metrics);
        // Every access to `orders` must be able to use an index (no full-table CASE aggregation, no function on a column).
        $plan = collect(DB::select('EXPLAIN '.$metrics['query'], $metrics['bindings']))
            ->filter(fn (object $row): bool => ($row->table ?? null) === 'orders');
        $this->assertGreaterThanOrEqual(3, $plan->count());
        foreach ($plan as $row) {
            $this->assertNotNull($row->possible_keys, 'orders access without a usable index: '.$metrics['query']);
        }
        $this->assertDoesNotMatchRegularExpression('/\b(date|convert_tz|year|month)\s*\(/i', $metrics['query']);
    }
}
