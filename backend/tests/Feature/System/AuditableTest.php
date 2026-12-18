<?php

namespace Tests\Feature\System;

use App\Models\AuditLog;
use Illuminate\Support\Facades\Schema;
use Tests\Fixtures\AuditedThing;
use Tests\TestCase;

class AuditableTest extends TestCase
{
    public function test_create_update_delete_restore_are_logged(): void
    {
        $thing = AuditedThing::create(['name' => 'A', 'password' => 'secret']);
        $thing->update(['name' => 'B', 'password' => 'secret2']);
        $thing->delete();
        $thing->restore();

        $logs = AuditLog::orderBy('id')->get();

        $this->assertSame(['created', 'updated', 'deleted', 'restored'], $logs->pluck('event')->all());
        $this->assertSame('A', $logs[0]->new_values['name']);
        $this->assertSame(['name' => 'A'], $logs[1]->old_values);
        $this->assertSame(['name' => 'B'], $logs[1]->new_values);
        foreach ($logs as $log) {
            $this->assertArrayNotHasKey('password', $log->old_values ?? []);
            $this->assertArrayNotHasKey('password', $log->new_values ?? []);
            $this->assertSame(AuditedThing::class, $log->auditable_type);
            $this->assertSame($thing->id, $log->auditable_id);
        }
    }

    public function test_force_delete_is_logged_as_force_deleted(): void
    {
        $thing = AuditedThing::create(['name' => 'A']);
        $thing->forceDelete();

        $this->assertSame(['created', 'force_deleted'], AuditLog::orderBy('id')->pluck('event')->all());
    }

    public function test_restore_produces_exactly_one_restored_row_and_no_updated(): void
    {
        $thing = AuditedThing::create(['name' => 'A']);
        $thing->delete();
        AuditLog::query()->delete();

        $thing->restore();

        $this->assertSame(['restored'], AuditLog::pluck('event')->all());
    }

    public function test_sensitive_and_excluded_fields_are_never_stored(): void
    {
        $thing = AuditedThing::create(['name' => 'A', 'secret_note' => 'n1', 'remember_token' => 't1', 'password' => 'p1']);
        $thing->update(['name' => 'B', 'secret_note' => 'n2', 'remember_token' => 't2']);
        $thing->delete();

        foreach (AuditLog::all() as $log) {
            foreach (['secret_note', 'remember_token', 'password', 'updated_at'] as $key) {
                $this->assertArrayNotHasKey($key, $log->old_values ?? []);
                $this->assertArrayNotHasKey($key, $log->new_values ?? []);
            }
        }
    }

    public function test_record_audit_event_writes_custom_event_with_exclusions(): void
    {
        $thing = AuditedThing::create(['name' => 'A']);

        $thing->recordAuditEvent('custom', ['reason' => 'x', 'password' => 'p', 'secret_note' => 's']);

        $log = AuditLog::where('event', 'custom')->sole();
        $this->assertSame(['reason' => 'x'], $log->new_values);
        $this->assertNull($log->old_values);
        $this->assertSame($thing->id, $log->auditable_id);
    }

    public function test_audit_failure_does_not_break_the_write(): void
    {
        $migration = require database_path('migrations/2026_12_18_000001_create_audit_logs_table.php');
        Schema::drop('audit_logs');

        try {
            $thing = AuditedThing::create(['name' => 'Survives']);
            $this->assertTrue($thing->exists);
            $this->assertDatabaseHas('audited_things', ['name' => 'Survives']);
        } finally {
            $migration->up();
            // DDL committed the test transaction; remove what leaked.
            AuditedThing::withTrashed()->forceDelete();
            AuditLog::query()->delete(); // the cleanup above logs a force_deleted row
        }
    }
}
