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

/** The code travels in the queue payload, so the job is encrypted. Queued after the surrounding transaction commits, so the HTTP response never waits on the mail server. */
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

        return (new MailMessage)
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
