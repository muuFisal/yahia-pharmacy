<?php

namespace App\Http\Controllers\Api\Admin\Auth;

use App\Exceptions\AccountDisabledException;
use App\Exceptions\RefreshRaceException;
use App\Helpers\ApiResponse;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\Auth\LoginRequest;
use App\Http\Resources\Admin\AdminProfileResource;
use App\Http\Responses\AdminSessionResponse;
use App\Models\Admin;
use App\Services\Auth\AdminAuthService;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AuthController extends Controller
{
    public function __construct(private readonly AdminAuthService $auth) {}

    public function login(LoginRequest $request): JsonResponse
    {
        $session = $this->auth->login($request->string('email')->toString(), $request->string('password')->toString(), $request);

        return AdminSessionResponse::make($session, __('auth.login_success'));
    }

    public function refresh(Request $request): JsonResponse
    {
        // Cookie only: never the body, query string or Authorization header.
        $plain = $request->cookies->get((string) config('admin_auth.refresh_cookie'));

        try {
            if (! is_string($plain) || $plain === '') {
                throw new AuthenticationException;
            }

            return AdminSessionResponse::make($this->auth->refresh($plain, $request), __('auth.refreshed'));
        } catch (RefreshRaceException) {
            // Concurrent refresh: do not clear the cookie, the winner's new one may already be in the browser.
            return ApiResponse::sendResponse(401, __('api.unauthenticated'), [], null, 'UNAUTHENTICATED');
        } catch (AuthenticationException) {
            return AdminSessionResponse::forgetCookie(
                ApiResponse::sendResponse(401, __('api.unauthenticated'), [], null, 'UNAUTHENTICATED'),
            );
        } catch (AccountDisabledException $e) {
            return AdminSessionResponse::forgetCookie(
                ApiResponse::sendResponse(403, $e->getMessage(), [], null, 'ACCOUNT_DISABLED'),
            );
        }
    }

    public function me(Request $request): JsonResponse
    {
        /** @var Admin $admin */
        $admin = $request->user('admin');

        return ApiResponse::sendResponse(200, null, (new AdminProfileResource($admin))->resolve());
    }

    /**
     * Public route (no auth middleware): works with a bearer, a refresh cookie, or both, so a client whose access
     * token already expired can still end its session. The guard validates the bearer; nothing is revoked on a
     * token that does not resolve.
     */
    public function logout(Request $request): JsonResponse
    {
        $admin = $request->user('admin');
        $plain = $request->cookies->get((string) config('admin_auth.refresh_cookie'));

        $ended = $this->auth->logout(
            $admin instanceof Admin ? $admin : null,
            is_string($plain) ? $plain : null,
        );

        $response = $ended
            ? ApiResponse::sendResponse(200, __('auth.logged_out'))
            : ApiResponse::sendResponse(401, __('api.unauthenticated'), [], null, 'UNAUTHENTICATED');

        return AdminSessionResponse::forgetCookie($response);
    }
}
