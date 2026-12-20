<?php

use App\Models\AdminRefreshToken;
use App\Models\AdminResetAuthorization;
use App\Models\OrderIdempotencyKey;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

// Housekeeping: expired access tokens, expired refresh tokens / reset authorizations, and expired OTP rows.
Schedule::command('sanctum:prune-expired --hours=24')->daily();
Schedule::command('model:prune', ['--model' => [AdminRefreshToken::class, AdminResetAuthorization::class, OrderIdempotencyKey::class]])->daily();
Schedule::command('otp:clean')->daily();
