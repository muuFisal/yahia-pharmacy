<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /** Open Graph locale per language (e.g. ar_EG, en_US): printed in the server-rendered head. */
    public function up(): void
    {
        Schema::table('languages', function (Blueprint $table): void {
            $table->string('og_locale', 20)->nullable()->after('direction');
        });

        // Existing databases get a valid OG locale without re-running LanguageSeeder (rows already set are kept).
        foreach (['ar' => 'ar_EG', 'en' => 'en_US', 'fr' => 'fr_FR'] as $code => $ogLocale) {
            DB::table('languages')->where('code', $code)->whereNull('og_locale')->update(['og_locale' => $ogLocale]);
        }
    }

    public function down(): void
    {
        Schema::table('languages', function (Blueprint $table): void {
            $table->dropColumn('og_locale');
        });
    }
};
