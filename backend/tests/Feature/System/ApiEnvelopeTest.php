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

    public function test_other_client_errors_are_localized_and_never_leak_framework_english(): void
    {
        Route::middleware('api')->get('/api/v1/_test/too-large', fn () => abort(413, 'POST Content-Length of 99 bytes exceeds the limit'));
        Route::middleware('api')->get('/api/v1/_test/conflict', fn () => abort(409));
        Route::middleware('api')->get('/api/v1/_test/teapot', fn () => abort(418, 'I am a teapot', ['X-Extra' => '1']));

        $this->withHeaders(['Accept-Language' => 'ar'])->getJson('/api/v1/_test/too-large')
            ->assertStatus(413)
            ->assertJsonPath('code', 'HTTP_413')
            ->assertJsonPath('message', __('api.http_413', [], 'ar'));
        $this->withHeaders(['Accept-Language' => 'en'])->getJson('/api/v1/_test/conflict')
            ->assertStatus(409)
            ->assertJsonPath('code', 'HTTP_409')
            ->assertJsonPath('message', __('api.http_409', [], 'en'));
        // A status without a dedicated key falls back to the generic localized message; headers are kept.
        $this->withHeaders(['Accept-Language' => 'ar'])->getJson('/api/v1/_test/teapot')
            ->assertStatus(418)
            ->assertJsonPath('code', 'HTTP_418')
            ->assertJsonPath('message', __('api.request_failed', [], 'ar'))
            ->assertHeader('X-Extra', '1');

        $this->assertNotSame('api.http_413', __('api.http_413', [], 'ar'));
        $this->assertNotSame(__('api.http_413', [], 'en'), __('api.http_413', [], 'ar'));
    }

    public function test_unauthenticated_uses_the_localized_message_not_the_framework_text(): void
    {
        $this->withHeaders(['Accept-Language' => 'ar'])->getJson('/api/v1/admin/auth/me')
            ->assertStatus(401)
            ->assertJsonPath('code', 'UNAUTHENTICATED')
            ->assertJsonPath('message', __('api.unauthenticated', [], 'ar'));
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
