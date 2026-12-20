<?php

namespace App\Models;

use App\Models\Concerns\DisplaysTranslations;
use App\Models\Concerns\RefreshesStorefrontSettings;
use App\Traits\Auditable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;
use Spatie\Translatable\HasTranslations;

class Page extends Model
{
    use Auditable, DisplaysTranslations, HasTranslations, RefreshesStorefrontSettings, SoftDeletes;

    /** Pages the storefront links to by fixed aliases: they cannot be deleted or renamed. */
    public const SYSTEM_SLUGS = ['about', 'privacy-policy', 'return-policy'];

    /** Fixed storefront aliases of the system pages. */
    private const SYSTEM_PATHS = [
        'about' => '/about',
        'privacy-policy' => '/privacy',
        'return-policy' => '/returns',
    ];

    public const SLUG_PATTERN = '/^[a-z0-9]+(?:-[a-z0-9]+)*$/';

    /** @var list<string> */
    public array $translatable = ['title', 'content', 'meta_title', 'meta_description'];

    protected $fillable = [
        'slug', 'title', 'content', 'meta_title', 'meta_description', 'og_image',
        'is_published', 'is_system', 'sort_order', 'updated_by',
    ];

    protected function casts(): array
    {
        return [
            'is_published' => 'boolean',
            'is_system' => 'boolean',
            'sort_order' => 'integer',
        ];
    }

    /** Single source of the public path of a page (also used by the SEO sitemap). */
    public static function pathFor(string $slug): string
    {
        return self::SYSTEM_PATHS[$slug] ?? "/pages/{$slug}";
    }

    public function storefrontPath(): string
    {
        return self::pathFor($this->slug);
    }
}
