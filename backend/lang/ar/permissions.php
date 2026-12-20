<?php

return [
    'groups' => [
        'dashboard' => ['overview' => 'لوحة التحكم'],
        'staff' => ['staff' => 'الموظفون', 'roles' => 'الأدوار'],
        'catalog' => ['categories' => 'التصنيفات', 'products' => 'المنتجات'],
        'orders' => ['orders' => 'الأوردرات'],
        'customers' => ['customers' => 'العملاء'],
        'content' => ['pages' => 'الصفحات', 'faq_categories' => 'تصنيفات الأسئلة الشائعة', 'faqs' => 'الأسئلة الشائعة'],
        'settings' => [
            'identity' => 'هوية المتجر',
            'contact' => 'بيانات التواصل',
            'seo' => 'تحسين محركات البحث',
            'platform' => 'إعدادات المنصة',
            'announcement' => 'شريط الإعلان',
            'home' => 'أقسام الصفحة الرئيسية',
            'navigation' => 'قوائم الموقع',
            'messaging' => 'قوالب رسائل واتساب',
            'privacy' => 'الخصوصية وملفات تعريف الارتباط',
        ],
        'system' => ['audit_logs' => 'سجل العمليات'],
    ],
    'actions' => [
        'list' => 'عرض القائمة',
        'view' => 'عرض',
        'create' => 'إضافة',
        'update' => 'تعديل',
        'delete' => 'حذف',
        'restore' => 'استعادة',
        'force_delete' => 'حذف نهائي',
        'view_stats' => 'عرض الإحصائيات',
        'confirm' => 'تأكيد',
        'deliver' => 'تسليم',
        'cancel' => 'إلغاء',
    ],
    'roles' => [
        'super-admin' => [
            'name' => 'مدير النظام',
            'description' => 'صلاحية كاملة على كل شيء بما في ذلك الموظفون والأدوار.',
        ],
        'pharmacy-manager' => [
            'name' => 'مدير الصيدلية',
            'description' => 'يدير المتجر يوميًا. لا يدير الأدوار ولا يحذف نهائيًا.',
        ],
        'pharmacist' => [
            'name' => 'صيدلي',
            'description' => 'يستطيع عرض نظرة عامة على لوحة التحكم فقط.',
        ],
        'archived-role' => [
            'name' => 'دور مؤرشف',
            'description' => 'دور متقاعد محفوظ للتاريخ.',
        ],
    ],
];
