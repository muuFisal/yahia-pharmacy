<?php

namespace App\Http\Resources\Storefront;

use App\Models\Page;
use App\Utils\ImageManager;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Page */
class StorefrontPageResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'slug' => $this->slug,
            'title_display' => $this->display('title'),
            'content_display' => $this->display('content'),
            'meta_title_display' => $this->display('meta_title'),
            'meta_description_display' => $this->display('meta_description'),
            'og_image_url' => ImageManager::url($this->og_image),
            'path' => $this->storefrontPath(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
