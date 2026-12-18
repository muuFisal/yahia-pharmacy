<?php

namespace App\Http\Resources\Admin;

use App\Models\Admin;
use App\Utils\ImageManager;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Admin */
class AdminProfileResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        $permissions = $this->permissionNames(); // loads roles (+ permissions) once

        return [
            'id' => $this->id,
            'name' => $this->name,
            'email' => $this->email,
            'phone' => $this->phone,
            'avatar_url' => ImageManager::url($this->avatar),
            'locale' => $this->locale,
            'is_super_admin' => $this->isSuperAdmin(),
            'roles' => $this->roles->map(fn ($role) => [
                'id' => $role->id,
                'name' => $role->name,
                'display_name' => $role->display_name,
            ])->values()->all(),
            'permissions' => $permissions,
            'last_login_at' => $this->last_login_at?->toIso8601String(),
        ];
    }
}
