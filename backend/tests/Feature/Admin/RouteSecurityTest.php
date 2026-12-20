<?php

namespace Tests\Feature\Admin;

use Illuminate\Http\Request;
use Illuminate\Routing\Route as LaravelRoute;
use Illuminate\Support\Facades\Route;
use Tests\TestCase;

class RouteSecurityTest extends TestCase
{
    /** Public admin endpoints. Extend deliberately (later tasks: forgot/verify/reset/resend/accept-invitation). */
    private const PUBLIC = [
        'api/v1/admin/auth/login',
        'api/v1/admin/auth/refresh',
        'api/v1/admin/auth/forgot-password',
        'api/v1/admin/auth/resend-otp',
        'api/v1/admin/auth/verify-otp',
        'api/v1/admin/auth/reset-password',
        'api/v1/admin/auth/accept-invitation',
        'api/v1/admin/auth/logout', // authenticates by bearer and/or refresh cookie itself; 401 when neither is valid
    ];

    public function test_every_admin_route_has_auth_and_active_middleware(): void
    {
        $checked = 0;

        collect(Route::getRoutes()->getRoutes())
            ->filter(fn (LaravelRoute $r) => str_starts_with($r->uri(), 'api/v1/admin/') && ! in_array($r->uri(), self::PUBLIC, true))
            ->each(function (LaravelRoute $route) use (&$checked): void {
                $middleware = $route->gatherMiddleware();
                $this->assertContains('auth:admin', $middleware, $route->uri().' lacks auth:admin');
                $this->assertContains('admin.active', $middleware, $route->uri().' lacks admin.active');
                $checked++;
            });

        $this->assertGreaterThan(0, $checked);
    }

    public function test_every_api_route_is_rate_limited(): void
    {
        $routes = collect(Route::getRoutes()->getRoutes())->filter(fn (LaravelRoute $r) => str_starts_with($r->uri(), 'api/v1/'));

        $this->assertGreaterThan(0, $routes->count());
        $routes->each(function (LaravelRoute $route): void {
            $throttles = array_filter($route->gatherMiddleware(), fn (mixed $m): bool => is_string($m) && str_starts_with($m, 'throttle:'));
            $this->assertNotEmpty($throttles, $route->uri().' has no throttle');
        });
    }

    public function test_every_admin_route_has_auth_and_permission_middleware(): void
    {
        // Self-service endpoints of the signed-in admin only need authentication.
        $selfService = ['api/v1/admin/auth/me', 'api/v1/admin/auth/profile', 'api/v1/admin/auth/profile/avatar', 'api/v1/admin/auth/change-password'];

        $checked = 0;
        collect(Route::getRoutes()->getRoutes())
            ->filter(fn (LaravelRoute $r) => str_starts_with($r->uri(), 'api/v1/admin/') && ! in_array($r->uri(), self::PUBLIC, true) && ! in_array($r->uri(), $selfService, true))
            ->each(function (LaravelRoute $route) use (&$checked): void {
                $permission = collect($route->gatherMiddleware())->first(fn ($m) => is_string($m) && str_starts_with($m, 'permission:'));
                $this->assertNotNull($permission, $route->uri().' ('.implode('|', $route->methods()).') lacks permission middleware');
                $checked++;
            });

        $this->assertGreaterThan(0, $checked);
    }

    public function test_every_api_route_outside_admin_is_a_known_public_endpoint_or_authenticated(): void
    {
        // Public API surface, deliberately enumerated: a new unauthenticated route anywhere under api/ must be added here.
        $public = [
            'api/v1/health',
            'api/v1/system/languages',
            'api/v1/system/enums/{name}',
            'api/v1/storefront/settings',
            'api/v1/storefront/faqs',
            'api/v1/storefront/categories',
            'api/v1/storefront/categories/{slug}',
            'api/v1/storefront/products',
            'api/v1/storefront/products/{slug}',
            'api/v1/storefront/catalog/facets',
            'api/v1/storefront/orders',
            'api/v1/storefront/pages',
            'api/v1/storefront/pages/{slug}',
        ];

        $checked = 0;
        collect(Route::getRoutes()->getRoutes())
            ->filter(fn (LaravelRoute $r) => str_starts_with($r->uri(), 'api/') && ! str_starts_with($r->uri(), 'api/v1/admin/'))
            ->each(function (LaravelRoute $route) use ($public, &$checked): void {
                if (! in_array($route->uri(), $public, true)) {
                    $this->assertContains('auth:admin', $route->gatherMiddleware(), $route->uri().' is public but not in the allowlist');
                }
                $checked++;
            });

        $this->assertGreaterThanOrEqual(count($public), $checked);
    }

    public function test_storefront_settings_route_is_public_and_outside_admin(): void
    {
        $route = Route::getRoutes()->match(Request::create('/api/v1/storefront/settings'));

        $this->assertNotContains('auth:admin', $route->gatherMiddleware());
    }
}
