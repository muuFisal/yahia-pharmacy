<?php

namespace App\Http\Resources\Storefront;

use App\Enums\SettingGroup;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** The locale-resolved public payload (SettingService::publicPayload), restricted to the known groups. */
class StorefrontSettingsResource extends JsonResource
{
    public static $wrap = null;

    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        $out = [];
        foreach (SettingGroup::cases() as $group) {
            $out[$group->value] = $this->resource[$group->value] ?? [];
        }

        return $out;
    }
}
