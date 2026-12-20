<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Foundation\Vite;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Security headers for every web and api response.
 *
 * - HTML documents (the SPA index with its server-rendered head) get the full Content-Security-Policy. The only
 *   inline tags are the server-rendered `<style id="brand-colors">` and JSON-LD, which carry this request's nonce
 *   (Laravel's Vite nonce, also picked up by Boost's injected browser logger locally); there is no 'unsafe-inline'
 *   and no 'unsafe-eval'. Hosts come from config/security.php.
 * - Every other response (API JSON, files, robots/sitemap) gets a lockdown policy: it is never a document to render.
 * - HSTS only in production over HTTPS (TrustProxies decides whether a forwarded proto counts).
 * - Admin paths (SPA and API) are never stored by any cache.
 */
class SecurityHeaders
{
    private const LOCKDOWN_POLICY = "default-src 'none'; frame-ancestors 'none'";

    public function __construct(private readonly Vite $vite) {}

    public function handle(Request $request, Closure $next): Response
    {
        // A fresh nonce per request, on the Vite singleton so the SEO head and any Laravel-injected tag share it.
        $this->vite->useCspNonce();

        $response = $next($request);
        $headers = $response->headers;

        // No runtime fingerprint (S-9): PHP's own header (expose_php) and any copy on the response. The `Server`
        // header belongs to the web server (nginx `server_tokens off`).
        if (! headers_sent()) {
            header_remove('X-Powered-By');
        }
        $headers->remove('X-Powered-By');

        $headers->set('X-Content-Type-Options', 'nosniff');
        $headers->set('Referrer-Policy', 'strict-origin-when-cross-origin');
        $headers->set('X-Frame-Options', 'DENY');
        $headers->set('Permissions-Policy', (string) config('security.permissions_policy'));

        if (config('security.csp.enabled') && ! $this->isDebugErrorPage($response)) {
            $headers->set(
                config('security.csp.report_only') ? 'Content-Security-Policy-Report-Only' : 'Content-Security-Policy',
                $this->isHtml($response) ? $this->documentPolicy() : self::LOCKDOWN_POLICY,
            );
        }

        if (app()->isProduction() && $request->isSecure()) {
            $headers->set('Strict-Transport-Security', $this->hsts());
        }

        if ($request->is(...(array) config('security.no_store_paths'))) {
            $headers->set('Cache-Control', 'no-store');
            $headers->remove('ETag');
        }

        return $response;
    }

    private function documentPolicy(): string
    {
        $nonce = "'nonce-".($this->vite->cspNonce() ?? $this->vite->useCspNonce())."'";

        $directives = [
            'default-src' => ["'self'"],
            'script-src' => ["'self'", $nonce, ...$this->hosts('script_hosts')],
            'style-src' => ["'self'", $nonce, ...$this->hosts('style_hosts')],
            'font-src' => ["'self'", ...$this->hosts('font_hosts')],
            'img-src' => ["'self'", 'data:', 'blob:', ...$this->hosts('img_hosts'), ...$this->localImageHosts(), ...$this->mediaOrigin()],
            'connect-src' => ["'self'", ...$this->hosts('connect_hosts')],
            'object-src' => ["'none'"],
            'frame-ancestors' => ["'none'"],
            'base-uri' => ["'self'"],
            'form-action' => ["'self'"],
        ];

        $frameHosts = $this->hosts('frame_hosts');
        if ($frameHosts !== []) {
            $directives['frame-src'] = ["'self'", ...$frameHosts];
        }

        $reportUri = config('security.csp.report_uri');
        if (is_string($reportUri) && $reportUri !== '') {
            $directives['report-uri'] = [$reportUri];
        }

        $parts = [];
        foreach ($directives as $name => $sources) {
            $parts[] = $name.' '.implode(' ', array_unique($sources));
        }

        return implode('; ', $parts);
    }

    /** @return list<string> */
    private function hosts(string $key): array
    {
        return array_values(array_filter((array) config("security.csp.{$key}"), fn (mixed $host): bool => is_string($host) && $host !== ''));
    }

    /**
     * Demo image hosts (seeded catalog), allowed only when APP_ENV=local.
     *
     * @return list<string>
     */
    private function localImageHosts(): array
    {
        return app()->environment('local') ? $this->hosts('local_img_hosts') : [];
    }

    /**
     * The media disk's origin when it is not the app's own (an S3/CDN disk); a same-origin disk is covered by 'self'.
     *
     * @return list<string>
     */
    private function mediaOrigin(): array
    {
        $url = config('filesystems.disks.'.config('media.disk').'.url');
        $origin = is_string($url) ? $this->origin($url) : null;

        return $origin !== null && $origin !== $this->origin((string) config('app.url')) ? [$origin] : [];
    }

    private function origin(string $url): ?string
    {
        $parts = parse_url($url);
        if (! is_array($parts) || ! isset($parts['scheme'], $parts['host'])) {
            return null;
        }

        return strtolower($parts['scheme'].'://'.$parts['host']).(isset($parts['port']) ? ':'.$parts['port'] : '');
    }

    private function hsts(): string
    {
        return 'max-age='.max(0, (int) config('security.hsts.max_age'))
            .(config('security.hsts.include_subdomains') ? '; includeSubDomains' : '');
    }

    private function isHtml(Response $response): bool
    {
        return str_contains(strtolower((string) $response->headers->get('Content-Type')), 'text/html');
    }

    /** Laravel's local debug error page is all inline styles and scripts: a CSP would only make it unreadable. */
    private function isDebugErrorPage(Response $response): bool
    {
        return config('app.debug') && $response->isServerError() && $this->isHtml($response);
    }
}
