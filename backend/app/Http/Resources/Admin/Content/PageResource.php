<?php

namespace App\Http\Resources\Admin\Content;

use App\Models\Page;
use App\Utils\ImageManager;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Page */
class PageResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'slug' => $this->slug,
            'path' => $this->storefrontPath(),
            'title' => $this->display('title'),
            'translations' => [
                'title' => $this->getTranslations('title'),
                'content' => $this->getTranslations('content'),
                'meta_title' => $this->getTranslations('meta_title'),
                'meta_description' => $this->getTranslations('meta_description'),
            ],
            'og_image_url' => ImageManager::url($this->og_image),
            'is_published' => $this->is_published,
            'is_system' => $this->is_system,
            'sort_order' => $this->sort_order,
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
            'deleted_at' => $this->deleted_at?->toIso8601String(),
        ];
    }
}
