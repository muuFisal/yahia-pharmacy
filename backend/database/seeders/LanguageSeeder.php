<?php

namespace Database\Seeders;

use App\Models\Language;
use Illuminate\Database\Seeder;

class LanguageSeeder extends Seeder
{
    public function run(): void
    {
        $languages = [
            ['code' => 'ar', 'name' => ['ar' => 'العربية', 'en' => 'Arabic'], 'native_name' => 'العربية', 'direction' => 'rtl', 'og_locale' => 'ar_EG', 'is_active' => true, 'is_default' => true, 'sort_order' => 1],
            ['code' => 'en', 'name' => ['ar' => 'الإنجليزية', 'en' => 'English'], 'native_name' => 'English', 'direction' => 'ltr', 'og_locale' => 'en_US', 'is_active' => true, 'is_default' => false, 'sort_order' => 2],
            // Inactive on purpose: exercises the "unsupported locale falls back to default" edge case.
            ['code' => 'fr', 'name' => ['ar' => 'الفرنسية', 'en' => 'French'], 'native_name' => 'Français', 'direction' => 'ltr', 'og_locale' => 'fr_FR', 'is_active' => false, 'is_default' => false, 'sort_order' => 3],
        ];

        foreach ($languages as $language) {
            Language::updateOrCreate(['code' => $language['code']], $language);
        }
    }
}
