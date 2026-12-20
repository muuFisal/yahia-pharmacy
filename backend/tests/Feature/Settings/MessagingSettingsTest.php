<?php

namespace Tests\Feature\Settings;

use App\Models\Admin;
use App\Models\Permission;
use App\Models\Role;
use App\Models\Setting;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\Concerns\ActsAsStaff;
use Tests\TestCase;

class MessagingSettingsTest extends TestCase
{
    use ActsAsStaff;

    private const URL = '/api/v1/admin/settings/messaging';

    protected function setUp(): void
    {
        parent::setUp();
        $this->seedRoles();
    }

    public function test_templates_round_trip_with_their_allowed_placeholders(): void
    {
        $super = $this->superAdmin();

        $this->as($super)->postJson(self::URL, [
            'prescription_message' => ['ar' => "روشتة {brand}\n\nمرفق", 'en' => 'Prescription for {brand}'],
            'consultation_message' => ['ar' => 'استشارة {brand}'],
            'contact_greeting' => ['ar' => 'مرحبا من {brand}، أنا {name}', 'en' => 'Hi {brand}, I am {name}'],
            'order_greeting' => ['ar' => 'طلب رقم *{number}* من {brand}', 'en' => 'Order *{number}*'],
            'order_prescription_line' => ['ar' => 'بعض المنتجات تحتاج روشتة', 'en' => 'Some items need a prescription'],
            'floating_label' => ['ar' => 'تحدث معنا', 'en' => 'Chat with us'],
        ])->assertOk()
            ->assertJsonPath('data.contact_greeting.en', 'Hi {brand}, I am {name}')
            ->assertJsonPath('data.order_greeting.ar', 'طلب رقم *{number}* من {brand}');

        $this->getJson('/api/v1/storefront/settings', ['Accept-Language' => 'en'])->assertOk()
            ->assertJsonPath('data.messaging.prescription_message_display', 'Prescription for {brand}')
            ->assertJsonPath('data.messaging.consultation_message_display', 'استشارة {brand}')
            ->assertJsonPath('data.messaging.order_greeting_display', 'Order *{number}*')
            ->assertJsonPath('data.messaging.floating_label_display', 'Chat with us');
    }

    /** @return array<string, array{0: string, 1: string}> */
    public static function unknownPlaceholders(): array
    {
        return [
            'name in prescription' => ['prescription_message', 'روشتة {name}'],
            'number in consultation' => ['consultation_message', 'استشارة {number}'],
            'phone in contact greeting' => ['contact_greeting', 'مرحبا {brand} {phone}'],
            'name in order greeting' => ['order_greeting', 'طلب {number} {name}'],
            'brand in order prescription line' => ['order_prescription_line', 'روشتة {brand}'],
            'any placeholder in floating label' => ['floating_label', 'تحدث {brand}'],
            'double braces' => ['prescription_message', 'روشتة {{brand}}'],
            'stray opening brace' => ['contact_greeting', 'مرحبا {brand'],
            'stray closing brace' => ['order_greeting', 'طلب number}'],
            'empty placeholder' => ['prescription_message', 'روشتة {}'],
            'html' => ['consultation_message', '<b>استشارة</b>'],
        ];
    }

    #[DataProvider('unknownPlaceholders')]
    public function test_message_templates_reject_unknown_placeholders(string $key, string $template): void
    {
        $this->as($this->superAdmin())->postJson(self::URL, [$key => ['ar' => $template]])
            ->assertStatus(422)->assertJsonValidationErrors(["{$key}.ar"], 'errors');

        $this->assertDatabaseMissing('settings', ['group' => 'messaging']);
    }

    public function test_templates_are_bounded_and_limited_to_active_locales(): void
    {
        $super = $this->superAdmin();

        $this->as($super)->postJson(self::URL, ['floating_label' => ['ar' => str_repeat('x', 41)]])
            ->assertStatus(422)->assertJsonValidationErrors(['floating_label.ar'], 'errors');
        $this->as($super)->postJson(self::URL, ['prescription_message' => ['ar' => str_repeat('x', 1001)]])
            ->assertStatus(422)->assertJsonValidationErrors(['prescription_message.ar'], 'errors');
        $this->as($super)->postJson(self::URL, ['order_greeting' => ['zz' => 'x']])->assertStatus(422);
    }

    public function test_messaging_is_empty_when_unseeded(): void
    {
        $this->getJson('/api/v1/storefront/settings')->assertOk()
            ->assertJsonPath('data.messaging.prescription_message_display', '')
            ->assertJsonPath('data.messaging.order_greeting_display', '')
            ->assertJsonPath('data.messaging.floating_label_display', '');
    }

    public function test_settings_messaging_permission_is_enforced(): void
    {
        $payload = ['floating_label' => ['ar' => 'x']];
        $this->postJson(self::URL, $payload)->assertStatus(401);

        $other = $this->staffWith(['settings.contact.view', 'settings.contact.update']);
        $this->as($other)->getJson(self::URL)->assertStatus(403);
        $this->as($other)->postJson(self::URL, $payload)->assertStatus(403);

        $viewer = $this->staffWith(['settings.messaging.view']);
        $this->as($viewer)->getJson(self::URL)->assertOk();
        $this->as($viewer)->postJson(self::URL, $payload)->assertStatus(403);

        $this->assertSame(0, Setting::where('group', 'messaging')->count());
    }

    /** @param  list<string>  $permissions */
    private function staffWith(array $permissions): Admin
    {
        $admin = Admin::factory()->create();
        $role = Role::create(['name' => 'r-'.uniqid(), 'display_name' => ['ar' => 'x', 'en' => 'x'], 'is_system' => false, 'is_super_admin' => false]);
        $role->permissions()->sync(Permission::whereIn('name', $permissions)->pluck('id')->all());
        $admin->roles()->attach($role->id);
        $admin->forgetPermissionCache();

        return $admin;
    }
}
