<?php

namespace App\Support;

use Illuminate\Database\QueryException;
use Throwable;

/**
 * Log context for an exception that never carries user data.
 *
 * Exception messages are not logged: a QueryException message interpolates every bound value (customer names,
 * phones, addresses, emails) into the SQL, and the driver message echoes values too ("Duplicate entry '…'").
 * For query failures the SQL with its `?` placeholders and the SQLSTATE / driver error code are kept, which is
 * enough to diagnose the failure.
 */
final class SafeExceptionContext
{
    /**
     * @return array{exception_class: class-string, code: int|string, sql?: string, sqlstate?: string|null, driver_code?: int|string|null, connection?: string|null}
     */
    public static function from(Throwable $e): array
    {
        $context = ['exception_class' => $e::class, 'code' => $e->getCode()];

        if ($e instanceof QueryException) {
            $context['sql'] = $e->getSql();
            $context['sqlstate'] = self::sqlState($e);
            $context['driver_code'] = $e->errorInfo[1] ?? null;
            $context['connection'] = $e->getConnectionName();
        }

        return $context;
    }

    private static function sqlState(QueryException $e): ?string
    {
        if (is_string($e->errorInfo[0] ?? null) && $e->errorInfo[0] !== '') {
            return $e->errorInfo[0];
        }

        // Only the SQLSTATE token is read from the message, never the message itself.
        return preg_match('/SQLSTATE\[([0-9A-Z]{5})\]/', $e->getMessage(), $m) === 1 ? $m[1] : null;
    }
}
