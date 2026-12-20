<?php

namespace App\Repositories\Catalog;

use App\Models\Product;
use App\Models\ProductImage;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;

class ProductImageRepository
{
    /** Row-locks the (non-trashed) product, so concurrent uploads cannot overshoot the gallery limit. */
    public function lockActiveProduct(int $productId): ?Product
    {
        return Product::query()->whereKey($productId)->lockForUpdate()->first();
    }

    public function countFor(int $productId): int
    {
        return ProductImage::query()->where('product_id', $productId)->count();
    }

    public function maxSortOrder(int $productId): int
    {
        return (int) ProductImage::query()->where('product_id', $productId)->max('sort_order');
    }

    /** @return list<int> */
    public function idsFor(int $productId): array
    {
        return ProductImage::query()->where('product_id', $productId)->pluck('id')->map(fn ($id): int => (int) $id)->all();
    }

    /** @return list<string> */
    public function pathsFor(int $productId): array
    {
        return ProductImage::query()->where('product_id', $productId)->pluck('path')->all();
    }

    public function findOfProduct(int $productId, int $imageId): ?ProductImage
    {
        return ProductImage::query()->where('product_id', $productId)->whereKey($imageId)->first();
    }

    public function create(int $productId, string $path, int $sortOrder): ProductImage
    {
        return ProductImage::query()->create(['product_id' => $productId, 'path' => $path, 'sort_order' => $sortOrder]);
    }

    /** @return Collection<int, ProductImage> */
    public function allFor(int $productId): Collection
    {
        return ProductImage::query()->where('product_id', $productId)->orderBy('sort_order')->orderBy('id')->get();
    }

    /**
     * sort_order = position (1-based) in one statement; every value is a binding.
     *
     * @param  list<int>  $ids
     */
    public function reorder(int $productId, array $ids): void
    {
        $cases = implode(' ', array_fill(0, count($ids), 'WHEN ? THEN ?'));
        $placeholders = implode(',', array_fill(0, count($ids), '?'));

        $bindings = [];
        foreach ($ids as $index => $id) {
            $bindings[] = $id;
            $bindings[] = $index + 1;
        }

        DB::update(
            "UPDATE product_images SET sort_order = CASE id {$cases} END, updated_at = ? WHERE product_id = ? AND id IN ({$placeholders})",
            [...$bindings, now()->toDateTimeString(), $productId, ...$ids],
        );
    }
}
