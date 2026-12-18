<?php

/** Seeder credentials come from the environment only (see .env.example). */
return [
    'admin' => [
        'name' => env('SEED_ADMIN_NAME', 'Super Admin'),
        'email' => env('SEED_ADMIN_EMAIL'),
        'password' => env('SEED_ADMIN_PASSWORD'),
    ],
    'orders_whatsapp_phone' => env('SEED_ORDERS_WHATSAPP_PHONE'),
];
