<?php

namespace App\Services\Content;

use App\Models\FaqCategory;
use App\Repositories\Content\FaqCategoryRepository;
use App\Repositories\Content\FaqRepository;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class FaqCategoryService
{
    public function __construct(
        private readonly FaqCategoryRepository $categories,
        private readonly FaqRepository $faqs,
    ) {}

    /** @param  array<string, mixed>  $filters */
    public function list(array $filters, int $perPage): LengthAwarePaginator
    {
        return $this->categories->paginate($filters, min(max($perPage, 1), 100));
    }

    public function find(int $id): FaqCategory
    {
        return $this->categories->findWithTrashed($id) ?? throw new ModelNotFoundException;
    }

    /** @param  array<string, mixed>  $data  name, is_active?, sort_order? */
    public function create(array $data): FaqCategory
    {
        $category = $this->categories->create([
            'name' => $this->cleanMap($data['name']),
            'is_active' => (bool) ($data['is_active'] ?? true),
            'sort_order' => (int) ($data['sort_order'] ?? $this->categories->nextSortOrder()),
        ]);

        return $this->find($category->id);
    }

    /** @param  array<string, mixed>  $data */
    public function update(int $id, array $data): FaqCategory
    {
        $category = $this->findActive($id);
        $attributes = [];

        if (array_key_exists('name', $data)) {
            $attributes['name'] = $this->cleanMap((array) $data['name']);
        }

        if (array_key_exists('is_active', $data)) {
            $attributes['is_active'] = (bool) $data['is_active'];
        }

        if (array_key_exists('sort_order', $data)) {
            $attributes['sort_order'] = (int) $data['sort_order'];
        }

        $this->categories->update($category, $attributes);

        return $this->find($id);
    }

    /** @throws ValidationException */
    public function delete(int $id): void
    {
        DB::transaction(function () use ($id): void {
            $category = $this->findActive($id);
            $this->assertHasNoFaqs($category);

            $category->delete();
        });
    }

    public function restore(int $id): FaqCategory
    {
        $category = $this->find($id);

        if (! $category->trashed()) {
            throw new ModelNotFoundException;
        }

        $category->restore();

        return $this->find($id);
    }

    /** @throws ValidationException */
    public function forceDelete(int $id): void
    {
        DB::transaction(function () use ($id): void {
            $category = $this->find($id);

            if (! $category->trashed()) {
                throw ValidationException::withMessages(['category' => [__('content.faq_category_not_trashed')]]);
            }

            $this->assertHasNoFaqs($category);
            $category->forceDelete();
        });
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
                throw ValidationException::withMessages(['ids' => [__('content.reorder_ids_invalid')]]);
            }

            if ($this->categories->countNotTrashed() !== count($ids)) {
                throw ValidationException::withMessages(['ids' => [__('content.reorder_incomplete')]]);
            }

            $this->categories->reorder($ids);
            $this->categories->firstOfIds($ids)?->recordAuditEvent('reordered', ['ids' => $ids]);
        });
    }

    /** @throws ValidationException */
    private function assertHasNoFaqs(FaqCategory $category): void
    {
        if ($this->faqs->categoryHasFaqs($category->id)) {
            throw ValidationException::withMessages(['category' => [__('content.faq_category_has_faqs')]]);
        }
    }

    private function findActive(int $id): FaqCategory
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
