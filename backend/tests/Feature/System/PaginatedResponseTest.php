<?php

namespace Tests\Feature\System;

use App\Helpers\ApiResponse;
use App\Http\Resources\System\LanguageResource;
use App\Models\Language;
use Illuminate\Support\Facades\Route;
use Tests\TestCase;

class PaginatedResponseTest extends TestCase
{
    public function test_paginated_response_has_pagination_block_and_resource_data(): void
    {
        Route::middleware('api')->get('/api/v1/_test/paged', fn () => ApiResponse::paginated(
            Language::query()->orderBy('id')->paginate(2),
            LanguageResource::class,
            'ok',
        ));

        $response = $this->getJson('/api/v1/_test/paged?page=2')
            ->assertOk()
            ->assertJsonPath('status', true)
            ->assertJsonPath('message', 'ok')
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.code', 'fr');

        $this->assertSame(
            ['total' => 3, 'per_page' => 2, 'current_page' => 2, 'last_page' => 2],
            $response->json('pagination'),
        );
        $this->assertSame(['code', 'name', 'native_name', 'direction', 'og_locale', 'is_default'], array_keys($response->json('data.0')));
    }
}
