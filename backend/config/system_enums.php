<?php

use App\Enums\DosageForm;
use App\Enums\OtpPurpose;
use App\Enums\ProductSort;
use App\Enums\SettingGroup;
use App\Enums\StaffStatus;
use App\Enums\TargetGroup;

/*
 | Enums exposed through GET /api/v1/system/enums/{name}.
 | Each entry: 'snake_name' => EnumClass::class (string-backed, uses HasLocalizedEnum).
 */
return [
    'enums' => [
        'dosage_forms' => DosageForm::class,
        'target_groups' => TargetGroup::class,
        'product_sorts' => ProductSort::class,
        'otp_purpose' => OtpPurpose::class,
        'setting_group' => SettingGroup::class,
        'staff_status' => StaffStatus::class,
    ],
];
