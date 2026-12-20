<?php

/*
| Single source of truth for staff permissions. `php artisan permissions:sync`
| turns every `{module}.{action}` into a row. Labels live in lang/{ar,en}/permissions.php:
|   group  => permissions.groups.{module}
|   action => permissions.actions.{action}
*/

$crud = ['list', 'view', 'create', 'update', 'delete', 'restore', 'force_delete'];

return [
    'modules' => [
        'dashboard.overview' => ['actions' => ['view']],
        'staff.staff' => ['actions' => $crud],
        'staff.roles' => ['actions' => $crud],
        'catalog.categories' => ['actions' => $crud],
        'catalog.products' => ['actions' => [...$crud, 'view_stats']],
        'orders.orders' => ['actions' => ['list', 'view', 'create', 'update', 'confirm', 'deliver', 'cancel', 'view_stats']],
        'customers.customers' => ['actions' => ['list', 'view']],
        'content.pages' => ['actions' => $crud],
        'content.faq_categories' => ['actions' => $crud],
        'content.faqs' => ['actions' => $crud],
        'settings.identity' => ['actions' => ['view', 'update']],
        'settings.contact' => ['actions' => ['view', 'update']],
        'settings.seo' => ['actions' => ['view', 'update']],
        'settings.platform' => ['actions' => ['view', 'update']],
        'settings.announcement' => ['actions' => ['view', 'update']],
        'settings.home' => ['actions' => ['view', 'update']],
        'settings.navigation' => ['actions' => ['view', 'update']],
        'settings.messaging' => ['actions' => ['view', 'update']],
        'settings.privacy' => ['actions' => ['view', 'update']],
        // Reserved: the route lands with the audit screen in a later phase.
        'system.audit_logs' => ['actions' => ['list']],
    ],
];
