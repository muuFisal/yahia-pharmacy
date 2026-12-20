<?php

namespace App\Http\Resources\Storefront\Catalog;

use App\Models\Product;
use App\Models\ProductImage;
use App\Utils\ImageManager;
use Illuminate\Http\Request;

/** The card plus the details-page fields. `related` is set by the controller from the service. */
class StorefrontProductResource extends StorefrontProductCardResource
{
    /** @var iterable<Product> */
    private iterable $related = [];

    /** @param  iterable<Product>  $related */
    public function withRelated(iterable $related): static
    {
        $this->related = $related;

        return $this;
    }

    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        /** @var Product $product */
        $product = $this->resource;

        return parent::toArray($request) + [
            'description_display' => $product->display('description'),
            'active_ingredient_display' => $product->display('active_ingredient'),
            'dosage_form' => ['value' => $product->dosage_form->value, 'label' => $product->dosage_form->label()],
            'target_group' => ['value' => $product->target_group->value, 'label' => $product->target_group->label()],
            'gallery' => $product->images->map(fn (ProductImage $image): array => [
                'id' => $image->id,
                'url' => ImageManager::url($image->path),
            ])->values()->all(),
            'related' => StorefrontProductCardResource::collection($this->related)->resolve(),
        ];
    }
}
