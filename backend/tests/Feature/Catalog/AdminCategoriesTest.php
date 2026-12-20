<?php

namespace Tests\Feature\Catalog;

use App\Models\Admin;
use App\Models\AuditLog;
use App\Models\Category;
use App\Models\Permission;
use App\Models\Product;
use App\Models\Role;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\Concerns\ActsAsStaff;
use Tests\TestCase;

class AdminCategoriesTest extends TestCase
{
    use ActsAsStaff;

    private const BASE = '/api/v1/admin/catalog/categories';

    protected function setUp(): void
    {
        parent::setUp();
        $this->seedRoles();
        Storage::fake('public');
    }

    private function staffWith(array $permissions): Admin
    {
        $admin = Admin::factory()->create();
        $role = Role::create(['name' => 'cat-'.uniqid(), 'display_name' => ['ar' => 'تصنيفات', 'en' => 'Categories'], 'is_system' => false, 'is_super_admin' => false]);
        $role->permissions()->sync(Permission::whereIn('name', $permissions)->pluck('id')->all());
        $admin->roles()->attach($role->id);
        $admin->forgetPermissionCache();

        return $admin;
    }

    /** @return array<string, mixed> */
    private function payload(array $overrides = []): array
    {
        return array_replace([
            'slug' => 'skin-care',
            'name' => ['ar' => 'العناية بالبشرة', 'en' => 'Skin Care'],
            'description' => ['ar' => 'مرطبات وسيروم', 'en' => 'Moisturizers and serums'],
            'is_active' => true,
        ], $overrides);
    }

    public function test_crud_round_trip_with_translation_maps_and_counts(): void
    {
        $admin = $this->superAdmin();

        $created = $this->as($admin)->postJson(self::BASE, $this->payload())->assertCreated()
            ->assertJsonPath('data.slug', 'skin-care')
            ->assertJsonPath('data.path', '/categories/skin-care')
            ->assertJsonPath('data.translations.name.en', 'Skin Care')
            ->assertJsonPath('data.translations.description.ar', 'مرطبات وسيروم')
            ->assertJsonPath('data.products_count', 0)
            ->assertJsonPath('data.sort_order', 1);
        $id = $created->json('data.id');

        $category = Category::find($id);
        Product::factory()->for($category)->create();
        Product::factory()->for($category)->create()->delete();

        $this->as($admin)->getJson(self::BASE."/{$id}")->assertOk()->assertJsonPath('data.products_count', 1);
        $this->as($admin)->postJson(self::BASE."/{$id}", $this->payload(['name' => ['ar' => 'جديد', 'en' => 'Fresh'], 'is_active' => false]))
            ->assertOk()->assertJsonPath('data.translations.name.ar', 'جديد')->assertJsonPath('data.is_active', false)->assertJsonPath('data.products_count', 1);
        $this->as($admin)->getJson(self::BASE.'?is_active=0')->assertJsonPath('pagination.total', 1);
        $this->as($admin)->getJson(self::BASE.'?search=Fresh')->assertJsonPath('pagination.total', 1);
        $this->as($admin)->getJson(self::BASE.'?search=skin-care')->assertJsonPath('pagination.total', 1);
        $this->as($admin)->getJson(self::BASE.'?search=nothing-here')->assertJsonPath('pagination.total', 0);
    }

    public function test_image_upload_replace_and_remove(): void
    {
        $admin = $this->superAdmin();
        $json = ['Accept' => 'application/json'];

        $id = $this->as($admin)->post(self::BASE, $this->payload() + ['image' => UploadedFile::fake()->image('a.png', 400, 400)], $json)
            ->assertCreated()->json('data.id');
        $first = Category::find($id)->image;
        $this->assertStringStartsWith('categories/', $first);
        Storage::disk('public')->assertExists($first);

        $this->as($admin)->post(self::BASE."/{$id}", $this->payload() + ['image' => UploadedFile::fake()->image('b.png')], $json)->assertOk();
        $second = Category::find($id)->image;
        Storage::disk('public')->assertMissing($first);
        Storage::disk('public')->assertExists($second);

        $this->as($admin)->post(self::BASE."/{$id}", $this->payload() + ['remove_image' => true], $json)
            ->assertOk()->assertJsonPath('data.image_url', null);
        $this->assertNull(Category::find($id)->image);
        Storage::disk('public')->assertMissing($second);

        $this->as($admin)->post(self::BASE."/{$id}", $this->payload() + ['image' => UploadedFile::fake()->image('c.png')], $json)->assertOk();
        $third = Category::find($id)->image;
        $this->as($admin)->deleteJson(self::BASE."/{$id}")->assertOk();
        Storage::disk('public')->assertExists($third);
        $this->as($admin)->deleteJson(self::BASE."/{$id}/force")->assertOk();
        Storage::disk('public')->assertMissing($third);

        $this->as($admin)->post(self::BASE, $this->payload(['slug' => 'bad-file']) + ['image' => UploadedFile::fake()->create('x.pdf', 10, 'application/pdf')], $json)
            ->assertStatus(422)->assertJsonValidationErrors(['image']);
    }

    public function test_remote_seed_image_is_never_deleted_from_disk(): void
    {
        $admin = $this->superAdmin();
        $category = Category::factory()->create(['image' => 'https://images.unsplash.com/photo-1?w=400']);

        $this->as($admin)->postJson(self::BASE."/{$category->id}", $this->payload(['slug' => $category->slug, 'remove_image' => true]))
            ->assertOk()->assertJsonPath('data.image_url', null);
    }

    public function test_name_is_required_in_the_default_locale_and_description_is_plain_text(): void
    {
        $admin = $this->superAdmin();

        $this->as($admin)->postJson(self::BASE, $this->payload(['name' => ['en' => 'Only']]))->assertStatus(422)->assertJsonValidationErrors(['name']);
        $this->as($admin)->postJson(self::BASE, $this->payload(['description' => ['ar' => '<b>x</b>']]))->assertStatus(422)->assertJsonValidationErrors(['description.ar']);
        $this->as($admin)->postJson(self::BASE, $this->payload(['description' => ['ar' => str_repeat('ا', 301)]]))->assertStatus(422)->assertJsonValidationErrors(['description.ar']);
    }

    public function test_slug_rules_and_uniqueness_including_trashed(): void
    {
        $admin = $this->superAdmin();

        foreach (['Skin Care', 'skin_care', '-skin', 'skin--care', 'سلع', str_repeat('a', 121)] as $bad) {
            $this->as($admin)->postJson(self::BASE, $this->payload(['slug' => $bad]))->assertStatus(422)->assertJsonValidationErrors(['slug']);
        }
        $this->as($admin)->postJson(self::BASE, array_diff_key($this->payload(), ['slug' => 1]))->assertStatus(422)->assertJsonValidationErrors(['slug']);

        $first = $this->as($admin)->postJson(self::BASE, $this->payload())->assertCreated()->json('data.id');
        $this->as($admin)->postJson(self::BASE, $this->payload())->assertStatus(422)->assertJsonValidationErrors(['slug']);

        // A trashed category keeps its slug reserved.
        $this->as($admin)->deleteJson(self::BASE."/{$first}")->assertOk();
        $this->as($admin)->postJson(self::BASE, $this->payload())->assertStatus(422)->assertJsonValidationErrors(['slug']);

        // Updating a category with its own slug is fine; stealing another one is not.
        $other = $this->as($admin)->postJson(self::BASE, $this->payload(['slug' => 'hair-care']))->assertCreated()->json('data.id');
        $this->as($admin)->postJson(self::BASE."/{$other}", $this->payload(['slug' => 'hair-care']))->assertOk();
        $this->as($admin)->postJson(self::BASE."/{$other}", $this->payload(['slug' => 'skin-care']))->assertStatus(422)->assertJsonValidationErrors(['slug']);
    }

    public function test_category_with_products_cannot_be_deleted(): void
    {
        $admin = $this->superAdmin();
        $category = Category::factory()->create();
        $product = Product::factory()->for($category)->create();

        $this->as($admin)->deleteJson(self::BASE."/{$category->id}")->assertStatus(422)
            ->assertJsonPath('errors.category.0', __('catalog.category_has_products'));
        $this->assertNull($category->fresh()->deleted_at);

        // A trashed product no longer blocks the soft delete...
        $product->delete();
        $this->as($admin)->deleteJson(self::BASE."/{$category->id}")->assertOk();

        // ...but it still blocks the permanent delete: products never become orphans.
        $this->as($admin)->deleteJson(self::BASE."/{$category->id}/force")->assertStatus(422)
            ->assertJsonPath('errors.category.0', __('catalog.category_has_products'));
        $this->assertDatabaseHas('categories', ['id' => $category->id]);

        $product->forceDelete();
        $this->as($admin)->deleteJson(self::BASE."/{$category->id}/force")->assertOk();
        $this->assertDatabaseMissing('categories', ['id' => $category->id]);
    }

    public function test_force_delete_requires_trash_and_restore_works(): void
    {
        $admin = $this->superAdmin();
        $category = Category::factory()->create();

        $this->as($admin)->deleteJson(self::BASE."/{$category->id}/force")->assertStatus(422);
        $this->as($admin)->postJson(self::BASE."/{$category->id}/restore")->assertNotFound();

        $this->as($admin)->deleteJson(self::BASE."/{$category->id}")->assertOk();
        $this->as($admin)->getJson(self::BASE.'?status=trashed')->assertJsonPath('pagination.total', 1);
        $this->as($admin)->getJson(self::BASE)->assertJsonPath('pagination.total', 0);
        $this->as($admin)->postJson(self::BASE."/{$category->id}", $this->payload())->assertNotFound();
        $this->as($admin)->postJson(self::BASE."/{$category->id}/restore")->assertOk()->assertJsonPath('data.deleted_at', null);
    }

    public function test_reorder_updates_sort_order_in_one_statement(): void
    {
        $admin = $this->superAdmin();
        $a = Category::factory()->create(['sort_order' => 1]);
        $b = Category::factory()->create(['sort_order' => 2]);
        $c = Category::factory()->create(['sort_order' => 3]);
        DB::table('categories')->update(['updated_at' => '2020-01-01 00:00:00']);

        DB::flushQueryLog();
        DB::enableQueryLog();
        $this->as($admin)->postJson(self::BASE.'/reorder', ['ids' => [$c->id, $a->id, $b->id]])->assertOk();
        $log = collect(DB::getQueryLog());
        DB::disableQueryLog();

        $updates = $log->filter(fn (array $q): bool => str_contains(strtolower($q['query']), 'update categories set'));
        $this->assertCount(1, $updates);
        $this->assertStringContainsString('CASE id', $updates->first()['query']);
        $this->assertSame([1, 2, 3], [$c->fresh()->sort_order, $a->fresh()->sort_order, $b->fresh()->sort_order]);
        $this->assertSame(0, Category::query()->where('updated_at', '<', now()->subDay())->count());
        $this->assertSame(1, AuditLog::query()->where('event', 'reordered')->count());
    }

    public function test_reorder_rejects_incomplete_trashed_unknown_and_duplicate_ids(): void
    {
        $admin = $this->superAdmin();
        $a = Category::factory()->create();
        $b = Category::factory()->create();
        $gone = Category::factory()->create();
        $gone->delete();

        $this->as($admin)->postJson(self::BASE.'/reorder', ['ids' => [$a->id]])->assertStatus(422)->assertJsonValidationErrors(['ids']);
        $this->as($admin)->postJson(self::BASE.'/reorder', ['ids' => [$a->id, $b->id, $gone->id]])->assertStatus(422);
        $this->as($admin)->postJson(self::BASE.'/reorder', ['ids' => [$a->id, 99999]])->assertStatus(422);
        $this->as($admin)->postJson(self::BASE.'/reorder', ['ids' => [$a->id, $a->id]])->assertStatus(422);
        $this->as($admin)->postJson(self::BASE.'/reorder', ['ids' => []])->assertStatus(422);
    }

    /** @return array<string, array{0: string, 1: string, 2: string}> */
    public static function actions(): array
    {
        return [
            'list' => ['get', '', 'catalog.categories.list'],
            'view' => ['get', '/1', 'catalog.categories.view'],
            'create' => ['post', '', 'catalog.categories.create'],
            'update' => ['post', '/1', 'catalog.categories.update'],
            'reorder' => ['post', '/reorder', 'catalog.categories.update'],
            'delete' => ['delete', '/1', 'catalog.categories.delete'],
            'restore' => ['post', '/1/restore', 'catalog.categories.restore'],
            'force' => ['delete', '/1/force', 'catalog.categories.force_delete'],
        ];
    }

    #[DataProvider('actions')]
    public function test_permission_is_enforced(string $method, string $suffix, string $permission): void
    {
        $category = Category::factory()->create();
        $url = self::BASE.str_replace('/1', "/{$category->id}", $suffix);
        $body = $this->payload() + ['ids' => [$category->id]];

        $this->as($this->staffWith(['dashboard.overview.view']))->json($method, $url, $body)->assertForbidden();

        $this->app['auth']->forgetGuards();
        $this->flushHeaders()->json($method, $url, $body)->assertUnauthorized();

        $this->assertNotSame(403, $this->as($this->staffWith([$permission]))->json($method, $url, $body)->status());
    }

    public function test_list_query_count_is_constant(): void
    {
        $admin = $this->superAdmin();

        foreach (range(1, 4) as $i) {
            Product::factory()->for(Category::factory())->create();
        }
        $this->as($admin)->getJson(self::BASE);
        [, $few] = $this->countQueries(fn () => $this->as($admin)->getJson(self::BASE.'?per_page=100')->assertOk());

        foreach (range(1, 26) as $i) {
            Product::factory()->for(Category::factory())->create();
        }
        [$response, $many] = $this->countQueries(fn () => $this->as($admin)->getJson(self::BASE.'?per_page=100')->assertOk());

        $this->assertCount(30, $response->json('data'));
        $this->assertSame($few, $many);
    }

    public function test_update_writes_an_audit_row(): void
    {
        $admin = $this->superAdmin();
        $category = Category::factory()->create();

        $this->as($admin)->postJson(self::BASE."/{$category->id}", $this->payload(['slug' => $category->slug]))->assertOk();

        $this->assertDatabaseHas('audit_logs', ['auditable_type' => $category->getMorphClass(), 'auditable_id' => $category->id, 'event' => 'updated', 'actor_id' => $admin->id]);
    }

    public function test_unknown_category_is_404(): void
    {
        $this->as($this->superAdmin())->getJson(self::BASE.'/9999')->assertNotFound();
    }

    public function test_product_editors_can_list_categories_for_the_product_form(): void
    {
        Category::factory()->create();

        $this->as($this->staffWith(['catalog.products.update']))->getJson(self::BASE)->assertOk();
        $this->as($this->staffWith(['catalog.products.create']))->getJson(self::BASE)->assertOk();
        $this->as($this->staffWith(['catalog.products.list']))->getJson(self::BASE)->assertForbidden();
        $this->as($this->staffWith(['dashboard.overview.view']))->getJson(self::BASE)->assertForbidden();
    }

    public function test_search_is_case_insensitive_and_treats_wildcards_literally(): void
    {
        $admin = $this->superAdmin();
        Category::factory()->create(['slug' => 'alpha', 'name' => ['ar' => 'عناية', 'en' => 'Skin Care']]);
        Category::factory()->create(['slug' => 'beta', 'name' => ['ar' => 'شعر', 'en' => '50% Off_Deals']]);
        Category::factory()->create(['slug' => 'gamma', 'name' => ['ar' => 'أسنان', 'en' => 'Teeth']]);

        $this->as($admin)->getJson(self::BASE.'?search=skin%20CARE')->assertJsonPath('pagination.total', 1)->assertJsonPath('data.0.slug', 'alpha');
        $this->as($admin)->getJson(self::BASE.'?search='.urlencode('50%'))->assertJsonPath('pagination.total', 1)->assertJsonPath('data.0.slug', 'beta');
        $this->as($admin)->getJson(self::BASE.'?search='.urlencode('off_d'))->assertJsonPath('pagination.total', 1);
        $this->as($admin)->getJson(self::BASE.'?search='.urlencode('%'))->assertJsonPath('pagination.total', 1);
        $this->as($admin)->getJson(self::BASE.'?search='.urlencode('_'))->assertJsonPath('pagination.total', 1);
    }
}
