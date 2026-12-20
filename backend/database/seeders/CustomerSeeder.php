<?php

namespace Database\Seeders;

use App\Models\Customer;
use Illuminate\Database\Seeder;

/**
 * Demo customers (Arabic names, Egyptian mobiles in E.164). Idempotent by phone: an existing customer is never overwritten,
 * and a soft-deleted one stays deleted. Orders upsert the same rows by phone, so OrderSeeder reuses them.
 */
class CustomerSeeder extends Seeder
{
    /** Index 0 is the "busy" customer that OrderSeeder gives nine orders across every status. */
    public const CUSTOMERS = [
        ['phone' => '+201001234501', 'name' => 'منى عبد الرحمن', 'address' => '12 شارع التحرير، الدقي، الجيزة'],
        ['phone' => '+201101234502', 'name' => 'كريم سامي', 'address' => '45 شارع عباس العقاد، مدينة نصر، القاهرة'],
        ['phone' => '+201201234503', 'name' => 'هبة محمود', 'address' => '7 شارع الجمهورية، المنصورة، الدقهلية'],
        ['phone' => '+201501234504', 'name' => 'أحمد حسن', 'address' => '23 شارع فيصل، الهرم، الجيزة'],
        ['phone' => '+201001234505', 'name' => 'سارة إبراهيم', 'address' => '9 شارع سعد زغلول، الإسكندرية'],
        ['phone' => '+201101234506', 'name' => 'محمد عادل', 'address' => '31 شارع المعز، الحسين، القاهرة'],
        ['phone' => '+201201234507', 'name' => 'نورهان خالد', 'address' => '18 شارع النصر، المعادي، القاهرة'],
        ['phone' => '+201501234508', 'name' => 'يوسف مصطفى', 'address' => '5 شارع الثورة، طنطا، الغربية'],
        ['phone' => '+201001234509', 'name' => 'دينا فتحي', 'address' => '60 شارع الهرم، الجيزة'],
        ['phone' => '+201101234510', 'name' => 'عمر شريف', 'address' => '14 شارع الشهيد، الزقازيق، الشرقية'],
        ['phone' => '+201201234511', 'name' => 'رنا ياسر', 'address' => '27 شارع مكرم عبيد، مدينة نصر، القاهرة'],
        ['phone' => '+201501234512', 'name' => 'طارق منصور', 'address' => '3 شارع البحر، الإسماعيلية'],
    ];

    public function run(): void
    {
        foreach (self::CUSTOMERS as $row) {
            if (Customer::withTrashed()->where('phone', $row['phone'])->exists()) {
                continue;
            }

            Customer::query()->create(['phone' => $row['phone'], 'name' => $row['name'], 'last_address' => $row['address']]);
        }
    }
}
