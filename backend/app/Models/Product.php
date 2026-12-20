<?php

namespace App\Models;

use App\Enums\DosageForm;
use App\Enums\TargetGroup;
use App\Models\Concerns\DisplaysTranslations;
use App\Traits\Auditable;
use Database\Factories\ProductFactory;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Spatie\Translatable\HasTranslations;

class Product extends Model
{
    /** @use HasFactory<ProductFactory> */
    use Auditable, DisplaysTranslations, HasFactory, HasTranslations, SoftDeletes;

    /** @var list<string> */
    public array $translatable = ['name', 'description', 'active_ingredient', 'brand'];

    protected $fillable = [
        'sku', 'slug', 'category_id', 'name', 'description', 'active_ingredient', 'brand',
        'price', 'compare_at_price', 'dosage_form', 'target_group',
        'requires_prescription', 'in_stock', 'is_best_seller', 'is_new', 'is_active', 'image',
    ];

    protected function casts(): array
    {
        return [
            'price' => 'decimal:2',
            'compare_at_price' => 'decimal:2',
            'dosage_form' => DosageForm::class,
            'target_group' => TargetGroup::class,
            'requires_prescription' => 'boolean',
            'in_stock' => 'boolean',
            'is_best_seller' => 'boolean',
            'is_new' => 'boolean',
            'is_active' => 'boolean',
        ];
    }

    /** @return BelongsTo<Category, $this> */
    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class);
    }

    /** @return HasMany<ProductImage, $this> */
    public function images(): HasMany
    {
        return $this->hasMany(ProductImage::class)->orderBy('sort_order')->orderBy('id');
    }

    /** An offer only when the "before" price is strictly higher than the current one. */
    public function isOffer(): bool
    {
        return $this->compare_at_price !== null && bccomp((string) $this->compare_at_price, (string) $this->price, 2) === 1;
    }

    public function discountPercent(): ?int
    {
        if (! $this->isOffer()) {
            return null;
        }

        $compare = (float) $this->compare_at_price;

        return (int) round(($compare - (float) $this->price) / $compare * 100);
    }

    public static function pathFor(string $slug): string
    {
        return "/products/{$slug}";
    }

    public function storefrontPath(): string
    {
        return self::pathFor($this->slug);
    }

    /**
     * The single public-visibility rule: not trashed, active, and in an active, non-trashed category.
     * Uses a correlated EXISTS, so it stays one query inside withCount() too.
     *
     * @param  Builder<Product>  $query
     */
    public function scopeStorefrontVisible(Builder $query): void
    {
        $query->where('products.is_active', true)
            ->whereHas('category', fn (Builder $category) => $category->where('categories.is_active', true));
    }
}
