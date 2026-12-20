<?php

namespace App\Repositories\Content;

use App\Models\Faq;
use App\Models\Language;
use App\Repositories\Concerns\ReordersRows;
use App\Repositories\Concerns\SearchesTranslations;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Pagination\LengthAwarePaginator;

class FaqRepository
{
    use ReordersRows;
    use SearchesTranslations;

    /** @var list<string> */
    private array $defaultRelations = ['category'];

    /** @param  array{search?: string|null, status?: string|null, is_active?: bool|null, faq_category_id?: int|string|null}  $filters  `faq_category_id` is an id or `none` (uncategorized) */
    public function paginate(array $filters, int $perPage): LengthAwarePaginator
    {
        return Faq::query()
            ->with($this->defaultRelations)
            ->when(($filters['status'] ?? 'active') === 'trashed', fn (Builder $q) => $q->onlyTrashed())
            ->when(isset($filters['is_active']), fn (Builder $q) => $q->where('is_active', (bool) $filters['is_active']))
            ->when(($filters['faq_category_id'] ?? null) === 'none', fn (Builder $q) => $q->whereNull('faq_category_id'))
            ->when(isset($filters['faq_category_id']) && $filters['faq_category_id'] !== 'none', fn (Builder $q) => $q->where('faq_category_id', (int) $filters['faq_category_id']))
            ->when(filled($filters['search'] ?? null), function (Builder $q) use ($filters): void {
                $term = self::likeTerm((string) $filters['search']);
                $q->where(function (Builder $w) use ($term): void {
                    foreach (Language::getActiveCodes() as $code) {
                        self::orWhereTranslationLike($w, 'question', $code, $term);
                    }
                });
            })
            ->orderBy('sort_order')
            ->orderBy('id')
            ->paginate($perPage);
    }

    public function findWithTrashed(int $id): ?Faq
    {
        return Faq::query()->withTrashed()->with($this->defaultRelations)->find($id);
    }

    /**
     * Non-trashed rows for the given ids.
     *
     * @param  list<int>  $ids
     * @return Collection<int, Faq>
     */
    public function activeByIds(array $ids): Collection
    {
        return Faq::query()->whereIn('id', $ids)->get(['id', 'faq_category_id']);
    }

    /** Number of non-trashed FAQs in one group: a category, or the uncategorized ones (null). */
    public function countInGroup(?int $categoryId): int
    {
        return Faq::query()->where('faq_category_id', $categoryId)->count();
    }

    public function nextSortOrder(?int $categoryId): int
    {
        return ((int) Faq::query()->where('faq_category_id', $categoryId)->max('sort_order')) + 1;
    }

    public function categoryHasFaqs(int $categoryId): bool
    {
        return Faq::query()->where('faq_category_id', $categoryId)->exists();
    }

    /**
     * Active FAQs of the given categories plus the uncategorized ones, in display order.
     *
     * @param  list<int>  $categoryIds
     * @return Collection<int, Faq>
     */
    public function activeForStorefront(array $categoryIds): Collection
    {
        return Faq::query()
            ->where('is_active', true)
            ->where(function (Builder $q) use ($categoryIds): void {
                $q->whereNull('faq_category_id');

                if ($categoryIds !== []) {
                    $q->orWhereIn('faq_category_id', $categoryIds);
                }
            })
            ->orderBy('sort_order')
            ->orderBy('id')
            ->get(['id', 'faq_category_id', 'question', 'answer']);
    }

    /** @param  array<string, mixed>  $attributes */
    public function create(array $attributes): Faq
    {
        return Faq::query()->create($attributes);
    }

    /** @param  array<string, mixed>  $attributes */
    public function update(Faq $faq, array $attributes): Faq
    {
        $faq->fill($attributes)->save();

        return $faq;
    }

    /** @param  list<int>  $ids */
    public function reorder(array $ids): void
    {
        $this->applySortOrder('faqs', $ids);
    }
}
