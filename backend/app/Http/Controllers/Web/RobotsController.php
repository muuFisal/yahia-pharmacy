<?php

namespace App\Http\Controllers\Web;

use App\Http\Controllers\Controller;
use Illuminate\Http\Response;

class RobotsController extends Controller
{
    public function show(): Response
    {
        $body = "User-agent: *\nDisallow: /admin\nDisallow: /api\n\nSitemap: ".rtrim((string) config('app.url'), '/')."/sitemap.xml\n";

        return response($body, 200, ['Content-Type' => 'text/plain; charset=UTF-8']);
    }
}
