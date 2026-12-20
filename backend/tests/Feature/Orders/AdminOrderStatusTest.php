<?php

namespace Tests\Feature\Orders;

use App\Enums\OrderStatus;
use App\Models\AuditLog;
use App\Models\Order;
use Illuminate\Support\Facades\DB;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\Concerns\ActsAsStaff;
use Tests\Concerns\BuildsOrders;
use Tests\TestCase;

class AdminOrderStatusTest extends TestCase
{
    use ActsAsStaff, BuildsOrders;

    private const BASE = '/api/v1/admin/orders';

    protected function setUp(): void
    {
        parent::setUp();
        $this->seedRoles();
    }

    private function newOrder(OrderStatus $status = OrderStatus::New): Order
    {
        return $this->orderWith([[$this->product(), 1]], ['status' => $status]);
    }

    public function test_confirm_then_deliver_stamps_time_and_actor(): void
    {
        $confirmer = $this->superAdmin();
        $deliverer = $this->superAdmin();
        $order = $this->newOrder();

        $this->travelTo('2026-12-22 10:00:00');
        $this->as($confirmer)->postJson(self::BASE."/{$order->id}/confirm")->assertOk()
            ->assertJsonPath('data.status.value', 'confirmed')
            ->assertJsonPath('data.timeline.confirmed_by.id', $confirmer->id)
            ->assertJsonPath('data.allowed_transitions', ['delivered', 'cancelled']);

        $this->travelTo('2026-12-22 15:00:00');
        $this->as($deliverer)->postJson(self::BASE."/{$order->id}/deliver")->assertOk()
            ->assertJsonPath('data.status.value', 'delivered')
            ->assertJsonPath('data.timeline.delivered_by.id', $deliverer->id)
            ->assertJsonPath('data.allowed_transitions', []);

        $fresh = $order->fresh();
        $this->assertSame($confirmer->id, $fresh->confirmed_by);
        $this->assertSame('2026-12-22 10:00:00', $fresh->confirmed_at->utc()->format('Y-m-d H:i:s'));
        $this->assertSame($deliverer->id, $fresh->delivered_by);
        $this->assertSame('2026-12-22 15:00:00', $fresh->delivered_at->utc()->format('Y-m-d H:i:s'));
        $this->assertNull($fresh->cancelled_at);

        $events = AuditLog::query()->where('auditable_type', (new Order)->getMorphClass())->where('auditable_id', $order->id)->where('event', 'updated')->get();
        $this->assertCount(2, $events);
        $this->assertSame([$confirmer->id, $deliverer->id], $events->pluck('actor_id')->all());
        $this->assertSame('confirmed', $events[0]->new_values['status']);
    }

    #[DataProvider('cancellable')]
    public function test_cancel_records_the_reason_and_actor(OrderStatus $from): void
    {
        $actor = $this->superAdmin();
        $order = $this->newOrder($from);

        $this->as($actor)->postJson(self::BASE."/{$order->id}/cancel", ['reason' => 'Customer changed their mind'])->assertOk()
            ->assertJsonPath('data.status.value', 'cancelled')
            ->assertJsonPath('data.cancel_reason', 'Customer changed their mind')
            ->assertJsonPath('data.timeline.cancelled_by.id', $actor->id)
            ->assertJsonPath('data.allowed_transitions', []);

        $fresh = $order->fresh();
        $this->assertSame($actor->id, $fresh->cancelled_by);
        $this->assertNotNull($fresh->cancelled_at);
    }

    /** @return array<string, array{0: OrderStatus}> */
    public static function cancellable(): array
    {
        return ['from new' => [OrderStatus::New], 'from confirmed' => [OrderStatus::Confirmed]];
    }

    public function test_cancel_requires_a_reason_of_at_most_500_characters(): void
    {
        $order = $this->newOrder();
        $admin = $this->as($this->superAdmin());

        $admin->postJson(self::BASE."/{$order->id}/cancel")->assertUnprocessable()->assertJsonValidationErrors('reason');
        $admin->postJson(self::BASE."/{$order->id}/cancel", ['reason' => '   '])->assertUnprocessable()->assertJsonValidationErrors('reason');
        $admin->postJson(self::BASE."/{$order->id}/cancel", ['reason' => str_repeat('a', 501)])->assertUnprocessable()->assertJsonValidationErrors('reason');
        $admin->postJson(self::BASE."/{$order->id}/cancel", ['reason' => '<b>x</b>'])->assertUnprocessable()->assertJsonValidationErrors('reason');
        $admin->postJson(self::BASE."/{$order->id}/cancel", ['reason' => str_repeat('a', 500)])->assertOk();
    }

    public function test_illegal_transitions_are_rejected(): void
    {
        $admin = $this->as($this->superAdmin());
        $cases = [
            // [status, action, expected to]
            [OrderStatus::New, 'deliver', 'delivered'],
            [OrderStatus::Confirmed, 'confirm', 'confirmed'],
            [OrderStatus::Delivered, 'confirm', 'confirmed'],
            [OrderStatus::Delivered, 'deliver', 'delivered'],
            [OrderStatus::Delivered, 'cancel', 'cancelled'],
            [OrderStatus::Cancelled, 'confirm', 'confirmed'],
            [OrderStatus::Cancelled, 'deliver', 'delivered'],
            [OrderStatus::Cancelled, 'cancel', 'cancelled'],
        ];

        foreach ($cases as [$from, $action, $to]) {
            $order = $this->newOrder($from);
            $admin->postJson(self::BASE."/{$order->id}/{$action}", ['reason' => 'because'])
                ->assertUnprocessable()
                ->assertJsonPath('code', 'ORDER_INVALID_TRANSITION')
                ->assertJsonPath('data.code', 'ORDER_INVALID_TRANSITION')
                ->assertJsonPath('data.from', $from->value)
                ->assertJsonPath('data.to', $to);
            $this->assertSame($from, $order->fresh()->status, "{$from->value} -> {$action}");
        }
    }

    public function test_transitions_lock_the_row(): void
    {
        $order = $this->newOrder();
        $admin = $this->as($this->superAdmin());

        // Two admins act on the same order: the second one reloads the row under the lock and sees `confirmed`.
        $admin->postJson(self::BASE."/{$order->id}/confirm")->assertOk();
        $admin->postJson(self::BASE."/{$order->id}/confirm")->assertUnprocessable()->assertJsonPath('data.code', 'ORDER_INVALID_TRANSITION');

        $this->assertSame(1, AuditLog::query()->where('auditable_id', $order->id)->where('auditable_type', (new Order)->getMorphClass())->where('event', 'updated')->count());

        $queries = [];
        DB::listen(function ($q) use (&$queries): void {
            $queries[] = $q->sql;
        });
        $other = $this->newOrder();
        $admin->postJson(self::BASE."/{$other->id}/confirm")->assertOk();

        $this->assertTrue(collect($queries)->contains(fn (string $sql): bool => str_contains($sql, 'from `orders`') && str_contains($sql, 'for update')));
    }

    public function test_a_stale_state_cannot_overwrite_a_cancel_with_a_confirm(): void
    {
        $order = $this->newOrder();
        $admin = $this->as($this->superAdmin());
        $stale = Order::query()->find($order->id); // what a second admin loaded before the cancel

        $admin->postJson(self::BASE."/{$order->id}/cancel", ['reason' => 'No stock'])->assertOk();
        $this->assertSame(OrderStatus::New, $stale->status);

        $admin->postJson(self::BASE."/{$order->id}/confirm")->assertUnprocessable();
        $this->assertSame(OrderStatus::Cancelled, $order->fresh()->status);
        $this->assertNull($order->fresh()->confirmed_at);
    }

    public function test_unknown_order_is_404(): void
    {
        $this->as($this->superAdmin())->postJson(self::BASE.'/424242/confirm')->assertNotFound();
    }

    public function test_there_is_no_delete_route(): void
    {
        $order = $this->newOrder();
        $admin = $this->as($this->superAdmin());

        foreach (['', '/force', '/restore'] as $suffix) {
            $status = $admin->deleteJson(self::BASE."/{$order->id}{$suffix}")->status();
            $this->assertContains($status, [404, 405], "DELETE {$suffix}");
        }
        $this->assertDatabaseHas('orders', ['id' => $order->id]);
    }
}
