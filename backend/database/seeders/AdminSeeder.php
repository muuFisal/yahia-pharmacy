<?php

namespace Database\Seeders;

use App\Models\Admin;
use App\Models\Role;
use App\Rules\StrongPassword;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Validator;
use RuntimeException;

class AdminSeeder extends Seeder
{
    /** Placeholder passwords from .env.example that must never reach production (compared case-insensitively). */
    private const PLACEHOLDER_PASSWORDS = ['change-me-now', 'changeme-now1', 'changeme', 'password', 'password1'];

    public function run(): void
    {
        $email = config('seeding.admin.email');
        $password = config('seeding.admin.password');

        if (! $email || ! $password) {
            throw new RuntimeException('Set SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD in .env before seeding admins.');
        }

        // The same policy as every other admin password, in EVERY environment (a weak dev password leaks into staging).
        $validator = Validator::make(['password' => $password], ['password' => ['string', StrongPassword::make()]]);

        if ($validator->fails()) {
            throw new RuntimeException('SEED_ADMIN_PASSWORD does not meet the password policy: '.implode(' ', $validator->errors()->get('password')));
        }

        if (app()->isProduction() && in_array(mb_strtolower((string) $password), self::PLACEHOLDER_PASSWORDS, true)) {
            throw new RuntimeException('Refusing to seed a placeholder admin password in production. Set a real SEED_ADMIN_PASSWORD.');
        }

        // The super admin is only created when missing: re-running never resets a password someone has since changed.
        if (! Admin::withTrashed()->where('email', $email)->exists()) {
            $super = $this->admin($email, ['name' => config('seeding.admin.name'), 'password' => $password]);
            $super->syncRoles([Role::where('name', 'super-admin')->value('id')]);
        }

        // Demo and edge-case admins exist for local work and tests only (never staging/production).
        if (! app()->environment('local', 'testing')) {
            return;
        }

        $pharmacistRole = Role::where('name', 'pharmacist')->value('id');

        $active = $this->admin('pharmacist@yahia-pharmacy.test', ['name' => 'Active Pharmacist', 'password' => $password]);
        $active->syncRoles([$pharmacistRole]);

        $inactive = $this->admin('inactive@yahia-pharmacy.test', ['name' => 'Inactive Pharmacist', 'password' => $password, 'is_active' => false]);
        $inactive->syncRoles([$pharmacistRole]);

        $invited = $this->admin('invited@yahia-pharmacy.test', [
            'name' => 'Invited Staff', 'password' => null, 'password_set_at' => null, 'invited_at' => now(),
        ]);
        $invited->syncRoles([$pharmacistRole]);

        $this->admin('deleted@yahia-pharmacy.test', ['name' => 'Former Staff', 'password' => $password])->delete();
    }

    /** @param  array<string, mixed>  $attributes */
    private function admin(string $email, array $attributes): Admin
    {
        $admin = Admin::withTrashed()->firstOrNew(['email' => $email]);
        $admin->fill($attributes + ['is_active' => true, 'locale' => 'ar', 'password_set_at' => now()]);
        $admin->deleted_at = null;
        $admin->save();

        return $admin;
    }
}
