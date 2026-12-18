<?php

namespace App\Http\Controllers\Api\Admin\Settings;

use App\Enums\SettingGroup;
use App\Helpers\ApiResponse;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\Settings\UpdateSettingGroupRequest;
use App\Models\Admin;
use App\Services\Settings\SettingService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class SettingController extends Controller
{
    public function __construct(private readonly SettingService $settings) {}

    public function show(Request $request): JsonResponse
    {
        return ApiResponse::sendResponse(200, __('settings.retrieved'), $this->settings->group($this->group($request)));
    }

    public function update(UpdateSettingGroupRequest $request): JsonResponse
    {
        /** @var Admin $admin */
        $admin = $request->user('admin');

        return ApiResponse::sendResponse(200, __('settings.updated'), $this->settings->update($this->group($request), $request->validated(), $admin));
    }

    /** The group is pinned by the route definition, so an unknown value never reaches here. */
    private function group(Request $request): SettingGroup
    {
        return SettingGroup::from((string) $request->route('group'));
    }
}
