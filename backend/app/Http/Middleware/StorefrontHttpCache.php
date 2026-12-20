<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * HTTP caching for public storefront reads.
 *
 * The ETag is a hash of the final response body, so it changes whenever anything visible changes (a setting,
 * a product, a page, a language) without any version bookkeeping, and a client holding an old ETag always gets
 * a fresh 200. `max-age` 0 means "store but always revalidate" (`no-cache`): used for the settings payload,
 * which the dashboard re-reads right after an admin save and must never be served stale from the browser cache.
 * The payload is locale-resolved, so shared caches must key on the locale headers (Vary).
 */
class StorefrontHttpCache
{
    public function handle(Request $request, Closure $next, string $maxAge = '60'): Response
    {
        $response = $next($request);

        $content = $response->getContent();
        if (! $request->isMethodCacheable() || ! $response->isSuccessful() || ! is_string($content) || $content === '') {
            return $response;
        }

        $response->setEtag(hash('xxh128', $content));
        $response->setPublic();
        $seconds = max(0, (int) $maxAge);
        if ($seconds > 0) {
            $response->setMaxAge($seconds);
        } else {
            $response->headers->addCacheControlDirective('no-cache');
        }
        $response->setVary(['Accept-Language', 'X-Locale'], false);
        $response->isNotModified($request);

        return $response;
    }
}
