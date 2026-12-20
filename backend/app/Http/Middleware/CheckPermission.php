<?php

namespace App\Http\Middleware;

use App\Helpers\ApiResponse;
use App\Models\Admin;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class CheckPermission
{
    /** Multiple arguments and `a|b` are OR'd; a super admin bypasses. */
    public function handle(Request $request, Closure $next, string ...$permissions): Response
    {
        $admin = $request->user('admin');

        if (! $admin instanceof Admin) {
            return ApiResponse::sendResponse(401, __('api.unauthenticated'), [], null, 'UNAUTHENTICATED');
        }

        $required = collect($permissions)
            ->flatMap(fn (string $p) => explode('|', $p))
            ->map(fn (string $p) => trim($p))
            ->filter()
            ->values()
            ->all();

        if ($admin->hasAnyPermission($required)) {
            return $next($request);
        }

        return ApiResponse::sendResponse(
            403,
            __('auth.forbidden'),
            // No list of the missing permissions (S-10): the SPA never reads it, and it maps endpoints to permissions.
            [],
            null,
            'FORBIDDEN',
        );
    }
}
