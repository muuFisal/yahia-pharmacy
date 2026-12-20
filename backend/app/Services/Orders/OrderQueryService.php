<?php

namespace App\Services\Orders;

use App\Enums\OrderStatus;
use App\Models\Order;
use App\Repositories\Orders\OrderRepository;
use Carbon\CarbonImmutable;
use Illuminate\Pagination\LengthAwarePaginator;

/** Read side of the admin orders API. Dates and KPI windows follow the business timezone and are queried in UTC. */
class OrderQueryService
{
    public function __construct(private readonly OrderRepository $orders) {}

    /** @param  array{status?: ?string, source?: ?string, search?: ?string, customer_id?: int|string|null, date_from?: ?string, date_to?: ?string}  $filters */
    public function list(array $filters, int $perPage): LengthAwarePaginator
    {
        $timezone = $this->timezone();

        $filters['created_from'] = filled($filters['date_from'] ?? null)
            ? CarbonImmutable::parse($filters['date_from'], $timezone)->startOfDay()->utc()
            : null;
        // date_to is inclusive: the window ends at the start of the next business day.
        $filters['created_before'] = filled($filters['date_to'] ?? null)
            ? CarbonImmutable::parse($filters['date_to'], $timezone)->addDay()->startOfDay()->utc()
            : null;

        return $this->orders->paginate($filters, min(max($perPage, 1), 100));
    }

    public function find(int $id): Order
    {
        return $this->orders->findForAdmin($id);
    }

    public function newCount(): int
    {
        return $this->orders->countByStatus(OrderStatus::New);
    }

    /** @return array{today_count: int, new_count: int, delivered_this_month: int, delivered_revenue_this_month: string} */
    public function metrics(): array
    {
        $now = CarbonImmutable::now($this->timezone());
        $today = $now->startOfDay();
        $month = $now->startOfMonth();

        return $this->orders->metrics(
            $today->utc(),
            $today->addDay()->utc(),
            $month->utc(),
            $month->addMonth()->utc(),
        );
    }

    private function timezone(): string
    {
        return (string) config('app.business_timezone', 'Africa/Cairo');
    }
}
