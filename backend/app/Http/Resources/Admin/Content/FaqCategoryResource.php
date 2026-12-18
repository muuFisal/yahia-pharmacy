<?php

namespace App\Http\Resources\Admin\Content;

use App\Models\FaqCategory;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin FaqCategory */
class FaqCategoryResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->display('name'),
            'translations' => ['name' => $this->getTranslations('name')],
            'is_active' => $this->is_active,
            'sort_order' => $this->sort_order,
            'faqs_count' => (int) ($this->faqs_count ?? 0),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
            'deleted_at' => $this->deleted_at?->toIso8601String(),
        ];
    }
}
