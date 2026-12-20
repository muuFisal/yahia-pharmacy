<?php

namespace Tests\Feature\Notifications;

use App\Enums\OtpPurpose;
use App\Models\Admin;
use App\Notifications\AdminOtpNotification;
use App\Repositories\Settings\SettingRepository;
use App\Support\Branding;
use App\Support\Duration;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class AdminOtpMailTest extends TestCase
{
    private const CODE = '482915';

    private function setting(string $key, mixed $value): void
    {
        app(SettingRepository::class)->save('identity', $key, $value, null);
    }

    private function render(OtpPurpose $purpose, string $locale, ?int $minutes = null, string $email = 'new.staff+tag@x.test'): string
    {
        $admin = Admin::factory()->make(['email' => $email]);
        $minutes ??= $purpose === OtpPurpose::StaffInvitation ? 2880 : 10;
        $mail = (new AdminOtpNotification(self::CODE, $purpose, $minutes, $locale))->toMail($admin);
        app()->setLocale($locale);

        return (string) $mail->render();
    }

    /** @return array<string, array{0: OtpPurpose, 1: string}> */
    public static function matrix(): array
    {
        $cases = [];
        foreach (OtpPurpose::cases() as $purpose) {
            foreach (['ar', 'en'] as $locale) {
                $cases["{$purpose->value}-{$locale}"] = [$purpose, $locale];
            }
        }

        return $cases;
    }

    #[DataProvider('matrix')]
    public function test_default_brand_color_is_used_and_legacy_teal_is_gone(OtpPurpose $purpose, string $locale): void
    {
        $html = $this->render($purpose, $locale);

        $this->assertStringContainsString(Branding::DEFAULT_PRIMARY, $html);
        $this->assertStringNotContainsString('#0f766e', strtolower($html));
        $this->assertStringContainsString(self::CODE, $html);
    }

    #[DataProvider('matrix')]
    public function test_brand_color_comes_from_settings(OtpPurpose $purpose, string $locale): void
    {
        $this->setting('colors', ['light' => ['primary' => '#123ABC']]);

        $html = $this->render($purpose, $locale);

        $this->assertStringContainsString('#123ABC', $html);
        $this->assertStringNotContainsString(Branding::DEFAULT_PRIMARY, $html);
        $this->assertStringNotContainsString('#0f766e', strtolower($html));
    }

    /** Automated stand-in for the manual "Herd Mail visual check": the rendered mail is complete in every purpose/locale. */
    #[DataProvider('matrix')]
    public function test_rendered_mail_is_complete_directional_and_has_no_raw_keys(OtpPurpose $purpose, string $locale): void
    {
        $this->setting('brand_name', ['ar' => 'صيدلية الاختبار', 'en' => 'Test Pharmacy']);
        $admin = Admin::factory()->make(['email' => 'staff@x.test']);
        $mail = (new AdminOtpNotification(self::CODE, $purpose, 10, $locale))->toMail($admin);
        app()->setLocale($locale);
        $html = (string) $mail->render();

        $this->assertStringContainsString('dir="'.($locale === 'ar' ? 'rtl' : 'ltr').'"', $html);
        $this->assertStringContainsString($locale === 'ar' ? 'صيدلية الاختبار' : 'Test Pharmacy', $html);
        $this->assertStringContainsString(self::CODE, $html);
        $this->assertNotSame('', trim((string) $mail->subject));
        // No untranslated key or unreplaced placeholder leaks into the subject or body.
        $this->assertDoesNotMatchRegularExpression('/\b(auth|mail|otp|staff)\.[a-z_]+\b/', $html.' '.$mail->subject);
        $this->assertDoesNotMatchRegularExpression('/:(code|minutes|brand|expiry|name)\b/', strip_tags($html).' '.$mail->subject);
    }

    public function test_invalid_stored_color_falls_back_and_is_never_printed(): void
    {
        $this->setting('colors', ['light' => ['primary' => 'red;}</style><script>x</script>']]);

        $html = $this->render(OtpPurpose::PasswordReset, 'en');

        $this->assertStringContainsString(Branding::DEFAULT_PRIMARY, $html);
        $this->assertStringNotContainsString('<script>', $html);
    }

    public function test_logo_is_shown_when_set_and_absent_otherwise(): void
    {
        $this->assertStringNotContainsString('<img', $this->render(OtpPurpose::PasswordReset, 'ar'));

        $this->setting('logo_light', 'brand/logo.png');
        $html = $this->render(OtpPurpose::PasswordReset, 'ar');

        $this->assertMatchesRegularExpression('#<img src="https?://[^"]+/storage/brand/logo\.png" alt="[^"]+"#', $html);
    }

    public function test_logo_alt_is_the_brand_name(): void
    {
        $this->setting('brand_name', ['en' => 'Yahia Care', 'ar' => 'يحيى كير']);
        $this->setting('logo_light', 'https://cdn.test/logo.png');

        $this->assertStringContainsString('src="https://cdn.test/logo.png" alt="Yahia Care"', $this->render(OtpPurpose::PasswordReset, 'en'));
    }

    public function test_mail_from_name_is_the_identity_brand(): void
    {
        config(['mail.from.address' => 'no-reply@example.test', 'mail.from.name' => 'Laravel']);
        $admin = Admin::factory()->make(['email' => 'staff@x.test']);

        $neutral = (new AdminOtpNotification(self::CODE, OtpPurpose::PasswordReset, 10, 'en'))->toMail($admin);
        $this->assertSame(['no-reply@example.test', 'Pharmacy'], $neutral->from);

        $this->setting('brand_name', ['en' => 'Care Plus', 'ar' => 'كير بلس']);
        $branded = (new AdminOtpNotification(self::CODE, OtpPurpose::PasswordReset, 10, 'ar'))->toMail($admin);
        $this->assertSame(['no-reply@example.test', 'كير بلس'], $branded->from);
    }

    public function test_durations_are_humanized_per_locale(): void
    {
        $this->assertStringContainsString('48 ساعة', $this->render(OtpPurpose::StaffInvitation, 'ar'));
        $this->assertStringContainsString('48 hours', $this->render(OtpPurpose::StaffInvitation, 'en'));
        $this->assertStringContainsString('10 دقائق', $this->render(OtpPurpose::PasswordReset, 'ar'));
        $this->assertStringContainsString('10 minutes', $this->render(OtpPurpose::PasswordReset, 'en'));
    }

    /** @return array<string, array{0: int, 1: string, 2: string}> */
    public static function durations(): array
    {
        return [
            '1 min ar' => [1, 'ar', 'دقيقة واحدة'],
            '2 min ar' => [2, 'ar', 'دقيقتان'],
            '3 min ar' => [3, 'ar', '3 دقائق'],
            '10 min ar' => [10, 'ar', '10 دقائق'],
            '11 min ar' => [11, 'ar', '11 دقيقة'],
            '45 min ar' => [45, 'ar', '45 دقيقة'],
            '90 min ar' => [90, 'ar', '90 دقيقة'],
            '60 ar' => [60, 'ar', 'ساعة واحدة'],
            '120 ar' => [120, 'ar', 'ساعتان'],
            '180 ar' => [180, 'ar', '3 ساعات'],
            '600 ar' => [600, 'ar', '10 ساعات'],
            '660 ar' => [660, 'ar', '11 ساعة'],
            '2880 ar' => [2880, 'ar', '48 ساعة'],
            '1 min en' => [1, 'en', '1 minute'],
            '2 min en' => [2, 'en', '2 minutes'],
            '60 en' => [60, 'en', '1 hour'],
            '120 en' => [120, 'en', '2 hours'],
            '2880 en' => [2880, 'en', '48 hours'],
        ];
    }

    #[DataProvider('durations')]
    public function test_duration_helper(int $minutes, string $locale, string $expected): void
    {
        $this->assertSame($expected, Duration::humanize($minutes, $locale));
    }

    #[DataProvider('matrix')]
    public function test_ignore_line_is_purpose_specific(OtpPurpose $purpose, string $locale): void
    {
        $html = $this->render($purpose, $locale);
        $mine = __("auth.otp_{$purpose->value}_ignore", [], $locale);
        $other = $purpose === OtpPurpose::StaffInvitation ? OtpPurpose::PasswordReset : OtpPurpose::StaffInvitation;

        $this->assertStringContainsString(e($mine), $html);
        $this->assertStringNotContainsString(e(__("auth.otp_{$other->value}_ignore", [], $locale)), $html);
        $this->assertNotSame($mine, __("auth.otp_{$other->value}_ignore", [], $locale));
    }

    #[DataProvider('matrix')]
    public function test_invitation_link_has_encoded_email_and_never_the_code(OtpPurpose $purpose, string $locale): void
    {
        $html = $this->render($purpose, $locale);
        $link = rtrim((string) config('app.url'), '/').'/admin/accept-invitation?email='.urlencode('new.staff+tag@x.test');

        if ($purpose === OtpPurpose::StaffInvitation) {
            $this->assertStringContainsString('href="'.e($link).'"', $html);
            $this->assertStringNotContainsString('code='.self::CODE, $html);
            $this->assertSame(0, preg_match('#href="[^"]*'.self::CODE.'#', $html));
        } else {
            $this->assertStringNotContainsString('accept-invitation', $html);
        }
    }
}
