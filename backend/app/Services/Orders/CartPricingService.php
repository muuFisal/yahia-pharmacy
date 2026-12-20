<?php

namespace App\Services\Orders;

use App\Exceptions\Orders\OrderRejectedException;
use App\Models\Product;
use App\Repositories\Catalog\ProductRepository;
use Illuminate\Support\Collection;

/** Resolves cart lines against the database: visibility, stock and (optionally) the client's price expectation. */
class CartPricingService
{
    public function __construct(private readonly ProductRepository $products) {}

    /**
     * Locks the products and rejects the whole cart when any line is unavailable or its expected price is stale.
     * Must run inside the placement transaction.
     *
     * @param  list<array{product_id: int, quantity: int, expected_unit_price: ?string}>  $lines
     * @return Collection<int, Product> keyed by id
     *
     * @throws OrderRejectedException PRODUCTS_UNAVAILABLE | PRICE_CHANGED
     */
    public function resolve(array $lines, bool $checkExpectedPrices): Collection
    {
        $products = $this->products->lockVisibleByIds(array_column($lines, 'product_id'));

        $unavailable = [];
        foreach ($lines as $line) {
            $product = $products->get($line['product_id']);

            if ($product === null || ! $product->in_stock) {
                $unavailable[] = ['product_id' => $line['product_id'], 'reason' => $product === null ? 'hidden' : 'out_of_stock'];
            }
        }

        if ($unavailable !== []) {
            throw new OrderRejectedException('PRODUCTS_UNAVAILABLE', ['lines' => $unavailable]);
        }

        if ($checkExpectedPrices) {
            $changed = [];
            foreach ($lines as $line) {
                $current = (string) $products->get($line['product_id'])->price;
                $expected = bcadd((string) $line['expected_unit_price'], '0', 2);

                if (bccomp($expected, $current, 2) !== 0) {
                    $changed[] = ['product_id' => $line['product_id'], 'expected_unit_price' => $expected, 'unit_price' => $current];
                }
            }

            if ($changed !== []) {
                throw new OrderRejectedException('PRICE_CHANGED', ['lines' => $changed]);
            }
        }

        return $products;
    }
}
