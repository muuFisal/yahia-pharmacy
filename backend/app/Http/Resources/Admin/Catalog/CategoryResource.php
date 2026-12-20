<?php

namespace App\Http\Resources\Admin\Catalog;

use App\Models\Category;
use App\Utils\ImageManager;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Category */
class CategoryResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'slug' => $this->slug,
            'path' => $this->storefrontPath(),
            'name' => $this->display('name'),
            'translations' => [
                'name' => $this->getTranslations('name'),
                'description' => $this->getTranslations('description'),
            ],
            'image_url' => ImageManager::url($this->image),
            'is_active' => $this->is_active,
            'sort_order' => $this->sort_order,
            'products_count' => (int) ($this->products_count ?? 0),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
            'deleted_at' => $this->deleted_at?->toIso8601String(),
        ];
    }
}
