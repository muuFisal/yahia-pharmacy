<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** Infrastructure counter row (not a business entity, not audited). */
class NumberSequence extends Model
{
    protected $fillable = ['key', 'next_value'];

    protected function casts(): array
    {
        return ['next_value' => 'integer'];
    }
}
