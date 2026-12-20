<?php

namespace App\Services\Orders;

use App\Enums\OrderStatus;
use App\Exceptions\Orders\OrderRejectedException;
use App\Models\Admin;
use App\Models\Order;
use App\Repositories\Orders\OrderRepository;
use Illuminate\Support\Facades\DB;

/** Status machine writes. Every transition reloads the row under a lock and checks the status AFTER locking. */
class OrderStatusService
{
    public function __construct(private readonly OrderRepository $orders) {}

    /** @throws OrderRejectedException ORDER_INVALID_TRANSITION */
    public function confirm(int $id, Admin $actor): Order
    {
        return $this->transition($id, OrderStatus::Confirmed, fn (): array => [
            'confirmed_at' => now(), 'confirmed_by' => $actor->id,
        ]);
    }

    /** @throws OrderRejectedException ORDER_INVALID_TRANSITION */
    public function deliver(int $id, Admin $actor): Order
    {
        return $this->transition($id, OrderStatus::Delivered, fn (): array => [
            'delivered_at' => now(), 'delivered_by' => $actor->id,
        ]);
    }

    /** @throws OrderRejectedException ORDER_INVALID_TRANSITION */
    public function cancel(int $id, string $reason, Admin $actor): Order
    {
        return $this->transition($id, OrderStatus::Cancelled, fn (): array => [
            'cancelled_at' => now(), 'cancelled_by' => $actor->id, 'cancel_reason' => trim($reason),
        ]);
    }

    /** @param  callable(): array<string, mixed>  $stamp */
    private function transition(int $id, OrderStatus $target, callable $stamp): Order
    {
        DB::transaction(function () use ($id, $target, $stamp): void {
            $order = $this->orders->lockById($id);

            if (! $order->status->canTransitionTo($target)) {
                throw new OrderRejectedException('ORDER_INVALID_TRANSITION', ['from' => $order->status->value, 'to' => $target->value]);
            }

            $order->fill(['status' => $target] + $stamp())->save();
        }, 3);

        return $this->orders->findForAdmin($id);
    }
}
