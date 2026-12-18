<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\MassPrunable;
use Illuminate\Database\Eloquent\Model;

class AdminResetAuthorization extends Model
{
    use MassPrunable;

    protected $fillable = ['email', 'token_hash', 'purpose', 'expires_at', 'consumed_at'];

    protected function casts(): array
    {
        return ['expires_at' => 'datetime', 'consumed_at' => 'datetime'];
    }

    /** Expired or already-consumed authorizations older than a day. */
    public function prunable(): Builder
    {
        return static::query()->where(fn (Builder $q) => $q->where('expires_at', '<', now()->subDay())->orWhere('consumed_at', '<', now()->subDay()));
    }
}
