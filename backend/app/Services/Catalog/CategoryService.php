<?php

namespace App\Services\Catalog;

use App\Models\Admin;
use App\Models\Category;
use App\Repositories\Catalog\CategoryRepository;
use App\Services\Seo\SitemapService;
use App\Services\Settings\SettingService;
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

class CategoryService
{
    public const IMAGE_DIRECTORY = 'categories';

    public function __construct(private readonly CategoryRepository $categories, private readonly ImageManager $images, private readonly SettingService $settings) {}

    /** @param  array<string, mixed>  $filters */
    public function list(array $filters, int $perPage): LengthAwarePaginator
    {
        return $this->categories->paginate($filters, min(max($perPage, 1), 100));
    }

    public function find(int $id): Category
    {
        return $this->categories->findWithTrashed($id) ?? throw new ModelNotFoundException;
    }

    /**
     * @param  array<string, mixed>  $data  slug, name, description?, image?, is_active?, sort_order?
     *
     * @throws ValidationException
     */
    public function create(array $data, Admin $actor): Category
    {
        $attributes = [
            'slug' => $data['slug'],
            'name' => $this->cleanMap($data['name']),
            'description' => $this->cleanMap($data['description'] ?? []),
            'is_active' => (bool) ($data['is_active'] ?? true),
        ];

        $uploaded = null;

        try {
            $category = DB::transaction(function () use ($attributes, $data, &$uploaded): Category {
                $attributes['sort_order'] = (int) ($data['sort_order'] ?? $this->categories->nextSortOrder());

                if (($data['image'] ?? null) instanceof UploadedFile) {
                    $uploaded = $this->images->upload(self::IMAGE_DIRECTORY, $data['image']);
                    $attributes['image'] = $uploaded;
                }

                return $this->categories->create($attributes);
            });
        } catch (Throwable $e) {
            $this->images->delete($uploaded);

            throw $this->translateConflict($e);
        }

        // Outside the try: a cache failure must never delete the image of a committed row.
        SitemapService::clearCache();

        return $this->find($category->id);
    }

    /**
     * @param  array<string, mixed>  $data
     *
     * @throws ValidationException
     */
    public function update(int $id, array $data, Admin $actor): Category
    {
        $category = $this->findActive($id);
        $attributes = [];

        if (isset($data['slug'])) {
            $attributes['slug'] = $data['slug'];
        }

        foreach (['name', 'description'] as $key) {
            if (array_key_exists($key, $data)) {
                $attributes[$key] = $this->cleanMap((array) $data[$key]);
            }
        }

        if (array_key_exists('is_active', $data)) {
            $attributes['is_active'] = (bool) $data['is_active'];
        }

        if (array_key_exists('sort_order', $data)) {
            $attributes['sort_order'] = (int) $data['sort_order'];
        }

        $uploaded = null;
        $stale = null;

        try {
            DB::transaction(function () use ($category, &$attributes, $data, &$uploaded, &$stale): void {
                if (($data['image'] ?? null) instanceof UploadedFile) {
                    $uploaded = $this->images->upload(self::IMAGE_DIRECTORY, $data['image']);
                    $attributes['image'] = $uploaded;
                    $stale = $category->image;
                } elseif (filter_var($data['remove_image'] ?? false, FILTER_VALIDATE_BOOLEAN) && $category->image !== null) {
                    $attributes['image'] = null;
                    $stale = $category->image;
                }

                $this->categories->update($category, $attributes);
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

    /** @throws ValidationException */
    public function delete(int $id): void
    {
        DB::transaction(function () use ($id): void {
            // Lock first: a product create/move into this category waits for (or blocks) this check.
            $category = $this->categories->lockForWrite($id);

            if ($category === null || $category->trashed()) {
                throw new ModelNotFoundException;
            }

            if ($this->categories->hasLiveProduct($category->id)) {
                throw ValidationException::withMessages(['category' => [__('catalog.category_has_products')]]);
            }

            $category->delete();
        });

        SitemapService::clearCache();
    }

    public function restore(int $id): Category
    {
        $category = $this->find($id);

        if (! $category->trashed()) {
            throw new ModelNotFoundException;
        }

        $category->restore();
        SitemapService::clearCache();

        return $this->find($id);
    }

    /** @throws ValidationException */
    public function forceDelete(int $id): void
    {
        $image = null;

        DB::transaction(function () use ($id, &$image): void {
            $category = $this->categories->lockForWrite($id) ?? throw new ModelNotFoundException;

            if (! $category->trashed()) {
                throw ValidationException::withMessages(['category' => [__('catalog.category_not_trashed')]]);
            }

            if ($this->categories->hasAnyProduct($category->id)) {
                throw ValidationException::withMessages(['category' => [__('catalog.category_has_products')]]);
            }

            $image = $category->image;
            $category->forceDelete();
        });

        SitemapService::clearCache();
        $this->images->delete($image);
    }

    /**
     * @param  list<int>  $ids
     *
     * @throws ValidationException
     */
    public function reorder(array $ids): void
    {
        $ids = array_values(array_unique(array_map('intval', $ids)));

        DB::transaction(function () use ($ids): void {
            if ($this->categories->countNotTrashedByIds($ids) !== count($ids)) {
                throw ValidationException::withMessages(['ids' => [__('catalog.reorder_ids_invalid')]]);
            }

            if ($this->categories->countNotTrashed() !== count($ids)) {
                throw ValidationException::withMessages(['ids' => [__('catalog.reorder_incomplete')]]);
            }

            $this->categories->reorder($ids);
            $this->categories->firstOfIds($ids)?->recordAuditEvent('reordered', ['ids' => $ids]);
        });

        SitemapService::clearCache();
        $this->settings->clearCache(); // bulk sort update fires no model events (RefreshesStorefrontSettings)
    }

    /** @return Collection<int, Category> */
    public function activeForStorefront(): Collection
    {
        return $this->categories->activeForStorefront();
    }

    /** @return LazyCollection<int, Category> */
    public function activeForSitemap(): LazyCollection
    {
        return $this->categories->activeForSitemap();
    }

    public function findActiveBySlug(string $slug): Category
    {
        return $this->categories->findActiveBySlug($slug) ?? throw new ModelNotFoundException;
    }

    /** A concurrent write can win the unique index after validation passed: report it as a slug error. */
    private function translateConflict(Throwable $e): Throwable
    {
        return $e instanceof UniqueConstraintViolationException
            ? ValidationException::withMessages(['slug' => [__('validation.unique', ['attribute' => 'slug'])]])
            : $e;
    }

    private function findActive(int $id): Category
    {
        $category = $this->find($id);

        if ($category->trashed()) {
            throw new ModelNotFoundException;
        }

        return $category;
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
