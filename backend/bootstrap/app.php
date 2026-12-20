<?php

use App\Exceptions\ApiExceptionHandler;
use App\Http\Middleware\CheckPermission;
use App\Http\Middleware\EnsureAdminIsActive;
use App\Http\Middleware\SecurityHeaders;
use App\Http\Middleware\SetRequestLocale;
use App\Http\Middleware\StorefrontHttpCache;
use App\Support\SafeExceptionContext;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->prepend(SetRequestLocale::class);
        // Global and outermost (prepended last, so it runs first) so it wraps every response: web and api routes,
        // rendered exceptions (401/403/429), unmatched-route 404s, maintenance 503s and the CORS preflight 204 that
        // HandleCors answers without calling the rest of the stack.
        $middleware->prepend(SecurityHeaders::class);

        // API guests get the 401 envelope, never a redirect: without this, a request without `Accept: application/json`
        // made Authenticate resolve route('login') (undefined) and turned every guest call into a logged 500.
        $middleware->redirectGuestsTo(fn (Request $request): ?string => $request->is('api', 'api/*') ? null : '/admin/login');

        $middleware->alias([
            'permission' => CheckPermission::class,
            'admin.active' => EnsureAdminIsActive::class,
            'storefront.cache' => StorefrontHttpCache::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        // A query failure is reported without its message: the message interpolates the bound values (customer PII).
        // SQL with placeholders + SQLSTATE stay in the log; the default reporter is skipped for it.
        $exceptions->report(function (QueryException $e): false {
            Log::error('Database query failed', SafeExceptionContext::from($e));

            return false;
        });

        $exceptions->render(fn (Throwable $e, Request $request) => (new ApiExceptionHandler)->handle($e, $request));

        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api', 'api/*') || $request->expectsJson(),
        );
    })->create();
