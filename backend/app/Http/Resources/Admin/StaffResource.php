<?php

namespace App\Http\Resources\Admin;

use App\Models\Admin;
use App\Models\Role;
use App\Utils\ImageManager;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Admin */
class StaffResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        $status = $this->status();

        return [
            'id' => $this->id,
            'name' => $this->name,
            'email' => $this->email,
            'phone' => $this->phone,
            'avatar_url' => ImageManager::url($this->avatar),
            'locale' => $this->locale,
            'is_active' => $this->is_active,
            'is_super_admin' => $this->isSuperAdmin(),
            // The e-mail is frozen once the invitation was accepted (StaffService::update); independent of `status`.
            'email_locked' => $this->password_set_at !== null,
            'status' => $status->value,
            'status_label' => $status->label(),
            'roles' => $this->roles->map(fn (Role $role) => [
                'id' => $role->id,
                'display_name' => $role->display_name,
            ])->values()->all(),
            'last_login_at' => $this->last_login_at?->toIso8601String(),
            'created_at' => $this->created_at?->toIso8601String(),
            'deleted_at' => $this->deleted_at?->toIso8601String(),
        ];
    }
}
