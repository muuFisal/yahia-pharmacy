<?php

namespace App\Http\Responses;

use App\Helpers\ApiResponse;
use App\Http\Resources\Admin\AdminProfileResource;
use App\Models\Admin;
use Illuminate\Http\JsonResponse;
use Symfony\Component\HttpFoundation\Cookie;

/**
 * Builds the session response of every endpoint that signs an admin in (login, refresh, change-password, accept-invitation).
 * The refresh token only ever travels in the HttpOnly cookie, never in the JSON body.
 *
 * Cookie encryption: API routes do not run EncryptCookies, so the cookie is plain on write and read.
 * The value is a random 64-char secret stored only as a SHA-256 hash, so encryption adds nothing.
 * Do NOT add EncryptCookies to the api group without also changing the write and read sides.
 */
class AdminSessionResponse
{
    /** @param  array{admin: Admin, access_token: string, expires_in: int, refresh: string}  $session */
    public static function make(array $session, string $message, int $status = 200): JsonResponse
    {
        return ApiResponse::sendResponse($status, $message, [
            'access_token' => $session['access_token'],
            'token_type' => 'Bearer',
            'expires_in' => $session['expires_in'],
            'admin' => (new AdminProfileResource($session['admin']))->resolve(),
        ])->withCookie(self::refreshCookie($session['refresh']));
    }

    public static function refreshCookie(string $value): Cookie
    {
        return new Cookie(
            (string) config('admin_auth.refresh_cookie'),
            $value,
            now()->addDays((int) config('admin_auth.refresh_ttl_days')),
            (string) config('admin_auth.cookie_path'),
            null,
            (bool) config('admin_auth.secure'),
            true,
            false,
            (string) config('admin_auth.same_site'),
        );
    }

    public static function forgetCookie(JsonResponse $response): JsonResponse
    {
        return $response->withCookie(new Cookie(
            (string) config('admin_auth.refresh_cookie'),
            '',
            1,
            (string) config('admin_auth.cookie_path'),
            null,
            (bool) config('admin_auth.secure'),
            true,
            false,
            (string) config('admin_auth.same_site'),
        ));
    }
}
