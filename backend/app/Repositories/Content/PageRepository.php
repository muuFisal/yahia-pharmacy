<?php

namespace App\Repositories\Content;

use App\Models\Language;
use App\Models\Page;
use App\Repositories\Concerns\SearchesTranslations;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Pagination\LengthAwarePaginator;

class PageRepository
{
    use SearchesTranslations;

    /** @param  array{search?: string|null, status?: string|null, is_published?: bool|null}  $filters */
    public function paginate(array $filters, int $perPage): LengthAwarePaginator
    {
        return Page::query()
            ->when(($filters['status'] ?? 'active') === 'trashed', fn (Builder $q) => $q->onlyTrashed())
            ->when(isset($filters['is_published']), fn (Builder $q) => $q->where('is_published', (bool) $filters['is_published']))
            ->when(filled($filters['search'] ?? null), function (Builder $q) use ($filters): void {
                $term = self::likeTerm((string) $filters['search']);
                $q->where(function (Builder $w) use ($term): void {
                    $w->where('slug', 'like', $term);
                    foreach (Language::getActiveCodes() as $code) {
                        self::orWhereTranslationLike($w, 'title', $code, $term);
                    }
                });
            })
            ->orderBy('sort_order')
            ->orderBy('id')
            ->paginate($perPage);
    }

    public function findWithTrashed(int $id): ?Page
    {
        return Page::query()->withTrashed()->find($id);
    }

    public function findPublishedBySlug(string $slug): ?Page
    {
        return Page::query()->where('slug', $slug)->where('is_published', true)->first();
    }

    /** @return Collection<int, Page> */
    public function published(): Collection
    {
        return Page::query()
            ->where('is_published', true)
            ->orderBy('sort_order')
            ->orderBy('id')
            ->get(['id', 'slug', 'title', 'sort_order']);
    }

    /** @return Collection<int, Page> */
    public function publishedForSitemap(): Collection
    {
        return Page::query()->where('is_published', true)->orderBy('id')->get(['id', 'slug', 'updated_at']);
    }

    /** A storefront-reachable page: published and not trashed (consent policy link). */
    public function publishedSlugExists(string $slug): bool
    {
        return Page::query()->where('slug', $slug)->where('is_published', true)->exists();
    }

    /**
     * The subset of `$slugs` that are published, not-trashed pages, in one query (menu links).
     *
     * @param  list<string>  $slugs
     * @return list<string>
     */
    public function publishedSlugs(array $slugs): array
    {
        if ($slugs === []) {
            return [];
        }

        return Page::query()->whereIn('slug', $slugs)->where('is_published', true)->pluck('slug')->all();
    }

    public function slugExists(string $slug): bool
    {
        return Page::withTrashed()->where('slug', $slug)->exists();
    }

    /** @param  array<string, mixed>  $attributes */
    public function create(array $attributes): Page
    {
        return Page::query()->create($attributes);
    }

    /** @param  array<string, mixed>  $attributes */
    public function update(Page $page, array $attributes): Page
    {
        $page->fill($attributes)->save();

        return $page;
    }
}
