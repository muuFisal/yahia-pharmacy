<?php

namespace Tests\Feature\Settings;

use App\Models\Admin;
use App\Models\Category;
use App\Models\Page;
use App\Models\Permission;
use App\Models\Role;
use App\Models\Setting;
use App\Services\Catalog\CategoryService;
use App\Services\Content\PageService;
use App\Services\Settings\SettingService;
use Illuminate\Support\Facades\DB;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\Concerns\ActsAsStaff;
use Tests\TestCase;

class NavigationSettingsTest extends TestCase
{
    use ActsAsStaff;

    private const URL = '/api/v1/admin/settings/navigation';

    protected function setUp(): void
    {
        parent::setUp();
        $this->seedRoles();
        Page::create(['slug' => 'privacy-policy', 'title' => ['ar' => 'الخصوصية', 'en' => 'Privacy'], 'content' => ['ar' => '<p>x</p>'], 'is_published' => true, 'is_system' => true]);
        Page::create(['slug' => 'draft-page', 'title' => ['ar' => 'مسودة'], 'content' => ['ar' => '<p>x</p>'], 'is_published' => false]);
        Category::factory()->create(['slug' => 'vitamins']);
        Category::factory()->create(['slug' => 'hidden-cat', 'is_active' => false]);
    }

    /** @return array<string, mixed> */
    private function link(string $type, string $value, array $extra = []): array
    {
        return array_replace(['label' => ['ar' => 'رابط', 'en' => 'Link'], 'type' => $type, 'value' => $value], $extra);
    }

    public function test_header_and_footer_links_round_trip_and_reach_the_public_payload(): void
    {
        $super = $this->superAdmin();

        $this->as($super)->postJson(self::URL, [
            'header_links' => ['items' => [
                $this->link('route', '/', ['icon' => 'home']),
                $this->link('route', '/categories/vitamins'),
                $this->link('page', 'privacy-policy'),
                $this->link('url', 'https://example.com/help?x=1'),
            ]],
            'footer_columns' => ['items' => [
                ['title' => ['ar' => 'روابط', 'en' => 'Links'], 'links' => [$this->link('route', '/faq'), $this->link('route', '/cart')]],
                ['title' => ['ar' => 'الدعم'], 'links' => [$this->link('page', 'privacy-policy')]],
            ]],
        ])->assertOk()
            ->assertJsonPath('data.header_links.items.0.icon', 'home')
            ->assertJsonPath('data.header_links.items.2.label.en', 'Link')
            ->assertJsonPath('data.footer_columns.items.0.links.1.value', '/cart')
            ->assertJsonPath('data.footer_columns.items.1.title.ar', 'الدعم');

        $public = $this->getJson('/api/v1/storefront/settings', ['Accept-Language' => 'en'])->assertOk();
        $public->assertJsonPath('data.navigation.header_links.visible', true)
            ->assertJsonPath('data.navigation.header_links.items.0.label', 'Link')
            ->assertJsonPath('data.navigation.header_links.items.0.href', '/')
            ->assertJsonPath('data.navigation.header_links.items.1.href', '/categories/vitamins')
            ->assertJsonPath('data.navigation.header_links.items.2.type', 'page')
            ->assertJsonPath('data.navigation.header_links.items.2.href', '/privacy')
            ->assertJsonPath('data.navigation.header_links.items.3.href', 'https://example.com/help?x=1')
            ->assertJsonPath('data.navigation.footer_columns.items.0.title', 'Links')
            ->assertJsonPath('data.navigation.footer_columns.items.1.title', 'الدعم')
            ->assertJsonPath('data.navigation.footer_columns.items.0.links.0.href', '/faq');
        $this->assertArrayNotHasKey('ar', (array) $public->json('data.navigation.header_links.items.0.label'));
    }

    /** @return array<string, array{0: string, 1: string}> */
    public static function unsafeLinks(): array
    {
        return [
            'javascript url' => ['url', 'javascript:alert(1)'],
            'javascript url with spaces' => ['url', ' javascript:alert(1)'],
            'data url' => ['url', 'data:text/html;base64,PHNjcmlwdD4='],
            'plain http' => ['url', 'http://example.com'],
            'protocol relative' => ['url', '//evil.example'],
            'quote breaking url' => ['url', 'https://example.com/"onmouseover="x'],
            'over 500 chars' => ['url', 'https://example.com/'.str_repeat('a', 490)],
            'javascript as route' => ['route', 'javascript:alert(1)'],
            'route outside the allow-list' => ['route', '/admin/login'],
            'external host as route' => ['route', 'https://evil.example'],
            'unknown category' => ['route', '/categories/missing'],
            'inactive category' => ['route', '/categories/hidden-cat'],
            'category path traversal' => ['route', '/categories/../admin'],
            'missing page' => ['page', 'nope'],
            'unpublished page' => ['page', 'draft-page'],
            'path as page' => ['page', '/privacy'],
            'unknown type' => ['mailto', 'mailto:a@b.c'],
        ];
    }

    #[DataProvider('unsafeLinks')]
    public function test_menu_links_reject_unsafe_schemes(string $type, string $value): void
    {
        $this->as($this->superAdmin())->postJson(self::URL, ['header_links' => ['items' => [$this->link($type, $value)]]])
            ->assertStatus(422);

        $this->as($this->superAdmin())->postJson(self::URL, ['footer_columns' => ['items' => [['title' => ['ar' => 'x'], 'links' => [$this->link($type, $value)]]]]])
            ->assertStatus(422);

        $this->assertDatabaseMissing('settings', ['group' => 'navigation']);
    }

    public function test_a_link_needs_a_default_locale_label_a_type_and_a_value(): void
    {
        $super = $this->superAdmin();

        $this->as($super)->postJson(self::URL, ['header_links' => ['items' => [['label' => ['en' => 'Only en'], 'type' => 'route', 'value' => '/']]]])
            ->assertStatus(422)->assertJsonValidationErrors(['header_links.items.0.label'], 'errors');
        $this->as($super)->postJson(self::URL, ['header_links' => ['items' => [['label' => ['ar' => 'x'], 'value' => '/']]]])
            ->assertStatus(422)->assertJsonValidationErrors(['header_links.items.0.type'], 'errors');
        $this->as($super)->postJson(self::URL, ['header_links' => ['items' => [['label' => ['ar' => 'x'], 'type' => 'route']]]])
            ->assertStatus(422)->assertJsonValidationErrors(['header_links.items.0.value'], 'errors');
        $this->as($super)->postJson(self::URL, ['header_links' => ['items' => [$this->link('route', '/', ['icon' => 'Bad Icon'])]]])
            ->assertStatus(422)->assertJsonValidationErrors(['header_links.items.0.icon'], 'errors');
        $this->as($super)->postJson(self::URL, ['header_links' => ['items' => [$this->link('route', '/', ['label' => ['ar' => str_repeat('x', 41)]])]]])
            ->assertStatus(422)->assertJsonValidationErrors(['header_links.items.0.label.ar'], 'errors');
    }

    public function test_menus_are_bounded(): void
    {
        $super = $this->superAdmin();

        $this->as($super)->postJson(self::URL, ['header_links' => ['items' => array_fill(0, 9, $this->link('route', '/'))]])
            ->assertStatus(422)->assertJsonValidationErrors(['header_links.items'], 'errors');
        $this->as($super)->postJson(self::URL, ['footer_columns' => ['items' => array_fill(0, 5, ['title' => ['ar' => 'x'], 'links' => []])]])
            ->assertStatus(422)->assertJsonValidationErrors(['footer_columns.items'], 'errors');
        $this->as($super)->postJson(self::URL, ['footer_columns' => ['items' => [['title' => ['ar' => 'x'], 'links' => array_fill(0, 9, $this->link('route', '/'))]]]])
            ->assertStatus(422)->assertJsonValidationErrors(['footer_columns.items.0.links'], 'errors');
        $this->as($super)->postJson(self::URL, ['footer_columns' => ['items' => [['title' => ['ar' => '<b>x</b>'], 'links' => []]]]])
            ->assertStatus(422)->assertJsonValidationErrors(['footer_columns.items.0.title.ar'], 'errors');

        $this->assertDatabaseMissing('settings', ['group' => 'navigation']);
    }

    /** @return list<string|null> */
    private function publicHrefs(): array
    {
        $data = $this->getJson('/api/v1/storefront/settings')->assertOk()->json('data.navigation');
        $hrefs = array_column($data['header_links']['items'], 'href');
        foreach ($data['footer_columns']['items'] as $column) {
            $hrefs = [...$hrefs, ...array_column($column['links'], 'href')];
        }

        return $hrefs;
    }

    public function test_links_to_pages_and_categories_that_go_away_leave_the_public_menu_at_once(): void
    {
        $super = $this->superAdmin();
        $about = Page::create(['slug' => 'about-us', 'title' => ['ar' => 'عنا'], 'content' => ['ar' => '<p>x</p>'], 'is_published' => true]);
        $returns = Page::create(['slug' => 'returns-info', 'title' => ['ar' => 'استرجاع'], 'content' => ['ar' => '<p>x</p>'], 'is_published' => true]);
        $sale = Category::factory()->create(['slug' => 'sale']);
        $kids = Category::factory()->create(['slug' => 'kids']);

        $this->as($super)->postJson(self::URL, [
            'header_links' => ['items' => [
                $this->link('route', '/'),
                $this->link('page', 'about-us'),
                $this->link('route', '/categories/sale'),
            ]],
            'footer_columns' => ['items' => [['title' => ['ar' => 'x'], 'links' => [
                $this->link('page', 'returns-info'),
                $this->link('route', '/categories/kids'),
                $this->link('route', '/faq'),
            ]]]],
        ])->assertOk();

        $this->assertSame(['/', '/pages/about-us', '/categories/sale', '/pages/returns-info', '/categories/kids', '/faq'], $this->publicHrefs());

        // Each change goes through its service, which also bumps the settings cache: no stale menu for a day.
        app(PageService::class)->update($about->id, ['is_published' => false], $super);
        app(PageService::class)->delete($returns->id);
        app(CategoryService::class)->delete($sale->id);
        app(CategoryService::class)->update($kids->id, ['is_active' => false], $super);

        // A dead link is dropped from the public menu (never served with a null or stale href); its column stays.
        $this->assertSame(['/', '/faq'], $this->publicHrefs());

        // The admin still sees every stored link, to fix or remove it.
        $this->as($super)->getJson(self::URL)->assertOk()
            ->assertJsonCount(3, 'data.header_links.items')
            ->assertJsonCount(3, 'data.footer_columns.items.0.links');

        app(PageService::class)->restore($returns->id);
        $this->assertContains('/pages/returns-info', $this->publicHrefs());
    }

    public function test_direct_model_writes_outside_the_services_also_refresh_the_public_menu(): void
    {
        $super = $this->superAdmin();
        $about = Page::create(['slug' => 'about-us', 'title' => ['ar' => 'عنا'], 'content' => ['ar' => '<p>x</p>'], 'is_published' => true]);
        $sale = Category::factory()->create(['slug' => 'sale']);
        $this->as($super)->postJson(self::URL, [
            'header_links' => ['items' => [$this->link('page', 'about-us'), $this->link('route', '/categories/sale')]],
        ])->assertOk();
        $this->assertSame(['/pages/about-us', '/categories/sale'], $this->publicHrefs());

        // Seeders, tinker and imports write models directly; the cached menu must follow (no 24h stale window).
        $about->update(['is_published' => false]);
        $this->assertSame(['/categories/sale'], $this->publicHrefs());

        $sale->delete();
        $this->assertSame([], $this->publicHrefs());

        $sale->restore();
        $this->assertSame(['/categories/sale'], $this->publicHrefs());

        $about->update(['is_published' => true]);
        $this->assertSame(['/pages/about-us', '/categories/sale'], $this->publicHrefs());

        $sale->update(['is_active' => false]);
        $this->assertSame(['/pages/about-us'], $this->publicHrefs());

        $about->delete();
        $about->forceDelete();
        $this->assertSame([], $this->publicHrefs());
    }

    public function test_public_payload_query_count_does_not_grow_with_menu_links(): void
    {
        $super = $this->superAdmin();
        $count = function (): int {
            app(SettingService::class)->clearCache();
            DB::flushQueryLog();
            DB::enableQueryLog();
            $this->getJson('/api/v1/storefront/settings')->assertOk();
            $n = count(DB::getQueryLog());
            DB::disableQueryLog();

            return $n;
        };

        $this->as($super)->postJson(self::URL, ['header_links' => ['items' => [$this->link('page', 'privacy-policy'), $this->link('route', '/categories/vitamins')]]])->assertOk();
        $small = $count();

        foreach (range(1, 6) as $i) {
            Page::create(['slug' => "p{$i}", 'title' => ['ar' => 'x'], 'content' => ['ar' => '<p>x</p>'], 'is_published' => true]);
            Category::factory()->create(['slug' => "c{$i}"]);
        }
        $links = [];
        foreach (range(1, 6) as $i) {
            $links[] = $this->link('page', "p{$i}");
            $links[] = $this->link('route', "/categories/c{$i}");
        }
        $this->as($super)->postJson(self::URL, [
            'header_links' => ['items' => array_slice($links, 0, 8)],
            'footer_columns' => ['items' => [['title' => ['ar' => 'x'], 'links' => array_slice($links, 4, 8)]]],
        ])->assertOk();
        $large = $count();

        $this->assertSame($small, $large);
        $this->assertLessThanOrEqual(6, $large, "cold settings payload used {$large} queries");
    }

    public function test_navigation_update_query_count_does_not_grow_with_links(): void
    {
        $super = $this->superAdmin();
        foreach (range(1, 40) as $i) {
            Page::create(['slug' => "p{$i}", 'title' => ['ar' => 'x'], 'content' => ['ar' => '<p>x</p>'], 'is_published' => true]);
            Category::factory()->create(['slug' => "c{$i}"]);
        }
        $link = fn (int $i): array => $i % 2 === 0 ? $this->link('page', "p{$i}") : $this->link('route', "/categories/c{$i}");
        $payload = fn (int $perList): array => [
            'header_links' => ['items' => array_map($link, range(1, min($perList, 8)))],
            'footer_columns' => ['items' => array_map(
                fn (int $c): array => ['title' => ['ar' => "c{$c}"], 'links' => array_map($link, range($c * 8 + 1, $c * 8 + $perList))],
                range(0, 3),
            )],
        ];

        // Every counted request changes both keys, so the writes are the same and only validation could differ.
        $this->as($super)->postJson(self::URL, $payload(8))->assertOk();
        [, $small] = $this->countQueries(fn () => $this->as($super)->postJson(self::URL, $payload(2))->assertOk());
        [, $large] = $this->countQueries(fn () => $this->as($super)->postJson(self::URL, $payload(8))->assertOk());

        // 8 header links + 4 columns x 8 links = 40 links, validated with the same number of queries as 10 links (both types in each list).
        $this->assertSame($small, $large);
    }

    public function test_navigation_is_empty_when_unseeded(): void
    {
        $this->getJson('/api/v1/storefront/settings')->assertOk()
            ->assertJsonPath('data.navigation.header_links.items', [])
            ->assertJsonPath('data.navigation.footer_columns.items', []);
    }

    public function test_settings_navigation_permission_is_enforced(): void
    {
        $payload = ['header_links' => ['items' => [$this->link('route', '/')]]];
        $this->getJson(self::URL)->assertStatus(401);

        $other = $this->staffWith(['settings.home.view', 'settings.home.update']);
        $this->as($other)->getJson(self::URL)->assertStatus(403);
        $this->as($other)->postJson(self::URL, $payload)->assertStatus(403);

        $viewer = $this->staffWith(['settings.navigation.view']);
        $this->as($viewer)->getJson(self::URL)->assertOk();
        $this->as($viewer)->postJson(self::URL, $payload)->assertStatus(403);
        $this->assertSame(0, Setting::where('group', 'navigation')->count());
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
