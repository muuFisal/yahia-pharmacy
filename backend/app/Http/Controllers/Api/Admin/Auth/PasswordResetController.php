<?php

namespace App\Http\Controllers\Api\Admin\Auth;

use App\Helpers\ApiResponse;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\Auth\ForgotPasswordRequest;
use App\Http\Requests\Admin\Auth\ResetPasswordRequest;
use App\Http\Requests\Admin\Auth\VerifyOtpRequest;
use App\Services\Auth\PasswordResetService;
use Illuminate\Http\JsonResponse;

class PasswordResetController extends Controller
{
    public function __construct(private readonly PasswordResetService $reset) {}

    /** forgot-password and resend-otp share this: identical response whether or not the e-mail belongs to an admin. */
    public function request(ForgotPasswordRequest $request): JsonResponse
    {
        $this->reset->request($request->string('email')->toString());

        return ApiResponse::sendResponse(200, __('auth.password_reset_requested'), []);
    }

    public function verify(VerifyOtpRequest $request): JsonResponse
    {
        $token = $this->reset->verify($request->string('email')->toString(), $request->string('code')->toString());

        return ApiResponse::sendResponse(200, __('auth.otp_verified'), ['reset_token' => $token]);
    }

    public function reset(ResetPasswordRequest $request): JsonResponse
    {
        $this->reset->reset(
            $request->string('email')->toString(),
            $request->string('reset_token')->toString(),
            $request->string('password')->toString(),
        );

        return ApiResponse::sendResponse(200, __('auth.password_reset_done'), []);
    }
}
