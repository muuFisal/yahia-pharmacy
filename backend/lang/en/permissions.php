<?php

return [
    'groups' => [
        'dashboard' => ['overview' => 'Dashboard'],
        'staff' => ['staff' => 'Staff', 'roles' => 'Roles'],
        'catalog' => ['categories' => 'Categories', 'products' => 'Products'],
        'orders' => ['orders' => 'Orders'],
        'customers' => ['customers' => 'Customers'],
        'content' => ['pages' => 'Pages', 'faq_categories' => 'FAQ categories', 'faqs' => 'FAQs'],
        'settings' => [
            'identity' => 'Store identity',
            'contact' => 'Contact details',
            'seo' => 'SEO',
            'platform' => 'Platform settings',
            'announcement' => 'Announcement bar',
            'home' => 'Home page sections',
            'navigation' => 'Site menus',
            'messaging' => 'WhatsApp message templates',
            'privacy' => 'Privacy and cookies',
        ],
        'system' => ['audit_logs' => 'Audit log'],
    ],
    'actions' => [
        'list' => 'List',
        'view' => 'View',
        'create' => 'Create',
        'update' => 'Update',
        'delete' => 'Delete',
        'restore' => 'Restore',
        'force_delete' => 'Delete permanently',
        'view_stats' => 'View statistics',
        'confirm' => 'Confirm',
        'deliver' => 'Mark as delivered',
        'cancel' => 'Cancel',
    ],
    'roles' => [
        'super-admin' => [
            'name' => 'Super admin',
            'description' => 'Full access to everything, including staff and roles.',
        ],
        'pharmacy-manager' => [
            'name' => 'Pharmacy manager',
            'description' => 'Runs the store day to day. Cannot manage roles or delete permanently.',
        ],
        'pharmacist' => [
            'name' => 'Pharmacist',
            'description' => 'Can view the dashboard overview only.',
        ],
        'archived-role' => [
            'name' => 'Archived role',
            'description' => 'A retired role kept for history.',
        ],
    ],
];
