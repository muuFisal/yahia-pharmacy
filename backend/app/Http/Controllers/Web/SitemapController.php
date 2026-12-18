<?php

namespace App\Http\Controllers\Web;

use App\Http\Controllers\Controller;
use App\Services\Seo\SitemapService;
use Illuminate\Http\Response;

class SitemapController extends Controller
{
    public function __construct(private readonly SitemapService $sitemap) {}

    public function show(): Response
    {
        return response($this->sitemap->xml(), 200, ['Content-Type' => 'application/xml; charset=UTF-8']);
    }
}
