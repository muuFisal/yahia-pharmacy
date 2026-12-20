<?php

namespace App\Providers;

use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Middleware\TrustProxies;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        Model::preventLazyLoading(! $this->app->isProduction());
        JsonResource::withoutWrapping();

        $proxies = trim((string) config('proxies.trusted'));
        if ($proxies !== '') {
            // X-Forwarded-Host is never trusted: URLs are built from APP_URL, not from a client-controllable host.
            TrustProxies::at($proxies === '*' ? '*' : array_map('trim', explode(',', $proxies)));
            TrustProxies::withHeaders(Request::HEADER_X_FORWARDED_FOR | Request::HEADER_X_FORWARDED_PORT | Request::HEADER_X_FORWARDED_PROTO | Request::HEADER_X_FORWARDED_PREFIX);
        }

        // Accepted risk: the per-email bucket (20 / 15 min) is shared by every client, so an attacker who knows an admin's
        // e-mail can lock that admin out of password login for up to 15 minutes. Accepted in exchange for capping
        // distributed brute force against one account; the IP buckets below do not stop a botnet.
        RateLimiter::for('admin-login', function (Request $request) {
            $email = mb_strtolower(is_string($request->input('email')) ? $request->input('email') : '');

            return [
                Limit::perMinute((int) config('admin_auth.login_per_minute'))->by($email.'|'.$request->ip()),
                Limit::perMinutes(15, (int) config('admin_auth.login_email_per_15_minutes'))->by('email:'.$email),
                Limit::perMinute((int) config('admin_auth.login_ip_per_minute'))->by('ip:'.$request->ip()),
            ];
        });
        // Two ceilings: per refresh cookie (a shared office/NAT IP must not throttle unrelated sessions) AND per IP,
        // so random or invalid cookies cannot be sprayed unthrottled.
        RateLimiter::for('admin-refresh', function (Request $request) {
            $cookie = $request->cookie((string) config('admin_auth.refresh_cookie'));
            $limits = [Limit::perMinute((int) config('admin_auth.refresh_ip_per_minute'))->by('ip:'.$request->ip())];

            if (is_string($cookie) && $cookie !== '') {
                $limits[] = Limit::perMinute((int) config('admin_auth.refresh_per_minute'))->by('rt:'.hash('sha256', $cookie));
            }

            return $limits;
        });
        // Distinct keys: Laravel hashes limiter name + key into one counter, so equal keys would share a single bucket.
        RateLimiter::for('storefront-orders', fn (Request $request) => [
            Limit::perMinute(5)->by('ip:minute:'.$request->ip()),
            Limit::perHour(20)->by('ip:hour:'.$request->ip()),
        ]);
        RateLimiter::for('admin-password', fn (Request $request) => Limit::perMinute(10)->by('ip:'.$request->ip()));
        RateLimiter::for('admin-change-password', fn (Request $request) => Limit::perMinute(5)->by('admin:'.($request->user('admin')?->getAuthIdentifier() ?? $request->ip())));
    }
}
