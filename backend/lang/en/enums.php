<?php

/*
 | Enum labels: 'snake_enum_class' => ['case_value' => 'Label'].
 | Populated as enums are added in later tasks.
 */
return [
    'otp_purpose' => [
        'password_reset' => 'Password reset',
        'staff_invitation' => 'Staff invitation',
    ],
    'setting_group' => [
        'identity' => 'Identity',
        'contact' => 'Contact',
        'seo' => 'SEO',
        'platform' => 'Platform',
        'announcement' => 'Announcement bar',
        'home' => 'Home page',
        'navigation' => 'Menus',
        'messaging' => 'WhatsApp messages',
        'privacy' => 'Privacy',
    ],
    'staff_status' => [
        'active' => 'Active',
        'invited' => 'Invited',
        'inactive' => 'Inactive',
    ],
    'dosage_form' => [
        'tablets_capsules' => 'Tablets & capsules',
        'syrup_liquid' => 'Syrups & liquids',
        'cream_ointment' => 'Creams & ointments',
        'drops_spray' => 'Drops & sprays',
        'devices_supplies' => 'Devices & supplies',
        'supplements' => 'Supplements',
    ],
    'target_group' => [
        'everyone' => 'Everyone',
        'adults' => 'Adults',
        'children' => 'Children',
        'infants' => 'Infants',
        'women' => 'Women',
    ],
    'product_sort' => [
        'best_sellers' => 'Best sellers',
        'newest' => 'Newest',
        'price_asc' => 'Price: low to high',
        'price_desc' => 'Price: high to low',
        'discount' => 'Biggest discount',
    ],
    'order_status' => [
        'new' => 'New',
        'confirmed' => 'Confirmed',
        'delivered' => 'Delivered',
        'cancelled' => 'Cancelled',
    ],
    'order_source' => [
        'website' => 'Website',
        'manual' => 'Manual',
    ],
    'discount_type' => [
        'fixed' => 'Fixed amount',
        'percent' => 'Percentage',
    ],
];
