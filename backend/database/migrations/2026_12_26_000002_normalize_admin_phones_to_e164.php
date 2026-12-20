<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

/**
 * Data migration: staff/profile phones written before E.164 normalization (`010…`, `0020…`, `+20 10…`) become
 * `+2010…`, the format every new write uses. Idempotent (E.164 values are left as they are). Values that are not
 * an Egyptian mobile are left unchanged and logged by admin id (the number itself is not logged).
 *
 * Frozen: the rule is inlined (a copy of SettingDefinitions::MOBILE_REGEX and EgyptianPhone::toE164 as of
 * 2026-12-26), so a later change to those classes can never change what this already-run migration does.
 */
return new class extends Migration
{
    private const MOBILE_REGEX = '/^(\+20|0020|0)?1[0125]\d{8}$/';

    /** The E.164 form of an Egyptian mobile, or null when the value is not one. */
    private function toE164(string $phone): ?string
    {
        $clean = preg_replace('/[\s\-]+/', '', trim($phone)) ?? '';

        return preg_match(self::MOBILE_REGEX, $clean) === 1 ? '+20'.substr($clean, -10) : null;
    }

    public function up(): void
    {
        DB::table('admins')->whereNotNull('phone')->where('phone', '!=', '')->orderBy('id')
            ->chunkById(200, function ($admins): void {
                foreach ($admins as $admin) {
                    $phone = (string) $admin->phone;
                    $e164 = $this->toE164($phone);

                    if ($e164 === null) {
                        Log::warning('Admin phone left unnormalized: not an Egyptian mobile.', ['admin_id' => $admin->id]);

                        continue;
                    }

                    if ($e164 !== $phone) {
                        DB::table('admins')->where('id', $admin->id)->update(['phone' => $e164]);
                    }
                }
            });
    }

    /** Irreversible by design: the original spelling is not kept, and E.164 is valid input everywhere. */
    public function down(): void {}
};
