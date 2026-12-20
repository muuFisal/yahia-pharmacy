<?php

namespace Tests\Feature\System;

use App\Models\Admin;
use App\Models\AdminRefreshToken;
use App\Models\AdminResetAuthorization;
use App\Models\OrderIdempotencyKey;
use Illuminate\Console\Scheduling\Schedule;
use Tests\Concerns\BuildsOrders;
use Tests\TestCase;

class PruningTest extends TestCase
{
    use BuildsOrders;

    private function token(Admin $admin, string $hash, $expiresAt): AdminRefreshToken
    {
        return AdminRefreshToken::create(['admin_id' => $admin->id, 'family' => 'f', 'token_hash' => $hash, 'expires_at' => $expiresAt]);
    }

    public function test_only_refresh_tokens_expired_for_over_a_day_are_prunable(): void
    {
        $admin = Admin::factory()->create();
        $old = $this->token($admin, 'a', now()->subDays(2));
        $recent = $this->token($admin, 'b', now()->subHour());
        $live = $this->token($admin, 'c', now()->addDay());

        $ids = (new AdminRefreshToken)->prunable()->pluck('id')->all();

        $this->assertSame([$old->id], $ids);
        $this->assertNotContains($recent->id, $ids);
        $this->assertNotContains($live->id, $ids);
    }

    public function test_only_stale_reset_authorizations_are_prunable(): void
    {
        $make = fn (string $h, $exp, $consumed = null) => AdminResetAuthorization::create(['email' => 'a@x.test', 'token_hash' => $h, 'purpose' => 'reset', 'expires_at' => $exp, 'consumed_at' => $consumed]);
        $expired = $make('a', now()->subDays(2));
        $consumed = $make('b', now()->addDay(), now()->subDays(2));
        $live = $make('c', now()->addHour());

        $ids = (new AdminResetAuthorization)->prunable()->pluck('id')->all();

        $this->assertEqualsCanonicalizing([$expired->id, $consumed->id], $ids);
        $this->assertNotContains($live->id, $ids);
    }

    public function test_the_scheduled_prune_removes_only_idempotency_keys_older_than_48_hours(): void
    {
        $order = $this->orderWith([[$this->product(), 1]]);
        $make = fn (string $key, $at) => OrderIdempotencyKey::create(['key' => $key, 'fingerprint' => str_repeat('a', 64), 'order_id' => $order->id, 'created_at' => $at]);
        $make('old', now()->subHours(49));
        $make('recent', now()->subHours(47));

        // The exact command the scheduler runs, executed for real (not a string match on the schedule).
        $this->artisan('model:prune', ['--model' => [OrderIdempotencyKey::class]])->assertSuccessful();

        $this->assertSame(['recent'], OrderIdempotencyKey::query()->pluck('key')->all());
        $this->assertSame(1, $order->newQuery()->whereKey($order->id)->count(), 'the order itself is never pruned');
    }

    public function test_pruning_commands_are_scheduled(): void
    {
        $commands = collect($this->app->make(Schedule::class)->events())->pluck('command')->implode("\n");

        $this->assertStringContainsString('sanctum:prune-expired --hours=24', $commands);
        $this->assertStringContainsString('model:prune', $commands);
        $this->assertStringContainsString('otp:clean', $commands);
        $this->assertStringContainsString('OrderIdempotencyKey', $commands);
    }
}
