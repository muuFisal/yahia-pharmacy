<?php

namespace App\Http\Resources\Storefront\Catalog;

use App\Models\Product;
use App\Utils\ImageManager;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Product */
class StorefrontProductCardResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'slug' => $this->slug,
            'sku' => $this->sku,
            'name_display' => $this->display('name'),
            'brand_display' => $this->display('brand'),
            'image_url' => ImageManager::url($this->image),
            // Money is always a string ("125.00"), never a float.
            'price' => (string) $this->price,
            // Only a real offer exposes the "before" price, so the UI never strikes through a lower or equal one.
            'compare_at_price' => $this->isOffer() ? (string) $this->compare_at_price : null,
            'discount_percent' => $this->discountPercent(),
            'is_offer' => $this->isOffer(),
            'badge' => $this->badge(),
            'in_stock' => $this->in_stock,
            'requires_prescription' => $this->requires_prescription,
            'category' => [
                'slug' => $this->category->slug,
                'name_display' => $this->category->display('name'),
            ],
            'path' => $this->storefrontPath(),
        ];
    }

    /** Computed, never stored. Priority: discount, best seller, new. */
    private function badge(): ?string
    {
        return match (true) {
            $this->isOffer() => 'discount',
            $this->is_best_seller => 'best_seller',
            $this->is_new => 'new',
            default => null,
        };
    }
}
