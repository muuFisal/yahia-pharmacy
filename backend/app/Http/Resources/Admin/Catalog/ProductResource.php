<?php

namespace App\Http\Resources\Admin\Catalog;

use App\Models\Product;
use App\Utils\ImageManager;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Product */
class ProductResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'sku' => $this->sku,
            'slug' => $this->slug,
            'path' => $this->storefrontPath(),
            'name' => $this->display('name'),
            'brand' => $this->display('brand'),
            'translations' => [
                'name' => $this->getTranslations('name'),
                'description' => $this->getTranslations('description'),
                'active_ingredient' => $this->getTranslations('active_ingredient'),
                'brand' => $this->getTranslations('brand'),
            ],
            'category' => $this->whenLoaded('category', fn (): array => [
                'id' => $this->category->id,
                'slug' => $this->category->slug,
                'name' => $this->category->display('name'),
                'deleted_at' => $this->category->deleted_at?->toIso8601String(),
            ]),
            'category_id' => $this->category_id,
            // Money is always a string ("125.00"), never a float.
            'price' => (string) $this->price,
            'compare_at_price' => $this->compare_at_price === null ? null : (string) $this->compare_at_price,
            'discount_percent' => $this->discountPercent(),
            'is_offer' => $this->isOffer(),
            'dosage_form' => ['value' => $this->dosage_form->value, 'label' => $this->dosage_form->label()],
            'target_group' => ['value' => $this->target_group->value, 'label' => $this->target_group->label()],
            'requires_prescription' => $this->requires_prescription,
            'in_stock' => $this->in_stock,
            'is_best_seller' => $this->is_best_seller,
            'is_new' => $this->is_new,
            'is_active' => $this->is_active,
            'image_url' => ImageManager::url($this->image),
            'images_count' => $this->whenCounted('images'),
            'gallery' => $this->whenLoaded('images', fn () => ProductImageResource::collection($this->images)->resolve()),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
            'deleted_at' => $this->deleted_at?->toIso8601String(),
        ];
    }
}
