<?php

namespace Tests\Feature\Settings;

use App\Models\Admin;
use App\Models\Permission;
use App\Models\Role;
use App\Models\Setting;
use App\Services\Settings\SettingService;
use App\Settings\SettingDefinitions;
use App\Support\Branding;
use App\Support\BusinessClock;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\Concerns\ActsAsStaff;
use Tests\TestCase;

class PlatformSettingsTest extends TestCase
{
    use ActsAsStaff;

    private const URL = '/api/v1/admin/settings/platform';

    protected function setUp(): void
    {
        parent::setUp();
        $this->seedRoles();
        Storage::fake('public');
    }

    private function setting(string $group, string $key, mixed $value): void
    {
        Setting::query()->updateOrCreate(['group' => $group, 'key' => $key], ['value' => $value]);
        app(SettingService::class)->clearCache();
    }

    public function test_currency_timezone_and_policy_copy_round_trip_and_are_public(): void
    {
        $this->as($this->superAdmin())->postJson(self::URL, [
            'orders_enabled' => false,
            'currency_code' => 'EGP',
            'business_timezone' => 'Africa/Cairo',
            'delivery_note' => ['ar' => 'تضاف رسوم التوصيل عند التأكيد', 'en' => 'Delivery fee added on confirmation'],
            'estimate_note' => ['ar' => 'الأسعار تؤكد عند الإرسال', 'en' => 'Prices are confirmed on sending'],
            'stock_label' => ['ar' => 'متوفر', 'en' => 'In stock'],
        ])->assertOk()
            ->assertJsonPath('data.currency_code', 'EGP')
            ->assertJsonPath('data.business_timezone', 'Africa/Cairo')
            ->assertJsonPath('data.stock_label.en', 'In stock');

        $this->getJson('/api/v1/storefront/settings', ['Accept-Language' => 'en'])->assertOk()
            ->assertJsonPath('data.platform.currency_code', 'EGP')
            ->assertJsonPath('data.platform.business_timezone', 'Africa/Cairo')
            ->assertJsonPath('data.platform.delivery_note_display', 'Delivery fee added on confirmation')
            ->assertJsonPath('data.platform.estimate_note_display', 'Prices are confirmed on sending')
            ->assertJsonPath('data.platform.stock_label_display', 'In stock');
    }

    public function test_currency_code_must_be_iso_4217_shaped(): void
    {
        foreach (['egp', 'EGPP', 'EG', 'E1P', '<b>'] as $code) {
            $this->as($this->superAdmin())->postJson(self::URL, ['currency_code' => $code])
                ->assertStatus(422)->assertJsonValidationErrors(['currency_code'], 'errors');
        }
    }

    public function test_business_timezone_must_be_a_php_identifier(): void
    {
        foreach (['Mars/Olympus', '+02:00', 'Cairo', '<script>'] as $zone) {
            $this->as($this->superAdmin())->postJson(self::URL, ['business_timezone' => $zone])
                ->assertStatus(422)->assertJsonValidationErrors(['business_timezone'], 'errors');
        }

        $this->as($this->superAdmin())->postJson(self::URL, ['business_timezone' => 'UTC', 'orders_enabled' => false])->assertOk();
    }

    public function test_business_clock_reads_the_setting_then_config_then_utc(): void
    {
        config(['app.business_timezone' => null]);
        $this->assertSame('UTC', BusinessClock::timezone());

        config(['app.business_timezone' => 'Asia/Dubai']);
        $this->assertSame('Asia/Dubai', BusinessClock::timezone());

        $this->setting('platform', 'business_timezone', 'America/New_York');
        $this->assertSame('America/New_York', BusinessClock::timezone());

        // A corrupted stored value never breaks a KPI window.
        $this->setting('platform', 'business_timezone', 'Not/AZone');
        $this->assertSame('Asia/Dubai', BusinessClock::timezone());

        config(['app.business_timezone' => 'also-bad']);
        $this->assertSame('UTC', BusinessClock::timezone());
    }

    public function test_identity_gains_footer_credit_and_logo_icon(): void
    {
        $super = $this->superAdmin();

        $res = $this->as($super)->post('/api/v1/admin/settings/identity', [
            'footer_credit' => ['ar' => 'تطوير الفريق', 'en' => 'Built by the team'],
            'logo_icon' => UploadedFile::fake()->image('icon.png', 64, 64),
        ], ['Accept' => 'application/json'])->assertOk()
            ->assertJsonPath('data.footer_credit.en', 'Built by the team');

        $path = $res->json('data.logo_icon');
        $this->assertIsString($path);
        Storage::disk('public')->assertExists($path);
        $this->assertNotNull($res->json('data.logo_icon_url'));

        $this->getJson('/api/v1/storefront/settings', ['Accept-Language' => 'en'])->assertOk()
            ->assertJsonPath('data.identity.footer_credit_display', 'Built by the team')
            ->assertJsonPath('data.identity.logo_icon_url', $res->json('data.logo_icon_url'));

        $this->as($super)->post('/api/v1/admin/settings/identity', [
            'logo_icon' => UploadedFile::fake()->create('icon.svg', 5, 'image/svg+xml'),
        ], ['Accept' => 'application/json'])->assertStatus(422)->assertJsonValidationErrors(['logo_icon'], 'errors');
        $this->as($super)->postJson('/api/v1/admin/settings/identity', ['footer_credit' => ['ar' => '<a href="x">x</a>']])
            ->assertStatus(422)->assertJsonValidationErrors(['footer_credit.ar'], 'errors');
    }

    public function test_contact_gains_page_copy(): void
    {
        $this->as($this->superAdmin())->postJson('/api/v1/admin/settings/contact', [
            'page_title' => ['ar' => 'تواصل معنا', 'en' => 'Contact us'],
            'page_subtitle' => ['ar' => 'نرد سريعاً', 'en' => 'We reply fast'],
            'whatsapp_card_title' => ['ar' => 'واتساب', 'en' => 'WhatsApp'],
            'whatsapp_card_subtitle' => ['ar' => 'تحدث مع الصيدلي', 'en' => 'Talk to the pharmacist'],
        ])->assertOk()->assertJsonPath('data.page_title.en', 'Contact us');

        $this->getJson('/api/v1/storefront/settings', ['Accept-Language' => 'en'])->assertOk()
            ->assertJsonPath('data.contact.page_title_display', 'Contact us')
            ->assertJsonPath('data.contact.page_subtitle_display', 'We reply fast')
            ->assertJsonPath('data.contact.whatsapp_card_title_display', 'WhatsApp')
            ->assertJsonPath('data.contact.whatsapp_card_subtitle_display', 'Talk to the pharmacist');

        $this->as($this->superAdmin())->postJson('/api/v1/admin/settings/contact', ['page_title' => ['ar' => str_repeat('x', 121)]])
            ->assertStatus(422)->assertJsonValidationErrors(['page_title.ar'], 'errors');
    }

    public function test_unseeded_backend_defaults_are_neutral(): void
    {
        $public = $this->getJson('/api/v1/storefront/settings')->assertOk();

        $public->assertJsonPath('data.platform.currency_code', null)
            ->assertJsonPath('data.platform.business_timezone', null)
            ->assertJsonPath('data.platform.delivery_note_display', '')
            ->assertJsonPath('data.identity.footer_credit_display', '')
            ->assertJsonPath('data.identity.logo_icon_url', null)
            ->assertJsonPath('data.contact.page_title_display', '');

        $yahiaPalette = ['#C8262E', '#A91F27', '#173E73', '#24558F', '#F0525B', '#6EA1D8', '#294F7D'];
        $colors = json_encode(SettingDefinitions::defaultColors());
        foreach ($yahiaPalette as $hex) {
            $this->assertStringNotContainsStringIgnoringCase($hex, (string) $colors);
        }
        $this->assertNotContains(strtoupper(Branding::DEFAULT_PRIMARY), $yahiaPalette);
        $this->assertSame(SettingDefinitions::defaultColors()['light']['primary'], Branding::primaryColor());

        $this->assertSame('Pharmacy', __('auth.brand', [], 'en'));
        $this->assertSame('صيدلية', __('auth.brand', [], 'ar'));
        $this->assertSame('Pharmacy', Branding::name('en'));
    }

    public function test_new_platform_keys_respect_the_platform_permission(): void
    {
        $admin = Admin::factory()->create();
        $role = Role::create(['name' => 'r-'.uniqid(), 'display_name' => ['ar' => 'x', 'en' => 'x'], 'is_system' => false, 'is_super_admin' => false]);
        $role->permissions()->sync(Permission::where('name', 'settings.platform.view')->pluck('id')->all());
        $admin->roles()->attach($role->id);
        $admin->forgetPermissionCache();

        $this->as($admin)->getJson(self::URL)->assertOk()->assertJsonPath('data.currency_code', null);
        $this->as($admin)->postJson(self::URL, ['currency_code' => 'USD'])->assertStatus(403);
        $this->assertDatabaseMissing('settings', ['key' => 'currency_code']);
    }
}
