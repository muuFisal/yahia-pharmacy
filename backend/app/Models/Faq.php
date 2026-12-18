<?php

namespace App\Models;

use App\Models\Concerns\DisplaysTranslations;
use App\Traits\Auditable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;
use Spatie\Translatable\HasTranslations;

class Faq extends Model
{
    use Auditable, DisplaysTranslations, HasTranslations, SoftDeletes;

    /** @var list<string> */
    public array $translatable = ['question', 'answer'];

    protected $fillable = ['faq_category_id', 'question', 'answer', 'sort_order', 'is_active'];

    protected function casts(): array
    {
        return [
            'faq_category_id' => 'integer',
            'sort_order' => 'integer',
            'is_active' => 'boolean',
        ];
    }

    /** @return BelongsTo<FaqCategory, $this> */
    public function category(): BelongsTo
    {
        return $this->belongsTo(FaqCategory::class, 'faq_category_id')->withTrashed();
    }
}
