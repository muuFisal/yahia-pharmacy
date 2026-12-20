<?php

namespace App\Services\Catalog;

use App\Enums\ProductSort;
use App\Models\Admin;
use App\Models\Product;
use App\Repositories\Catalog\ProductImageRepository;
use App\Repositories\Catalog\ProductRepository;
use App\Services\Seo\SitemapService;
use App\Services\System\NumberSequenceService;
use App\Utils\ImageManager;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\UploadedFile;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\LazyCollection;
use Illuminate\Validation\ValidationException;
use Throwable;

class ProductService
{
    public const IMAGE_DIRECTORY = 'products';

    public const STOREFRONT_DEFAULT_PER_PAGE = 12;

    public const STOREFRONT_MAX_PER_PAGE = 48;

    public const RELATED_LIMIT = 4;

    public function __construct(
        private readonly ProductRepository $products,
        private readonly ProductImageRepository $gallery,
        private readonly NumberSequenceService $sequences,
        private readonly ImageManager $images,
    ) {}

    /** @param  array<string, mixed>  $filters */
    public function list(array $filters, int $perPage): LengthAwarePaginator
    {
        return $this->products->paginate($filters, min(max($perPage, 1), 100));
    }

    public function find(int $id): Product
    {
        return $this->products->findWithTrashed($id) ?? throw new ModelNotFoundException;
    }

    /** @return array{total: int, active: int, out_of_stock: int, on_offer: int, requires_prescription: int} */
    public function metrics(): array
    {
        return $this->products->metrics();
    }

    /**
     * @param  array<string, mixed>  $data
     *
     * @throws ValidationException
     */
    public function create(array $data, Admin $actor): Product
    {
        $uploaded = null;

        try {
            $product = DB::transaction(function () use ($data, &$uploaded): Product {
                $attributes = $this->attributes($data);
                // Issued inside the transaction: a rolled-back create releases the number.
                $attributes['sku'] = $this->sequences->next('product_sku');

                if (($data['image'] ?? null) instanceof UploadedFile) {
                    $uploaded = $this->images->upload(self::IMAGE_DIRECTORY, $data['image']);
                    $attributes['image'] = $uploaded;
                }

                return $this->products->create($attributes);
            });
        } catch (Throwable $e) {
            $this->images->delete($uploaded);

            throw $this->translateConflict($e);
        }

        // Outside the try: a cache failure must never delete the image of a committed row.
        SitemapService::clearCache();

        return $this->find($product->id);
    }

    /**
     * @param  array<string, mixed>  $data
     *
     * @throws ValidationException
     */
    public function update(int $id, array $data, Admin $actor): Product
    {
        $product = $this->findActive($id);
        $attributes = $this->attributes($data);
        $this->assertOfferPair($product, $attributes);
        $uploaded = null;
        $stale = null;

        try {
            DB::transaction(function () use ($product, &$attributes, $data, &$uploaded, &$stale): void {
                if (($data['image'] ?? null) instanceof UploadedFile) {
                    $uploaded = $this->images->upload(self::IMAGE_DIRECTORY, $data['image']);
                    $attributes['image'] = $uploaded;
                    $stale = $product->image;
                } elseif (filter_var($data['remove_image'] ?? false, FILTER_VALIDATE_BOOLEAN) && $product->image !== null) {
                    $attributes['image'] = null;
                    $stale = $product->image;
                }

                $this->products->update($product, $attributes);
            });
        } catch (Throwable $e) {
            $this->images->delete($uploaded);

            throw $this->translateConflict($e);
        }

        SitemapService::clearCache();

        // The old file goes only after the commit, so a rollback never loses the current image.
        $this->images->delete($stale);

        return $this->find($id);
    }

    public function delete(int $id): void
    {
        $this->findActive($id)->delete();

        SitemapService::clearCache();
    }

    public function restore(int $id): Product
    {
        $product = $this->find($id);

        if (! $product->trashed()) {
            throw new ModelNotFoundException;
        }

        // A product must never come back to life under a deleted category.
        if ($product->category?->trashed()) {
            throw ValidationException::withMessages(['category_id' => [__('catalog.category_trashed')]]);
        }

        $product->restore();
        SitemapService::clearCache();

        return $this->find($id);
    }

    /** @throws ValidationException */
    public function forceDelete(int $id): void
    {
        $files = [];

        DB::transaction(function () use ($id, &$files): void {
            $product = $this->find($id);

            if (! $product->trashed()) {
                throw ValidationException::withMessages(['product' => [__('catalog.product_not_trashed')]]);
            }

            $files = [...$this->gallery->pathsFor($product->id), $product->image];
            // Gallery rows go with the product (cascade); the files follow after the commit.
            $product->forceDelete();
        });

        SitemapService::clearCache();

        foreach ($files as $path) {
            $this->images->delete($path);
        }
    }

    /**
     * Public list. Unknown filters never reach here (the request validates them); per_page is capped.
     *
     * @param  array<string, mixed>  $filters
     */
    public function listForStorefront(array $filters): LengthAwarePaginator
    {
        $perPage = min(max((int) ($filters['per_page'] ?? self::STOREFRONT_DEFAULT_PER_PAGE), 1), self::STOREFRONT_MAX_PER_PAGE);
        $sort = ProductSort::tryFrom((string) ($filters['sort'] ?? '')) ?? ProductSort::BestSellers;

        return $this->products->paginateForStorefront($filters, $sort, $perPage);
    }

    public function findVisibleBySlug(string $slug): Product
    {
        return $this->products->findVisibleBySlug($slug) ?? throw new ModelNotFoundException;
    }

    /** @return LazyCollection<int, Product> */
    public function visibleForSitemap(): LazyCollection
    {
        return $this->products->visibleForSitemap();
    }

    /** @return Collection<int, Product> */
    public function relatedFor(Product $product): Collection
    {
        return $this->products->relatedFor($product, self::RELATED_LIMIT);
    }

    /** @return array{min: string|null, max: string|null} */
    public function priceRange(): array
    {
        return $this->products->visiblePriceRange();
    }

    /**
     * Writable columns only: sku, ids and timestamps are never taken from input.
     *
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    private function attributes(array $data): array
    {
        $attributes = [];

        foreach (['slug', 'category_id', 'price', 'dosage_form', 'target_group'] as $key) {
            if (array_key_exists($key, $data)) {
                $attributes[$key] = $data[$key];
            }
        }

        if (array_key_exists('compare_at_price', $data)) {
            $attributes['compare_at_price'] = $data['compare_at_price'] === null || $data['compare_at_price'] === '' ? null : $data['compare_at_price'];
        }

        foreach (['name', 'description', 'active_ingredient', 'brand'] as $key) {
            if (array_key_exists($key, $data)) {
                $attributes[$key] = $this->cleanMap((array) $data[$key]);
            }
        }

        foreach (['requires_prescription', 'in_stock', 'is_best_seller', 'is_new', 'is_active'] as $key) {
            if (array_key_exists($key, $data)) {
                $attributes[$key] = (bool) $data[$key];
            }
        }

        return $attributes;
    }

    /**
     * The effective pair (incoming value if sent, stored otherwise) must keep compare_at_price above price,
     * so an update that only raises the price cannot silently leave a bogus offer behind.
     *
     * @param  array<string, mixed>  $attributes
     *
     * @throws ValidationException
     */
    private function assertOfferPair(Product $product, array $attributes): void
    {
        $price = $attributes['price'] ?? $product->price;
        $compare = array_key_exists('compare_at_price', $attributes) ? $attributes['compare_at_price'] : $product->compare_at_price;

        if ($compare !== null && bccomp((string) $compare, (string) $price, 2) <= 0) {
            throw ValidationException::withMessages(['compare_at_price' => [__('catalog.compare_at_must_exceed_price')]]);
        }
    }

    private function findActive(int $id): Product
    {
        $product = $this->find($id);

        if ($product->trashed()) {
            throw new ModelNotFoundException;
        }

        return $product;
    }

    /** A concurrent write can win the unique index after validation passed: report it as a slug error. */
    private function translateConflict(Throwable $e): Throwable
    {
        if (! $e instanceof UniqueConstraintViolationException) {
            return $e;
        }

        $field = str_contains($e->getMessage(), 'products_sku_unique') ? 'sku' : 'slug';

        return ValidationException::withMessages([$field => [__('validation.unique', ['attribute' => $field])]]);
    }

    /**
     * @param  array<string, mixed>  $map
     * @return array<string, string>
     */
    private function cleanMap(array $map): array
    {
        $clean = [];

        foreach ($map as $code => $text) {
            if (is_string($text) && trim($text) !== '') {
                $clean[(string) $code] = trim($text);
            }
        }

        return $clean;
    }
}
