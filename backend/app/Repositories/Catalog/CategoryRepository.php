<?php

namespace App\Repositories\Catalog;

use App\Models\Category;
use App\Models\Language;
use App\Models\Product;
use App\Repositories\Concerns\ReordersRows;
use App\Repositories\Concerns\SearchesTranslations;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\LazyCollection;

class CategoryRepository
{
    use ReordersRows;
    use SearchesTranslations;

    /** @param  array{search?: string|null, status?: string|null, is_active?: bool|null}  $filters */
    public function paginate(array $filters, int $perPage): LengthAwarePaginator
    {
        return Category::query()
            ->withCount('products')
            ->when(($filters['status'] ?? 'active') === 'trashed', fn (Builder $q) => $q->onlyTrashed())
            ->when(isset($filters['is_active']), fn (Builder $q) => $q->where('is_active', (bool) $filters['is_active']))
            ->when(filled($filters['search'] ?? null), function (Builder $q) use ($filters): void {
                $term = self::likeTerm((string) $filters['search']);
                $q->where(function (Builder $w) use ($term): void {
                    $w->where('slug', 'like', $term);

                    foreach (Language::getActiveCodes() as $code) {
                        self::orWhereTranslationLike($w, 'name', $code, $term);
                    }
                });
            })
            ->orderBy('sort_order')
            ->orderBy('id')
            ->paginate($perPage);
    }

    public function findWithTrashed(int $id): ?Category
    {
        return Category::query()->withTrashed()->withCount('products')->find($id);
    }

    /**
     * Locks the category row (trashed included) FOR UPDATE until the transaction ends. Delete paths take it
     * before the product guard; product writes take the same lock on their target category, so a product can
     * never land under a category that is being deleted.
     */
    public function lockForWrite(int $id): ?Category
    {
        return Category::query()->withTrashed()->lockForUpdate()->find($id);
    }

    /** Any product row at all (trashed included): the permanent-delete guard. */
    public function hasAnyProduct(int $categoryId): bool
    {
        return Product::query()->withTrashed()->where('category_id', $categoryId)->exists();
    }

    /** A non-trashed product: the soft-delete guard. */
    public function hasLiveProduct(int $categoryId): bool
    {
        return Product::query()->where('category_id', $categoryId)->exists();
    }

    /** @param  list<int>  $ids */
    public function countNotTrashedByIds(array $ids): int
    {
        return Category::query()->whereIn('id', $ids)->count();
    }

    /** @param  list<int>  $ids */
    public function firstOfIds(array $ids): ?Category
    {
        return Category::query()->whereIn('id', $ids)->orderBy('id')->first();
    }

    public function countNotTrashed(): int
    {
        return Category::query()->count();
    }

    public function nextSortOrder(): int
    {
        return ((int) Category::query()->max('sort_order')) + 1;
    }

    /** One query: active categories with the number of storefront-visible products. @return Collection<int, Category> */
    public function activeForStorefront(): Collection
    {
        return $this->storefrontQuery()->orderBy('sort_order')->orderBy('id')->get();
    }

    /** Active categories streamed in id-ordered chunks of 500. @return LazyCollection<int, Category> */
    public function activeForSitemap(): LazyCollection
    {
        return Category::query()->where('is_active', true)->select(['id', 'slug', 'updated_at'])->lazyById(500);
    }

    /**
     * The subset of `$slugs` that are active, not-trashed categories, in one query (menu links).
     *
     * @param  list<string>  $slugs
     * @return list<string>
     */
    public function activeSlugs(array $slugs): array
    {
        if ($slugs === []) {
            return [];
        }

        return Category::query()->whereIn('slug', $slugs)->where('is_active', true)->pluck('slug')->all();
    }

    public function findActiveBySlug(string $slug): ?Category
    {
        return $this->storefrontQuery()->where('slug', $slug)->first();
    }

    /** @return Builder<Category> */
    private function storefrontQuery(): Builder
    {
        return Category::query()
            ->where('is_active', true)
            ->withCount(['products as products_count' => fn (Builder $q) => $q->storefrontVisible()]);
    }

    /** @param  array<string, mixed>  $attributes */
    public function create(array $attributes): Category
    {
        return Category::query()->create($attributes);
    }

    /** @param  array<string, mixed>  $attributes */
    public function update(Category $category, array $attributes): Category
    {
        $category->fill($attributes)->save();

        return $category;
    }

    /** @param  list<int>  $ids */
    public function reorder(array $ids): void
    {
        $this->applySortOrder('categories', $ids);
    }
}
