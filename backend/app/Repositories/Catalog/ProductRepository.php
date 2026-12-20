<?php

namespace App\Repositories\Catalog;

use App\Enums\PrescriptionFilter;
use App\Enums\ProductSort;
use App\Models\Language;
use App\Models\Product;
use App\Repositories\Concerns\SearchesTranslations;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Relations\Relation;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\LazyCollection;

class ProductRepository
{
    use SearchesTranslations;

    /** "Offer" means compare_at_price strictly above price: the only definition, used by every filter and sort. */
    private const OFFER_SQL = 'products.compare_at_price IS NOT NULL AND products.compare_at_price > products.price';

    /** @param  array{search?: string|null, status?: string|null, category_id?: int|string|null, is_active?: bool|null, in_stock?: bool|null, offers?: bool|null}  $filters */
    public function paginate(array $filters, int $perPage): LengthAwarePaginator
    {
        return Product::query()
            ->with(['category' => fn (Relation $q) => $q->withTrashed()])
            ->withCount('images')
            ->when(($filters['status'] ?? 'active') === 'trashed', fn (Builder $q) => $q->onlyTrashed())
            ->when(filled($filters['category_id'] ?? null), fn (Builder $q) => $q->where('category_id', (int) $filters['category_id']))
            ->when(isset($filters['is_active']), fn (Builder $q) => $q->where('is_active', (bool) $filters['is_active']))
            ->when(isset($filters['in_stock']), fn (Builder $q) => $q->where('in_stock', (bool) $filters['in_stock']))
            ->when(filter_var($filters['offers'] ?? false, FILTER_VALIDATE_BOOLEAN), fn (Builder $q) => $q->whereRaw(self::OFFER_SQL))
            ->when(filled($filters['search'] ?? null), function (Builder $q) use ($filters): void {
                $term = self::likeTerm((string) $filters['search']);
                $q->where(function (Builder $w) use ($term): void {
                    $w->where('sku', 'like', $term)->orWhere('slug', 'like', $term);

                    foreach (Language::getActiveCodes() as $code) {
                        self::orWhereTranslationLike($w, 'name', $code, $term);
                        self::orWhereTranslationLike($w, 'active_ingredient', $code, $term);
                    }
                });
            })
            ->orderByDesc('id')
            ->paginate($perPage);
    }

    /** Locks the bare product row (trashed included) FOR UPDATE until the transaction ends: checks then see current values. */
    public function lockForWrite(int $id): ?Product
    {
        return Product::query()->withTrashed()->lockForUpdate()->find($id);
    }

    public function findWithTrashed(int $id): ?Product
    {
        return Product::query()->withTrashed()
            ->with(['category' => fn (Relation $q) => $q->withTrashed(), 'images'])
            ->withCount('images')
            ->find($id);
    }

    /** One aggregate query over non-trashed products. @return array{total: int, active: int, out_of_stock: int, on_offer: int, requires_prescription: int} */
    public function metrics(): array
    {
        $row = Product::query()->toBase()->selectRaw(
            'COUNT(*) AS total,'
            .' SUM(CASE WHEN is_active = 1 THEN 1 ELSE 0 END) AS active,'
            .' SUM(CASE WHEN in_stock = 0 THEN 1 ELSE 0 END) AS out_of_stock,'
            .' SUM(CASE WHEN '.self::OFFER_SQL.' THEN 1 ELSE 0 END) AS on_offer,'
            .' SUM(CASE WHEN requires_prescription = 1 THEN 1 ELSE 0 END) AS requires_prescription'
        )->first();

        return [
            'total' => (int) ($row->total ?? 0),
            'active' => (int) ($row->active ?? 0),
            'out_of_stock' => (int) ($row->out_of_stock ?? 0),
            'on_offer' => (int) ($row->on_offer ?? 0),
            'requires_prescription' => (int) ($row->requires_prescription ?? 0),
        ];
    }

    /**
     * Public list: visible products only; two queries (count + page) plus one eager load of categories.
     *
     * @param  array<string, mixed>  $filters
     */
    public function paginateForStorefront(array $filters, ProductSort $sort, int $perPage): LengthAwarePaginator
    {
        $query = Product::query()->storefrontVisible()->with('category')
            ->when(filled($filters['category'] ?? null), fn (Builder $q) => $q->whereHas('category', fn (Builder $c) => $c->where('categories.slug', (string) $filters['category'])))
            ->when(! empty($filters['dosage_form']), fn (Builder $q) => $q->whereIn('products.dosage_form', (array) $filters['dosage_form']))
            ->when(! empty($filters['target_group']), fn (Builder $q) => $q->whereIn('products.target_group', (array) $filters['target_group']))
            ->when(($filters['prescription'] ?? null) === PrescriptionFilter::Rx->value, fn (Builder $q) => $q->where('products.requires_prescription', true))
            ->when(($filters['prescription'] ?? null) === PrescriptionFilter::Otc->value, fn (Builder $q) => $q->where('products.requires_prescription', false))
            ->when(filter_var($filters['offers'] ?? false, FILTER_VALIDATE_BOOLEAN), fn (Builder $q) => $q->whereRaw(self::OFFER_SQL))
            ->when(filled($filters['min_price'] ?? null), fn (Builder $q) => $q->where('products.price', '>=', (string) $filters['min_price']))
            ->when(filled($filters['max_price'] ?? null), fn (Builder $q) => $q->where('products.price', '<=', (string) $filters['max_price']))
            ->when(filled($filters['search'] ?? null), function (Builder $q) use ($filters): void {
                $term = self::likeTerm((string) $filters['search']);
                $q->where(function (Builder $w) use ($term): void {
                    foreach (Language::getActiveCodes() as $code) {
                        self::orWhereTranslationLike($w, 'name', $code, $term);
                        self::orWhereTranslationLike($w, 'active_ingredient', $code, $term);
                        self::orWhereTranslationLike($w, 'brand', $code, $term);
                    }
                });
            });

        $this->applySort($query, $sort);

        return $query->paginate($perPage);
    }

    /**
     * Storefront-visible products by id, row-locked so a concurrent price or stock change cannot slip between an
     * order's checks and its insert. One query, id-ordered (a stable lock order avoids deadlocks). Call inside a transaction.
     *
     * @param  list<int>  $ids
     * @return Collection<int, Product> keyed by id
     */
    public function lockVisibleByIds(array $ids): Collection
    {
        return Product::query()->storefrontVisible()->whereIn('products.id', $ids)->orderBy('products.id')->lockForUpdate()->get()->keyBy('id');
    }

    public function findVisibleBySlug(string $slug): ?Product
    {
        return Product::query()->storefrontVisible()->with(['category', 'images'])->where('products.slug', $slug)->first();
    }

    /** Storefront-visible products streamed in id-ordered chunks of 500, so the sitemap stays flat in memory. @return LazyCollection<int, Product> */
    public function visibleForSitemap(): LazyCollection
    {
        return Product::query()->storefrontVisible()->select(['products.id', 'products.slug', 'products.updated_at'])->lazyById(500, 'products.id', 'id');
    }

    /** @return Collection<int, Product> */
    public function relatedFor(Product $product, int $limit): Collection
    {
        return Product::query()->storefrontVisible()->with('category')
            ->where('products.category_id', $product->category_id)
            ->where('products.id', '!=', $product->id)
            ->orderByDesc('products.is_best_seller')
            ->orderByDesc('products.id')
            ->limit($limit)
            ->get();
    }

    /**
     * Facet data of the visible catalog (optionally one category by slug): three queries whatever the catalog size —
     * one aggregate row (price bounds, prescription kinds, offers) and one DISTINCT per enum column. The category
     * filter is the same `whereHas` the product list uses, so the facets match what the list can return.
     *
     * @return array{price: array{min: string|null, max: string|null}, dosage_forms: list<string>, target_groups: list<string>, has_rx: bool, has_otc: bool, has_offers: bool}
     */
    public function visibleFacets(?string $categorySlug): array
    {
        $base = fn () => Product::query()->storefrontVisible()
            ->when($categorySlug !== null, fn (Builder $q) => $q->whereHas('category', fn (Builder $c) => $c->where('categories.slug', $categorySlug)))
            ->toBase();

        $row = $base()->selectRaw(
            'MIN(products.price) AS min_price, MAX(products.price) AS max_price,'
            .' SUM(CASE WHEN products.requires_prescription = 1 THEN 1 ELSE 0 END) AS rx_count,'
            .' SUM(CASE WHEN products.requires_prescription = 0 THEN 1 ELSE 0 END) AS otc_count,'
            .' SUM(CASE WHEN '.self::OFFER_SQL.' THEN 1 ELSE 0 END) AS offer_count'
        )->first();

        $distinct = fn (string $column): array => $base()->distinct()->pluck('products.'.$column)
            ->map(fn (mixed $value): string => (string) $value)->values()->all();

        return [
            'price' => [
                'min' => isset($row->min_price) ? bcadd((string) $row->min_price, '0', 2) : null,
                'max' => isset($row->max_price) ? bcadd((string) $row->max_price, '0', 2) : null,
            ],
            'dosage_forms' => $distinct('dosage_form'),
            'target_groups' => $distinct('target_group'),
            'has_rx' => (int) ($row->rx_count ?? 0) > 0,
            'has_otc' => (int) ($row->otc_count ?? 0) > 0,
            'has_offers' => (int) ($row->offer_count ?? 0) > 0,
        ];
    }

    /** @param  array<string, mixed>  $attributes */
    public function create(array $attributes): Product
    {
        return Product::query()->create($attributes);
    }

    /** @param  array<string, mixed>  $attributes */
    public function update(Product $product, array $attributes): Product
    {
        $product->fill($attributes)->save();

        return $product;
    }

    /** @param  Builder<Product>  $query */
    private function applySort(Builder $query, ProductSort $sort): void
    {
        match ($sort) {
            ProductSort::BestSellers => $query->orderByDesc('products.is_best_seller')->orderByDesc('products.id'),
            ProductSort::Newest => $query->orderByDesc('products.id'),
            ProductSort::PriceAsc => $query->orderBy('products.price')->orderByDesc('products.id'),
            ProductSort::PriceDesc => $query->orderByDesc('products.price')->orderByDesc('products.id'),
            // Offers first by percentage; everything else follows by id.
            ProductSort::Discount => $query
                ->orderByRaw('CASE WHEN '.self::OFFER_SQL.' THEN (products.compare_at_price - products.price) / products.compare_at_price ELSE -1 END DESC')
                ->orderByDesc('products.id'),
        };
    }
}
