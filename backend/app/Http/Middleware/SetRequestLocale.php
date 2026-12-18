<?php

namespace App\Http\Middleware;

use App\Models\Language;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class SetRequestLocale
{
    public function handle(Request $request, Closure $next): Response
    {
        $active = Language::getActiveCodes();
        $locale = null;

        // The first non-empty source decides; inside it, the first active candidate (by q-weight) wins.
        foreach ($this->candidates($request) as $candidate) {
            if (in_array($candidate, $active, true)) {
                $locale = $candidate;
                break;
            }
        }

        app()->setLocale($locale ?? Language::getDefaultCode());

        return $next($request);
    }

    /** @return array<int, string> */
    private function candidates(Request $request): array
    {
        $source = collect([
            $request->header('X-Locale'),
            $request->header('Accept-Language'),
            $request->input('locale'),
        ])->first(fn ($value) => is_string($value) && trim($value) !== '');

        if ($source === null) {
            return [];
        }

        $weighted = [];
        foreach (explode(',', $source) as $index => $part) {
            $segments = explode(';', trim($part));
            $tag = strtolower(trim($segments[0]));
            $primary = preg_split('/[-_]/', $tag)[0] ?? '';
            if ($primary === '' || $primary === '*') {
                continue;
            }

            $q = 1.0;
            foreach (array_slice($segments, 1) as $param) {
                if (preg_match('/^\s*q\s*=\s*([0-9.]+)\s*$/i', $param, $m)) {
                    $q = (float) $m[1];
                }
            }
            $weighted[] = [$primary, $q, $index];
        }

        usort($weighted, fn (array $a, array $b) => [$b[1], $a[2]] <=> [$a[1], $b[2]]);

        return array_values(array_unique(array_column($weighted, 0)));
    }
}
