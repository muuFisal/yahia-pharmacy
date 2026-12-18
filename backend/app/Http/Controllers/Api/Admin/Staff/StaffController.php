<?php

namespace App\Http\Controllers\Api\Admin\Staff;

use App\Helpers\ApiResponse;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\Staff\IndexStaffRequest;
use App\Http\Requests\Admin\Staff\StoreStaffRequest;
use App\Http\Requests\Admin\Staff\UpdateStaffRequest;
use App\Http\Resources\Admin\StaffResource;
use App\Models\Admin;
use App\Services\Staff\StaffService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class StaffController extends Controller
{
    public function __construct(private readonly StaffService $staff) {}

    public function index(IndexStaffRequest $request): JsonResponse
    {
        $page = $this->staff->paginate($request->safe()->except('per_page'), (int) $request->input('per_page', 15));

        return ApiResponse::paginated($page, StaffResource::class);
    }

    public function show(int $id): JsonResponse
    {
        return ApiResponse::sendResponse(200, null, (new StaffResource($this->staff->find($id)))->resolve());
    }

    public function store(StoreStaffRequest $request): JsonResponse
    {
        $admin = $this->staff->create($request->validated(), $this->actor($request));

        return ApiResponse::sendResponse(201, __('staff.created'), (new StaffResource($admin))->resolve());
    }

    public function update(UpdateStaffRequest $request, int $id): JsonResponse
    {
        $admin = $this->staff->update($id, $request->validated(), $this->actor($request));

        return ApiResponse::sendResponse(200, __('staff.updated'), (new StaffResource($admin))->resolve());
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $this->staff->delete($id, $this->actor($request));

        return ApiResponse::sendResponse(200, __('staff.deleted'), []);
    }

    public function restore(Request $request, int $id): JsonResponse
    {
        return ApiResponse::sendResponse(200, __('staff.restored'), (new StaffResource($this->staff->restore($id, $this->actor($request))))->resolve());
    }

    public function forceDestroy(Request $request, int $id): JsonResponse
    {
        $this->staff->forceDelete($id, $this->actor($request));

        return ApiResponse::sendResponse(200, __('staff.force_deleted'), []);
    }

    public function resendInvitation(Request $request, int $id): JsonResponse
    {
        $this->staff->resendInvitation($id, $this->actor($request));

        return ApiResponse::sendResponse(200, __('staff.invitation_sent'), []);
    }

    private function actor(Request $request): Admin
    {
        /** @var Admin $admin */
        $admin = $request->user('admin');

        return $admin;
    }
}
