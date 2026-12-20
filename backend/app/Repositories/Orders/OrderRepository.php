<?php

namespace App\Repositories\Orders;

use App\Enums\OrderStatus;
use App\Models\Order;
use App\Models\OrderItem;
use App\Repositories\Concerns\SearchesTranslations;
use App\Support\EgyptianPhone;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Relations\Relation;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;

class OrderRepository
{
    use SearchesTranslations;

    /**
     * Creates the order and bulk-inserts its lines (one query however many lines).
     *
     * @param  array<string, mixed>  $attributes
     * @param  list<array{product_id: int, product_name: array<string, string>, unit_price: string, quantity: int, line_total: string, requires_prescription: bool}>  $lines
     */
    public function createWithItems(array $attributes, array $lines): Order
    {
        $order = Order::query()->create($attributes);

        $this->insertItems($order, $lines);

        // The Auditable trait only snapshots the order row: record the lines as their own audit event.
        $order->recordAuditEvent('lines_created', ['lines' => $this->auditLines($lines)]);

        return $this->findForReceipt($order->id);
    }

    public function findForReceipt(int $id): Order
    {
        return Order::query()
            ->with(['items' => fn (Relation $q) => $q->orderBy('id')])
            ->findOrFail($id);
    }

    /**
     * Admin list. `date_from`/`date_to` are already converted to a half-open UTC window by the service.
     *
     * @param  array{status?: ?string, source?: ?string, search?: ?string, customer_id?: int|string|null, created_from?: ?CarbonInterface, created_before?: ?CarbonInterface}  $filters
     */
    public function paginate(array $filters, int $perPage): LengthAwarePaginator
    {
        return Order::query()
            ->withCount('items')
            ->when(filled($filters['status'] ?? null), fn (Builder $q) => $q->where('status', $filters['status']))
            ->when(filled($filters['source'] ?? null), fn (Builder $q) => $q->where('source', $filters['source']))
            ->when(filled($filters['customer_id'] ?? null), fn (Builder $q) => $q->where('customer_id', (int) $filters['customer_id']))
            ->when(($filters['created_from'] ?? null) !== null, fn (Builder $q) => $q->where('created_at', '>=', $filters['created_from']))
            ->when(($filters['created_before'] ?? null) !== null, fn (Builder $q) => $q->where('created_at', '<', $filters['created_before']))
            ->when(filled($filters['search'] ?? null), fn (Builder $q) => $this->applySearch($q, trim((string) $filters['search'])))
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->paginate($perPage);
    }

    /** Detail view: every relation the resource prints, loaded in a fixed number of queries. */
    public function findForAdmin(int $id): Order
    {
        return Order::query()->with($this->detailRelations())->findOrFail($id);
    }

    public function loadForAdmin(Order $order): Order
    {
        return $order->load($this->detailRelations());
    }

    /** Reloads the row with `FOR UPDATE`. Must run inside a transaction; the caller checks the status AFTER this. */
    public function lockById(int $id): Order
    {
        return Order::query()->lockForUpdate()->findOrFail($id);
    }

    /** @return list<OrderItem> the order's lines, oldest first */
    public function linesOf(Order $order): array
    {
        return OrderItem::query()->where('order_id', $order->id)->orderBy('id')->get()->all();
    }

    /**
     * Replaces the whole line set (delete + one bulk insert).
     *
     * @param  list<array{product_id: ?int, product_name: array<string, string>, unit_price: string, quantity: int, line_total: string, requires_prescription: bool}>  $lines
     */
    public function replaceItems(Order $order, array $lines): void
    {
        OrderItem::query()->where('order_id', $order->id)->delete();
        $this->insertItems($order, $lines);
    }

    public function countByStatus(OrderStatus $status): int
    {
        return Order::query()->where('status', $status->value)->count();
    }

    /**
     * Every KPI in one aggregate query. Windows are half-open UTC ranges computed from the business timezone.
     *
     * @return array{today_count: int, new_count: int, delivered_this_month: int, delivered_revenue_this_month: string}
     */
    public function metrics(CarbonInterface $todayStart, CarbonInterface $todayEnd, CarbonInterface $monthStart, CarbonInterface $monthEnd): array
    {
        // One round trip, one scalar subquery per KPI. Each filters on bare indexed columns (sargable ranges, no
        // function on a column): created_at → orders_created_at_index, status → orders_status_index,
        // (status, delivered_at) → orders_status_delivered_at_index. No full-table CASE aggregation.
        $orders = fn () => Order::query()->toBase();
        $delivered = fn () => $orders()->where('status', OrderStatus::Delivered->value)
            ->where('delivered_at', '>=', $monthStart)->where('delivered_at', '<', $monthEnd);

        $row = DB::query()
            ->selectSub($orders()->where('created_at', '>=', $todayStart)->where('created_at', '<', $todayEnd)->selectRaw('COUNT(*)'), 'today_count')
            ->selectSub($orders()->where('status', OrderStatus::New->value)->selectRaw('COUNT(*)'), 'new_count')
            ->selectSub($delivered()->selectRaw('COUNT(*)'), 'delivered_this_month')
            ->selectSub($delivered()->selectRaw('COALESCE(SUM(total), 0)'), 'delivered_revenue_this_month')
            ->first();

        return [
            'today_count' => (int) ($row->today_count ?? 0),
            'new_count' => (int) ($row->new_count ?? 0),
            'delivered_this_month' => (int) ($row->delivered_this_month ?? 0),
            'delivered_revenue_this_month' => bcadd((string) ($row->delivered_revenue_this_month ?? '0'), '0', 2),
        ];
    }

    /**
     * Compact before/after form of lines for the `lines_*` audit events.
     *
     * @param  iterable<array{product_id: ?int, quantity: int, unit_price: string}>  $lines
     * @return list<array{product_id: ?int, quantity: int, unit_price: string}>
     */
    public function auditLines(iterable $lines): array
    {
        $out = [];
        foreach ($lines as $line) {
            $out[] = ['product_id' => $line['product_id'], 'quantity' => $line['quantity'], 'unit_price' => (string) $line['unit_price']];
        }

        return $out;
    }

    /** @return list<string|callable> */
    private function detailRelations(): array
    {
        return [
            'items' => fn (Relation $q) => $q->orderBy('id'),
            // Just what the storefront-visibility rule needs, so the admin sees whether the line could be re-ordered today.
            'items.product' => fn (Relation $q) => $q->select(['id', 'category_id', 'is_active', 'in_stock', 'deleted_at']),
            'items.product.category' => fn (Relation $q) => $q->select(['id', 'is_active']),
            'customer',
            'createdBy', 'confirmedBy', 'deliveredBy', 'cancelledBy',
        ];
    }

    /** Matches the order number, the customer name, or (for phone-looking input) the phone in any Egyptian spelling. */
    private function applySearch(Builder $query, string $search): void
    {
        $term = self::likeTerm($search);

        $query->where(function (Builder $w) use ($term, $search): void {
            $w->where('number', 'like', $term)->orWhere('customer_name', 'like', $term);

            if (($national = EgyptianPhone::searchDigits($search)) !== null) {
                $w->orWhere('customer_phone', 'like', self::likeTerm($national));
            }
        });
    }

    /** @param list<array{product_id: ?int, product_name: array<string, string>, unit_price: string, quantity: int, line_total: string, requires_prescription: bool}> $lines */
    private function insertItems(Order $order, array $lines): void
    {
        $now = now();

        OrderItem::query()->insert(array_map(fn (array $line): array => [
            'order_id' => $order->id,
            'product_id' => $line['product_id'],
            'product_name' => json_encode($line['product_name'], JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR),
            'unit_price' => $line['unit_price'],
            'quantity' => $line['quantity'],
            'line_total' => $line['line_total'],
            'requires_prescription' => $line['requires_prescription'],
            'created_at' => $now,
            'updated_at' => $now,
        ], $lines));
    }
}
