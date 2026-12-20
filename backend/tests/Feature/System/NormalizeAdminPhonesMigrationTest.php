<?php

namespace Tests\Feature\System;

use App\Models\Admin;
use Illuminate\Support\Facades\Log;
use Tests\TestCase;

class NormalizeAdminPhonesMigrationTest extends TestCase
{
    private function migrate(): void
    {
        (require database_path('migrations/2026_12_26_000002_normalize_admin_phones_to_e164.php'))->up();
    }

    public function test_legacy_phones_become_e164_and_the_run_is_idempotent(): void
    {
        $local = Admin::factory()->create(['phone' => '01012345678']);
        $intl = Admin::factory()->create(['phone' => '00201112223334']);
        $spaced = Admin::factory()->create(['phone' => '+20 120 000 1111']);
        $done = Admin::factory()->create(['phone' => '+201555555555']);
        $none = Admin::factory()->create(['phone' => null]);
        $junk = Admin::factory()->create(['phone' => '02-2345678']);
        $trashed = Admin::factory()->create(['phone' => '01099999999']);
        $trashed->delete();
        Log::spy();

        $this->migrate();
        $this->migrate();

        $this->assertSame('+201012345678', $local->fresh()->phone);
        $this->assertSame('+201112223334', $intl->fresh()->phone);
        $this->assertSame('+201200001111', $spaced->fresh()->phone);
        $this->assertSame('+201555555555', $done->fresh()->phone);
        $this->assertNull($none->fresh()->phone);
        $this->assertSame('02-2345678', $junk->fresh()->phone, 'unparseable values are left unchanged');
        $this->assertSame('+201099999999', Admin::withTrashed()->find($trashed->id)->phone);
        Log::shouldHaveReceived('warning')->with('Admin phone left unnormalized: not an Egyptian mobile.', ['admin_id' => $junk->id])->twice();
    }

    public function test_the_migration_is_frozen_and_depends_on_no_application_class(): void
    {
        $source = (string) file_get_contents(database_path('migrations/2026_12_26_000002_normalize_admin_phones_to_e164.php'));

        // Framework facades only: a later change to App\Support\EgyptianPhone or the settings regex must not change
        // what this already-run data migration does.
        preg_match_all('/^use\s+([^;]+);/m', $source, $imports);
        foreach ($imports[1] as $import) {
            $this->assertStringStartsWith('Illuminate\\', $import);
        }
        $this->assertStringNotContainsString('App\\', $source);
    }
}
