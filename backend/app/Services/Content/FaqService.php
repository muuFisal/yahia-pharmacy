<?php

namespace App\Services\Content;

use App\Models\Faq;
use App\Models\FaqCategory;
use App\Repositories\Content\FaqCategoryRepository;
use App\Repositories\Content\FaqRepository;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class FaqService
{
    public function __construct(
        private readonly FaqRepository $faqs,
        private readonly FaqCategoryRepository $categories,
    ) {}

    /** @param  array<string, mixed>  $filters */
    public function list(array $filters, int $perPage): LengthAwarePaginator
    {
        return $this->faqs->paginate($filters, min(max($perPage, 1), 100));
    }

    public function find(int $id): Faq
    {
        return $this->faqs->findWithTrashed($id) ?? throw new ModelNotFoundException;
    }

    /** @param  array<string, mixed>  $data  faq_category_id?, question, answer, is_active?, sort_order? */
    public function create(array $data): Faq
    {
        $categoryId = isset($data['faq_category_id']) ? (int) $data['faq_category_id'] : null;

        $faq = $this->faqs->create([
            'faq_category_id' => $categoryId,
            'question' => $this->cleanMap($data['question']),
            'answer' => $this->cleanMap($data['answer']),
            'is_active' => (bool) ($data['is_active'] ?? true),
            'sort_order' => (int) ($data['sort_order'] ?? $this->faqs->nextSortOrder($categoryId)),
        ]);

        return $this->find($faq->id);
    }

    /** @param  array<string, mixed>  $data */
    public function update(int $id, array $data): Faq
    {
        $faq = $this->findActive($id);
        $attributes = [];

        if (array_key_exists('faq_category_id', $data)) {
            $attributes['faq_category_id'] = $data['faq_category_id'] === null ? null : (int) $data['faq_category_id'];
        }

        foreach (['question', 'answer'] as $key) {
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

        $this->faqs->update($faq, $attributes);

        return $this->find($id);
    }

    public function delete(int $id): void
    {
        $this->findActive($id)->delete();
    }

    public function restore(int $id): Faq
    {
        $faq = $this->find($id);

        if (! $faq->trashed()) {
            throw new ModelNotFoundException;
        }

        $faq->restore();

        return $this->find($id);
    }

    /** @throws ValidationException */
    public function forceDelete(int $id): void
    {
        $faq = $this->find($id);

        if (! $faq->trashed()) {
            throw ValidationException::withMessages(['faq' => [__('content.faq_not_trashed')]]);
        }

        $faq->forceDelete();
    }

    /**
     * Every id must be a non-trashed FAQ and all must share one category (or all be uncategorized).
     *
     * @param  list<int>  $ids
     *
     * @throws ValidationException
     */
    public function reorder(array $ids): void
    {
        $ids = array_values(array_unique(array_map('intval', $ids)));

        DB::transaction(function () use ($ids): void {
            $rows = $this->faqs->activeByIds($ids);

            if ($rows->count() !== count($ids)) {
                throw ValidationException::withMessages(['ids' => [__('content.reorder_ids_invalid')]]);
            }

            if ($rows->pluck('faq_category_id')->unique()->count() > 1) {
                throw ValidationException::withMessages(['ids' => [__('content.faq_reorder_mixed_categories')]]);
            }

            // The ids must be the complete group, or the saved positions would collide with the omitted rows.
            if ($this->faqs->countInGroup($rows->first()->faq_category_id) !== count($ids)) {
                throw ValidationException::withMessages(['ids' => [__('content.reorder_incomplete')]]);
            }

            $this->faqs->reorder($ids);
            $rows->first()->recordAuditEvent('reordered', ['ids' => $ids]);
        });
    }

    /**
     * Public FAQ groups in exactly two queries: active categories, then active FAQs.
     * Empty groups are dropped; uncategorized FAQs form the last group (id null).
     *
     * @return list<array{id: int|null, name: FaqCategory|null, faqs: list<Faq>}>
     */
    public function storefrontGroups(): array
    {
        $categories = $this->categories->activeForStorefront();
        $faqs = $this->faqs->activeForStorefront($categories->pluck('id')->all())->groupBy(
            fn (Faq $faq): string => (string) ($faq->faq_category_id ?? 'none'),
        );

        $groups = [];

        foreach ($categories as $category) {
            $items = $faqs->get((string) $category->id);

            if ($items !== null && $items->isNotEmpty()) {
                $groups[] = ['id' => $category->id, 'name' => $category, 'faqs' => $items->all()];
            }
        }

        $uncategorized = $faqs->get('none');

        if ($uncategorized !== null && $uncategorized->isNotEmpty()) {
            $groups[] = ['id' => null, 'name' => null, 'faqs' => $uncategorized->all()];
        }

        return $groups;
    }

    private function findActive(int $id): Faq
    {
        $faq = $this->find($id);

        if ($faq->trashed()) {
            throw new ModelNotFoundException;
        }

        return $faq;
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
