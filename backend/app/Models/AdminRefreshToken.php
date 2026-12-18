<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\MassPrunable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Server-side record of one rotating refresh token. Only the SHA-256 hash is stored, never the token. */
class AdminRefreshToken extends Model
{
    use MassPrunable;

    protected $fillable = ['admin_id', 'family', 'token_hash', 'expires_at', 'used_at', 'revoked_at', 'ip_address', 'user_agent'];

    protected function casts(): array
    {
        return ['expires_at' => 'datetime', 'used_at' => 'datetime', 'revoked_at' => 'datetime'];
    }

    /** Rows expired for more than a day (used/revoked rows are kept until then so replay detection still works). */
    public function prunable(): Builder
    {
        return static::query()->where('expires_at', '<', now()->subDay());
    }

    public function admin(): BelongsTo
    {
        return $this->belongsTo(Admin::class)->withTrashed();
    }
}
