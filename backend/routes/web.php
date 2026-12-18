<?php

use App\Http\Controllers\Web\RobotsController;
use App\Http\Controllers\Web\SitemapController;
use App\Http\Controllers\Web\SpaController;
use Illuminate\Cookie\Middleware\AddQueuedCookiesToResponse;
use Illuminate\Cookie\Middleware\EncryptCookies;
use Illuminate\Foundation\Http\Middleware\PreventRequestForgery;
use Illuminate\Foundation\Http\Middleware\ValidateCsrfToken;
use Illuminate\Session\Middleware\StartSession;
use Illuminate\Support\Facades\Route;
use Illuminate\View\Middleware\ShareErrorsFromSession;

// Public crawler/SPA responses are stateless: no session, CSRF or cookie middleware, so they stay cacheable and never set cookies.
Route::withoutMiddleware([StartSession::class, ShareErrorsFromSession::class, PreventRequestForgery::class, ValidateCsrfToken::class, AddQueuedCookiesToResponse::class, EncryptCookies::class])->group(function (): void {
    Route::get('/robots.txt', [RobotsController::class, 'show']);
    Route::get('/sitemap.xml', [SitemapController::class, 'show']);

    // Everything except the API, the storage symlink and the health check is the React SPA.
    Route::get('/{path?}', [SpaController::class, 'show'])->where('path', '^(?!api(/|$)|storage/|up$).*');
});
