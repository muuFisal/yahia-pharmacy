<?php

namespace App\Traits;

use App\Models\AuditLog;
use App\Support\SafeExceptionContext;
use Illuminate\Database\Eloquent\Model;

/**
 * Logs created/updated/deleted/restored events into audit_logs.
 * Models may set `protected array $auditExclude = []` for extra hidden attributes.
 * Audit failures are logged and never break the business write.
 */
trait Auditable
{
    /** @var list<string> */
    protected static array $defaultAuditExclude = ['password', 'remember_token', 'updated_at'];

    protected static function bootAuditable(): void
    {
        static::created(fn (Model $m) => $m->writeAudit('created', null, $m->auditSnapshot($m->getAttributes())));

        static::updated(function (Model $m) {
            $changes = $m->auditSnapshot($m->getChanges());

            // A restore also fires `updated` with only deleted_at changed; it is logged as `restored`.
            if ($changes === [] || array_keys($changes) === ['deleted_at']) {
                return;
            }

            $old = array_intersect_key($m->auditSnapshot($m->getRawOriginal()), $changes);
            $m->writeAudit('updated', $old, $changes);
        });

        static::deleted(function (Model $m) {
            $event = method_exists($m, 'isForceDeleting') && $m->isForceDeleting() ? 'force_deleted' : 'deleted';
            $m->writeAudit($event, $m->auditSnapshot($m->getAttributes()), null);
        });

        if (method_exists(static::class, 'restored')) {
            static::restored(fn (Model $m) => $m->writeAudit('restored', null, $m->auditSnapshot($m->getAttributes())));
        }
    }

    /** Records a custom event (e.g. password_reset) with the values worth keeping, and optionally the values they replace. */
    public function recordAuditEvent(string $event, array $values = [], ?array $old = null): void
    {
        $this->writeAudit($event, $old === null ? null : $this->auditSnapshot($old), $this->auditSnapshot($values));
    }

    /** @return array<string, mixed> */
    protected function auditSnapshot(array $attributes): array
    {
        $exclude = array_merge(static::$defaultAuditExclude, $this->auditExclude ?? []);

        return array_diff_key($attributes, array_flip($exclude));
    }

    /**
     * Best effort: a failed audit insert is logged, never thrown, so it cannot fail the business write.
     *
     * Database note: this relies on MySQL/MariaDB (the supported target), where a failed statement does not abort
     * the surrounding transaction. On PostgreSQL the caught error would leave the transaction aborted ("current
     * transaction is aborted") and the caller's commit would fail; a port must wrap this insert in a savepoint
     * (`DB::transaction()` nested) or move auditing after commit.
     */
    protected function writeAudit(string $event, ?array $old, ?array $new): void
    {
        try {
            $actor = null;
            if (config('auth.guards.admin')) {
                $actor = auth('admin')->user();
            }

            $request = app()->runningInConsole() ? null : request();

            AuditLog::create([
                'actor_type' => $actor ? $actor->getMorphClass() : (app()->runningInConsole() ? 'CLI' : null),
                'actor_id' => $actor?->getKey(),
                'auditable_type' => $this->getMorphClass(),
                'auditable_id' => $this->getKey(),
                'event' => $event,
                'old_values' => $old,
                'new_values' => $new,
                'ip_address' => $request?->ip(),
                'user_agent' => $request?->userAgent(),
                'url' => $request?->fullUrl(),
                'method' => $request?->method(),
                'created_at' => now(),
            ]);
        } catch (\Throwable $e) {
            // Never the message: a failed insert interpolates the audited old/new values (PII) into it.
            logger()->error('Failed to write audit log', SafeExceptionContext::from($e) + [
                'model' => static::class,
                'id' => $this->getKey(),
                'event' => $event,
            ]);
        }
    }
}
