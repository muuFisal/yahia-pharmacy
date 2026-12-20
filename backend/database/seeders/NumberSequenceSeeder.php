<?php

namespace Database\Seeders;

use App\Models\NumberSequence;
use Illuminate\Database\Seeder;

class NumberSequenceSeeder extends Seeder
{
    /** Idempotent: existing rows keep their next_value. */
    public function run(): void
    {
        foreach (array_keys(config('sequences', [])) as $key) {
            NumberSequence::query()->insertOrIgnore([
                'key' => $key,
                'next_value' => 1,
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }
    }
}
