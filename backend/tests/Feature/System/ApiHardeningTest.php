<?php

namespace Tests\Feature\System;

use App\Models\Admin;
use App\Models\AuditLog;
use Illuminate\Database\QueryException;
use Illuminate\Http\Request;
use Illuminate\Log\Events\MessageLogged;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Route;
use PDOException;
use Tests\Concerns\ActsAsStaff;
use Tests\TestCase;
use Throwable;

/**
 * Task 11 fix wave: S-1 (guest redirect), S-2 (exception disclosure), S-3 (throttles), S-8 (CORS), S-9 (X-Powered-By).
 */
class ApiHardeningTest extends TestCase
{
    use ActsAsStaff;

    private const PII = '01012345678';

    /** @var list<string> every logged message and its context, flattened to text */
    private array $logged = [];

    private function captureLogs(): void
    {
        Event::listen(MessageLogged::class, function (MessageLogged $event): void {
            $context = array_map(fn (mixed $value): mixed => $value instanceof Throwable ? $value::class.': '.$value->getMessage() : $value, $event->context);
            $this->logged[] = $event->level.' '.$event->message.' '.json_encode($context, JSON_UNESCAPED_UNICODE | JSON_PARTIAL_OUTPUT_ON_ERROR);
        });
    }

    private function queryRoute(): void
    {
        Route::middleware('api')->get('/api/_test/query-failure', function (): never {
            throw new QueryException('mysql', 'insert into `orders` (`customer_phone`) values (?)', [self::PII], new PDOException('SQLSTATE[23000]: Integrity constraint violation: 1062 Duplicate entry \''.self::PII.'\''));
        });
    }

    // S-1 ---------------------------------------------------------------------------------------------------------

    public function test_a_guest_admin_api_call_without_an_accept_header_is_a_json_401_and_logs_nothing(): void
    {
        $this->captureLogs();

        $this->get('/api/v1/admin/auth/me')
            ->assertStatus(401)
            ->assertJsonPath('code', 'UNAUTHENTICATED');

        $this->withHeader('Authorization', 'Bearer 1|bogus')->get('/api/v1/admin/staff')
            ->assertStatus(401)
            ->assertJsonPath('code', 'UNAUTHENTICATED');

        $this->assertSame([], $this->logged);
    }

    // S-2 ---------------------------------------------------------------------------------------------------------

    public function test_a_query_failure_never_logs_its_bound_values_but_keeps_the_sql_and_code(): void
    {
        $this->queryRoute();
        $this->captureLogs();

        $this->getJson('/api/_test/query-failure')->assertStatus(500)->assertJsonPath('code', 'SERVER_ERROR');

        $this->assertNotSame([], $this->logged);
        $all = implode("\n", $this->logged);
        $this->assertStringNotContainsString(self::PII, $all);
        $this->assertStringContainsString('insert into `orders` (`customer_phone`) values (?)', $all);
        $this->assertStringContainsString('23000', $all);
    }

    public function test_the_client_gets_the_raw_exception_message_only_in_debug_mode(): void
    {
        $this->queryRoute();

        config(['app.debug' => false]);
        $this->getJson('/api/_test/query-failure')->assertStatus(500)->assertJsonPath('message', __('api.server_error'));

        Route::middleware('api')->get('/api/_test/runtime-failure', fn (): never => throw new \RuntimeException('internal detail'));
        $this->getJson('/api/_test/runtime-failure')->assertStatus(500)->assertJsonPath('message', __('api.server_error'));

        config(['app.debug' => true]);
        $this->getJson('/api/_test/runtime-failure')->assertStatus(500)->assertJsonPath('message', 'internal detail');
    }

    public function test_a_failed_audit_write_logs_no_bound_values(): void
    {
        $this->captureLogs();
        $admin = Admin::factory()->create(['phone' => self::PII]);

        // The audit insert fails with the admin's data bound into the statement.
        AuditLog::creating(function (): never {
            throw new QueryException('mysql', 'insert into `audit_logs` (`new_values`) values (?)', ['{"phone":"'.self::PII.'"}'], new PDOException('SQLSTATE[22001]: String data, right truncated: '.self::PII));
        });
        $admin->update(['name' => 'Renamed']);

        $all = implode("\n", $this->logged);
        $this->assertStringContainsString('Failed to write audit log', $all);
        $this->assertStringNotContainsString(self::PII, $all);
    }

    // S-3 ---------------------------------------------------------------------------------------------------------

    public function test_the_authenticated_admin_api_is_throttled_per_admin(): void
    {
        $this->seedRoles();
        config(['security.rate_limits.admin_api_per_minute' => 3]);
        $first = $this->superAdmin();
        $second = $this->superAdmin();

        for ($i = 0; $i < 3; $i++) {
            $this->as($first)->getJson('/api/v1/admin/auth/me')->assertOk();
        }
        $this->as($first)->getJson('/api/v1/admin/auth/me')
            ->assertStatus(429)
            ->assertJsonPath('code', 'TOO_MANY_REQUESTS')
            ->assertHeader('Retry-After');

        // Another admin on the same IP has an untouched budget.
        $this->as($second)->getJson('/api/v1/admin/auth/me')->assertOk();
    }

    public function test_the_default_admin_api_budget_is_generous(): void
    {
        $this->assertSame(300, (int) config('security.rate_limits.admin_api_per_minute'));
    }

    public function test_health_and_system_endpoints_are_throttled_per_ip(): void
    {
        foreach (['/api/v1/health', '/api/v1/system/enums/order_statuses'] as $path) {
            $this->assertContains('throttle:system-read', Route::getRoutes()->match(Request::create($path))->gatherMiddleware(), $path);
        }

        config(['security.rate_limits.system_per_minute' => 2]);
        $this->getJson('/api/v1/system/enums/order_statuses')->assertOk();
        $this->getJson('/api/v1/health')->assertOk();
        $this->getJson('/api/v1/system/enums/order_statuses')->assertStatus(429)->assertJsonPath('code', 'TOO_MANY_REQUESTS');

        // A different client IP is unaffected.
        $this->withServerVariables(['REMOTE_ADDR' => '10.0.0.9'])->getJson('/api/v1/health')->assertOk();
    }

    public function test_the_languages_read_used_by_every_storefront_load_shares_the_storefront_read_budget(): void
    {
        $middleware = Route::getRoutes()->match(Request::create('/api/v1/system/languages'))->gatherMiddleware();
        $this->assertContains('throttle:storefront-read', $middleware);
        $this->assertNotContains('throttle:system-read', $middleware);

        // A tight system budget (shared mobile IPs exhaust it) no longer starves the storefront's languages read.
        config(['security.rate_limits.system_per_minute' => 2]);
        $this->getJson('/api/v1/system/enums/order_statuses')->assertOk();
        $this->getJson('/api/v1/system/enums/order_statuses')->assertOk();
        $this->getJson('/api/v1/system/enums/order_statuses')->assertStatus(429);
        for ($i = 0; $i < 5; $i++) {
            $this->getJson('/api/v1/system/languages')->assertOk();
        }
    }

    // S-8 ---------------------------------------------------------------------------------------------------------

    public function test_cors_echoes_only_allowed_origins(): void
    {
        // The default allow-list is the APP_URL origin (scheme + host + port, no path).
        $parts = parse_url((string) config('app.url'));
        $appOrigin = strtolower($parts['scheme'].'://'.$parts['host']).(isset($parts['port']) ? ':'.$parts['port'] : '');
        $this->assertContains($appOrigin, config('cors.allowed_origins'));

        $this->withHeaders(['Origin' => $appOrigin])->getJson('/api/v1/system/languages')
            ->assertOk()
            ->assertHeader('Access-Control-Allow-Origin', $appOrigin);

        // A foreign origin is never echoed (with one allowed origin the CORS service names that one, or nothing).
        $foreign = $this->withHeaders(['Origin' => 'https://evil.example'])->getJson('/api/v1/system/languages')->assertOk();
        $this->assertNotContains($foreign->headers->get('Access-Control-Allow-Origin'), ['https://evil.example', '*']);

        // Preflight: with a single allowed origin the CORS service always names that origin, never the caller's.
        $preflight = $this->withHeaders(['Origin' => 'https://evil.example', 'Access-Control-Request-Method' => 'POST'])
            ->options('/api/v1/admin/auth/refresh');
        $this->assertNotContains($preflight->headers->get('Access-Control-Allow-Origin'), ['https://evil.example', '*']);
    }

    public function test_cors_extra_origins_come_from_config_and_never_a_wildcard(): void
    {
        $this->assertNotContains('*', config('cors.allowed_origins'));
        $this->assertFalse(config('cors.supports_credentials'));

        config(['cors.allowed_origins' => [...config('cors.allowed_origins'), 'https://admin.example.com']]);

        $this->withHeaders(['Origin' => 'https://admin.example.com'])->getJson('/api/v1/system/languages')
            ->assertHeader('Access-Control-Allow-Origin', 'https://admin.example.com');
    }

    // S-9 ---------------------------------------------------------------------------------------------------------

    public function test_x_powered_by_is_stripped(): void
    {
        config(['spa.index_path' => base_path('tests/Fixtures/spa/index.html')]);

        foreach (['/', '/api/v1/health'] as $path) {
            $response = $this->withHeaders([])->get($path);
            $this->assertFalse($response->headers->has('X-Powered-By'), $path);
        }

        Route::middleware('api')->get('/api/_test/powered', fn () => response()->json([])->header('X-Powered-By', 'PHP/8.4'));
        $this->getJson('/api/_test/powered')->assertHeaderMissing('X-Powered-By');
    }

    public function test_the_handler_log_entry_carries_no_exception_message(): void
    {
        // Guard: the handler's own entry carries no exception message for unknown errors either.
        Route::middleware('api')->get('/api/_test/secret-failure', fn (): never => throw new \RuntimeException('token=abc'));
        Log::spy();

        $this->getJson('/api/_test/secret-failure')->assertStatus(500);

        Log::shouldHaveReceived('error')->withArgs(fn (string $message, array $context = []): bool => $message === 'Unhandled API exception'
            && ! str_contains(json_encode($context), 'token=abc'));
    }
}
