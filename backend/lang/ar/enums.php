<?php

/*
 | Enum labels: 'snake_enum_class' => ['case_value' => 'Label'].
 | Populated as enums are added in later tasks.
 */
return [
    'otp_purpose' => [
        'password_reset' => 'استعادة كلمة المرور',
        'staff_invitation' => 'دعوة موظف',
    ],
    'setting_group' => [
        'identity' => 'الهوية',
        'contact' => 'التواصل',
        'seo' => 'محركات البحث',
        'platform' => 'المنصة',
        'announcement' => 'شريط الإعلانات',
        'home' => 'الصفحة الرئيسية',
        'navigation' => 'القوائم',
        'messaging' => 'رسائل واتساب',
        'privacy' => 'الخصوصية',
    ],
    'staff_status' => [
        'active' => 'نشط',
        'invited' => 'مدعو',
        'inactive' => 'غير نشط',
    ],
    'dosage_form' => [
        'tablets_capsules' => 'أقراص وكبسولات',
        'syrup_liquid' => 'شراب وسوائل',
        'cream_ointment' => 'كريم ومرهم',
        'drops_spray' => 'قطرات وبخاخ',
        'devices_supplies' => 'أجهزة ومستلزمات',
        'supplements' => 'مكملات غذائية',
    ],
    'target_group' => [
        'everyone' => 'الجميع',
        'adults' => 'الكبار',
        'children' => 'الأطفال',
        'infants' => 'الرضّع',
        'women' => 'النساء',
    ],
    'product_sort' => [
        'best_sellers' => 'الأكثر مبيعاً',
        'newest' => 'الأحدث',
        'price_asc' => 'السعر: من الأقل للأعلى',
        'price_desc' => 'السعر: من الأعلى للأقل',
        'discount' => 'أعلى خصم',
    ],
    'order_status' => [
        'new' => 'جديد',
        'confirmed' => 'مؤكَّد',
        'delivered' => 'تم التسليم',
        'cancelled' => 'ملغي',
    ],
    'order_source' => [
        'website' => 'الموقع',
        'manual' => 'يدوي',
    ],
    'discount_type' => [
        'fixed' => 'مبلغ ثابت',
        'percent' => 'نسبة مئوية',
    ],
];
