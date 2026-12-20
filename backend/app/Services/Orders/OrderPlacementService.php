<?php

namespace App\Services\Orders;

use App\Enums\DiscountType;
use App\Enums\OrderSource;
use App\Enums\OrderStatus;
use App\Exceptions\Orders\OrderRejectedException;
use App\Models\Admin;
use App\Models\Order;
use App\Models\OrderIdempotencyKey;
use App\Repositories\Customers\CustomerRepository;
use App\Repositories\Orders\OrderIdempotencyRepository;
use App\Repositories\Orders\OrderRepository;
use App\Services\Settings\SettingService;
use App\Services\System\NumberSequenceService;
use App\Support\EgyptianPhone;
use App\Support\Orders\OrderTotals;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class OrderPlacementService
{
    public function __construct(
        private readonly CartPricingService $pricing,
        private readonly OrderRepository $orders,
        private readonly CustomerRepository $customers,
        private readonly OrderIdempotencyRepository $keys,
        private readonly NumberSequenceService $numbers,
        private readonly SettingService $settings,
    ) {}

    /**
     * Public checkout. With an Idempotency-Key the same body replays the same order and a different body is a 409,
     * also when two requests race (the unique key row is inserted in the order's own transaction).
     *
     * @param  array{name: string, phone: string, address: string, notes?: ?string, items: list<array{product_id: int|string, quantity: int|string, expected_unit_price: int|float|string}>}  $data
     * @return array{order: Order, replayed: bool}
     *
     * @throws OrderRejectedException
     */
    public function placeFromStorefront(array $data, ?string $idempotencyKey): array
    {
        $input = $this->storefrontInput($data);

        return $this->placeIdempotently($input, $idempotencyKey === null ? null : $this->scopedKey('store', $idempotencyKey));
    }

    /**
     * Runs place() once per key. The unique key row is inserted in the order's own transaction, so a lost race
     * rolls back (the order number is released) and replays the winner's order. Same fingerprint replays, a different one is a 409.
     *
     * @return array{order: Order, replayed: bool}
     */
    private function placeIdempotently(PlacementInput $input, ?string $storedKey): array
    {
        $fingerprint = $this->fingerprint($input);

        if ($storedKey !== null && ($existing = $this->keys->findByKey($storedKey)) !== null) {
            return $this->replay($existing, $fingerprint);
        }

        try {
            $order = DB::transaction(function () use ($input, $storedKey, $fingerprint): Order {
                $order = $this->place($input);

                if ($storedKey !== null) {
                    $this->keys->create($storedKey, $fingerprint, $order->id);
                }

                return $order;
            }, 3);
        } catch (UniqueConstraintViolationException $e) {
            $existing = $storedKey !== null ? $this->keys->findByKey($storedKey) : null;

            if ($existing === null) {
                throw $e;
            }

            return $this->replay($existing, $fingerprint);
        }

        return ['order' => $order, 'replayed' => false];
    }

    /** Storefront and admin keys (and different admins) live in separate namespaces; the hash keeps the value inside the 100-char column. */
    private function scopedKey(string $scope, string $key): string
    {
        return $scope.':'.hash('sha256', $key);
    }

    /**
     * Admin phone-in order: no storefront rules (orders switch, minimum, expected prices), but stock and visibility still apply.
     *
     * @param  array{name: string, phone: string, address: string, notes?: ?string, admin_notes?: ?string, delivery_fee?: int|float|string|null, discount_type?: ?string, discount_value?: int|float|string|null, items: list<array{product_id: int|string, quantity: int|string}>}  $data
     * @return array{order: Order, replayed: bool}
     *
     * @throws OrderRejectedException|ValidationException
     */
    public function placeManual(array $data, Admin $actor, ?string $idempotencyKey = null): array
    {
        $text = fn (string $key): ?string => isset($data[$key]) && trim((string) $data[$key]) !== '' ? trim((string) $data[$key]) : null;
        $money = fn (string $key): ?string => isset($data[$key]) ? bcadd((string) $data[$key], '0', 2) : null;

        $result = $this->placeIdempotently(new PlacementInput(
            name: trim($data['name']),
            phone: EgyptianPhone::toE164($data['phone']),
            address: trim($data['address']),
            notes: $text('notes'),
            lines: array_map(fn (array $item): array => [
                'product_id' => (int) $item['product_id'],
                'quantity' => (int) $item['quantity'],
                'expected_unit_price' => null,
            ], array_values($data['items'])),
            source: OrderSource::Manual,
            flags: PlacementFlags::manual(),
            createdByAdminId: $actor->id,
            deliveryFee: $money('delivery_fee'),
            discountType: isset($data['discount_type']) ? DiscountType::from($data['discount_type']) : null,
            discountValue: $money('discount_value'),
            adminNotes: $text('admin_notes'),
        ), $idempotencyKey === null ? null : $this->scopedKey('admin:'.$actor->id, $idempotencyKey));

        return ['order' => $this->orders->findForAdmin($result['order']->id), 'replayed' => $result['replayed']];
    }

    /**
     * Shared placement used by the storefront and manual orders. Atomic: any rejection rolls everything back.
     * No automatic retry: a deadlock surfaces to the caller (one attempt). Laravel could only retry when this is the
     * outermost transaction anyway; nested in a caller's transaction (manual/idempotent paths, seeders) it joins it.
     *
     * @throws OrderRejectedException|ValidationException
     */
    public function place(PlacementInput $input): Order
    {
        $platform = $this->settings->platform();

        // Fail closed (spec anti-goal): storefront orders need the switch explicitly on AND a WhatsApp number to hand
        // the order to; a missing key, false or an empty number all refuse. Manual (admin) orders skip this check.
        $phone = $platform['orders_whatsapp_phone'] ?? null;
        $acceptsOrders = ($platform['orders_enabled'] ?? false) === true && is_string($phone) && trim($phone) !== '';

        if ($input->flags->enforceOrdersEnabled && ! $acceptsOrders) {
            $message = trim((string) ($platform['orders_disabled_message_display'] ?? ''));

            throw new OrderRejectedException('ORDERS_DISABLED', [], 422, $message !== '' ? $message : null);
        }

        return DB::transaction(function () use ($input, $platform): Order {
            $products = $this->pricing->resolve($input->lines, $input->flags->checkExpectedPrices);

            $totals = OrderTotals::calculate(
                array_map(fn (array $line): array => ['unit_price' => (string) $products->get($line['product_id'])->price, 'quantity' => $line['quantity']], $input->lines),
                $input->discountType,
                $input->discountValue,
                $input->deliveryFee ?? (string) ($platform['default_delivery_fee'] ?? '0.00'),
            );

            if ($input->flags->enforceMinimum) {
                $minimum = (string) ($platform['min_order_amount'] ?? '0.00');

                if (bccomp($totals->subtotal, $minimum, 2) < 0) {
                    throw new OrderRejectedException('BELOW_MINIMUM', ['minimum' => $minimum, 'subtotal' => $totals->subtotal]);
                }
            }

            $customer = $this->customers->upsertByPhone($input->phone, $input->name, $input->address);

            $lines = [];
            foreach ($input->lines as $i => $line) {
                $product = $products->get($line['product_id']);
                $lines[] = [
                    'product_id' => $product->id,
                    'product_name' => $product->getTranslations('name'),
                    'unit_price' => (string) $product->price,
                    'quantity' => $line['quantity'],
                    'line_total' => $totals->lines[$i]['line_total'],
                    'requires_prescription' => (bool) $product->requires_prescription,
                ];
            }

            return $this->orders->createWithItems([
                'number' => $this->numbers->next('order'),
                'customer_id' => $customer->id,
                'source' => $input->source,
                'created_by_admin_id' => $input->createdByAdminId,
                'customer_name' => $input->name,
                'customer_phone' => $input->phone,
                'address' => $input->address,
                'notes' => $input->notes,
                'admin_notes' => $input->adminNotes,
                'status' => OrderStatus::New,
                'subtotal' => $totals->subtotal,
                'discount_type' => $input->discountType,
                'discount_value' => $input->discountValue,
                'discount_amount' => $totals->discount_amount,
                'delivery_fee' => $totals->delivery_fee,
                'total' => $totals->total,
            ], $lines);
        }, 3);
    }

    /** @return array{order: Order, replayed: bool} */
    private function replay(OrderIdempotencyKey $existing, string $fingerprint): array
    {
        if (! hash_equals($existing->fingerprint, $fingerprint)) {
            throw new OrderRejectedException('IDEMPOTENCY_CONFLICT', [], 409);
        }

        return ['order' => $this->orders->findForReceipt($existing->order_id), 'replayed' => true];
    }

    /** @param array<string, mixed> $data */
    private function storefrontInput(array $data): PlacementInput
    {
        $lines = array_map(fn (array $item): array => [
            'product_id' => (int) $item['product_id'],
            'quantity' => (int) $item['quantity'],
            'expected_unit_price' => bcadd((string) $item['expected_unit_price'], '0', 2),
        ], array_values($data['items']));

        return new PlacementInput(
            name: trim($data['name']),
            phone: EgyptianPhone::toE164($data['phone']),
            address: trim($data['address']),
            notes: isset($data['notes']) ? trim($data['notes']) : null,
            lines: $lines,
            source: OrderSource::Website,
            flags: PlacementFlags::storefront(),
        );
    }

    /** sha256 of the canonical JSON of the validated body: sorted keys, lines sorted by product_id, phone normalized. */
    private function fingerprint(PlacementInput $input): string
    {
        $lines = $input->lines;
        usort($lines, fn (array $a, array $b): int => $a['product_id'] <=> $b['product_id']);

        $canonical = [
            'name' => $input->name,
            'phone' => $input->phone,
            'address' => $input->address,
            'notes' => $input->notes === '' ? null : $input->notes,
            'items' => array_map(function (array $line): array {
                ksort($line);

                return $line;
            }, $lines),
        ];
        if ($input->source === OrderSource::Manual) {
            $canonical += [
                'source' => $input->source->value,
                'delivery_fee' => $input->deliveryFee,
                'discount_type' => $input->discountType?->value,
                'discount_value' => $input->discountValue,
                'admin_notes' => $input->adminNotes,
            ];
        }
        ksort($canonical);

        return hash('sha256', json_encode($canonical, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR));
    }
}
