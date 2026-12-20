<?php

namespace App\Enums;

use App\Enums\Concerns\HasLocalizedEnum;

enum SettingGroup: string
{
    use HasLocalizedEnum;

    case Identity = 'identity';
    case Contact = 'contact';
    case Seo = 'seo';
    case Platform = 'platform';
    case Announcement = 'announcement';
    case Home = 'home';
    case Navigation = 'navigation';
    case Messaging = 'messaging';
    case Privacy = 'privacy';
}
