<?php

namespace App\Models;

use App\Enums\StaffStatus;
use App\Services\Auth\SessionRevoker;
use App\Traits\Auditable;
use App\Traits\HasRolesAndPermissions;
use Database\Factories\AdminFactory;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

class Admin extends Authenticatable
{
    /** @use HasFactory<AdminFactory> */
    use Auditable, HasApiTokens, HasFactory, HasRolesAndPermissions, Notifiable, SoftDeletes;

    protected array $auditExclude = ['password'];

    protected $fillable = [
        'name', 'email', 'phone', 'password', 'avatar', 'is_active', 'locale',
        'invited_at', 'password_set_at', 'last_login_at',
    ];

    protected $hidden = ['password'];

    protected function casts(): array
    {
        return [
            'password' => 'hashed',
            'is_active' => 'boolean',
            'invited_at' => 'datetime',
            'password_set_at' => 'datetime',
            'last_login_at' => 'datetime',
        ];
    }

    /** E-mails are stored trimmed and lower-cased, so lookups and OTP identifiers never depend on how it was typed. */
    protected function email(): Attribute
    {
        return Attribute::make(set: fn (?string $value) => $value === null ? null : mb_strtolower(trim($value)));
    }

    /** Derived, not stored: inactive wins over invited. */
    public function status(): StaffStatus
    {
        return match (true) {
            ! $this->is_active => StaffStatus::Inactive,
            $this->password_set_at === null => StaffStatus::Invited,
            default => StaffStatus::Active,
        };
    }

    protected static function booted(): void
    {
        // A trashed admin can no longer resolve through the guard, but their tokens must not linger.
        static::deleted(fn (Admin $admin) => app(SessionRevoker::class)->revokeAll($admin));
    }
}
