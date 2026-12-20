<?php

namespace Database\Seeders;

use App\Enums\DiscountType;
use App\Enums\OrderSource;
use App\Enums\OrderStatus;
use App\Models\Admin;
use App\Models\Category;
use App\Models\Order;
use App\Models\Product;
use App\Services\Orders\OrderEditService;
use App\Services\Orders\OrderPlacementService;
use App\Services\Orders\OrderStatusService;
use App\Services\Orders\PlacementFlags;
use App\Services\Orders\PlacementInput;
use App\Services\System\NumberSequenceService;
use Carbon\CarbonImmutable;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use RuntimeException;

/**
 * Demo orders over the last 60 days, created through the real services (numbers, totals, customers and audit rows are genuine):
 * 40 storefront-style orders (40% delivered, 20% confirmed, 25% new, 15% cancelled with reasons), 3 manual phone-in orders
 * and one order whose product was soft-deleted afterwards. The first customer gets nine orders across every status.
 *
 * Idempotent: the seeder is a no-op once any demo customer (CustomerSeeder::CUSTOMERS, by immutable customer_phone) has an
 * order; the `[seed]` admin-notes prefix is only a human-readable label. The whole run is one transaction.
 * Seed-only exception: created_at / confirmed_at / delivered_at / cancelled_at are back-dated with a query-builder
 * update after the services ran, because the services always stamp "now".
 */
class OrderSeeder extends Seeder
{
    private const MARKER = '[seed]';

    private const DAYS = 60;

    private const CANCEL_REASONS = [
        'العميل طلب الإلغاء قبل التأكيد',
        'تعذر الوصول إلى العميل هاتفياً',
        'المنتج غير متاح بالكمية المطلوبة',
        'العنوان خارج نطاق التوصيل',
        'العميل كرر الطلب بالخطأ',
    ];

    public function __construct(
        private readonly OrderPlacementService $placement,
        private readonly OrderEditService $edits,
        private readonly OrderStatusService $statuses,
        private readonly NumberSequenceService $sequences,
    ) {}

    public function run(): void
    {
        // Idempotency marker: an order of a demo customer. customer_phone is never editable (admin_notes is), and
        // orders are never deleted, so the marker survives any dashboard edit.
        $demoPhones = array_column(CustomerSeeder::CUSTOMERS, 'phone');
        if (Order::query()->whereIn('customer_phone', $demoPhones)->exists()) {
            return;
        }

        // All or nothing: a failure part-way leaves no half-seeded orders (which the marker would then freeze).
        DB::transaction(fn () => $this->seedOrders());
    }

    private function seedOrders(): void
    {
        $admin = Admin::query()->orderBy('id')->first()
            ?? throw new RuntimeException('OrderSeeder needs an admin: run AdminSeeder first.');
        $products = Product::query()->storefrontVisible()->where('in_stock', true)->orderBy('id')->get();

        if ($products->count() < 4) {
            return; // no demo catalog to order from
        }

        $this->call(CustomerSeeder::class);
        $customers = CustomerSeeder::CUSTOMERS;
        $now = CarbonImmutable::now();

        foreach ($this->plan() as $i => $spec) {
            $customer = $spec['busy'] ? $customers[0] : $customers[1 + ($i % 10)]; // the last customer stays order-less
            $lines = $this->lines($products, $i);
            $order = $this->place($customer, $lines, OrderSource::Website, null, $this->deliveryFee($i), $spec['label']);

            $this->applyDiscount($order, $i);
            $this->advance($order, $spec['status'], $admin, $i);
            $this->backdate($order, $spec['status'], $now, $spec['days'], $i);
        }

        $this->seedManualOrders($products, $admin, $now);
        $this->seedOrderWithTrashedProduct($admin, $now);
    }

    /**
     * @return list<array{status: OrderStatus, days: int, busy: bool, label: string}>
     */
    private function plan(): array
    {
        $statuses = [
            ...array_fill(0, 16, OrderStatus::Delivered),
            ...array_fill(0, 8, OrderStatus::Confirmed),
            ...array_fill(0, 10, OrderStatus::New),
            ...array_fill(0, 6, OrderStatus::Cancelled),
        ];
        $plan = [];

        // 7 is coprime with 40, so this is a deterministic permutation that mixes the statuses along the timeline.
        foreach (range(0, 39) as $i) {
            $status = $statuses[($i * 7) % 40];
            $days = match ($status) {
                OrderStatus::New => $i % 4,
                OrderStatus::Confirmed => 1 + $i % 5,
                default => 3 + (int) floor($i * (self::DAYS - 4) / 40),
            };
            $plan[] = ['status' => $status, 'days' => min($days, self::DAYS - 1), 'busy' => $i < 9, 'label' => 'demo'];
        }

        return $plan;
    }

    /** @return list<array{product_id: int, quantity: int, expected_unit_price: null}> */
    private function lines($products, int $i): array
    {
        $count = 1 + $i % 3;
        $lines = [];

        for ($k = 0; $k < $count; $k++) {
            $product = $products[($i * 3 + $k * 5) % $products->count()];
            $lines[$product->id] = ['product_id' => $product->id, 'quantity' => 1 + ($i + $k) % 3, 'expected_unit_price' => null];
        }

        return array_values($lines);
    }

    private function deliveryFee(int $i): string
    {
        return ['25.00', '30.00', '35.00', '0.00'][$i % 4];
    }

    /**
     * @param  array{phone: string, name: string, address: string}  $customer
     * @param  list<array{product_id: int, quantity: int, expected_unit_price: null}>  $lines
     */
    private function place(array $customer, array $lines, OrderSource $source, ?Admin $actor, string $fee, string $note): Order
    {
        // Manual flags skip the storefront-only rules (orders switch, minimum, expected-price check), so a website-sourced
        // order can be seeded through the same place() without a client price expectation.
        return $this->placement->place(new PlacementInput(
            name: $customer['name'],
            phone: $customer['phone'],
            address: $customer['address'],
            notes: null,
            lines: $lines,
            source: $source,
            flags: PlacementFlags::manual(),
            createdByAdminId: $actor?->id,
            deliveryFee: $fee,
            adminNotes: self::MARKER.' '.$note,
        ));
    }

    /** Every third order gets a 10% discount, every third-plus-one a fixed 5.00, through the edit service (`new` orders only). */
    private function applyDiscount(Order $order, int $i): void
    {
        $data = match ($i % 3) {
            0 => ['discount_type' => DiscountType::Percent->value, 'discount_value' => '10'],
            1 => ['discount_type' => DiscountType::Fixed->value, 'discount_value' => '5.00'],
            default => null,
        };

        if ($data !== null) {
            $this->edits->update($order->id, $data);
        }
    }

    private function advance(Order $order, OrderStatus $target, Admin $admin, int $i): void
    {
        match ($target) {
            OrderStatus::New => null,
            OrderStatus::Confirmed => $this->statuses->confirm($order->id, $admin),
            OrderStatus::Delivered => $this->deliver($order, $admin),
            OrderStatus::Cancelled => $this->cancel($order, $admin, $i),
        };
    }

    private function deliver(Order $order, Admin $admin): void
    {
        $this->statuses->confirm($order->id, $admin);
        $this->statuses->deliver($order->id, $admin);
    }

    private function cancel(Order $order, Admin $admin, int $i): void
    {
        // Some are cancelled straight from `new`, others after confirmation.
        if ($i % 2 === 0) {
            $this->statuses->confirm($order->id, $admin);
        }

        $this->statuses->cancel($order->id, self::CANCEL_REASONS[$i % count(self::CANCEL_REASONS)], $admin);
    }

    /** Seed-only: rewrites the timestamps the services stamped with "now" so the list spans the last 60 days. */
    private function backdate(Order $order, OrderStatus $status, CarbonImmutable $now, int $daysAgo, int $i): void
    {
        $created = $now->subDays($daysAgo)->setTime(9 + $i % 10, ($i * 7) % 60);
        if ($created > $now) {
            // Day-0 orders must sit in the past hours of today; early in the day they fall back to yesterday's hours.
            $created = $now->subHours(1 + $i % 5);
            if ($created->toDateString() !== $now->toDateString()) {
                $created = $now->subDay()->setTime(9 + $i % 10, ($i * 7) % 60);
            }
        }
        $confirmed = min($created->addHours(1 + $i % 3), $now);
        $finished = min($confirmed->addHours(3 + $i % 20), $now);
        $updates = ['created_at' => $created, 'updated_at' => $status === OrderStatus::New ? $created : $finished];

        $cancelledFromNew = $status === OrderStatus::Cancelled && $i % 2 !== 0;
        if ($status !== OrderStatus::New && ! $cancelledFromNew) {
            $updates['confirmed_at'] = $confirmed;
        }
        if ($status === OrderStatus::Delivered) {
            $updates['delivered_at'] = $finished;
        }
        if ($status === OrderStatus::Cancelled) {
            $updates['cancelled_at'] = $cancelledFromNew ? min($created->addHours(2), $now) : $finished;
        }

        DB::table('orders')->where('id', $order->id)->update($updates);
    }

    /** Three phone-in orders taken by an admin: new, confirmed and delivered, with a discount and a delivery fee. */
    private function seedManualOrders($products, Admin $admin, CarbonImmutable $now): void
    {
        $customers = CustomerSeeder::CUSTOMERS;
        $specs = [
            [OrderStatus::New, 0, 4, 'طلب هاتفي من عميل قديم'],
            [OrderStatus::Confirmed, 1, 6, 'طلب هاتفي مع توصيل مجاني'],
            [OrderStatus::Delivered, 2, 15, 'طلب هاتفي بخصم ثابت'],
        ];

        foreach ($specs as $n => [$status, $customerIndex, $days, $note]) {
            $order = $this->place($customers[3 + $customerIndex], $this->lines($products, 50 + $n), OrderSource::Manual, $admin, $n === 1 ? '0.00' : '40.00', "manual {$note}");
            $this->edits->update($order->id, $n === 2
                ? ['discount_type' => DiscountType::Fixed->value, 'discount_value' => '20.00']
                : ['discount_type' => DiscountType::Percent->value, 'discount_value' => '5']);
            $this->advance($order, $status, $admin, 51 + $n);
            $this->backdate($order, $status, $now, $days, 51 + $n);
        }
    }

    /**
     * Order lines snapshot the product name and price, so the order survives the product being soft-deleted. A dedicated
     * discontinued product is created for this (the demo catalog stays intact) and trashed after the order is delivered.
     */
    private function seedOrderWithTrashedProduct(Admin $admin, CarbonImmutable $now): void
    {
        $category = Category::query()->orderBy('id')->first();
        $slug = 'discontinued-demo-product';

        if ($category === null || Product::withTrashed()->where('slug', $slug)->exists()) {
            return;
        }

        $product = Product::factory()->for($category)->create([
            'slug' => $slug,
            'sku' => $this->sequences->next('product_sku'),
            'name' => ['ar' => 'منتج متوقف عن الإنتاج', 'en' => 'Discontinued demo product'],
            'price' => '85.50',
        ]);

        $customer = CustomerSeeder::CUSTOMERS[4];
        $order = $this->place($customer, [['product_id' => $product->id, 'quantity' => 2, 'expected_unit_price' => null]], OrderSource::Website, null, '30.00', 'order whose product was trashed');
        $this->advance($order, OrderStatus::Delivered, $admin, 60);
        $this->backdate($order, OrderStatus::Delivered, $now, 40, 60);

        $product->delete();
    }
}
