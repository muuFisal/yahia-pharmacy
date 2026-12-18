<?php

namespace Database\Seeders;

use App\Models\Setting;
use App\Services\Settings\SettingService;
use App\Settings\SettingDefinitions;
use Illuminate\Database\Seeder;

/** Current Yahia values. Only missing keys are created: re-seeding never overwrites admin edits. */
class SettingSeeder extends Seeder
{
    public function run(): void
    {
        $phone = (string) config('seeding.orders_whatsapp_phone');
        if ($phone !== '' && preg_match(SettingDefinitions::MOBILE_REGEX, $phone) !== 1) {
            $this->command?->warn('SEED_ORDERS_WHATSAPP_PHONE is not a valid Egyptian mobile number; skipping it.');
            $phone = '';
        }

        $values = [
            'identity' => [
                'brand_name' => ['ar' => 'صيدلية يحيى', 'en' => 'Yahia Pharmacy'],
                'short_description' => ['ar' => 'صيدلية متكاملة في خدمتكم', 'en' => 'Your complete neighbourhood pharmacy'],
                'colors' => SettingDefinitions::defaultColors(),
                'font' => 'cairo',
                'roundness' => '0.75rem',
            ],
            'contact' => [
                'email' => 'dr.youssif.yahia@gmail.com',
                'phones' => [],
                'social' => [],
            ],
            'platform' => [
                'orders_whatsapp_phone' => $phone !== '' ? $phone : null,
                'default_delivery_fee' => '0.00',
                'min_order_amount' => '0.00',
                'currency_label' => ['ar' => 'ج.م', 'en' => 'EGP'],
                'orders_enabled' => true,
            ],
            'announcement' => [
                'enabled' => true,
                'items' => [
                    ['ar' => '💊 صيدلية يحيى .. في خدمتكم 24 ساعة يومياً على مدار الأسبوع', 'en' => '💊 Yahia Pharmacy .. At your service 24/7 all week long'],
                    ['ar' => '🚚 توصيل سريع وآمن لكافة الأدوية والمستلزمات حتى باب المنزل', 'en' => '🚚 Fast and safe delivery for all medicines to your doorstep'],
                    ['ar' => '📋 أرسل صورة الروشتة عبر الواتساب لتحضيرها وتوصيلها فوراً', 'en' => '📋 Send your prescription photo via WhatsApp for instant preparation'],
                    ['ar' => '✨ أدوية ومستحضرات تجميل أصلية 100% ومضمونة ومصرحة', 'en' => '✨ 100% Guaranteed Authentic Medicines & Cosmetics'],
                ],
            ],
        ];

        foreach ($values as $group => $keys) {
            foreach ($keys as $key => $value) {
                Setting::query()->firstOrCreate(['group' => $group, 'key' => $key], ['value' => $value]);
            }
        }

        app(SettingService::class)->clearCache();
    }
}
