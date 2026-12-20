<?php

namespace Tests\Feature\Settings;

use App\Models\Admin;
use App\Models\Page;
use App\Models\Permission;
use App\Models\Role;
use App\Models\Setting;
use App\Services\Content\PageService;
use Tests\Concerns\ActsAsStaff;
use Tests\TestCase;

class PrivacySettingsTest extends TestCase
{
    use ActsAsStaff;

    private const URL = '/api/v1/admin/settings/privacy';

    protected function setUp(): void
    {
        parent::setUp();
        $this->seedRoles();
        Page::create(['slug' => 'privacy-policy', 'title' => ['ar' => 'الخصوصية'], 'content' => ['ar' => '<p>x</p>'], 'is_published' => true, 'is_system' => true]);
        Page::create(['slug' => 'draft-page', 'title' => ['ar' => 'مسودة'], 'content' => ['ar' => '<p>x</p>'], 'is_published' => false]);
    }

    public function test_consent_settings_round_trip_and_reach_the_public_payload(): void
    {
        $super = $this->superAdmin();

        $this->as($super)->postJson(self::URL, [
            'consent_enabled' => true,
            'consent_text' => ['ar' => 'نستخدم ملفات تعريف الارتباط', 'en' => 'We use cookies'],
            'accept_label' => ['ar' => 'موافق', 'en' => 'Accept'],
            'decline_label' => ['ar' => 'رفض', 'en' => 'Decline'],
            'policy_page' => 'privacy-policy',
        ])->assertOk()
            ->assertJsonPath('data.consent_enabled', true)
            ->assertJsonPath('data.consent_text.en', 'We use cookies')
            ->assertJsonPath('data.policy_page', 'privacy-policy');

        $this->getJson('/api/v1/storefront/settings', ['Accept-Language' => 'en'])->assertOk()
            ->assertJsonPath('data.privacy.consent_enabled', true)
            ->assertJsonPath('data.privacy.consent_text_display', 'We use cookies')
            ->assertJsonPath('data.privacy.accept_label_display', 'Accept')
            ->assertJsonPath('data.privacy.decline_label_display', 'Decline')
            ->assertJsonPath('data.privacy.policy_page', 'privacy-policy');

        $this->as($super)->postJson(self::URL, ['policy_page' => null])->assertOk()->assertJsonPath('data.policy_page', null);
        $this->getJson('/api/v1/storefront/settings')->assertJsonPath('data.privacy.policy_path', null);
    }

    public function test_policy_path_follows_the_live_page(): void
    {
        $super = $this->superAdmin();
        $page = Page::create(['slug' => 'cookie-policy', 'title' => ['ar' => 'الكوكيز'], 'content' => ['ar' => '<p>x</p>'], 'is_published' => true]);

        $this->as($super)->postJson(self::URL, ['policy_page' => 'privacy-policy'])->assertOk();
        $this->getJson('/api/v1/storefront/settings')->assertJsonPath('data.privacy.policy_path', '/privacy');

        $this->as($super)->postJson(self::URL, ['policy_page' => 'cookie-policy'])->assertOk();
        $this->getJson('/api/v1/storefront/settings')->assertJsonPath('data.privacy.policy_path', '/pages/cookie-policy');

        app(PageService::class)->update($page->id, ['is_published' => false], $super);
        $this->getJson('/api/v1/storefront/settings')
            ->assertJsonPath('data.privacy.policy_page', 'cookie-policy')
            ->assertJsonPath('data.privacy.policy_path', null);
    }

    public function test_policy_page_must_be_a_published_cms_slug(): void
    {
        foreach (['draft-page', 'missing', '/privacy', 'javascript:alert(1)', str_repeat('a', 201)] as $slug) {
            $this->as($this->superAdmin())->postJson(self::URL, ['policy_page' => $slug])
                ->assertStatus(422)->assertJsonValidationErrors(['policy_page'], 'errors');
        }

        $this->assertDatabaseMissing('settings', ['group' => 'privacy']);
    }

    public function test_consent_copy_is_plain_and_bounded(): void
    {
        $super = $this->superAdmin();

        $this->as($super)->postJson(self::URL, ['consent_text' => ['ar' => str_repeat('x', 301)]])
            ->assertStatus(422)->assertJsonValidationErrors(['consent_text.ar'], 'errors');
        $this->as($super)->postJson(self::URL, ['consent_text' => ['ar' => '<script>x</script>']])
            ->assertStatus(422)->assertJsonValidationErrors(['consent_text.ar'], 'errors');
        $this->as($super)->postJson(self::URL, ['accept_label' => ['ar' => str_repeat('x', 41)]])
            ->assertStatus(422)->assertJsonValidationErrors(['accept_label.ar'], 'errors');
        $this->as($super)->postJson(self::URL, ['consent_enabled' => 'maybe'])
            ->assertStatus(422)->assertJsonValidationErrors(['consent_enabled'], 'errors');
    }

    public function test_consent_is_off_and_copy_is_empty_when_unseeded(): void
    {
        $this->getJson('/api/v1/storefront/settings')->assertOk()
            ->assertJsonPath('data.privacy.consent_enabled', false)
            ->assertJsonPath('data.privacy.consent_text_display', '')
            ->assertJsonPath('data.privacy.policy_page', null)
            ->assertJsonPath('data.privacy.policy_path', null);
    }

    public function test_settings_privacy_permission_is_enforced(): void
    {
        $payload = ['consent_enabled' => true];
        $this->postJson(self::URL, $payload)->assertStatus(401);

        $other = $this->staffWith(['settings.seo.view', 'settings.seo.update']);
        $this->as($other)->getJson(self::URL)->assertStatus(403);
        $this->as($other)->postJson(self::URL, $payload)->assertStatus(403);

        $viewer = $this->staffWith(['settings.privacy.view']);
        $this->as($viewer)->getJson(self::URL)->assertOk();
        $this->as($viewer)->postJson(self::URL, $payload)->assertStatus(403);

        $this->assertSame(0, Setting::where('group', 'privacy')->count());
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
