<?php

namespace App\Repositories\Content;

use App\Models\FaqCategory;
use App\Models\Language;
use App\Repositories\Concerns\ReordersRows;
use App\Repositories\Concerns\SearchesTranslations;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Pagination\LengthAwarePaginator;

class FaqCategoryRepository
{
    use ReordersRows;
    use SearchesTranslations;

    /** @param  array{search?: string|null, status?: string|null, is_active?: bool|null}  $filters */
    public function paginate(array $filters, int $perPage): LengthAwarePaginator
    {
        return FaqCategory::query()
            ->withCount('faqs')
            ->when(($filters['status'] ?? 'active') === 'trashed', fn (Builder $q) => $q->onlyTrashed())
            ->when(isset($filters['is_active']), fn (Builder $q) => $q->where('is_active', (bool) $filters['is_active']))
            ->when(filled($filters['search'] ?? null), function (Builder $q) use ($filters): void {
                $term = self::likeTerm((string) $filters['search']);
                $q->where(function (Builder $w) use ($term): void {
                    foreach (Language::getActiveCodes() as $code) {
                        self::orWhereTranslationLike($w, 'name', $code, $term);
                    }
                });
            })
            ->orderBy('sort_order')
            ->orderBy('id')
            ->paginate($perPage);
    }

    public function findWithTrashed(int $id): ?FaqCategory
    {
        return FaqCategory::query()->withTrashed()->withCount('faqs')->find($id);
    }

    /** @param  list<int>  $ids */
    public function countNotTrashedByIds(array $ids): int
    {
        return FaqCategory::query()->whereIn('id', $ids)->count();
    }

    /** @param  list<int>  $ids */
    public function firstOfIds(array $ids): ?FaqCategory
    {
        return FaqCategory::query()->whereIn('id', $ids)->orderBy('id')->first();
    }

    /** Non-trashed rows (inactive included): the complete-list reorder check. */
    public function countNotTrashed(): int
    {
        return FaqCategory::query()->count();
    }

    public function nextSortOrder(): int
    {
        return ((int) FaqCategory::query()->max('sort_order')) + 1;
    }

    /** @return Collection<int, FaqCategory> */
    public function activeForStorefront(): Collection
    {
        return FaqCategory::query()
            ->where('is_active', true)
            ->orderBy('sort_order')
            ->orderBy('id')
            ->get(['id', 'name', 'sort_order']);
    }

    /** @param  array<string, mixed>  $attributes */
    public function create(array $attributes): FaqCategory
    {
        return FaqCategory::query()->create($attributes);
    }

    /** @param  array<string, mixed>  $attributes */
    public function update(FaqCategory $category, array $attributes): FaqCategory
    {
        $category->fill($attributes)->save();

        return $category;
    }

    /** @param  list<int>  $ids */
    public function reorder(array $ids): void
    {
        $this->applySortOrder('faq_categories', $ids);
    }
}
