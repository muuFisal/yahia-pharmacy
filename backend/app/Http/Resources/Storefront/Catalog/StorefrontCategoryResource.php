<?php

namespace App\Http\Resources\Storefront\Catalog;

use App\Models\Category;
use App\Utils\ImageManager;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Category */
class StorefrontCategoryResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'slug' => $this->slug,
            'name_display' => $this->display('name'),
            'description_display' => $this->display('description'),
            'image_url' => ImageManager::url($this->image),
            'products_count' => (int) ($this->products_count ?? 0),
            'path' => $this->storefrontPath(),
        ];
    }
}
