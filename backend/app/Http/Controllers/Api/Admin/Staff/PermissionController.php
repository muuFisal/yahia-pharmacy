<?php

namespace App\Http\Controllers\Api\Admin\Staff;

use App\Helpers\ApiResponse;
use App\Http\Controllers\Controller;
use App\Http\Resources\Admin\PermissionGroupResource;
use App\Services\Staff\RoleService;
use Illuminate\Http\JsonResponse;

class PermissionController extends Controller
{
    public function __construct(private readonly RoleService $roles) {}

    public function index(): JsonResponse
    {
        return ApiResponse::sendResponse(200, null, PermissionGroupResource::collection($this->roles->permissionGroups())->resolve());
    }
}
