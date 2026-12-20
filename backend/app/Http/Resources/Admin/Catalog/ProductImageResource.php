<?php

namespace App\Http\Resources\Admin\Catalog;

use App\Models\ProductImage;
use App\Utils\ImageManager;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin ProductImage */
class ProductImageResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'url' => ImageManager::url($this->path),
            'sort_order' => $this->sort_order,
        ];
    }
}
