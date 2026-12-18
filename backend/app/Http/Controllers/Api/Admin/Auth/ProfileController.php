<?php

namespace App\Http\Controllers\Api\Admin\Auth;

use App\Helpers\ApiResponse;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\Auth\ChangePasswordRequest;
use App\Http\Requests\Admin\Auth\UpdateAvatarRequest;
use App\Http\Requests\Admin\Auth\UpdateProfileRequest;
use App\Http\Resources\Admin\AdminProfileResource;
use App\Http\Responses\AdminSessionResponse;
use App\Models\Admin;
use App\Services\Auth\ProfileService;
use Illuminate\Http\JsonResponse;

class ProfileController extends Controller
{
    public function __construct(private readonly ProfileService $profile) {}

    public function update(UpdateProfileRequest $request): JsonResponse
    {
        /** @var Admin $admin */
        $admin = $request->user('admin');

        return ApiResponse::sendResponse(200, __('auth.profile_updated'), (new AdminProfileResource($this->profile->update($admin, $request->validated())))->resolve());
    }

    public function avatar(UpdateAvatarRequest $request): JsonResponse
    {
        /** @var Admin $admin */
        $admin = $request->user('admin');

        return ApiResponse::sendResponse(200, __('auth.avatar_updated'), (new AdminProfileResource($this->profile->updateAvatar($admin, $request->file('avatar'))))->resolve());
    }

    public function changePassword(ChangePasswordRequest $request): JsonResponse
    {
        /** @var Admin $admin */
        $admin = $request->user('admin');

        $session = $this->profile->changePassword($admin, $request->string('current_password')->toString(), $request->string('password')->toString(), $request);

        return AdminSessionResponse::make($session, __('auth.password_changed'));
    }
}
