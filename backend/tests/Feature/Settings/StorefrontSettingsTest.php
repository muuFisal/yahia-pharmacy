<?php

namespace Tests\Feature\Settings;

use App\Models\Language;
use App\Models\Setting;
use App\Services\Settings\SettingService;
use App\Support\Branding;
use Database\Seeders\SettingSeeder;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Tests\Concerns\ActsAsStaff;
use Tests\TestCase;

class StorefrontSettingsTest extends TestCase
{
    use ActsAsStaff;

    private const URL = '/api/v1/storefront/settings';

    protected function setUp(): void
    {
        parent::setUp();
        $this->seedRoles();
        Storage::fake('public');
        $this->seed(SettingSeeder::class);
    }

    public function test_public_payload_has_no_full_translation_maps_and_respects_locale(): void
    {
        $en = $this->withHeaders(['Accept-Language' => 'en'])->getJson(self::URL)->assertOk();
        $en->assertJsonPath('data.identity.brand_name_display', 'Yahia Pharmacy')
            ->assertJsonPath('data.platform.currency_label_display', 'EGP')
            ->assertJsonPath('data.announcement.enabled', true)
            ->assertJsonCount(4, 'data.announcement.items_display')
            ->assertJsonPath('data.identity.colors.light.primary', '#C8262E')
            ->assertJsonPath('data.identity.font', 'cairo')
            ->assertJsonPath('data.identity.logo_dark_url', null);
        $this->assertStringContainsString('/storage/settings/', (string) $en->json('data.identity.logo_light_url'));

        $ar = $this->withHeaders(['Accept-Language' => 'ar'])->getJson(self::URL)->assertOk();
        $ar->assertJsonPath('data.identity.brand_name_display', 'صيدلية يحيى');

        $data = $en->json('data');
        foreach (['brand_name', 'short_description', 'tagline', 'address', 'working_hours', 'currency_label', 'items', 'pages'] as $mapKey) {
            foreach ($data as $section) {
                $this->assertArrayNotHasKey($mapKey, $section, "{$mapKey} map leaked to the public payload");
            }
        }
        $this->assertSame(['identity', 'contact', 'seo', 'platform', 'announcement', 'home', 'navigation', 'messaging', 'privacy'], array_keys($data));
        $this->assertSame(['home', 'products', 'about', 'contact', 'faq'], array_keys($data['seo']['pages_display']));
    }

    public function test_home_is_resolved_per_locale_without_translation_maps(): void
    {
        $en = $this->withHeaders(['Accept-Language' => 'en'])->getJson(self::URL)->assertOk();
        $en->assertJsonPath('data.home.hero.title_line1', 'Your Health & Family Well-being')
            ->assertJsonPath('data.home.hero.visible', true)
            ->assertJsonCount(3, 'data.home.hero.highlights')
            ->assertJsonPath('data.home.hero_image_url', null)
            ->assertJsonPath('data.home.about_image_url', null)
            ->assertJsonPath('data.home.trust_features.items.3.icon', 'chat')
            ->assertJsonPath('data.home.about.stats.0.label', 'Authentic Products')
            ->assertJsonPath('data.home.categories_section.title', 'Pharmacy Categories & Departments')
            ->assertJsonPath('data.home.offers_section.badge', 'Up to 35% OFF')
            ->assertJsonPath('data.home.products_section.cta_label', 'View All Products');
        $this->assertSame(['hero', 'hero_image_url', 'prescription_banner', 'trust_features', 'about', 'about_image_url', 'categories_section', 'offers_section', 'products_section', 'sections_order'], array_keys($en->json('data.home')));

        $this->withHeaders(['Accept-Language' => 'ar'])->getJson(self::URL)
            ->assertJsonPath('data.home.hero.title_line1', 'صحتك وسلامة عائلتك');

        $this->assertStringNotContainsString('"ar":', json_encode($en->json('data.home')));
        $this->assertIsString($en->json('data.home.hero.badge'));
    }

    public function test_home_cache_is_cleared_after_update(): void
    {
        $this->withHeaders(['Accept-Language' => 'en'])->getJson(self::URL)->assertJsonPath('data.home.prescription_banner.pill', 'Instant Prescription Service');

        $this->as($this->superAdmin())->postJson('/api/v1/admin/settings/home', ['prescription_banner' => ['pill' => ['ar' => 'جديد', 'en' => 'Fresh pill']]])->assertOk();

        $this->flushHeaders()->withHeaders(['Accept-Language' => 'en'])->getJson(self::URL)
            ->assertJsonPath('data.home.prescription_banner.pill', 'Fresh pill')
            ->assertJsonPath('data.home.prescription_banner.checks', []);
    }

    public function test_tagline_is_public_per_locale_and_validated(): void
    {
        $this->withHeaders(['Accept-Language' => 'en'])->getJson(self::URL)->assertJsonPath('data.identity.tagline_display', 'Dr. Youssef Yahia');
        $this->withHeaders(['Accept-Language' => 'ar'])->getJson(self::URL)->assertJsonPath('data.identity.tagline_display', 'د/ يوسف يحيى');

        $admin = $this->superAdmin();
        $this->as($admin)->postJson('/api/v1/admin/settings/identity', ['tagline' => ['ar' => str_repeat('ا', 81)]])
            ->assertStatus(422)->assertJsonValidationErrors(['tagline.ar']);
        $this->as($admin)->postJson('/api/v1/admin/settings/identity', ['tagline' => ['ar' => '', 'en' => '']])->assertOk();

        $this->flushHeaders()->withHeaders(['Accept-Language' => 'en'])->getJson(self::URL)->assertJsonPath('data.identity.tagline_display', '');
    }

    public function test_seeder_fills_an_all_blank_tagline_but_keeps_admin_values(): void
    {
        Setting::query()->where(['group' => 'identity', 'key' => 'tagline'])->update(['value' => json_encode(['ar' => '', 'en' => ' '])]);
        $this->seed(SettingSeeder::class);
        $this->assertSame('Dr. Youssef Yahia', Setting::query()->where(['group' => 'identity', 'key' => 'tagline'])->first()->value['en']);

        Setting::query()->where(['group' => 'identity', 'key' => 'tagline'])->update(['value' => json_encode(['ar' => 'مخصص'])]);
        $this->seed(SettingSeeder::class);
        $this->assertSame(['ar' => 'مخصص'], Setting::query()->where(['group' => 'identity', 'key' => 'tagline'])->first()->value);
    }

    public function test_public_cache_expires_after_a_day_even_without_an_explicit_clear(): void
    {
        $this->withHeaders(['Accept-Language' => 'ar'])->getJson(self::URL)->assertJsonPath('data.identity.brand_name_display', 'صيدلية يحيى');
        Setting::query()->where(['group' => 'identity', 'key' => 'brand_name'])->update(['value' => json_encode(['ar' => 'اسم جديد'])]);

        $this->withHeaders(['Accept-Language' => 'ar'])->getJson(self::URL)->assertJsonPath('data.identity.brand_name_display', 'صيدلية يحيى');

        $this->travel(25)->hours();
        $this->withHeaders(['Accept-Language' => 'ar'])->getJson(self::URL)->assertJsonPath('data.identity.brand_name_display', 'اسم جديد');
    }

    public function test_settings_endpoint_query_budget_cold_and_warm(): void
    {
        $count = function (): int {
            DB::flushQueryLog();
            DB::enableQueryLog();
            $this->getJson(self::URL)->assertOk();
            $n = count(DB::getQueryLog());
            DB::disableQueryLog();

            return $n;
        };

        app(SettingService::class)->clearCache();
        $cold = $count();
        $warm = $count();

        $this->assertLessThanOrEqual(6, $cold, "cold settings payload used {$cold} queries");
        $this->assertSame(0, $warm, "warm settings payload used {$warm} queries");
    }

    public function test_unsupported_locale_falls_back_to_default(): void
    {
        $this->withHeaders(['Accept-Language' => 'fr'])->getJson(self::URL)->assertOk()
            ->assertJsonPath('data.identity.brand_name_display', 'صيدلية يحيى');
    }

    public function test_missing_translation_falls_back_to_default_locale(): void
    {
        $super = $this->superAdmin();
        $this->as($super)->postJson('/api/v1/admin/settings/contact', ['address' => ['ar' => 'القاهرة']])->assertOk();

        $this->withHeaders(['Accept-Language' => 'en'])->getJson(self::URL)->assertOk()
            ->assertJsonPath('data.contact.address_display', 'القاهرة');
    }

    public function test_cache_is_cleared_after_update(): void
    {
        $super = $this->superAdmin();
        $this->withHeaders(['Accept-Language' => 'en'])->getJson(self::URL)->assertJsonPath('data.identity.brand_name_display', 'Yahia Pharmacy');
        $this->withHeaders(['Accept-Language' => 'ar'])->getJson(self::URL)->assertJsonPath('data.identity.brand_name_display', 'صيدلية يحيى');

        $this->as($super)->postJson('/api/v1/admin/settings/identity', ['brand_name' => ['ar' => 'يحيى فارما', 'en' => 'Yahia Pharma']])->assertOk();

        $this->flushHeaders()->withHeaders(['Accept-Language' => 'en'])->getJson(self::URL)->assertJsonPath('data.identity.brand_name_display', 'Yahia Pharma');
        $this->withHeaders(['Accept-Language' => 'ar'])->getJson(self::URL)->assertJsonPath('data.identity.brand_name_display', 'يحيى فارما');
    }

    public function test_cache_is_cleared_when_a_language_changes(): void
    {
        $this->withHeaders(['Accept-Language' => 'en'])->getJson(self::URL)->assertOk();
        Setting::where('key', 'brand_name')->update(['value' => json_encode(['ar' => 'جديد', 'en' => 'Fresh'])]);
        // Still cached.
        $this->getJson(self::URL)->assertJsonPath('data.identity.brand_name_display', 'Yahia Pharmacy');

        Language::where('code', 'fr')->first()->update(['is_active' => true]);

        $this->flushHeaders()->withHeaders(['Accept-Language' => 'en'])->getJson(self::URL)->assertJsonPath('data.identity.brand_name_display', 'Fresh');
    }

    public function test_public_endpoint_query_count_is_constant_when_cached(): void
    {
        $this->getJson(self::URL)->assertOk(); // warm

        [$response, $count] = $this->countQueries(fn () => $this->getJson(self::URL));
        $response->assertOk();
        $this->assertSame(0, $count, 'cached settings must not hit the database');
    }

    public function test_cold_query_count_is_constant_regardless_of_row_count(): void
    {
        DB::flushQueryLog();
        DB::enableQueryLog();
        $this->getJson(self::URL)->assertOk();
        $settingsQueries = collect(DB::getQueryLog())->filter(fn (array $q) => str_contains($q['query'], '"settings"') || str_contains($q['query'], '`settings`'))->count();
        DB::disableQueryLog();

        $this->assertSame(1, $settingsQueries);
    }

    public function test_endpoint_is_public_and_never_exposes_admin_only_fields(): void
    {
        $body = $this->getJson(self::URL)->assertOk()->getContent();

        $this->assertStringNotContainsString('updated_by', $body);
        $this->assertStringNotContainsString('"id"', $body);
    }

    public function test_branding_uses_the_stored_brand_name_with_fallback(): void
    {
        $this->assertSame('Yahia Pharmacy', Branding::name('en'));
        $this->assertSame('صيدلية يحيى', Branding::name('ar'));

        Setting::query()->delete();
        $this->assertSame(__('auth.brand', [], 'en'), Branding::name('en'));
    }

    public function test_seeder_is_idempotent(): void
    {
        $count = Setting::count();
        $this->seed(SettingSeeder::class);
        $this->assertSame($count, Setting::count());
    }

    public function test_payload_cached_under_an_old_version_is_never_served_after_clear(): void
    {
        $service = app(SettingService::class);
        $service->publicPayload('en'); // cached under version 1

        Setting::where('key', 'brand_name')->update(['value' => json_encode(['ar' => 'جديد', 'en' => 'Fresh'])]);
        $this->assertSame('Yahia Pharmacy', $service->publicPayload('en')['identity']['brand_name_display']);

        $service->clearCache();

        $this->assertSame('Fresh', $service->publicPayload('en')['identity']['brand_name_display']);
        $this->assertSame('جديد', $service->publicPayload('ar')['identity']['brand_name_display']);
    }

    public function test_update_refreshes_every_locale_variant(): void
    {
        $super = $this->superAdmin();
        $this->withHeaders(['Accept-Language' => 'ar'])->getJson(self::URL);
        $this->withHeaders(['Accept-Language' => 'en'])->getJson(self::URL);

        $this->as($super)->postJson('/api/v1/admin/settings/identity', ['brand_name' => ['ar' => 'أ', 'en' => 'B']])->assertOk();

        $this->flushHeaders()->withHeaders(['Accept-Language' => 'ar'])->getJson(self::URL)->assertJsonPath('data.identity.brand_name_display', 'أ');
        $this->withHeaders(['Accept-Language' => 'en'])->getJson(self::URL)->assertJsonPath('data.identity.brand_name_display', 'B');
    }

    public function test_empty_public_social_map_is_a_json_object(): void
    {
        $this->assertStringContainsString('"social":{}', $this->getJson(self::URL)->getContent());
    }

    public function test_a_serializing_cache_store_serves_the_same_payload_cold_and_warm(): void
    {
        // Production caches in a serializing store (database); the array store used by tests hides unserialize issues.
        config(['cache.default' => 'database']);
        Cache::forgetDriver('database');
        Cache::store('database')->flush();

        $cold = $this->getJson(self::URL)->assertOk();
        $warm = $this->getJson(self::URL)->assertOk();

        $this->assertStringContainsString('"social":{}', $warm->getContent());
        $this->assertStringNotContainsString('__PHP_Incomplete_Class', $warm->getContent());
        $this->assertSame($cold->getContent(), $warm->getContent());
        $this->assertSame($cold->headers->get('ETag'), $warm->headers->get('ETag'), 'a stable ETag needs a stable body');
    }

    public function test_reseeding_keeps_admin_edits(): void
    {
        Setting::where('key', 'brand_name')->update(['value' => json_encode(['ar' => 'معدل', 'en' => 'Edited'])]);

        $this->seed(SettingSeeder::class);

        $this->assertSame('Edited', Setting::where('key', 'brand_name')->first()->value['en']);
    }
}
