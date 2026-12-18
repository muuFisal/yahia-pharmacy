<?php

namespace App\Http\Middleware;

use App\Helpers\ApiResponse;
use App\Models\Admin;
use App\Services\Auth\SessionRevoker;
use Closure;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureAdminIsActive
{
    public function __construct(private readonly SessionRevoker $revoker) {}

    public function handle(Request $request, Closure $next): Response
    {
        $admin = $request->user('admin');

        // Only access tokens minted by the admin login flow (ability `admin`) may call admin routes.
        if ($admin instanceof Admin && ! $admin->currentAccessToken()?->can('admin')) {
            throw new AuthenticationException;
        }

        if ($admin instanceof Admin && (! $admin->is_active || $admin->trashed())) {
            $this->revoker->revokeAll($admin);

            return ApiResponse::sendResponse(403, __('auth.account_disabled'), [], null, 'ACCOUNT_DISABLED');
        }

        return $next($request);
    }
}
