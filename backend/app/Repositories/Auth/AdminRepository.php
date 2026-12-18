<?php

namespace App\Repositories\Auth;

use App\Models\Admin;

class AdminRepository
{
    /** Soft-deleted admins are invisible here (default scope). */
    public function findByEmail(string $email): ?Admin
    {
        return Admin::query()->where('email', mb_strtolower(trim($email)))->first();
    }

    /** Row-locked lookup for flows that must not run twice concurrently (inside a transaction). */
    public function findByEmailForUpdate(string $email): ?Admin
    {
        return Admin::query()->where('email', mb_strtolower(trim($email)))->lockForUpdate()->first();
    }

    public function findWithTrashed(int $id): ?Admin
    {
        return Admin::withTrashed()->find($id);
    }

    public function touchLastLogin(Admin $admin): void
    {
        $admin->forceFill(['last_login_at' => now()])->saveQuietly();
    }

    /** @param  array<string, mixed>  $attributes */
    public function update(Admin $admin, array $attributes): Admin
    {
        $admin->fill($attributes)->save();

        return $admin;
    }

    public function setPassword(Admin $admin, string $password): void
    {
        $admin->forceFill(['password' => $password, 'password_set_at' => now()])->save();
    }
}
