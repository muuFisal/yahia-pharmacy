<?php

namespace App\Http\Resources\Storefront;

use App\Models\Page;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Page */
class StorefrontPageLinkResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'slug' => $this->slug,
            'title_display' => $this->display('title'),
            'path' => $this->storefrontPath(),
        ];
    }
}
