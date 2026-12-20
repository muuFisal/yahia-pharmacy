<?php

namespace Tests\Feature\System;

use App\Services\System\NumberSequenceService;
use Database\Seeders\NumberSequenceSeeder;
use Illuminate\Support\Facades\DB;
use InvalidArgumentException;
use Tests\TestCase;

class NumberSequenceServiceTest extends TestCase
{
    private function service(): NumberSequenceService
    {
        return app(NumberSequenceService::class);
    }

    public function test_next_formats_with_prefix_and_padding(): void
    {
        $this->assertSame('P-000001', $this->service()->next('product_sku'));
        $this->assertSame('P-000002', $this->service()->next('product_sku'));
    }

    public function test_numbers_wider_than_pad_are_allowed(): void
    {
        DB::table('number_sequences')->insert([
            'key' => 'product_sku', 'next_value' => 1234567, 'created_at' => now(), 'updated_at' => now(),
        ]);

        $this->assertSame('P-1234567', $this->service()->next('product_sku'));
    }

    public function test_sequence_never_duplicates_and_rollback_releases_the_number(): void
    {
        $issued = [];
        for ($i = 0; $i < 50; $i++) {
            $issued[] = $this->service()->next('product_sku');
        }
        $this->assertCount(50, array_unique($issued));

        DB::beginTransaction();
        $rolledBack = $this->service()->next('product_sku');
        DB::rollBack();

        $reissued = $this->service()->next('product_sku');
        $this->assertSame('P-000051', $rolledBack);
        $this->assertSame($rolledBack, $reissued);
        $this->assertNotContains($reissued, $issued);

        DB::beginTransaction();
        $committed = $this->service()->next('product_sku');
        DB::commit();

        $this->assertNotSame($reissued, $committed);
        $this->assertNotContains($committed, $issued);
        $this->assertSame('P-000053', $this->service()->next('product_sku'));
    }

    public function test_unknown_key_throws(): void
    {
        $this->expectException(InvalidArgumentException::class);

        $this->service()->next('nope');
    }

    public function test_works_when_row_is_missing_and_when_it_already_exists(): void
    {
        $this->assertDatabaseMissing('number_sequences', ['key' => 'product_sku']);
        $this->assertSame('P-000001', $this->service()->next('product_sku'));
        $this->assertDatabaseCount('number_sequences', 1);

        DB::table('number_sequences')->where('key', 'product_sku')->update(['next_value' => 7]);
        $this->assertSame('P-000007', $this->service()->next('product_sku'));
        $this->assertDatabaseCount('number_sequences', 1);
    }

    public function test_seeder_is_idempotent_and_does_not_reset_next_value(): void
    {
        $this->seed(NumberSequenceSeeder::class);
        $this->assertDatabaseHas('number_sequences', ['key' => 'product_sku', 'next_value' => 1]);

        $this->service()->next('product_sku');
        $this->service()->next('product_sku');
        $this->seed(NumberSequenceSeeder::class);

        $this->assertDatabaseCount('number_sequences', count(config('sequences')));
        $this->assertDatabaseHas('number_sequences', ['key' => 'product_sku', 'next_value' => 3]);
        $this->assertSame('P-000003', $this->service()->next('product_sku'));
    }

    public function test_invalid_config_entries_throw(): void
    {
        $cases = [
            'missing prefix' => ['pad' => 6],
            'missing pad' => ['prefix' => 'X-'],
            'non-int pad' => ['prefix' => 'X-', 'pad' => '6'],
            'negative pad' => ['prefix' => 'X-', 'pad' => -1],
            'non-string prefix' => ['prefix' => 5, 'pad' => 6],
        ];

        foreach ($cases as $label => $entry) {
            config(['sequences.bad' => $entry]);

            try {
                $this->service()->next('bad');
                $this->fail("Expected InvalidArgumentException for {$label}.");
            } catch (InvalidArgumentException $e) {
                $this->assertStringContainsString('[bad]', $e->getMessage(), $label);
            }
        }

        $this->assertDatabaseMissing('number_sequences', ['key' => 'bad']);
    }
}
