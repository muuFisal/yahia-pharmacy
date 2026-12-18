<?php

namespace Tests;

use Database\Seeders\LanguageSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Foundation\Testing\TestCase as BaseTestCase;

abstract class TestCase extends BaseTestCase
{
    use RefreshDatabase;

    /** Test-only fixture tables and the fisal/laravel-otp migrations (auto-loaded in the app, not under --path) migrate with the application ones. */
    protected function migrateFreshUsing(): array
    {
        return [
            '--drop-views' => $this->shouldDropViews(),
            '--drop-types' => $this->shouldDropTypes(),
            '--realpath' => true,
            '--path' => [database_path('migrations'), base_path('tests/Fixtures/migrations'), base_path('vendor/fisal/laravel-otp/src/database/migrations')],
        ] + ($this->seeder()
            ? ['--seeder' => $this->seeder()]
            : ($this->shouldSeed() ? ['--seed' => true] : []));
    }

    protected function setUp(): void
    {
        parent::setUp();

        if (str_contains(static::class, '\\Feature\\')) {
            $this->seed(LanguageSeeder::class);
        }
    }
}
