<?php

namespace App\Services\Auth;

use App\Enums\OtpPurpose;
use App\Models\Admin;
use App\Models\Language;
use App\Notifications\AdminOtpNotification;
use Fisal\Otp\Otp;
use Illuminate\Http\Exceptions\ThrottleRequestsException;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\RateLimiter;
use RuntimeException;
use Symfony\Component\HttpFoundation\IpUtils;

class OtpMailService
{
    public function __construct(private readonly Otp $otp) {}

    /**
     * Counts one send attempt for an e-mail, whether or not the account exists (so a 429 never reveals existence).
     *
     * The cooldown, hourly and daily limits are per purpose, e-mail and client network, so a stranger who knows an admin's
     * e-mail cannot lock that admin out. The last limit caps the sends of one e-mail across all clients; it is counted
     * only for requests that passed the client's own limits, so one client cannot use it up alone.
     *
     * Each limit is enforced by the count that its own atomic hit returns, so concurrent bursts cannot slip past the
     * caps. Throws 429 + Retry-After when a limit is exceeded.
     *
     * @throws ThrottleRequestsException
     */
    public function throttle(string $email, OtpPurpose $purpose): void
    {
        $account = $purpose->value.':'.hash('sha256', self::normalize($email));
        $client = $account.':'.hash('sha256', $this->clientNetwork());

        $limits = [
            ["otp:cooldown:{$client}", 1, (int) config('admin_otp.resend_cooldown_seconds')],
            ["otp:hourly:{$client}", (int) config('admin_otp.max_sends_per_hour'), 3600],
            ["otp:daily:{$client}", (int) config('admin_otp.max_sends_per_day'), 86400],
            ["otp:daily-all:{$account}", (int) config('admin_otp.max_sends_per_day_all_clients'), 86400],
        ];

        foreach ($limits as [$key, $max, $decay]) {
            if (RateLimiter::hit($key, $decay) > $max) {
                throw new ThrottleRequestsException('Too Many Attempts.', null, ['Retry-After' => max(1, RateLimiter::availableIn($key))]);
            }
        }
    }

    /** Generates a fresh code (invalidating previous ones) and queues the mail. */
    public function send(Admin $admin, OtpPurpose $purpose, bool $alreadyThrottled = false): void
    {
        $email = self::normalize($admin->email);

        if (! $alreadyThrottled) {
            $this->throttle($email, $purpose);
        }

        $expiry = $purpose->expiryMinutes();
        $result = $this->otp->generate($email, 'numeric', (int) config('admin_otp.length'), $expiry, $purpose->value);

        if (! $result->status) {
            Log::error('OTP generation failed; no mail was sent.', ['purpose' => $purpose->value, 'admin_id' => $admin->getKey(), 'message' => $result->message ?? null]);

            throw new RuntimeException('Could not generate a verification code.');
        }

        $admin->notify(new AdminOtpNotification($result->token, $purpose, $expiry, $admin->locale ?? Language::getDefaultCode()));
    }

    /** The package consumes the code on success and locks it after otp.max_attempts wrong tries. */
    public function verify(string $email, string $code, OtpPurpose $purpose): bool
    {
        return (bool) $this->otp->validate(self::normalize($email), $code, $purpose->value)->status;
    }

    /** The single identifier form used by generate and verify. */
    public static function normalize(string $email): string
    {
        return mb_strtolower(trim($email));
    }

    /** The full IPv4 address, or the /64 network of an IPv6 one: a single IPv6 client can rotate through its whole /64. */
    private function clientNetwork(): string
    {
        $ip = request()->ip();

        return $ip === null ? 'unknown' : IpUtils::anonymize($ip, 0, 8);
    }
}
