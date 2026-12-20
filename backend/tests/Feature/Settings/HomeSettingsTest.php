<?php

namespace Tests\Feature\Settings;

use App\Models\Admin;
use App\Models\Permission;
use App\Models\Role;
use App\Models\Setting;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\Concerns\ActsAsStaff;
use Tests\TestCase;

class HomeSettingsTest extends TestCase
{
    use ActsAsStaff;

    private const URL = '/api/v1/admin/settings/home';

    protected function setUp(): void
    {
        parent::setUp();
        $this->seedRoles();
        Storage::fake('public');
    }

    /** @return array<string, mixed> */
    private function heroPayload(): array
    {
        return [
            'visible' => true,
            'badge' => ['ar' => 'شارة', 'en' => 'Badge'],
            'title_line1' => ['ar' => 'سطر 1', 'en' => 'Line 1'],
            'highlights' => [
                ['icon' => 'electric_moped', 'title' => ['ar' => 'توصيل', 'en' => 'Delivery'], 'subtitle' => ['ar' => 'سريع']],
                ['icon' => 'verified', 'title' => ['ar' => 'أصلي']],
            ],
            'trusted_value' => '+25,000',
        ];
    }

    public function test_home_group_round_trip_with_lists(): void
    {
        $super = $this->superAdmin();

        $this->as($super)->postJson(self::URL, [
            'hero' => $this->heroPayload(),
            'trust_features' => ['visible' => false, 'items' => [['icon' => 'chat', 'title' => ['ar' => 'واتساب'], 'description' => ['ar' => 'وصف']]]],
        ])->assertOk()
            ->assertJsonPath('data.hero.highlights.0.title.en', 'Delivery')
            ->assertJsonPath('data.hero.highlights.1.subtitle', [])
            ->assertJsonPath('data.trust_features.visible', false);

        $this->as($super)->getJson(self::URL)->assertOk()
            ->assertJsonPath('data.hero.badge.ar', 'شارة')
            ->assertJsonPath('data.hero.trusted_value', '+25,000')
            ->assertJsonCount(2, 'data.hero.highlights')
            ->assertJsonPath('data.hero.highlights.1.icon', 'verified')
            ->assertJsonPath('data.hero_image_url', null);

        $raw = $this->as($super)->getJson(self::URL)->getContent();
        $this->assertStringContainsString('"subtitle":{}', $raw);
    }

    public function test_multipart_nested_fields_are_accepted(): void
    {
        $super = $this->superAdmin();

        $this->as($super)->post(self::URL, [
            'hero' => [
                'visible' => '1',
                'badge' => ['ar' => 'شارة', 'en' => 'Badge'],
                'highlights' => [['icon' => 'schedule', 'title' => ['ar' => 'خدمة', 'en' => 'Service']]],
            ],
            'hero_image' => UploadedFile::fake()->image('hero.png', 50, 50),
        ], ['Accept' => 'application/json'])->assertOk()
            ->assertJsonPath('data.hero.badge.en', 'Badge')
            ->assertJsonPath('data.hero.highlights.0.icon', 'schedule');

        $this->assertNotNull(Setting::where('group', 'home')->where('key', 'hero_image')->first()?->value);
    }

    public function test_catalog_sections_validate_normalize_and_reach_the_public_payload(): void
    {
        $super = $this->superAdmin();

        $this->as($super)->postJson(self::URL, [
            'categories_section' => ['pill' => ['ar' => 'الأقسام'], 'title' => ['ar' => 'أقسامنا', 'en' => 'Our categories'], 'evil' => 'x'],
            'offers_section' => ['visible' => false, 'title' => ['ar' => 'عروض'], 'badge' => ['ar' => 'خصم']],
            'products_section' => ['title' => ['ar' => 'منتجات'], 'cta_label' => ['ar' => 'الكل', 'en' => 'All']],
        ])->assertOk()
            ->assertJsonPath('data.categories_section.title.en', 'Our categories')
            ->assertJsonPath('data.categories_section.visible', true)
            ->assertJsonPath('data.offers_section.visible', false)
            ->assertJsonPath('data.products_section.cta_label.en', 'All');

        $stored = Setting::where('group', 'home')->where('key', 'categories_section')->firstOrFail()->value;
        $this->assertArrayNotHasKey('evil', $stored);

        $this->getJson('/api/v1/storefront/settings', ['Accept-Language' => 'en'])->assertOk()
            ->assertJsonPath('data.home.categories_section.title', 'Our categories')
            ->assertJsonPath('data.home.offers_section.visible', false)
            ->assertJsonPath('data.home.offers_section.badge', 'خصم')
            ->assertJsonPath('data.home.products_section.cta_label', 'All');
    }

    public function test_catalog_sections_enforce_limits_and_plain_text(): void
    {
        $super = $this->superAdmin();

        $this->as($super)->postJson(self::URL, ['categories_section' => ['title' => ['ar' => str_repeat('x', 121)]]])
            ->assertStatus(422)->assertJsonValidationErrors(['categories_section.title.ar'], 'errors');
        $this->as($super)->postJson(self::URL, ['offers_section' => ['badge' => ['ar' => str_repeat('x', 41)]]])
            ->assertStatus(422)->assertJsonValidationErrors(['offers_section.badge.ar'], 'errors');
        $this->as($super)->postJson(self::URL, ['products_section' => ['cta_label' => ['ar' => '<b>x</b>']]])
            ->assertStatus(422)->assertJsonValidationErrors(['products_section.cta_label.ar'], 'errors');
        $this->as($super)->postJson(self::URL, ['products_section' => ['subtitle' => ['ar' => str_repeat('x', 301)]]])
            ->assertStatus(422)->assertJsonValidationErrors(['products_section.subtitle.ar'], 'errors');
    }

    public function test_rejects_list_over_max_items(): void
    {
        $items = array_fill(0, 5, ['icon' => 'chat', 'title' => ['ar' => 'x']]);

        $this->as($this->superAdmin())->postJson(self::URL, ['hero' => ['highlights' => $items]])
            ->assertStatus(422)->assertJsonValidationErrors(['hero.highlights'], 'errors');
        $this->assertDatabaseCount('settings', 0);
    }

    public function test_rejects_html_in_translatable_leaves(): void
    {
        $this->as($this->superAdmin())->postJson(self::URL, [
            'hero' => ['highlights' => [['title' => ['ar' => '<script>alert(1)</script>']]]],
        ])->assertStatus(422)->assertJsonValidationErrors(['hero.highlights.0.title.ar'], 'errors');

        $this->as($this->superAdmin())->postJson(self::URL, ['about' => ['years_value' => '<b>12</b>']])
            ->assertStatus(422)->assertJsonValidationErrors(['about.years_value'], 'errors');
    }

    public function test_rejects_invalid_icon_name(): void
    {
        foreach (['Bad Icon', 'icon"><script>', str_repeat('a', 41), 'UPPER'] as $icon) {
            $this->as($this->superAdmin())->postJson(self::URL, ['trust_features' => ['items' => [['icon' => $icon, 'title' => ['ar' => 'x']]]]])
                ->assertStatus(422)->assertJsonValidationErrors(['trust_features.items.0.icon'], 'errors');
        }
    }

    public function test_rejects_inactive_locale_and_oversized_text(): void
    {
        $this->as($this->superAdmin())->postJson(self::URL, ['hero' => ['badge' => ['zz' => 'x']]])->assertStatus(422);
        $this->as($this->superAdmin())->postJson(self::URL, ['hero' => ['badge' => ['ar' => str_repeat('x', 61)]]])
            ->assertStatus(422)->assertJsonValidationErrors(['hero.badge.ar'], 'errors');
    }

    public function test_unknown_keys_are_dropped(): void
    {
        $super = $this->superAdmin();

        $this->as($super)->postJson(self::URL, [
            'hero' => ['badge' => ['ar' => 'شارة'], 'evil' => 'x', 'highlights' => [['icon' => 'chat', 'title' => ['ar' => 'x'], 'evil' => 'y']]],
            'not_a_key' => ['a' => 1],
        ])->assertOk();

        $stored = Setting::where('group', 'home')->where('key', 'hero')->firstOrFail()->value;
        $this->assertArrayNotHasKey('evil', $stored);
        $this->assertArrayNotHasKey('evil', $stored['highlights'][0]);
        $this->assertDatabaseMissing('settings', ['key' => 'not_a_key']);
    }

    public function test_hero_image_upload_replaces_old_file(): void
    {
        $super = $this->superAdmin();

        $this->as($super)->post(self::URL, ['hero_image' => UploadedFile::fake()->image('a.png', 50, 50)], ['Accept' => 'application/json'])->assertOk();
        $old = Setting::where('key', 'hero_image')->first()->value;
        Storage::disk('public')->assertExists($old);

        $res = $this->as($super)->post(self::URL, ['hero_image' => UploadedFile::fake()->image('b.jpg', 50, 50)], ['Accept' => 'application/json'])->assertOk();
        $new = Setting::where('key', 'hero_image')->first()->value;

        $this->assertNotSame($old, $new);
        Storage::disk('public')->assertMissing($old);
        Storage::disk('public')->assertExists($new);
        $this->assertNotNull($res->json('data.hero_image_url'));

        $this->as($super)->postJson(self::URL, ['hero_image_remove' => true])->assertOk()->assertJsonPath('data.hero_image', null);
        Storage::disk('public')->assertMissing($new);
    }

    public function test_sections_order_limits_and_sort_round_trip_and_reach_the_public_payload(): void
    {
        $super = $this->superAdmin();

        $this->as($super)->postJson(self::URL, [
            'sections_order' => ['about', 'hero', 'products_section'],
            'offers_section' => ['title' => ['ar' => 'عروض'], 'limit' => 12],
            'products_section' => ['title' => ['ar' => 'منتجات'], 'limit' => '4', 'sort' => 'newest'],
        ])->assertOk()
            ->assertJsonPath('data.sections_order', ['about', 'hero', 'products_section', 'categories_section', 'offers_section', 'prescription_banner', 'trust_features'])
            ->assertJsonPath('data.offers_section.limit', 12)
            ->assertJsonPath('data.products_section.limit', 4)
            ->assertJsonPath('data.products_section.sort', 'newest');

        $this->getJson('/api/v1/storefront/settings')->assertOk()
            ->assertJsonPath('data.home.sections_order.0', 'about')
            ->assertJsonCount(7, 'data.home.sections_order')
            ->assertJsonPath('data.home.offers_section.limit', 12)
            ->assertJsonPath('data.home.products_section.sort', 'newest');
    }

    public function test_sections_order_limits_and_sort_are_validated(): void
    {
        $super = $this->superAdmin();

        $this->as($super)->postJson(self::URL, ['sections_order' => ['hero', 'unknown']])
            ->assertStatus(422)->assertJsonValidationErrors(['sections_order.1'], 'errors');
        $this->as($super)->postJson(self::URL, ['sections_order' => ['hero', 'hero']])
            ->assertStatus(422)->assertJsonValidationErrors(['sections_order.0'], 'errors');
        $this->as($super)->postJson(self::URL, ['sections_order' => 'hero'])
            ->assertStatus(422)->assertJsonValidationErrors(['sections_order'], 'errors');
        foreach ([3, 25, 'many', 4.5] as $limit) {
            $this->as($super)->postJson(self::URL, ['offers_section' => ['limit' => $limit]])
                ->assertStatus(422)->assertJsonValidationErrors(['offers_section.limit'], 'errors');
        }
        $this->as($super)->postJson(self::URL, ['products_section' => ['sort' => 'rating']])
            ->assertStatus(422)->assertJsonValidationErrors(['products_section.sort'], 'errors');

        $this->assertDatabaseCount('settings', 0);
    }

    public function test_sections_order_defaults_to_every_known_section(): void
    {
        $this->getJson('/api/v1/storefront/settings')->assertOk()
            ->assertJsonPath('data.home.sections_order', ['hero', 'categories_section', 'offers_section', 'prescription_banner', 'products_section', 'about', 'trust_features'])
            ->assertJsonPath('data.home.offers_section.limit', null)
            ->assertJsonPath('data.home.products_section.sort', null);
    }

    public function test_settings_home_permission_is_enforced(): void
    {
        $admin = Admin::factory()->create();
        $role = Role::create(['name' => 'home-'.uniqid(), 'display_name' => ['ar' => 'x', 'en' => 'x'], 'is_system' => false, 'is_super_admin' => false]);
        $role->permissions()->sync(Permission::whereIn('name', ['settings.seo.view', 'settings.seo.update'])->pluck('id')->all());
        $admin->roles()->attach($role->id);
        $admin->forgetPermissionCache();

        $this->as($admin)->getJson(self::URL)->assertStatus(403);
        $this->as($admin)->postJson(self::URL, ['hero' => $this->heroPayload()])->assertStatus(403);
        $this->assertDatabaseMissing('settings', ['group' => 'home']);

        $viewer = Admin::factory()->create();
        $viewRole = Role::create(['name' => 'homev-'.uniqid(), 'display_name' => ['ar' => 'x', 'en' => 'x'], 'is_system' => false, 'is_super_admin' => false]);
        $viewRole->permissions()->sync(Permission::where('name', 'settings.home.view')->pluck('id')->all());
        $viewer->roles()->attach($viewRole->id);
        $viewer->forgetPermissionCache();

        $this->as($viewer)->getJson(self::URL)->assertOk();
        $this->as($viewer)->postJson(self::URL, ['hero' => $this->heroPayload()])->assertStatus(403);
    }
}
