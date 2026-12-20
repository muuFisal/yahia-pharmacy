<?php

namespace App\Repositories\Customers;

use App\Enums\OrderStatus;
use App\Models\Customer;
use App\Repositories\Concerns\SearchesTranslations;
use App\Support\EgyptianPhone;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Pagination\LengthAwarePaginator;

class CustomerRepository
{
    use SearchesTranslations;

    public const SORTABLE = ['name', 'phone', 'orders_count', 'delivered_count', 'delivered_total', 'last_order_at'];

    /**
     * Admin list of non-trashed customers. Aggregates are correlated subqueries, so the query count stays fixed.
     *
     * @param  array{search?: ?string, sort?: ?string, direction?: ?string}  $filters
     */
    public function paginate(array $filters, int $perPage): LengthAwarePaginator
    {
        $sort = in_array($filters['sort'] ?? null, self::SORTABLE, true) ? $filters['sort'] : 'last_order_at';
        $direction = ($filters['direction'] ?? 'desc') === 'asc' ? 'asc' : 'desc';

        return $this->withAggregates(Customer::query())
            ->when(filled($filters['search'] ?? null), fn (Builder $q) => $this->applySearch($q, trim((string) $filters['search'])))
            ->orderBy($sort, $direction)
            ->orderBy('id', $direction)
            ->paginate($perPage);
    }

    /** Non-trashed customer with aggregates, or a 404. */
    public function findWithAggregates(int $id): Customer
    {
        return $this->withAggregates(Customer::query())->findOrFail($id);
    }

    /**
     * @param  Builder<Customer>  $query
     * @return Builder<Customer>
     */
    private function withAggregates(Builder $query): Builder
    {
        $delivered = fn (Builder $q) => $q->where('status', OrderStatus::Delivered->value);

        return $query
            ->withCount(['orders', 'orders as delivered_count' => $delivered])
            ->withSum(['orders as delivered_total' => $delivered], 'total')
            ->withMax('orders as last_order_at', 'created_at');
    }

    /** @param  Builder<Customer>  $query */
    private function applySearch(Builder $query, string $search): void
    {
        $query->where(function (Builder $w) use ($search): void {
            $w->where('name', 'like', self::likeTerm($search));

            if (($national = EgyptianPhone::searchDigits($search)) !== null) {
                $w->orWhere('phone', 'like', self::likeTerm($national));
            }
        });
    }

    /**
     * Upserts by normalized phone (E.164): name and last address follow the latest order and a soft-deleted
     * customer is restored. Must run inside the caller's transaction (the row is locked for update).
     */
    public function upsertByPhone(string $phone, string $name, string $address): Customer
    {
        $customer = $this->lockByPhone($phone);

        if ($customer === null) {
            try {
                return Customer::query()->create(['phone' => $phone, 'name' => $name, 'last_address' => $address]);
            } catch (UniqueConstraintViolationException) {
                // A concurrent request created the same customer first: take its row.
                $customer = $this->lockByPhone($phone) ?? throw new \LogicException('Customer vanished after a unique violation.');
            }
        }

        if ($customer->trashed()) {
            $customer->restore();
        }

        $customer->fill(['name' => $name, 'last_address' => $address])->save();

        return $customer;
    }

    private function lockByPhone(string $phone): ?Customer
    {
        return Customer::query()->withTrashed()->where('phone', $phone)->lockForUpdate()->first();
    }
}
