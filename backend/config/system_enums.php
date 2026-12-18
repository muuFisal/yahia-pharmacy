<?php

use App\Enums\OtpPurpose;
use App\Enums\SettingGroup;
use App\Enums\StaffStatus;

/*
 | Enums exposed through GET /api/v1/system/enums/{name}.
 | Each entry: 'snake_name' => EnumClass::class (string-backed, uses HasLocalizedEnum).
 */
return [
    'enums' => [
        'otp_purpose' => OtpPurpose::class,
        'setting_group' => SettingGroup::class,
        'staff_status' => StaffStatus::class,
    ],
];
