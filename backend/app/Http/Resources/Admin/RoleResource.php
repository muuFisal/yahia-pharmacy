<?php

namespace App\Http\Resources\Admin;

use App\Models\Permission;
use App\Models\Role;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Role */
class RoleResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'display_name' => $this->display_name,
            'description' => $this->description,
            'translations' => [
                'display_name' => $this->getTranslations('display_name'),
                'description' => $this->getTranslations('description'),
            ],
            'is_system' => $this->is_system,
            'is_super_admin' => $this->is_super_admin,
            'admins_count' => (int) ($this->admins_count ?? 0),
            'permission_names' => $this->permissions->map(fn (Permission $p) => $p->name)->sort()->values()->all(),
            'created_at' => $this->created_at?->toIso8601String(),
            'deleted_at' => $this->deleted_at?->toIso8601String(),
        ];
    }
}
