<?php

namespace App\Http\Controllers\Api\Admin\Staff;

use App\Helpers\ApiResponse;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\Staff\IndexRoleRequest;
use App\Http\Requests\Admin\Staff\StoreRoleRequest;
use App\Http\Requests\Admin\Staff\UpdateRoleRequest;
use App\Http\Resources\Admin\RoleResource;
use App\Models\Admin;
use App\Services\Staff\RoleService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class RoleController extends Controller
{
    public function __construct(private readonly RoleService $roles) {}

    public function index(IndexRoleRequest $request): JsonResponse
    {
        $page = $this->roles->paginate($request->safe()->except('per_page'), (int) $request->input('per_page', 15));

        return ApiResponse::paginated($page, RoleResource::class);
    }

    public function show(int $id): JsonResponse
    {
        return ApiResponse::sendResponse(200, null, (new RoleResource($this->roles->find($id)))->resolve());
    }

    public function store(StoreRoleRequest $request): JsonResponse
    {
        $role = $this->roles->create($request->validated(), $this->actor($request));

        return ApiResponse::sendResponse(201, __('staff.role_created'), (new RoleResource($role))->resolve());
    }

    public function update(UpdateRoleRequest $request, int $id): JsonResponse
    {
        $role = $this->roles->update($id, $request->validated(), $this->actor($request));

        return ApiResponse::sendResponse(200, __('staff.role_updated'), (new RoleResource($role))->resolve());
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $this->roles->delete($id, $this->actor($request));

        return ApiResponse::sendResponse(200, __('staff.role_deleted'), []);
    }

    public function restore(Request $request, int $id): JsonResponse
    {
        return ApiResponse::sendResponse(200, __('staff.role_restored'), (new RoleResource($this->roles->restore($id, $this->actor($request))))->resolve());
    }

    public function forceDestroy(Request $request, int $id): JsonResponse
    {
        $this->roles->forceDelete($id, $this->actor($request));

        return ApiResponse::sendResponse(200, __('staff.role_force_deleted'), []);
    }

    private function actor(Request $request): Admin
    {
        /** @var Admin $admin */
        $admin = $request->user('admin');

        return $admin;
    }
}
