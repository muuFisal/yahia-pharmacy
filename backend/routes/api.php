<?php

use App\Enums\SettingGroup;
use App\Http\Controllers\Api\Admin\Auth\AuthController;
use App\Http\Controllers\Api\Admin\Auth\InvitationController;
use App\Http\Controllers\Api\Admin\Auth\PasswordResetController;
use App\Http\Controllers\Api\Admin\Auth\ProfileController;
use App\Http\Controllers\Api\Admin\Settings\SettingController;
use App\Http\Controllers\Api\Admin\Staff\PermissionController;
use App\Http\Controllers\Api\Admin\Staff\RoleController;
use App\Http\Controllers\Api\Admin\Staff\StaffController;
use App\Http\Controllers\Api\Storefront\StorefrontSettingsController;
use App\Http\Controllers\Api\System\EnumController;
use App\Http\Controllers\Api\System\HealthController;
use App\Http\Controllers\Api\System\LanguageController;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function (): void {
    Route::get('health', HealthController::class);

    Route::prefix('system')->group(function (): void {
        Route::get('languages', [LanguageController::class, 'index']);
        Route::get('enums/{name}', [EnumController::class, 'show']);
    });

    Route::get('storefront/settings', StorefrontSettingsController::class);

    // Public admin auth endpoints. Anything else under admin/ MUST live in the group below
    // (enforced by tests/Feature/Admin/RouteSecurityTest).
    Route::prefix('admin/auth')->group(function (): void {
        Route::post('login', [AuthController::class, 'login'])->middleware('throttle:admin-login');
        Route::post('refresh', [AuthController::class, 'refresh'])->middleware('throttle:admin-refresh');
        Route::post('logout', [AuthController::class, 'logout'])->middleware('throttle:admin-refresh');

        Route::middleware('throttle:admin-password')->group(function (): void {
            Route::post('forgot-password', [PasswordResetController::class, 'request']);
            Route::post('resend-otp', [PasswordResetController::class, 'request']);
            Route::post('verify-otp', [PasswordResetController::class, 'verify']);
            Route::post('reset-password', [PasswordResetController::class, 'reset']);
            Route::post('accept-invitation', [InvitationController::class, 'accept']);
        });
    });

    Route::prefix('admin')->middleware(['auth:admin', 'admin.active'])->group(function (): void {
        Route::prefix('auth')->group(function (): void {
            Route::get('me', [AuthController::class, 'me']);
            Route::put('profile', [ProfileController::class, 'update']);
            Route::post('profile/avatar', [ProfileController::class, 'avatar']);
            Route::post('change-password', [ProfileController::class, 'changePassword'])->middleware('throttle:admin-change-password');
        });

        Route::prefix('staff')->whereNumber('id')->group(function (): void {
            Route::get('/', [StaffController::class, 'index'])->middleware('permission:staff.staff.list');
            Route::post('/', [StaffController::class, 'store'])->middleware('permission:staff.staff.create');
            Route::get('{id}', [StaffController::class, 'show'])->middleware('permission:staff.staff.view');
            Route::put('{id}', [StaffController::class, 'update'])->middleware('permission:staff.staff.update');
            Route::delete('{id}', [StaffController::class, 'destroy'])->middleware('permission:staff.staff.delete');
            Route::post('{id}/restore', [StaffController::class, 'restore'])->middleware('permission:staff.staff.restore');
            Route::delete('{id}/force', [StaffController::class, 'forceDestroy'])->middleware('permission:staff.staff.force_delete');
            Route::post('{id}/resend-invitation', [StaffController::class, 'resendInvitation'])->middleware('permission:staff.staff.update');
        });

        Route::prefix('roles')->whereNumber('id')->group(function (): void {
            Route::get('/', [RoleController::class, 'index'])->middleware('permission:staff.roles.list');
            Route::post('/', [RoleController::class, 'store'])->middleware('permission:staff.roles.create');
            Route::get('{id}', [RoleController::class, 'show'])->middleware('permission:staff.roles.view');
            Route::put('{id}', [RoleController::class, 'update'])->middleware('permission:staff.roles.update');
            Route::delete('{id}', [RoleController::class, 'destroy'])->middleware('permission:staff.roles.delete');
            Route::post('{id}/restore', [RoleController::class, 'restore'])->middleware('permission:staff.roles.restore');
            Route::delete('{id}/force', [RoleController::class, 'forceDestroy'])->middleware('permission:staff.roles.force_delete');
        });

        // One literal route per group (an unknown group is a plain 404) so each carries its own permission.
        foreach (SettingGroup::cases() as $group) {
            Route::get("settings/{$group->value}", [SettingController::class, 'show'])
                ->defaults('group', $group->value)
                ->middleware("permission:settings.{$group->value}.view");
            Route::post("settings/{$group->value}", [SettingController::class, 'update'])
                ->defaults('group', $group->value)
                ->middleware("permission:settings.{$group->value}.update");
        }

        Route::get('permissions', [PermissionController::class, 'index'])
            ->middleware('permission:staff.roles.view|staff.roles.create|staff.roles.update');
    });
});
