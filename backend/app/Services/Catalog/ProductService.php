<?php

namespace App\Services\Catalog;

use App\Enums\DosageForm;
use App\Enums\PrescriptionFilter;
use App\Enums\ProductSort;
use App\Enums\TargetGroup;
use App\Models\Admin;
use App\Models\Product;
use App\Repositories\Catalog\CategoryRepository;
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
        private readonly CategoryRepository $categories,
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
            // File I/O happens before the transaction, so no row lock (category, SKU sequence) is held during it.
            if (($data['image'] ?? null) instanceof UploadedFile) {
                $uploaded = $this->images->upload(self::IMAGE_DIRECTORY, $data['image']);
            }

            $product = DB::transaction(function () use ($data, $uploaded): Product {
                $attributes = $this->attributes($data);
                $this->lockLiveCategory((int) ($attributes['category_id'] ?? 0));

                if ($uploaded !== null) {
                    $attributes['image'] = $uploaded;
                }

                // Issued last, right before the insert: the sequence row is locked as briefly as possible and a
                // rolled-back create still releases the number.
                $attributes['sku'] = $this->sequences->next('product_sku');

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
        $this->findActive($id);
        $attributes = $this->attributes($data);
        $uploaded = null;
        $stale = null;

        try {
            if (($data['image'] ?? null) instanceof UploadedFile) {
                $uploaded = $this->images->upload(self::IMAGE_DIRECTORY, $data['image']);
            }

            DB::transaction(function () use ($id, &$attributes, $data, $uploaded, &$stale): void {
                // Re-read under a row lock: the offer pair and the image swap are checked against current values.
                $product = $this->products->lockForWrite($id);
                if ($product === null || $product->trashed()) {
                    throw new ModelNotFoundException;
                }

                if (array_key_exists('category_id', $attributes) && (int) $attributes['category_id'] !== (int) $product->category_id) {
                    $this->lockLiveCategory((int) $attributes['category_id']);
                }

                $this->assertOfferPair($product, $attributes);

                if ($uploaded !== null) {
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

        // A product must never come back to life under a deleted category (checked under the category lock).
        DB::transaction(function () use ($product): void {
            $this->lockLiveCategory((int) $product->category_id);
            $product->restore();
        });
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

    /**
     * Filter options of the storefront catalog, optionally scoped to one category: the price bounds and only the
     * dosage forms, target groups, prescription kinds and offers that at least one visible product has, so no
     * offered option can return an empty list.
     *
     * @return array{price: array{min: string|null, max: string|null}, dosage_forms: list<string>, target_groups: list<string>, prescription: list<string>, offers: bool}
     */
    public function facets(?string $categorySlug): array
    {
        $raw = $this->products->visibleFacets($categorySlug);

        $prescription = [];
        if ($raw['has_otc']) {
            $prescription[] = PrescriptionFilter::Otc->value;
        }
        if ($raw['has_rx']) {
            $prescription[] = PrescriptionFilter::Rx->value;
        }

        return [
            'price' => $raw['price'],
            // Enum order, so the UI order never depends on the data.
            'dosage_forms' => array_values(array_filter(
                array_map(fn (DosageForm $form): string => $form->value, DosageForm::cases()),
                fn (string $value): bool => in_array($value, $raw['dosage_forms'], true),
            )),
            'target_groups' => array_values(array_filter(
                array_map(fn (TargetGroup $group): string => $group->value, TargetGroup::cases()),
                fn (string $value): bool => in_array($value, $raw['target_groups'], true),
            )),
            'prescription' => $prescription,
            'offers' => $raw['has_offers'],
        ];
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

    /**
     * Locks the target category row and refuses a missing or trashed one. A FormRequest `exists` rule runs before
     * the transaction; this re-check under the same lock the category delete takes closes the gap in between.
     *
     * @throws ValidationException
     */
    private function lockLiveCategory(int $categoryId): void
    {
        $category = $this->categories->lockForWrite($categoryId);

        if ($category === null || $category->trashed()) {
            throw ValidationException::withMessages(['category_id' => [__('catalog.category_trashed')]]);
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

    /** A concurrent write can win a unique index (slug or sku) after validation passed: report it as a 422 on that field. */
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
