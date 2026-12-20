<?php

namespace App\Models;

use App\Models\Concerns\DisplaysTranslations;
use App\Models\Concerns\RefreshesStorefrontSettings;
use App\Traits\Auditable;
use Database\Factories\CategoryFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Spatie\Translatable\HasTranslations;

class Category extends Model
{
    /** @use HasFactory<CategoryFactory> */
    use Auditable, DisplaysTranslations, HasFactory, HasTranslations, RefreshesStorefrontSettings, SoftDeletes;

    public const SLUG_PATTERN = '/^[a-z0-9]+(?:-[a-z0-9]+)*$/';

    /** @var list<string> */
    public array $translatable = ['name', 'description'];

    protected $fillable = ['slug', 'name', 'description', 'image', 'sort_order', 'is_active'];

    protected function casts(): array
    {
        return [
            'sort_order' => 'integer',
            'is_active' => 'boolean',
        ];
    }

    /** @return HasMany<Product, $this> */
    public function products(): HasMany
    {
        return $this->hasMany(Product::class);
    }

    public static function pathFor(string $slug): string
    {
        return "/categories/{$slug}";
    }

    public function storefrontPath(): string
    {
        return self::pathFor($this->slug);
    }
}
