<?php

namespace Tests\Feature\Seeding;

use App\Models\Setting;
use Database\Seeders\PageSeeder;
use Database\Seeders\SettingSeeder;
use Illuminate\Support\Facades\Storage;
use Tests\Concerns\ActsAsStaff;
use Tests\TestCase;

class SettingSeederTest extends TestCase
{
    use ActsAsStaff;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('public');
    }

    private function value(string $group, string $key): mixed
    {
        return Setting::query()->where('group', $group)->where('key', $key)->first()?->value;
    }

    public function test_bundled_client_images_are_uploaded_once(): void
    {
        $this->seed(SettingSeeder::class);

        $paths = [];
        foreach (['logo_light', 'logo_icon', 'favicon'] as $key) {
            $paths[$key] = $this->value('identity', $key);
            $this->assertIsString($paths[$key], "identity.{$key} was not seeded");
            $this->assertStringStartsWith('settings/', $paths[$key]);
            Storage::disk('public')->assertExists($paths[$key]);
        }
        $files = count(Storage::disk('public')->allFiles());

        $this->seed(SettingSeeder::class);

        foreach ($paths as $key => $path) {
            $this->assertSame($path, $this->value('identity', $key), "identity.{$key} was re-uploaded");
        }
        $this->assertCount($files, Storage::disk('public')->allFiles());
    }

    public function test_an_admin_image_and_an_admin_removed_image_are_never_overwritten(): void
    {
        Setting::query()->create(['group' => 'identity', 'key' => 'logo_icon', 'value' => 'settings/admin-icon.png']);
        Setting::query()->create(['group' => 'identity', 'key' => 'favicon', 'value' => null]);

        $this->seed(SettingSeeder::class);

        $this->assertSame('settings/admin-icon.png', $this->value('identity', 'logo_icon'));
        // A null row means the admin removed the image: re-seeding must not bring the client image back.
        $this->assertNull($this->value('identity', 'favicon'));
        $this->assertDatabaseHas('settings', ['group' => 'identity', 'key' => 'favicon']);
        $this->assertSame(1, Setting::query()->where('group', 'identity')->where('key', 'favicon')->count());
        $this->assertIsString($this->value('identity', 'logo_light'));
    }

    public function test_every_new_key_is_seeded_with_todays_copy(): void
    {
        $this->seed(SettingSeeder::class);

        $this->assertSame('EGP', $this->value('platform', 'currency_code'));
        $this->assertSame('Africa/Cairo', $this->value('platform', 'business_timezone'));
        $this->assertSame('#C8262E', $this->value('identity', 'colors')['light']['primary']);
        // The developer's credit is fixed in the frontend; the optional client line starts empty.
        $this->assertDatabaseMissing('settings', ['group' => 'identity', 'key' => 'footer_credit']);
        foreach (['delivery_note', 'estimate_note', 'stock_label'] as $key) {
            $this->assertNotEmpty($this->value('platform', $key)['en'] ?? null, "platform.{$key}");
        }
        foreach (['page_title', 'page_subtitle', 'whatsapp_card_title', 'whatsapp_card_subtitle'] as $key) {
            $this->assertNotEmpty($this->value('contact', $key)['ar'] ?? null, "contact.{$key}");
        }
        foreach (['prescription_message', 'consultation_message', 'contact_greeting', 'order_greeting', 'order_prescription_line', 'floating_label'] as $key) {
            $this->assertNotEmpty($this->value('messaging', $key)['ar'] ?? null, "messaging.{$key}");
            $this->assertNotEmpty($this->value('messaging', $key)['en'] ?? null, "messaging.{$key}");
        }
        $this->assertStringContainsString('{number}', $this->value('messaging', 'order_greeting')['ar']);
        $this->assertTrue($this->value('privacy', 'consent_enabled'));
        $this->assertSame('privacy-policy', $this->value('privacy', 'policy_page'));
        $this->assertCount(4, $this->value('navigation', 'header_links')['items']);
        $this->assertCount(2, $this->value('navigation', 'footer_columns')['items']);
        $this->assertCount(7, $this->value('home', 'sections_order'));
        $this->assertSame(8, $this->value('home', 'offers_section')['limit']);
        $this->assertSame('best_sellers', $this->value('home', 'products_section')['sort']);

        $footer = json_encode($this->value('navigation', 'footer_columns'));
        $this->assertStringNotContainsString('/admin', (string) $footer);
    }

    public function test_seeded_values_pass_the_admin_validation(): void
    {
        $this->seedRoles();
        $this->seed(PageSeeder::class);
        $this->seed(SettingSeeder::class);
        $super = $this->superAdmin();

        $groups = [
            'navigation' => ['header_links', 'footer_columns'],
            'messaging' => ['prescription_message', 'consultation_message', 'contact_greeting', 'order_greeting', 'order_prescription_line', 'floating_label'],
            'privacy' => ['consent_enabled', 'consent_text', 'accept_label', 'decline_label', 'policy_page'],
            'platform' => ['currency_code', 'business_timezone', 'delivery_note', 'estimate_note', 'stock_label'],
            'contact' => ['page_title', 'page_subtitle', 'whatsapp_card_title', 'whatsapp_card_subtitle'],
            'home' => ['sections_order', 'offers_section', 'products_section'],
        ];

        foreach ($groups as $group => $keys) {
            $payload = [];
            foreach ($keys as $key) {
                $payload[$key] = $this->value($group, $key);
            }

            $this->as($super)->postJson("/api/v1/admin/settings/{$group}", $payload)->assertOk();
        }
    }

    public function test_reseeding_never_overwrites_admin_edits_of_new_keys(): void
    {
        Setting::query()->create(['group' => 'platform', 'key' => 'currency_code', 'value' => 'USD']);
        Setting::query()->create(['group' => 'messaging', 'key' => 'floating_label', 'value' => ['ar' => 'مخصص']]);

        $this->seed(SettingSeeder::class);

        $this->assertSame('USD', $this->value('platform', 'currency_code'));
        $this->assertSame(['ar' => 'مخصص'], $this->value('messaging', 'floating_label'));
    }
}
