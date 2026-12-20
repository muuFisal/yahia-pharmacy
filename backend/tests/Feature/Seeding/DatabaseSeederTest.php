<?php

namespace Tests\Feature\Seeding;

use App\Enums\OrderSource;
use App\Enums\OrderStatus;
use App\Models\Category;
use App\Models\Customer;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Services\Orders\OrderStatusService;
use Database\Seeders\DatabaseSeeder;
use Database\Seeders\OrderSeeder;
use Illuminate\Support\Facades\Storage;
use Mockery;
use RuntimeException;
use Tests\TestCase;

class DatabaseSeederTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('public');
        config(['seeding.admin.email' => 'root@yahia.test', 'seeding.admin.password' => 'Real-Secret-1', 'seeding.admin.name' => 'Root']);
    }

    public function test_demo_catalog_is_seeded_outside_production(): void
    {
        $this->seed(DatabaseSeeder::class);

        $this->assertGreaterThan(0, Category::withTrashed()->count());
        $this->assertGreaterThan(0, Product::withTrashed()->count());
    }

    public function test_demo_catalog_is_never_seeded_in_production(): void
    {
        $this->app['env'] = 'production';

        (new DatabaseSeeder)->setContainer($this->app)->run();

        $this->assertSame(0, Category::withTrashed()->count());
        $this->assertSame(0, Product::withTrashed()->count());
        $this->assertDatabaseHas('number_sequences', ['key' => 'product_sku']);
        $this->assertSame(0, Customer::withTrashed()->count());
        $this->assertSame(0, Order::count());
    }

    public function test_demo_customers_and_orders_are_seeded_through_the_real_services(): void
    {
        $this->seed(DatabaseSeeder::class);

        $this->assertSame(12, Customer::count());
        $this->assertSame(44, Order::count());

        $byStatus = Order::query()->selectRaw('status, count(*) as c')->groupBy('status')->pluck('c', 'status');
        $this->assertGreaterThan(0, $byStatus[OrderStatus::Delivered->value]);
        $this->assertGreaterThan(0, $byStatus[OrderStatus::Confirmed->value]);
        $this->assertGreaterThan(0, $byStatus[OrderStatus::New->value]);
        $this->assertGreaterThan(0, $byStatus[OrderStatus::Cancelled->value]);
        $this->assertSame(3, Order::where('source', OrderSource::Manual->value)->count());
        $this->assertGreaterThan(0, Order::where('source', OrderSource::Website->value)->count());

        $this->assertSame(0, Order::where('status', OrderStatus::Cancelled->value)->whereNull('cancel_reason')->count());
        $this->assertGreaterThan(0, Order::where('discount_type', 'percent')->count());
        $this->assertGreaterThan(0, Order::where('discount_type', 'fixed')->count());
        $this->assertGreaterThan(0, Order::where('delivery_fee', '>', 0)->count());
        $this->assertSame(44, Order::where('number', 'like', 'YP-%')->distinct()->count('number'));

        // The busy customer has nine orders across every status.
        $busy = Customer::where('phone', '+201001234501')->firstOrFail();
        $this->assertSame(9, $busy->orders()->count());
        $this->assertSame(4, $busy->orders()->distinct()->count('status'));

        // Backdated across the last 60 days; totals are consistent.
        $this->assertTrue(Order::min('created_at') >= now()->subDays(61)->toDateTimeString());
        $this->assertTrue(Order::min('created_at') <= now()->subDays(50)->toDateTimeString());
        $this->assertSame(0, Order::whereRaw('total <> subtotal - discount_amount + delivery_fee')->count());

        // Backdated timestamps never lie in the future and keep created <= confirmed <= finished.
        $nowSql = now()->addSecond()->toDateTimeString();
        foreach (['created_at', 'confirmed_at', 'delivered_at', 'cancelled_at', 'updated_at'] as $column) {
            $this->assertSame(0, Order::where($column, '>', $nowSql)->count(), "{$column} is in the future");
        }
        $this->assertSame(0, Order::whereColumn('confirmed_at', '<', 'created_at')->count());
        $this->assertSame(0, Order::whereColumn('delivered_at', '<', 'confirmed_at')->count());
        $this->assertSame(0, Order::whereColumn('cancelled_at', '<', 'created_at')->count());

        // One order's product was soft-deleted afterwards: the order and its line survive.
        $trashed = Product::onlyTrashed()->where('slug', 'discontinued-demo-product')->firstOrFail();
        $this->assertSame(1, Order::whereHas('items', fn ($q) => $q->where('product_id', $trashed->id))->count());
    }

    public function test_reseeding_creates_no_duplicate_customers_or_orders(): void
    {
        $this->seed(DatabaseSeeder::class);
        $orders = Order::count();
        $customers = Customer::count();
        $products = Product::withTrashed()->count();

        $this->seed(DatabaseSeeder::class);

        $this->assertSame($orders, Order::count());
        $this->assertSame($customers, Customer::count());
        $this->assertSame($products, Product::withTrashed()->count());
    }

    public function test_reseeding_stays_a_no_op_after_admins_edit_the_seeded_admin_notes(): void
    {
        $this->seed(DatabaseSeeder::class);
        $orders = Order::count();
        // Admin notes are editable from the dashboard: they must not be the idempotency marker.
        Order::query()->update(['admin_notes' => null]);

        $this->seed(OrderSeeder::class);

        $this->assertSame($orders, Order::count());
    }

    public function test_a_failing_order_seed_leaves_no_partial_orders_behind(): void
    {
        $this->seed(DatabaseSeeder::class);
        OrderItem::query()->delete();
        Order::query()->delete();
        Customer::query()->forceDelete();

        $statuses = Mockery::mock(OrderStatusService::class);
        $statuses->shouldReceive('confirm')->andThrow(new RuntimeException('boom'));
        $this->app->instance(OrderStatusService::class, $statuses);

        try {
            $this->seed(OrderSeeder::class);
            $this->fail('The seeder should have failed.');
        } catch (RuntimeException $e) {
            $this->assertSame('boom', $e->getMessage());
        }

        $this->assertSame(0, Order::count());
        $this->assertSame(0, Customer::withTrashed()->count());
    }
}
