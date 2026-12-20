<?php

namespace Tests\Feature\Settings;

use App\Models\Admin;
use App\Models\AuditLog;
use App\Models\Permission;
use App\Models\Role;
use App\Models\Setting;
use App\Repositories\Settings\SettingRepository;
use App\Settings\SettingDefinitions;
use App\Utils\ImageManager;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\Concerns\ActsAsStaff;
use Tests\TestCase;

class AdminSettingsTest extends TestCase
{
    use ActsAsStaff;

    private const BASE = '/api/v1/admin/settings';

    protected function setUp(): void
    {
        parent::setUp();
        $this->seedRoles();
        Storage::fake('public');
    }

    private function staffWith(array $permissions): Admin
    {
        $admin = Admin::factory()->create();
        $role = Role::create(['name' => 'settings-'.uniqid(), 'display_name' => ['ar' => 'إعدادات', 'en' => 'Settings'], 'is_system' => false, 'is_super_admin' => false]);
        $role->permissions()->sync(Permission::whereIn('name', $permissions)->pluck('id')->all());
        $admin->roles()->attach($role->id);
        $admin->forgetPermissionCache();

        return $admin;
    }

    public function test_identity_round_trip(): void
    {
        $super = $this->superAdmin();
        $payload = [
            'brand_name' => ['ar' => 'صيدلية يحيى', 'en' => 'Yahia Pharmacy'],
            'short_description' => ['ar' => 'وصف', 'en' => 'Desc'],
            'colors' => ['light' => ['primary' => '#112233'], 'dark' => ['primary' => '#AABBCC']],
            'font' => 'tajawal',
            'roundness' => '1rem',
        ];

        $this->as($super)->postJson(self::BASE.'/identity', $payload)->assertOk()
            ->assertJsonPath('data.brand_name.en', 'Yahia Pharmacy')
            ->assertJsonPath('data.font', 'tajawal');

        $this->as($super)->getJson(self::BASE.'/identity')->assertOk()
            ->assertJsonPath('data.colors.light.primary', '#112233')
            ->assertJsonPath('data.colors.light.secondary', SettingDefinitions::defaultColors()['light']['secondary']) // missing keys fall back to the neutral default
            ->assertJsonPath('data.colors.dark.primary', '#AABBCC')
            ->assertJsonPath('data.roundness', '1rem')
            ->assertJsonPath('data.logo_light_url', null);
    }

    public function test_contact_round_trip(): void
    {
        $super = $this->superAdmin();
        $payload = [
            'phones' => ['01012345678', '+20223456789'],
            'email' => 'info@example.com',
            'address' => ['ar' => 'القاهرة', 'en' => 'Cairo'],
            'map_url' => 'https://maps.google.com/?q=yahia',
            'working_hours' => ['ar' => '24 ساعة', 'en' => '24h'],
            'social' => ['facebook' => 'https://facebook.com/yahia', 'whatsapp' => 'https://wa.me/201012345678', 'x' => null],
        ];

        $this->as($super)->postJson(self::BASE.'/contact', $payload)->assertOk();
        $this->as($super)->getJson(self::BASE.'/contact')->assertOk()
            ->assertJsonPath('data.phones', ['01012345678', '+20223456789'])
            ->assertJsonPath('data.social.facebook', 'https://facebook.com/yahia')
            ->assertJsonMissingPath('data.social.x')
            ->assertJsonPath('data.map_url', 'https://maps.google.com/?q=yahia');
    }

    public function test_seo_round_trip(): void
    {
        $super = $this->superAdmin();
        $payload = [
            'title_template' => ['ar' => '%s | صيدلية يحيى', 'en' => '%s | Yahia Pharmacy'],
            'default_title' => ['ar' => 'صيدلية يحيى', 'en' => 'Yahia Pharmacy'],
            'default_description' => ['en' => 'Pharmacy'],
            'pages' => ['home' => ['title' => ['en' => 'Home'], 'description' => ['en' => 'Welcome']]],
            'google_analytics_id' => 'G-ABC123XYZ',
            'search_console_verification' => 'abc_DEF-123',
        ];

        $this->as($super)->postJson(self::BASE.'/seo', $payload)->assertOk();
        $this->as($super)->getJson(self::BASE.'/seo')->assertOk()
            ->assertJsonPath('data.pages.home.title.en', 'Home')
            ->assertJsonPath('data.google_analytics_id', 'G-ABC123XYZ')
            ->assertJsonPath('data.title_template.en', '%s | Yahia Pharmacy');
    }

    public function test_platform_round_trip(): void
    {
        $super = $this->superAdmin();
        $payload = [
            'orders_whatsapp_phone' => '01012345678',
            'default_delivery_fee' => 25.5,
            'min_order_amount' => '100',
            'currency_label' => ['ar' => 'ج.م', 'en' => 'EGP'],
            'orders_enabled' => false,
            'orders_disabled_message' => ['en' => 'Closed'],
        ];

        $this->as($super)->postJson(self::BASE.'/platform', $payload)->assertOk();
        $this->as($super)->getJson(self::BASE.'/platform')->assertOk()
            ->assertJsonPath('data.default_delivery_fee', '25.50')
            ->assertJsonPath('data.min_order_amount', '100.00')
            ->assertJsonPath('data.orders_enabled', false)
            ->assertJsonPath('data.orders_whatsapp_phone', '01012345678');
    }

    public function test_announcement_round_trip(): void
    {
        $super = $this->superAdmin();
        $payload = ['enabled' => true, 'items' => [['ar' => 'مرحبا', 'en' => 'Hello'], ['ar' => 'توصيل', 'en' => '']]];

        $this->as($super)->postJson(self::BASE.'/announcement', $payload)->assertOk();
        $this->as($super)->getJson(self::BASE.'/announcement')->assertOk()
            ->assertJsonPath('data.enabled', true)
            ->assertJsonCount(2, 'data.items')
            ->assertJsonPath('data.items.1', ['ar' => 'توصيل']);
    }

    /** @return array<string, array{0: string, 1: array<string, mixed>, 2: string}> */
    public static function invalidPayloads(): array
    {
        return [
            'javascript social url' => ['contact', ['social' => ['facebook' => 'javascript:alert(1)']], 'social.facebook'],
            'data social url' => ['contact', ['social' => ['instagram' => 'data:text/html,<script>']], 'social.instagram'],
            'protocol relative' => ['contact', ['social' => ['youtube' => '//evil.com']], 'social.youtube'],
            'http only social' => ['contact', ['social' => ['tiktok' => 'http://tiktok.com/x']], 'social.tiktok'],
            'whitespace trick' => ['contact', ['social' => ['x' => 'https://a.com/ javascript:alert(1)']], 'social.x'],
            'bad whatsapp' => ['contact', ['social' => ['whatsapp' => 'https://evil.com/wa.me/201']], 'social.whatsapp'],
            'javascript map url' => ['contact', ['map_url' => 'javascript:alert(1)'], 'map_url'],
            'bad phone' => ['contact', ['phones' => ['12345']], 'phones.0'],
            'too many phones' => ['contact', ['phones' => array_fill(0, 6, '01012345678')], 'phones'],
            'bad color' => ['identity', ['colors' => ['light' => ['primary' => '#zzz']]], 'colors.light.primary'],
            'short color' => ['identity', ['colors' => ['dark' => ['error' => '#FFF']]], 'colors.dark.error'],
            'bad font' => ['identity', ['font' => 'comic-sans'], 'font'],
            'bad roundness' => ['identity', ['roundness' => 'big'], 'roundness'],
            'brand without default locale' => ['identity', ['brand_name' => ['en' => 'Only EN']], 'brand_name'],
            'brand inactive locale' => ['identity', ['brand_name' => ['ar' => 'ص', 'fr' => 'x']], 'brand_name'],
            'negative fee' => ['platform', ['default_delivery_fee' => -1], 'default_delivery_fee'],
            'huge fee' => ['platform', ['default_delivery_fee' => 10001], 'default_delivery_fee'],
            'three decimals fee' => ['platform', ['default_delivery_fee' => 1.123], 'default_delivery_fee'],
            'text fee' => ['platform', ['default_delivery_fee' => 'free'], 'default_delivery_fee'],
            'orders phone' => ['platform', ['orders_whatsapp_phone' => 'abc'], 'orders_whatsapp_phone'],
            'html announcement' => ['announcement', ['items' => [['ar' => '<script>alert(1)</script>']]], 'items.0.ar'],
            'too many announcements' => ['announcement', ['items' => array_fill(0, 11, ['ar' => 'x'])], 'items'],
            'announcement without default locale' => ['announcement', ['items' => [['en' => 'x']]], 'items.0'],
            'title template' => ['seo', ['title_template' => ['ar' => 'بدون علامة']], 'title_template.ar'],
            'title template twice' => ['seo', ['title_template' => ['ar' => '%s | %s']], 'title_template.ar'],
            'duplicate phones' => ['contact', ['phones' => ['01012345678', '01012345678']], 'phones.1'],
            'bad ga id' => ['seo', ['google_analytics_id' => 'UA-1'], 'google_analytics_id'],
            'bad verification' => ['seo', ['search_console_verification' => '"><script>'], 'search_console_verification'],
            'bad email' => ['contact', ['email' => 'nope'], 'email'],
        ];
    }

    /** @dataProvider invalidPayloads */
    #[DataProvider('invalidPayloads')]
    public function test_rejects_invalid_values(string $group, array $payload, string $errorKey): void
    {
        $this->as($this->superAdmin())->postJson(self::BASE.'/'.$group, $payload)
            ->assertStatus(422)
            ->assertJsonPath('code', 'VALIDATION_ERROR')
            ->assertJsonValidationErrors([$errorKey], 'errors');
    }

    public function test_rejects_javascript_social_url_and_stores_nothing(): void
    {
        $this->as($this->superAdmin())->postJson(self::BASE.'/contact', ['social' => ['facebook' => 'javascript:alert(1)']])->assertStatus(422);
        $this->assertDatabaseCount('settings', 0);
    }

    public function test_rejects_invalid_color_hex(): void
    {
        $this->as($this->superAdmin())->postJson(self::BASE.'/identity', ['colors' => ['light' => ['primary' => '#zzz']]])->assertStatus(422);
    }

    public function test_rejects_negative_delivery_fee(): void
    {
        $this->as($this->superAdmin())->postJson(self::BASE.'/platform', ['default_delivery_fee' => -5])->assertStatus(422);
    }

    public function test_rejects_html_in_announcement_items(): void
    {
        $this->as($this->superAdmin())->postJson(self::BASE.'/announcement', ['items' => [['ar' => 'x <b>bold</b>']]])->assertStatus(422);
    }

    public function test_saving_a_row_another_request_created_first_updates_it_instead_of_failing(): void
    {
        // Concurrent first save: the row did not exist when this request read the group, but exists at write time.
        Setting::query()->create(['group' => 'contact', 'key' => 'email', 'value' => 'first@yahia.test']);

        app(SettingRepository::class)->save('contact', 'email', 'second@yahia.test', null, null);

        $this->assertSame(1, Setting::query()->where('group', 'contact')->where('key', 'email')->count());
        $this->assertSame('second@yahia.test', Setting::query()->where('group', 'contact')->where('key', 'email')->value('value'));
    }

    public function test_an_update_reads_the_group_under_a_row_lock(): void
    {
        $sql = [];
        DB::listen(function ($query) use (&$sql): void {
            $sql[] = strtolower($query->sql);
        });

        $this->as($this->superAdmin())->postJson(self::BASE.'/contact', ['email' => 'a@yahia.test'])->assertOk();

        $this->assertNotEmpty(array_filter($sql, fn (string $q) => str_contains($q, 'from `settings`') && str_contains($q, 'for update')));
    }

    public function test_image_uploads_happen_before_the_group_rows_are_locked(): void
    {
        $sql = [];
        DB::listen(function ($query) use (&$sql): void {
            $sql[] = strtolower($query->sql);
        });
        $lockedAtUpload = null;
        $this->app->instance(ImageManager::class, new class($sql, $lockedAtUpload) extends ImageManager
        {
            /** @param  list<string>  $sql */
            public function __construct(private array &$sql, private ?bool &$locked) {}

            public function upload(string $directory, UploadedFile $file): string
            {
                $this->locked = array_filter($this->sql, fn (string $q) => str_contains($q, 'from `settings`') && str_contains($q, 'for update')) !== [];

                return parent::upload($directory, $file);
            }
        });

        $this->as($this->superAdmin())->post(self::BASE.'/identity', ['logo_light' => UploadedFile::fake()->image('l.png')], ['Accept' => 'application/json'])->assertOk();

        $this->assertFalse($lockedAtUpload, 'no settings row lock may be held during file I/O');
    }

    public function test_a_failed_settings_write_removes_the_new_upload(): void
    {
        $this->mock(SettingRepository::class, function ($mock): void {
            $mock->shouldReceive('forGroupForUpdate')->andReturn(collect());
            $mock->shouldReceive('save')->andThrow(new \RuntimeException('boom'));
        });

        $this->as($this->superAdmin())->post(self::BASE.'/identity', ['logo_light' => UploadedFile::fake()->image('l.png')], ['Accept' => 'application/json'])->assertStatus(500);

        $this->assertSame([], Storage::disk('public')->allFiles());
    }

    public function test_title_template_requires_placeholder(): void
    {
        $this->as($this->superAdmin())->postJson(self::BASE.'/seo', ['title_template' => ['ar' => 'عنوان']])->assertStatus(422);
    }

    public function test_logo_upload_replaces_old_file(): void
    {
        $super = $this->superAdmin();

        $first = $this->as($super)->post(self::BASE.'/identity', ['logo_light' => UploadedFile::fake()->image('a.png', 50, 50)], ['Accept' => 'application/json'])->assertOk();
        $oldPath = Setting::where('key', 'logo_light')->first()->value;
        Storage::disk('public')->assertExists($oldPath);
        $this->assertNotNull($first->json('data.logo_light_url'));

        $this->as($super)->post(self::BASE.'/identity', ['logo_light' => UploadedFile::fake()->image('b.jpg', 50, 50)], ['Accept' => 'application/json'])->assertOk();
        $newPath = Setting::where('key', 'logo_light')->first()->value;

        $this->assertNotSame($oldPath, $newPath);
        Storage::disk('public')->assertMissing($oldPath);
        Storage::disk('public')->assertExists($newPath);
        $this->assertStringStartsWith('settings/', $newPath);

        // Explicit removal clears the key and the file.
        $this->as($super)->postJson(self::BASE.'/identity', ['logo_light_remove' => true])->assertOk()->assertJsonPath('data.logo_light', null);
        Storage::disk('public')->assertMissing($newPath);
    }

    public function test_svg_and_oversized_or_non_image_logo_are_rejected(): void
    {
        $super = $this->superAdmin();
        $svg = UploadedFile::fake()->createWithContent('x.svg', '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
        $this->as($super)->post(self::BASE.'/identity', ['logo_dark' => $svg], ['Accept' => 'application/json'])->assertStatus(422);
        $this->as($super)->post(self::BASE.'/identity', ['logo_dark' => UploadedFile::fake()->image('big.png')->size(3000)], ['Accept' => 'application/json'])->assertStatus(422);
        $this->as($super)->post(self::BASE.'/seo', ['og_image' => UploadedFile::fake()->create('doc.pdf', 10, 'application/pdf')], ['Accept' => 'application/json'])->assertStatus(422);
    }

    public function test_unknown_group_is_404(): void
    {
        $super = $this->superAdmin();
        $this->as($super)->getJson(self::BASE.'/nope')->assertStatus(404)->assertJsonPath('code', 'RESOURCE_NOT_FOUND');
        $this->as($super)->postJson(self::BASE.'/nope', [])->assertStatus(404);
    }

    public function test_group_permission_is_enforced(): void
    {
        $seoEditor = $this->staffWith(['settings.seo.update', 'settings.seo.view']);

        $this->as($seoEditor)->postJson(self::BASE.'/seo', ['default_title' => ['ar' => 'عنوان']])->assertOk();
        $this->as($seoEditor)->postJson(self::BASE.'/platform', ['orders_enabled' => false])->assertStatus(403);
        $this->as($seoEditor)->getJson(self::BASE.'/platform')->assertStatus(403);
        $this->assertDatabaseMissing('settings', ['group' => 'platform']);
    }

    public function test_view_permission_cannot_update(): void
    {
        $viewer = $this->staffWith(['settings.seo.view']);

        $this->as($viewer)->getJson(self::BASE.'/seo')->assertOk();
        $this->as($viewer)->postJson(self::BASE.'/seo', ['default_title' => ['ar' => 'x']])->assertStatus(403);
    }

    public function test_unauthenticated_is_401(): void
    {
        $this->getJson(self::BASE.'/identity')->assertStatus(401);
        $this->postJson(self::BASE.'/identity', [])->assertStatus(401);
    }

    public function test_update_writes_audit_row_and_actor(): void
    {
        $super = $this->superAdmin();

        $this->as($super)->postJson(self::BASE.'/platform', ['orders_enabled' => false])->assertOk();

        $setting = Setting::where('key', 'orders_enabled')->firstOrFail();
        $this->assertSame($super->id, $setting->updated_by);
        $this->assertDatabaseHas('audit_logs', ['auditable_type' => $setting->getMorphClass(), 'auditable_id' => $setting->id, 'event' => 'created', 'actor_id' => $super->id]);

        $this->as($super)->postJson(self::BASE.'/platform', ['orders_enabled' => true, 'orders_whatsapp_phone' => '01012345678'])->assertOk();
        $this->assertSame(1, AuditLog::where('auditable_id', $setting->id)->where('event', 'updated')->count());

        // Re-sending the same value writes nothing.
        $this->as($super)->postJson(self::BASE.'/platform', ['orders_enabled' => true])->assertOk();
        $this->assertSame(1, AuditLog::where('auditable_id', $setting->id)->where('event', 'updated')->count());
    }

    public function test_orders_cannot_be_enabled_without_a_whatsapp_phone(): void
    {
        $super = $this->superAdmin();

        // Enabling with no phone anywhere is refused (the seeded default has no phone in tests).
        $this->as($super)->postJson(self::BASE.'/platform', ['orders_enabled' => false, 'orders_whatsapp_phone' => null])->assertOk();
        $this->as($super)->postJson(self::BASE.'/platform', ['orders_enabled' => true])
            ->assertStatus(422)->assertJsonValidationErrors('orders_enabled');
        $this->as($super)->postJson(self::BASE.'/platform', ['orders_enabled' => true, 'orders_whatsapp_phone' => ''])
            ->assertStatus(422)->assertJsonValidationErrors('orders_enabled');

        // With a phone, enabling works; clearing the phone while enabled is refused (single-key update).
        $this->as($super)->postJson(self::BASE.'/platform', ['orders_enabled' => true, 'orders_whatsapp_phone' => '01012345678'])->assertOk();
        $this->as($super)->postJson(self::BASE.'/platform', ['orders_whatsapp_phone' => null])
            ->assertStatus(422)->assertJsonValidationErrors('orders_enabled');

        // Disabling and clearing together is fine.
        $this->as($super)->postJson(self::BASE.'/platform', ['orders_enabled' => false, 'orders_whatsapp_phone' => null])->assertOk();
    }

    public function test_translation_keys_must_be_active_locales(): void
    {
        $this->as($this->superAdmin())->postJson(self::BASE.'/contact', ['address' => ['ar' => 'x', 'zz' => 'y']])->assertStatus(422);
    }

    private function disguisedPng(string $name): UploadedFile
    {
        return UploadedFile::fake()->createWithContent($name, base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==').'<script>alert(1)</script>');
    }

    public function test_png_disguised_as_html_is_rejected_for_settings_images(): void
    {
        $super = $this->superAdmin();

        $this->as($super)->post(self::BASE.'/identity', ['logo_light' => $this->disguisedPng('evil.html')], ['Accept' => 'application/json'])
            ->assertStatus(422)->assertJsonValidationErrors(['logo_light'], 'errors');
        $this->as($super)->post(self::BASE.'/seo', ['og_image' => $this->disguisedPng('evil.php')], ['Accept' => 'application/json'])->assertStatus(422);
        $this->as($super)->post(self::BASE.'/identity', ['favicon' => $this->disguisedPng('evil.html')], ['Accept' => 'application/json'])->assertStatus(422);
        $this->assertSame([], Storage::disk('public')->allFiles());
    }

    public function test_colors_partial_update_merges_with_stored_map(): void
    {
        $super = $this->superAdmin();
        $this->as($super)->postJson(self::BASE.'/identity', ['colors' => ['light' => ['primary' => '#111111', 'secondary' => '#222222'], 'dark' => ['primary' => '#333333']]])->assertOk();
        $this->as($super)->postJson(self::BASE.'/identity', ['colors' => ['light' => ['primary' => '#444444']]])->assertOk()
            ->assertJsonPath('data.colors.light.primary', '#444444')
            ->assertJsonPath('data.colors.light.secondary', '#222222')
            ->assertJsonPath('data.colors.dark.primary', '#333333');
    }

    public function test_empty_maps_serialize_as_json_objects(): void
    {
        $raw = $this->as($this->superAdmin())->getJson(self::BASE.'/contact')->assertOk()->getContent();

        $this->assertStringContainsString('"social":{}', $raw);
        $this->assertStringContainsString('"address":{}', $raw);
        $this->assertStringContainsString('"pages":{}', (string) $this->as($this->superAdmin())->getJson(self::BASE.'/seo')->getContent());
    }

    public function test_orders_phone_accepts_only_egyptian_mobile(): void
    {
        $super = $this->superAdmin();
        foreach (['01012345678', '+201112345678', '00201212345678', '1512345678'] as $ok) {
            $this->as($super)->postJson(self::BASE.'/platform', ['orders_whatsapp_phone' => $ok])->assertOk();
        }
        foreach (['0223456789', '01312345678', '+20 101 234 5678', '0101234567'] as $bad) {
            $this->as($super)->postJson(self::BASE.'/platform', ['orders_whatsapp_phone' => $bad])->assertStatus(422);
        }
    }
}
