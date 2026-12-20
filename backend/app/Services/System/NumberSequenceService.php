<?php

namespace App\Services\System;

use App\Models\NumberSequence;
use Illuminate\Support\Facades\DB;
use InvalidArgumentException;

class NumberSequenceService
{
    /**
     * Issue the next formatted number for a configured key. The row increment joins the caller's
     * transaction, so a rolled-back caller releases the number; committed numbers never repeat.
     */
    public function next(string $key): string
    {
        $config = config("sequences.{$key}");

        if (! is_array($config)) {
            throw new InvalidArgumentException("Unknown number sequence [{$key}].");
        }

        if (! isset($config['prefix']) || ! is_string($config['prefix'])) {
            throw new InvalidArgumentException("Number sequence [{$key}] requires a string 'prefix'.");
        }

        if (! isset($config['pad']) || ! is_int($config['pad']) || $config['pad'] < 0) {
            throw new InvalidArgumentException("Number sequence [{$key}] requires an integer 'pad' >= 0.");
        }

        $value = DB::transaction(function () use ($key): int {
            // insertOrIgnore never raises on a first-row race; the locking read below then sees the winner's row.
            NumberSequence::query()->insertOrIgnore([
                'key' => $key,
                'next_value' => 1,
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            $row = NumberSequence::query()->where('key', $key)->lockForUpdate()->firstOrFail();
            $current = $row->next_value;
            $row->next_value = $current + 1;
            $row->save();

            return $current;
        });

        return $config['prefix'].str_pad((string) $value, $config['pad'], '0', STR_PAD_LEFT);
    }
}
