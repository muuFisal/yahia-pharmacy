<?php

namespace Tests\Feature\Content;

use App\Models\Admin;
use App\Models\AuditLog;
use App\Models\Page;
use App\Models\Permission;
use App\Models\Role;
use App\Repositories\Content\PageRepository;
use Database\Seeders\PageSeeder;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\Concerns\ActsAsStaff;
use Tests\TestCase;

class AdminPagesTest extends TestCase
{
    use ActsAsStaff;

    private const BASE = '/api/v1/admin/content/pages';

    protected function setUp(): void
    {
        parent::setUp();
        $this->seedRoles();
        Storage::fake('public');
    }

    private function staffWith(array $permissions): Admin
    {
        $admin = Admin::factory()->create();
        $role = Role::create(['name' => 'pages-'.uniqid(), 'display_name' => ['ar' => 'صفحات', 'en' => 'Pages'], 'is_system' => false, 'is_super_admin' => false]);
        $role->permissions()->sync(Permission::whereIn('name', $permissions)->pluck('id')->all());
        $admin->roles()->attach($role->id);
        $admin->forgetPermissionCache();

        return $admin;
    }

    /** @return array<string, mixed> */
    private function payload(array $overrides = []): array
    {
        return array_replace([
            'slug' => 'delivery-info',
            'title' => ['ar' => 'التوصيل', 'en' => 'Delivery'],
            'content' => ['ar' => '<p>نوصل لباب البيت</p>', 'en' => '<p>Home delivery</p>'],
            'meta_title' => ['ar' => 'التوصيل | يحيى', 'en' => 'Delivery | Yahia'],
            'meta_description' => ['ar' => 'وصف', 'en' => 'Desc'],
            'is_published' => true,
            'sort_order' => 7,
        ], $overrides);
    }

    private function page(array $attrs = []): Page
    {
        return Page::create(array_replace([
            'slug' => 'p-'.uniqid(),
            'title' => ['ar' => 'عنوان', 'en' => 'Title'],
            'content' => ['ar' => '<p>x</p>', 'en' => '<p>x</p>'],
            'is_published' => true,
        ], $attrs));
    }

    public function test_crud_round_trip_with_full_translation_maps(): void
    {
        $admin = $this->superAdmin();

        $created = $this->as($admin)->postJson(self::BASE, $this->payload())->assertCreated()
            ->assertJsonPath('data.slug', 'delivery-info')
            ->assertJsonPath('data.path', '/pages/delivery-info')
            ->assertJsonPath('data.translations.title.en', 'Delivery')
            ->assertJsonPath('data.translations.content.ar', '<p>نوصل لباب البيت</p>')
            ->assertJsonPath('data.is_system', false);
        $id = $created->json('data.id');

        $this->as($admin)->getJson(self::BASE."/{$id}")->assertOk()->assertJsonPath('data.translations.meta_description.en', 'Desc');
        $this->as($admin)->getJson(self::BASE)->assertOk()->assertJsonPath('pagination.total', 1);

        $this->as($admin)->postJson(self::BASE."/{$id}", $this->payload([
            'title' => ['ar' => 'التوصيل الجديد', 'en' => 'New delivery'],
            'sort_order' => 2,
        ]))->assertOk()
            ->assertJsonPath('data.translations.title.ar', 'التوصيل الجديد')
            ->assertJsonPath('data.sort_order', 2);

        $this->assertSame($admin->id, Page::find($id)->updated_by);
        $this->as($admin)->deleteJson(self::BASE."/{$id}")->assertOk();
        $this->as($admin)->getJson(self::BASE)->assertJsonPath('pagination.total', 0);
    }

    public function test_content_is_sanitized_on_save(): void
    {
        $admin = $this->superAdmin();
        $dirty = '<p onclick="x()">hi</p><script>alert(1)</script><a href="javascript:alert(1)">l</a><img src="https://evil.test/a.png"><iframe src="https://evil.test"></iframe>';

        $response = $this->as($admin)->postJson(self::BASE, $this->payload(['content' => ['ar' => $dirty, 'en' => $dirty]]))->assertCreated();

        $stored = Page::first()->getTranslation('content', 'ar');
        $this->assertSame('<p>hi</p>l', $stored);
        $this->assertStringNotContainsString('evil.test', $response->getContent());
        $this->assertStringNotContainsString('<script', $response->getContent());
    }

    public function test_content_over_the_limit_is_rejected(): void
    {
        $this->as($this->superAdmin())->postJson(self::BASE, $this->payload(['content' => ['ar' => str_repeat('a', 100001)]]))
            ->assertStatus(422)->assertJsonValidationErrors(['content.ar']);
    }

    public function test_published_page_needs_default_locale_content(): void
    {
        $this->as($this->superAdmin())->postJson(self::BASE, $this->payload(['content' => ['en' => '<p>only en</p>']]))
            ->assertStatus(422)->assertJsonValidationErrors(['content']);

        $this->as($this->superAdmin())->postJson(self::BASE, $this->payload(['content' => [], 'is_published' => false]))
            ->assertCreated();
    }

    public function test_title_is_required_in_the_default_locale(): void
    {
        $this->as($this->superAdmin())->postJson(self::BASE, $this->payload(['title' => ['en' => 'Only EN']]))
            ->assertStatus(422)->assertJsonValidationErrors(['title']);
    }

    #[DataProvider('badSlugs')]
    public function test_slug_format_is_enforced(string $slug): void
    {
        $this->as($this->superAdmin())->postJson(self::BASE, $this->payload(['slug' => $slug]))
            ->assertStatus(422)->assertJsonValidationErrors(['slug']);
    }

    /** @return array<string, array{0: string}> */
    public static function badSlugs(): array
    {
        return ['uppercase' => ['About'], 'space' => ['a b'], 'underscore' => ['a_b'], 'leading dash' => ['-a'], 'double dash' => ['a--b'], 'slash' => ['a/b']];
    }

    public function test_slug_must_be_unique_including_trashed(): void
    {
        $admin = $this->superAdmin();
        $page = $this->page(['slug' => 'taken']);
        $page->delete();

        $this->as($admin)->postJson(self::BASE, $this->payload(['slug' => 'taken']))
            ->assertStatus(422)->assertJsonValidationErrors(['slug']);

        $other = $this->page(['slug' => 'other']);
        $this->as($admin)->postJson(self::BASE."/{$other->id}", $this->payload(['slug' => 'taken']))
            ->assertStatus(422)->assertJsonValidationErrors(['slug']);

        // Re-saving the same slug is not a conflict with itself.
        $this->as($admin)->postJson(self::BASE."/{$other->id}", $this->payload(['slug' => 'other']))->assertOk();
    }

    public function test_system_page_cannot_be_deleted_or_reslugged(): void
    {
        $admin = $this->superAdmin();
        $this->seed(PageSeeder::class);
        $about = Page::where('slug', 'about')->firstOrFail();
        $this->assertTrue($about->is_system);

        $this->as($admin)->deleteJson(self::BASE."/{$about->id}")->assertStatus(422)->assertJsonValidationErrors(['page']);
        $this->as($admin)->deleteJson(self::BASE."/{$about->id}/force")->assertStatus(422)->assertJsonValidationErrors(['page']);
        $this->as($admin)->postJson(self::BASE."/{$about->id}", $this->payload(['slug' => 'story']))
            ->assertStatus(422)->assertJsonValidationErrors(['slug']);

        // Title/content edits and unpublishing stay allowed.
        $this->as($admin)->postJson(self::BASE."/{$about->id}", $this->payload([
            'slug' => 'about',
            'title' => ['ar' => 'عنّا', 'en' => 'About'],
            'is_published' => false,
        ]))->assertOk()->assertJsonPath('data.translations.title.en', 'About')->assertJsonPath('data.is_published', false);

        $this->assertSame('about', $about->fresh()->slug);
        $this->assertNull($about->fresh()->deleted_at);
    }

    public function test_custom_page_soft_delete_restore_force(): void
    {
        $admin = $this->superAdmin();
        $page = $this->page();

        $this->as($admin)->deleteJson(self::BASE."/{$page->id}/force")->assertStatus(422);
        $this->as($admin)->deleteJson(self::BASE."/{$page->id}")->assertOk();
        $this->assertSoftDeleted('pages', ['id' => $page->id]);
        $this->as($admin)->getJson(self::BASE.'?status=trashed')->assertJsonPath('pagination.total', 1);
        $this->as($admin)->postJson(self::BASE."/{$page->id}", $this->payload())->assertNotFound();

        $this->as($admin)->postJson(self::BASE."/{$page->id}/restore")->assertOk()->assertJsonPath('data.deleted_at', null);
        $this->as($admin)->postJson(self::BASE."/{$page->id}/restore")->assertNotFound();

        $this->as($admin)->deleteJson(self::BASE."/{$page->id}")->assertOk();
        $this->as($admin)->deleteJson(self::BASE."/{$page->id}/force")->assertOk();
        $this->assertDatabaseMissing('pages', ['id' => $page->id]);
    }

    public function test_og_image_upload_replace_remove_and_force_delete_cleanup(): void
    {
        $admin = $this->superAdmin();
        $id = $this->as($admin)->post(self::BASE, $this->payload() + ['og_image' => UploadedFile::fake()->image('a.png', 600, 315)], ['Accept' => 'application/json'])
            ->assertCreated()->json('data.id');

        $first = Page::find($id)->og_image;
        Storage::disk('public')->assertExists($first);

        $this->as($admin)->post(self::BASE."/{$id}", $this->payload() + ['og_image' => UploadedFile::fake()->image('b.png')], ['Accept' => 'application/json'])->assertOk();
        $second = Page::find($id)->og_image;
        Storage::disk('public')->assertMissing($first);
        Storage::disk('public')->assertExists($second);

        $this->as($admin)->post(self::BASE."/{$id}", $this->payload() + ['og_image_remove' => '1'], ['Accept' => 'application/json'])
            ->assertOk()->assertJsonPath('data.og_image_url', null);
        Storage::disk('public')->assertMissing($second);

        $this->as($admin)->post(self::BASE."/{$id}", $this->payload() + ['og_image' => UploadedFile::fake()->image('c.png')], ['Accept' => 'application/json'])->assertOk();
        $third = Page::find($id)->og_image;
        $this->as($admin)->deleteJson(self::BASE."/{$id}")->assertOk();
        $this->as($admin)->deleteJson(self::BASE."/{$id}/force")->assertOk();
        Storage::disk('public')->assertMissing($third);
    }

    public function test_non_image_og_image_is_rejected(): void
    {
        $this->as($this->superAdmin())->post(self::BASE, $this->payload() + ['og_image' => UploadedFile::fake()->create('x.svg', 5, 'image/svg+xml')], ['Accept' => 'application/json'])
            ->assertStatus(422)->assertJsonValidationErrors(['og_image']);
    }

    public function test_list_filters_search_and_publication(): void
    {
        $admin = $this->superAdmin();
        $this->page(['slug' => 'alpha', 'title' => ['ar' => 'ألفا', 'en' => 'Alpha'], 'is_published' => true]);
        $this->page(['slug' => 'beta', 'title' => ['ar' => 'بيتا', 'en' => 'Beta'], 'is_published' => false]);

        $this->as($admin)->getJson(self::BASE.'?search=Alp')->assertJsonPath('pagination.total', 1)->assertJsonPath('data.0.slug', 'alpha');
        $this->as($admin)->getJson(self::BASE.'?search=بيتا')->assertJsonPath('pagination.total', 1)->assertJsonPath('data.0.slug', 'beta');
        $this->as($admin)->getJson(self::BASE.'?search=%')->assertJsonPath('pagination.total', 0);
        $this->page(['slug' => 'gamma', 'title' => ['ar' => 'جاما', 'en' => 'Our Story'], 'is_published' => true]);
        $this->as($admin)->getJson(self::BASE.'?search=oUR%20sTORY')->assertJsonPath('pagination.total', 1)->assertJsonPath('data.0.slug', 'gamma');
        $this->as($admin)->getJson(self::BASE.'?is_published=0')->assertJsonPath('pagination.total', 1)->assertJsonPath('data.0.slug', 'beta');
    }

    /** @return array<string, array{0: string, 1: string, 2: string}> */
    public static function actions(): array
    {
        return [
            'list' => ['get', '', 'content.pages.list'],
            'view' => ['get', '/1', 'content.pages.view'],
            'create' => ['post', '', 'content.pages.create'],
            'update' => ['post', '/1', 'content.pages.update'],
            'delete' => ['delete', '/1', 'content.pages.delete'],
            'restore' => ['post', '/1/restore', 'content.pages.restore'],
            'force' => ['delete', '/1/force', 'content.pages.force_delete'],
        ];
    }

    #[DataProvider('actions')]
    public function test_permission_is_enforced(string $method, string $suffix, string $permission): void
    {
        $page = $this->page();
        $url = self::BASE.str_replace('/1', "/{$page->id}", $suffix);

        $without = $this->staffWith(['dashboard.overview.view']);
        $this->as($without)->json($method, $url, $this->payload())->assertForbidden();

        $this->app['auth']->forgetGuards();
        $this->flushHeaders()->json($method, $url, $this->payload())->assertUnauthorized();

        $with = $this->staffWith([$permission]);
        $this->assertNotSame(403, $this->as($with)->json($method, $url, $this->payload(['slug' => 'fresh-slug']))->status());
    }

    public function test_list_query_count_is_constant(): void
    {
        $admin = $this->superAdmin();

        foreach (range(1, 5) as $i) {
            $this->page(['slug' => "few-{$i}"]);
        }
        $this->as($admin)->getJson(self::BASE);
        [, $few] = $this->countQueries(fn () => $this->as($admin)->getJson(self::BASE.'?per_page=100')->assertOk());

        foreach (range(1, 25) as $i) {
            $this->page(['slug' => "many-{$i}"]);
        }
        [$response, $many] = $this->countQueries(fn () => $this->as($admin)->getJson(self::BASE.'?per_page=100')->assertOk());

        $this->assertCount(30, $response->json('data'));
        $this->assertSame($few, $many);
    }

    public function test_update_writes_an_audit_row(): void
    {
        $admin = $this->superAdmin();
        $page = $this->page(['slug' => 'audited']);

        $this->as($admin)->postJson(self::BASE."/{$page->id}", $this->payload(['slug' => 'audited', 'sort_order' => 9]))->assertOk();

        $this->assertDatabaseHas('audit_logs', [
            'auditable_type' => $page->getMorphClass(),
            'auditable_id' => $page->id,
            'event' => 'updated',
            'actor_id' => $admin->id,
        ]);
        $this->assertGreaterThan(0, AuditLog::where('auditable_id', $page->id)->count());
    }

    public function test_unknown_page_is_404(): void
    {
        $this->as($this->superAdmin())->getJson(self::BASE.'/999999')->assertNotFound();
    }

    public function test_admin_created_reserved_slug_is_a_system_page(): void
    {
        $admin = $this->superAdmin();

        $id = $this->as($admin)->postJson(self::BASE, $this->payload(['slug' => 'about']))->assertCreated()
            ->assertJsonPath('data.is_system', true)->json('data.id');

        $this->as($admin)->deleteJson(self::BASE."/{$id}")->assertStatus(422);
        $this->as($admin)->deleteJson(self::BASE."/{$id}/force")->assertStatus(422);
        $this->as($admin)->postJson(self::BASE."/{$id}", $this->payload(['slug' => 'story']))
            ->assertStatus(422)->assertJsonValidationErrors(['slug']);
    }

    public function test_a_legacy_unflagged_reserved_slug_page_is_still_protected(): void
    {
        $page = $this->page(['slug' => 'privacy-policy', 'is_system' => false]);

        $this->as($this->superAdmin())->deleteJson(self::BASE."/{$page->id}")->assertStatus(422);
        $this->assertNull($page->fresh()->deleted_at);
    }

    public function test_unique_index_race_is_reported_as_a_slug_error(): void
    {
        $admin = $this->superAdmin();
        $page = $this->page(['slug' => 'racy']);

        $this->mock(PageRepository::class, function ($mock): void {
            $conflict = new UniqueConstraintViolationException('mysql', 'insert', [], new \Exception('dup'));
            $mock->shouldReceive('create')->andThrow($conflict);
            $mock->shouldReceive('update')->andThrow($conflict);
            $mock->shouldReceive('findWithTrashed')->andReturnUsing(fn (int $id) => Page::withTrashed()->find($id));
        });

        $this->as($admin)->postJson(self::BASE, $this->payload(['slug' => 'brand-new']))
            ->assertStatus(422)->assertJsonValidationErrors(['slug']);
        $this->as($admin)->postJson(self::BASE."/{$page->id}", $this->payload(['slug' => 'racy']))
            ->assertStatus(422)->assertJsonValidationErrors(['slug']);
    }
}
