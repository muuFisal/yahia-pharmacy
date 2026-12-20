<?php

namespace App\Notifications;

use App\Enums\OtpPurpose;
use App\Support\Branding;
use App\Support\Duration;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldBeEncrypted;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * The code travels in the queue payload, so the job is encrypted. Dispatched only after the surrounding transaction
 * commits (a rolled-back invitation sends nothing). The HTTP response skips the mail server only with a real queue
 * driver: with QUEUE_CONNECTION=sync the mail is sent inline (production must run a worker; see .env.example).
 */
class AdminOtpNotification extends Notification implements ShouldBeEncrypted, ShouldQueue
{
    use Queueable;

    public function __construct(
        public readonly string $code,
        public readonly OtpPurpose $purpose,
        public readonly int $expiryMinutes,
        string $locale,
    ) {
        $this->locale($locale);
        $this->afterCommit();
    }

    /** @return array<int, string> */
    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $locale = (string) $this->locale;
        $brand = Branding::name($locale);
        $purpose = $this->purpose->value;

        $mail = new MailMessage;
        $fromAddress = config('mail.from.address');
        if (is_string($fromAddress) && $fromAddress !== '') {
            // The sender name is the store brand, not the deployment's APP_NAME.
            $mail->from($fromAddress, $brand);
        }

        return $mail
            ->subject(__("auth.otp_{$purpose}_subject", ['brand' => $brand], $locale))
            ->view('emails.admin-otp', [
                'brand' => $brand,
                'code' => $this->code,
                'duration' => Duration::humanize($this->expiryMinutes, $locale),
                'color' => Branding::primaryColor(),
                'logo' => Branding::logoUrl(),
                'actionUrl' => $this->purpose === OtpPurpose::StaffInvitation && ! empty($notifiable->email)
                    ? rtrim((string) config('app.url'), '/').'/admin/accept-invitation?email='.urlencode((string) $notifiable->email)
                    : null,
                'purpose' => $purpose,
                'locale' => $locale,
                'dir' => $locale === 'ar' ? 'rtl' : 'ltr',
            ]);
    }
}
