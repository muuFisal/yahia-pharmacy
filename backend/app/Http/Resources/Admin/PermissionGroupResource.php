<?php

namespace App\Http\Resources\Admin;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** Wraps one entry of RoleService::permissionGroups(). */
class PermissionGroupResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'group' => $this->resource['group'],
            'group_label' => $this->resource['group_label'],
            'permissions' => $this->resource['permissions'],
        ];
    }
}
