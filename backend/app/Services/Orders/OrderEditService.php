<?php

namespace App\Services\Orders;

use App\Enums\DiscountType;
use App\Exceptions\Orders\OrderRejectedException;
use App\Models\Order;
use App\Models\OrderItem;
use App\Repositories\Catalog\ProductRepository;
use App\Repositories\Orders\OrderRepository;
use App\Support\Orders\OrderTotals;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Edits of a `new` order. Existing lines keep their stored price and name snapshot (the admin never edits a price);
 * only products added by the edit are read from the catalog, and those must be visible and in stock.
 */
class OrderEditService
{
    public function __construct(
        private readonly OrderRepository $orders,
        private readonly ProductRepository $products,
    ) {}

    /**
     * @param  array<string, mixed>  $data  validated body; absent keys leave their section untouched
     *
     * @throws OrderRejectedException ORDER_NOT_EDITABLE | PRODUCTS_UNAVAILABLE
     * @throws ValidationException when the discount no longer fits the new subtotal
     */
    public function update(int $id, array $data): Order
    {
        DB::transaction(function () use ($id, $data): void {
            $order = $this->orders->lockById($id);

            if (! $order->status->isEditable()) {
                throw new OrderRejectedException('ORDER_NOT_EDITABLE');
            }

            $existing = $this->orders->linesOf($order);
            $replaceLines = array_key_exists('items', $data);
            $lines = $replaceLines ? $this->resolveLines($data['items'], $existing) : $this->fromExisting($existing);

            [$type, $value] = $this->discountOf($order, $data);
            $fee = array_key_exists('delivery_fee', $data) ? bcadd((string) $data['delivery_fee'], '0', 2) : (string) $order->delivery_fee;

            $totals = OrderTotals::calculate(
                array_map(fn (array $line): array => ['unit_price' => $line['unit_price'], 'quantity' => $line['quantity']], $lines),
                $type,
                $value,
                $fee,
            );

            if ($replaceLines && ! $this->sameLines($lines, $existing)) {
                foreach ($lines as $i => $line) {
                    $lines[$i]['line_total'] = $totals->lines[$i]['line_total'];
                }

                $before = $this->orders->auditLines(array_map(fn (OrderItem $item): array => [
                    'product_id' => $item->product_id, 'quantity' => $item->quantity, 'unit_price' => (string) $item->unit_price,
                ], $existing));
                $this->orders->replaceItems($order, $lines);
                $order->recordAuditEvent('lines_updated', ['lines' => $this->orders->auditLines($lines)], ['lines' => $before]);
            }

            $order->fill([
                'subtotal' => $totals->subtotal,
                'discount_type' => $type,
                'discount_value' => $type === null ? null : $value,
                'discount_amount' => $totals->discount_amount,
                'delivery_fee' => $totals->delivery_fee,
                'total' => $totals->total,
            ] + $this->textFields($data))->save();
        }, 3);

        return $this->orders->findForAdmin($id);
    }

    /**
     * Requested lines in request order. A kept line (`order_item_id`) reuses its stored product, price and snapshot and
     * only takes the new quantity (so an orphan line whose product was hard-deleted survives); a stored line that is not
     * named is removed. A new line (`product_id`) is locked and read from the catalog.
     *
     * @param  list<array{order_item_id?: int|string|null, product_id?: int|string|null, quantity: int|string}>  $requested
     * @param  list<OrderItem>  $existing
     * @return list<array{order_item_id: ?int, product_id: ?int, product_name: array<string, string>, unit_price: string, quantity: int, line_total: string, requires_prescription: bool}>
     *
     * @throws OrderRejectedException PRODUCTS_UNAVAILABLE
     * @throws ValidationException when a line id is foreign or a new product duplicates a kept line
     */
    private function resolveLines(array $requested, array $existing): array
    {
        $stored = collect($existing)->keyBy('id');
        // validated() builds entries field by field, so the keys can come back out of order: restore the request order.
        ksort($requested);
        $requested = array_values($requested);
        $errors = [];
        $keptProducts = [];
        $newIds = [];

        foreach ($requested as $i => $line) {
            if (filled($line['order_item_id'] ?? null)) {
                $item = $stored->get((int) $line['order_item_id']);

                if ($item === null) {
                    $errors["items.{$i}.order_item_id"] = [__('orders.unknown_order_item')];
                } elseif ($item->product_id !== null) {
                    $keptProducts[$item->product_id] = true;
                }
            } else {
                $newIds[$i] = (int) $line['product_id'];
            }
        }

        foreach ($newIds as $i => $pid) {
            if (isset($keptProducts[$pid])) {
                $errors["items.{$i}.product_id"] = [__('orders.duplicate_product')];
            }
        }

        if ($errors !== []) {
            throw ValidationException::withMessages($errors);
        }

        $products = $newIds === [] ? collect() : $this->products->lockVisibleByIds(array_values($newIds));

        $unavailable = [];
        foreach ($newIds as $pid) {
            $product = $products->get($pid);

            if ($product === null || ! $product->in_stock) {
                $unavailable[] = ['product_id' => $pid, 'reason' => $product === null ? 'hidden' : 'out_of_stock'];
            }
        }

        if ($unavailable !== []) {
            throw new OrderRejectedException('PRODUCTS_UNAVAILABLE', ['lines' => $unavailable]);
        }

        $lines = [];
        foreach ($requested as $i => $line) {
            $item = isset($newIds[$i]) ? null : $stored->get((int) $line['order_item_id']);
            $product = $item === null ? $products->get($newIds[$i]) : null;

            $lines[] = [
                'order_item_id' => $item?->id,
                'product_id' => $item !== null ? $item->product_id : $product->id,
                'product_name' => $item !== null ? (array) $item->product_name : $product->getTranslations('name'),
                'unit_price' => $item !== null ? (string) $item->unit_price : (string) $product->price,
                'quantity' => (int) $line['quantity'],
                'line_total' => '0.00',
                'requires_prescription' => $item !== null ? (bool) $item->requires_prescription : (bool) $product->requires_prescription,
            ];
        }

        return $lines;
    }

    /**
     * True when the result is exactly the stored set: every stored line kept once with its quantity and nothing added.
     *
     * @param  list<array{order_item_id: ?int, quantity: int}>  $lines
     * @param  list<OrderItem>  $existing
     */
    private function sameLines(array $lines, array $existing): bool
    {
        if (count($lines) !== count($existing)) {
            return false;
        }

        // Explicit int casts: the comparison must not depend on how the request or the model cast the values.
        $quantities = collect($existing)->mapWithKeys(fn ($item): array => [(int) $item['id'] => (int) $item['quantity']]);

        foreach ($lines as $line) {
            $id = $line['order_item_id'] === null ? null : (int) $line['order_item_id'];
            if ($id === null || ! $quantities->has($id) || $quantities->get($id) !== (int) $line['quantity']) {
                return false;
            }
        }

        return true;
    }

    /**
     * @param  list<OrderItem>  $existing
     * @return list<array{product_id: ?int, product_name: array<string, string>, unit_price: string, quantity: int, line_total: string, requires_prescription: bool}>
     */
    private function fromExisting(array $existing): array
    {
        return array_map(fn (OrderItem $item): array => [
            'product_id' => $item->product_id,
            'product_name' => (array) $item->product_name,
            'unit_price' => (string) $item->unit_price,
            'quantity' => $item->quantity,
            'line_total' => (string) $item->line_total,
            'requires_prescription' => $item->requires_prescription,
        ], $existing);
    }

    /**
     * The discount is one section: when either key is sent both come from the request (a missing one means null).
     *
     * @param  array<string, mixed>  $data
     * @return array{0: ?DiscountType, 1: ?string}
     */
    private function discountOf(Order $order, array $data): array
    {
        if (! array_key_exists('discount_type', $data) && ! array_key_exists('discount_value', $data)) {
            return [$order->discount_type, $order->discount_value === null ? null : (string) $order->discount_value];
        }

        $value = $data['discount_value'] ?? null;

        return [
            isset($data['discount_type']) ? DiscountType::from($data['discount_type']) : null,
            $value === null ? null : bcadd((string) $value, '0', 2),
        ];
    }

    /**
     * @param  array<string, mixed>  $data
     * @return array<string, ?string>
     */
    private function textFields(array $data): array
    {
        $out = [];

        foreach (['address', 'notes', 'admin_notes'] as $key) {
            if (array_key_exists($key, $data)) {
                $text = $data[$key] === null ? '' : trim((string) $data[$key]);
                $out[$key] = $text === '' && $key !== 'address' ? null : $text;
            }
        }

        return $out;
    }
}
