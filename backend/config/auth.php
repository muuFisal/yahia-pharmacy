<?php

use App\Models\Admin;

return [

    /*
    |--------------------------------------------------------------------------
    | Authentication Defaults
    |--------------------------------------------------------------------------
    | The API has a single staff audience: the `admin` Sanctum guard. Sanctum
    | rejects any token whose tokenable is not an Admin (provider model check).
    */

    'defaults' => [
        'guard' => 'admin',
    ],

    'guards' => [
        'admin' => [
            'driver' => 'sanctum',
            'provider' => 'admins',
        ],
    ],

    'providers' => [
        'admins' => [
            'driver' => 'eloquent',
            'model' => Admin::class,
        ],
    ],

    /*
    | Password reset runs through the OTP flow (Phase 2, Task 6), not the
    | framework broker, so no `passwords` brokers are defined.
    */

    'password_timeout' => env('AUTH_PASSWORD_TIMEOUT', 10800),

];
