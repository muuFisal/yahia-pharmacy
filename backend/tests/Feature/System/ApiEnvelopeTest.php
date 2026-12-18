<?php

namespace Tests\Feature\System;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use Tests\TestCase;

class ApiEnvelopeTest extends TestCase
{
    public function test_health_returns_envelope(): void
    {
        $this->getJson('/api/v1/health')
            ->assertOk()
            ->assertJsonStructure(['status', 'code', 'message', 'data'])
            ->assertJsonPath('status', true)
            ->assertJsonPath('code', 200);
    }

    public function test_unknown_route_returns_404_envelope(): void
    {
        $this->getJson('/api/v1/does-not-exist')
            ->assertNotFound()
            ->assertJsonPath('status', false)
            ->assertJsonPath('code', 'RESOURCE_NOT_FOUND');
    }

    public function test_wrong_method_returns_405_envelope(): void
    {
        $this->postJson('/api/v1/health')
            ->assertStatus(405)
            ->assertJsonPath('status', false)
            ->assertJsonPath('code', 'METHOD_NOT_ALLOWED');
    }

    public function test_validation_error_shape(): void
    {
        Route::middleware('api')->post('/api/v1/_test/validate', function (Request $request) {
            $request->validate(['field' => ['required', 'string']]);
        });

        $this->postJson('/api/v1/_test/validate', [])
            ->assertStatus(422)
            ->assertJsonPath('status', false)
            ->assertJsonPath('code', 'VALIDATION_ERROR')
            ->assertJsonStructure(['errors' => ['field']]);
    }

    public function test_server_error_hides_message_when_not_debug(): void
    {
        config(['app.debug' => false]);
        Route::middleware('api')->get('/api/v1/_test/boom', function () {
            throw new \RuntimeException('secret');
        });

        $response = $this->getJson('/api/v1/_test/boom')
            ->assertStatus(500)
            ->assertJsonPath('code', 'SERVER_ERROR');

        $this->assertStringNotContainsString('secret', $response->getContent());
    }

    public function test_throttle_error_keeps_retry_after_header(): void
    {
        Route::middleware(['api', 'throttle:1,1'])->get('/api/v1/_test/throttled', fn () => 'ok');

        $this->getJson('/api/v1/_test/throttled')->assertOk();
        $this->getJson('/api/v1/_test/throttled')
            ->assertStatus(429)
            ->assertJsonPath('code', 'TOO_MANY_REQUESTS')
            ->assertHeader('Retry-After');
    }
}
