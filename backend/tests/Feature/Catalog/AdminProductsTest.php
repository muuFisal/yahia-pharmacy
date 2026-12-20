<?php

namespace Tests\Feature\Catalog;

use App\Models\Admin;
use App\Models\Category;
use App\Models\Permission;
use App\Models\Product;
use App\Models\ProductImage;
use App\Models\Role;
use App\Repositories\Catalog\ProductRepository;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use PHPUnit\Framework\Attributes\DataProvider;
use RuntimeException;
use Tests\Concerns\ActsAsStaff;
use Tests\TestCase;

class AdminProductsTest extends TestCase
{
    use ActsAsStaff;

    private const BASE = '/api/v1/admin/catalog/products';

    protected function setUp(): void
    {
        parent::setUp();
        $this->seedRoles();
        Storage::fake('public');
    }

    private function staffWith(array $permissions): Admin
    {
        $admin = Admin::factory()->create();
        $role = Role::create(['name' => 'prod-'.uniqid(), 'display_name' => ['ar' => 'منتجات', 'en' => 'Products'], 'is_system' => false, 'is_super_admin' => false]);
        $role->permissions()->sync(Permission::whereIn('name', $permissions)->pluck('id')->all());
        $admin->roles()->attach($role->id);
        $admin->forgetPermissionCache();

        return $admin;
    }

    /** @return array<string, mixed> */
    private function payload(?Category $category = null, array $overrides = []): array
    {
        return array_replace([
            'slug' => 'vitamin-c-serum',
            'category_id' => ($category ?? Category::factory()->create())->id,
            'name' => ['ar' => 'سيروم فيتامين سي', 'en' => 'Vitamin C Serum'],
            'description' => ['ar' => 'وصف', 'en' => 'Description'],
            'active_ingredient' => ['ar' => 'فيتامين سي', 'en' => 'Vitamin C'],
            'brand' => ['ar' => 'لاروش', 'en' => 'La Roche'],
            'price' => '340.00',
            'compare_at_price' => '480.00',
            'dosage_form' => 'cream_ointment',
            'target_group' => 'everyone',
            'requires_prescription' => false,
            'in_stock' => true,
            'is_best_seller' => false,
            'is_new' => true,
            'is_active' => true,
        ], $overrides);
    }

    public function test_crud_round_trip_with_translation_maps_and_immutable_sku(): void
    {
        $admin = $this->superAdmin();

        $created = $this->as($admin)->postJson(self::BASE, $this->payload())->assertCreated()
            ->assertJsonPath('data.slug', 'vitamin-c-serum')
            ->assertJsonPath('data.sku', 'P-000001')
            ->assertJsonPath('data.path', '/products/vitamin-c-serum')
            ->assertJsonPath('data.price', '340.00')
            ->assertJsonPath('data.compare_at_price', '480.00')
            ->assertJsonPath('data.discount_percent', 29)
            ->assertJsonPath('data.is_offer', true)
            ->assertJsonPath('data.dosage_form.value', 'cream_ointment')
            ->assertJsonPath('data.translations.name.en', 'Vitamin C Serum')
            ->assertJsonPath('data.translations.brand.ar', 'لاروش')
            ->assertJsonPath('data.category.id', fn ($id) => is_int($id));
        $id = $created->json('data.id');

        $second = $this->as($admin)->postJson(self::BASE, $this->payload(null, ['slug' => 'second-one']))->assertCreated();
        $this->assertSame('P-000002', $second->json('data.sku'));

        // SKU is read-only: an attempt to send one is ignored.
        $this->as($admin)->postJson(self::BASE."/{$id}", $this->payload(null, ['category_id' => Product::find($id)->category_id, 'sku' => 'HACK-1', 'price' => '300.00', 'compare_at_price' => null]))
            ->assertOk()
            ->assertJsonPath('data.sku', 'P-000001')
            ->assertJsonPath('data.price', '300.00')
            ->assertJsonPath('data.compare_at_price', null)
            ->assertJsonPath('data.is_offer', false)
            ->assertJsonPath('data.discount_percent', null);

        $this->as($admin)->getJson(self::BASE."/{$id}")->assertOk()->assertJsonPath('data.sku', 'P-000001');
        $this->as($admin)->getJson(self::BASE.'?search=second-one')->assertJsonPath('pagination.total', 1);
        $this->as($admin)->getJson(self::BASE.'?search=P-000002')->assertJsonPath('pagination.total', 1);
        $this->as($admin)->getJson(self::BASE.'?search=Vitamin')->assertJsonPath('pagination.total', 2);
        $this->as($admin)->getJson(self::BASE.'?search=فيتامين')->assertJsonPath('pagination.total', 2);
        $this->as($admin)->getJson(self::BASE.'?search=nothing-here')->assertJsonPath('pagination.total', 0);
        $this->as($admin)->getJson(self::BASE.'?search=%25')->assertJsonPath('pagination.total', 0);
        $this->as($admin)->getJson(self::BASE.'?offers=1')->assertJsonPath('pagination.total', 1);
        $this->as($admin)->getJson(self::BASE.'?in_stock=0')->assertJsonPath('pagination.total', 0);
        $this->as($admin)->getJson(self::BASE.'?category_id='.Product::find($id)->category_id)->assertJsonPath('pagination.total', 1);
    }

    public function test_main_image_upload_replace_and_force_delete_removes_every_file(): void
    {
        $admin = $this->superAdmin();
        $json = ['Accept' => 'application/json'];

        $id = $this->as($admin)->post(self::BASE, $this->payload() + ['image' => UploadedFile::fake()->image('a.png')], $json)->assertCreated()->json('data.id');
        $main = Product::find($id)->image;
        $this->assertStringStartsWith('products/', $main);
        Storage::disk('public')->assertExists($main);

        $this->as($admin)->post(self::BASE."/{$id}", $this->payload(Product::find($id)->category) + ['image' => UploadedFile::fake()->image('b.png')], $json)->assertOk();
        Storage::disk('public')->assertMissing($main);
        $main = Product::find($id)->image;

        $gallery = [];
        foreach (['g1.png', 'g2.png'] as $name) {
            $path = 'products/'.$name;
            Storage::disk('public')->put($path, 'x');
            ProductImage::query()->create(['product_id' => $id, 'path' => $path, 'sort_order' => count($gallery) + 1]);
            $gallery[] = $path;
        }

        $this->as($admin)->deleteJson(self::BASE."/{$id}/force")->assertStatus(422);
        $this->as($admin)->deleteJson(self::BASE."/{$id}")->assertOk();
        Storage::disk('public')->assertExists($main);
        $this->as($admin)->deleteJson(self::BASE."/{$id}/force")->assertOk();
        Storage::disk('public')->assertMissing($main);
        foreach ($gallery as $path) {
            Storage::disk('public')->assertMissing($path);
        }
        $this->assertDatabaseMissing('products', ['id' => $id]);
        $this->assertDatabaseMissing('product_images', ['product_id' => $id]);

        $this->as($admin)->post(self::BASE, $this->payload(null, ['slug' => 'bad-file']) + ['image' => UploadedFile::fake()->create('x.pdf', 10, 'application/pdf')], $json)
            ->assertStatus(422)->assertJsonValidationErrors(['image']);
    }

    public function test_remote_seed_image_is_never_deleted_from_disk(): void
    {
        $admin = $this->superAdmin();
        $product = Product::factory()->create(['image' => 'https://images.unsplash.com/photo-1?w=400']);

        $this->as($admin)->postJson(self::BASE."/{$product->id}", $this->payload($product->category, ['slug' => $product->slug, 'remove_image' => true]))
            ->assertOk()->assertJsonPath('data.image_url', null);
    }

    public function test_compare_at_price_must_exceed_price(): void
    {
        $admin = $this->superAdmin();

        foreach (['340.00', '100.00', '1.00'] as $bad) {
            $this->as($admin)->postJson(self::BASE, $this->payload(null, ['compare_at_price' => $bad]))
                ->assertStatus(422)->assertJsonValidationErrors(['compare_at_price']);
        }

        $this->as($admin)->postJson(self::BASE, $this->payload(null, ['compare_at_price' => '340.01']))->assertCreated();

        // An update must also respect it.
        $product = Product::factory()->create(['price' => '100.00']);
        $this->as($admin)->postJson(self::BASE."/{$product->id}", $this->payload($product->category, ['slug' => $product->slug, 'price' => '100.00', 'compare_at_price' => '99.00']))
            ->assertStatus(422)->assertJsonValidationErrors(['compare_at_price']);
        $this->assertNull($product->fresh()->compare_at_price);
    }

    public function test_raising_price_above_the_stored_compare_price_is_rejected_when_the_field_is_omitted(): void
    {
        $admin = $this->superAdmin();
        $product = Product::factory()->create(['price' => '100.00', 'compare_at_price' => '150.00']);
        $payload = $this->payload($product->category, ['slug' => $product->slug, 'price' => '200.00']);
        unset($payload['compare_at_price']);

        $this->as($admin)->postJson(self::BASE."/{$product->id}", $payload)
            ->assertStatus(422)->assertJsonPath('errors.compare_at_price.0', __('catalog.compare_at_must_exceed_price'));
        $this->assertSame('100.00', $product->fresh()->price);
        $this->assertSame('150.00', $product->fresh()->compare_at_price);

        // Equal is not an offer either.
        $payload['price'] = '150.00';
        $this->as($admin)->postJson(self::BASE."/{$product->id}", $payload)->assertStatus(422)->assertJsonValidationErrors(['compare_at_price']);

        // Lowering the price keeps the stored compare price valid.
        $payload['price'] = '120.00';
        $this->as($admin)->postJson(self::BASE."/{$product->id}", $payload)->assertOk()->assertJsonPath('data.compare_at_price', '150.00');
    }

    public function test_sending_an_empty_compare_price_clears_the_offer(): void
    {
        $admin = $this->superAdmin();
        $product = Product::factory()->create(['price' => '100.00', 'compare_at_price' => '150.00']);

        foreach ([null, ''] as $empty) {
            Product::query()->whereKey($product->id)->update(['compare_at_price' => '150.00']);
            $payload = $this->payload($product->category, ['slug' => $product->slug, 'price' => '200.00', 'compare_at_price' => $empty]);

            $this->as($admin)->postJson(self::BASE."/{$product->id}", $payload)
                ->assertOk()->assertJsonPath('data.compare_at_price', null)->assertJsonPath('data.is_offer', false);
            $this->assertNull($product->fresh()->compare_at_price);
        }
    }

    public function test_restore_is_refused_while_the_category_is_trashed(): void
    {
        $admin = $this->superAdmin();
        $product = Product::factory()->create();
        $this->as($admin)->deleteJson(self::BASE."/{$product->id}")->assertOk();
        $product->category->delete();

        $this->as($admin)->postJson(self::BASE."/{$product->id}/restore")
            ->assertStatus(422)->assertJsonPath('errors.category_id.0', __('catalog.category_trashed'));
        $this->assertNotNull($product->fresh()?->deleted_at ?? Product::withTrashed()->find($product->id)->deleted_at);

        $product->category()->withTrashed()->first()->restore();
        $this->as($admin)->postJson(self::BASE."/{$product->id}/restore")->assertOk();
    }

    public function test_failed_create_leaves_no_row_no_file_and_releases_the_sku(): void
    {
        $admin = $this->superAdmin();
        $this->mock(ProductRepository::class)->shouldReceive('create')->once()->andThrow(new RuntimeException('boom'));
        // An existing counter (not an empty table) proves the rollback releases the number instead of just never creating a row.
        DB::table('number_sequences')->insert(['key' => 'product_sku', 'next_value' => 7, 'created_at' => now(), 'updated_at' => now()]);

        $this->as($admin)->post(self::BASE, $this->payload() + ['image' => UploadedFile::fake()->image('a.png')], ['Accept' => 'application/json'])
            ->assertStatus(500);

        $this->assertSame(0, Product::withTrashed()->count());
        $this->assertSame([], Storage::disk('public')->allFiles());

        // The number issued inside the rolled-back transaction is released: the counter is unchanged.
        $this->assertSame(7, (int) DB::table('number_sequences')->where('key', 'product_sku')->value('next_value'));
    }

    public function test_price_validation_rejects_negative_and_three_decimals(): void
    {
        $admin = $this->superAdmin();

        foreach (['-5', '0', '0.00', '12.345', 'abc', '100000000.00', ''] as $bad) {
            $this->as($admin)->postJson(self::BASE, $this->payload(null, ['price' => $bad, 'compare_at_price' => null]))
                ->assertStatus(422)->assertJsonValidationErrors(['price']);
        }

        $this->as($admin)->postJson(self::BASE, $this->payload(null, ['price' => '12.5', 'compare_at_price' => null]))
            ->assertCreated()->assertJsonPath('data.price', '12.50');
    }

    public function test_description_rejects_html_and_text_limits_apply(): void
    {
        $admin = $this->superAdmin();

        $this->as($admin)->postJson(self::BASE, $this->payload(null, ['description' => ['ar' => '<b>x</b>']]))->assertStatus(422)->assertJsonValidationErrors(['description.ar']);
        $this->as($admin)->postJson(self::BASE, $this->payload(null, ['description' => ['ar' => str_repeat('ا', 5001)]]))->assertStatus(422)->assertJsonValidationErrors(['description.ar']);
        $this->as($admin)->postJson(self::BASE, $this->payload(null, ['name' => ['en' => 'Only English']]))->assertStatus(422)->assertJsonValidationErrors(['name']);
        $this->as($admin)->postJson(self::BASE, $this->payload(null, ['dosage_form' => 'nope']))->assertStatus(422)->assertJsonValidationErrors(['dosage_form']);
        $this->as($admin)->postJson(self::BASE, $this->payload(null, ['target_group' => 'nope']))->assertStatus(422)->assertJsonValidationErrors(['target_group']);

        foreach (['Bad Slug', 'bad_slug', 'سلعة', '-x'] as $slug) {
            $this->as($admin)->postJson(self::BASE, $this->payload(null, ['slug' => $slug]))->assertStatus(422)->assertJsonValidationErrors(['slug']);
        }
    }

    public function test_slug_is_unique_including_trashed(): void
    {
        $admin = $this->superAdmin();

        $first = $this->as($admin)->postJson(self::BASE, $this->payload())->assertCreated()->json('data.id');
        $this->as($admin)->postJson(self::BASE, $this->payload())->assertStatus(422)->assertJsonValidationErrors(['slug']);
        $this->as($admin)->deleteJson(self::BASE."/{$first}")->assertOk();
        $this->as($admin)->postJson(self::BASE, $this->payload())->assertStatus(422)->assertJsonValidationErrors(['slug']);
    }

    public function test_trashed_or_unknown_category_is_rejected(): void
    {
        $admin = $this->superAdmin();
        $category = Category::factory()->create();
        $category->delete();

        $this->as($admin)->postJson(self::BASE, $this->payload($category))->assertStatus(422)->assertJsonValidationErrors(['category_id']);
        $this->as($admin)->postJson(self::BASE, $this->payload(null, ['category_id' => 99999]))->assertStatus(422)->assertJsonValidationErrors(['category_id']);
    }

    public function test_soft_delete_restore_and_trash_listing(): void
    {
        $admin = $this->superAdmin();
        $product = Product::factory()->create();

        $this->as($admin)->postJson(self::BASE."/{$product->id}/restore")->assertNotFound();
        $this->as($admin)->deleteJson(self::BASE."/{$product->id}")->assertOk();
        $this->as($admin)->getJson(self::BASE)->assertJsonPath('pagination.total', 0);
        $this->as($admin)->getJson(self::BASE.'?status=trashed')->assertJsonPath('pagination.total', 1);
        $this->as($admin)->postJson(self::BASE."/{$product->id}", $this->payload($product->category, ['slug' => $product->slug]))->assertNotFound();
        $this->as($admin)->postJson(self::BASE."/{$product->id}/restore")->assertOk()->assertJsonPath('data.deleted_at', null);
        $this->assertNotNull($product->fresh());
    }

    public function test_metrics_counts_and_permission(): void
    {
        $admin = $this->superAdmin();
        $category = Category::factory()->create();
        Product::factory()->for($category)->create();
        Product::factory()->for($category)->create(['in_stock' => false]);
        Product::factory()->for($category)->create(['price' => '100.00', 'compare_at_price' => '150.00']);
        Product::factory()->for($category)->create(['requires_prescription' => true, 'is_active' => false]);
        Product::factory()->for($category)->create()->delete();

        $this->as($admin)->getJson(self::BASE.'/metrics')->assertOk()
            ->assertJsonPath('data.total', 4)
            ->assertJsonPath('data.active', 3)
            ->assertJsonPath('data.out_of_stock', 1)
            ->assertJsonPath('data.on_offer', 1)
            ->assertJsonPath('data.requires_prescription', 1);

        $this->as($this->staffWith(['catalog.products.list']))->getJson(self::BASE.'/metrics')->assertForbidden();
        $this->as($this->staffWith(['catalog.products.view_stats']))->getJson(self::BASE.'/metrics')->assertOk();
    }

    /** @return array<string, array{0: string, 1: string, 2: string}> */
    public static function actions(): array
    {
        return [
            'list' => ['get', '', 'catalog.products.list'],
            'metrics' => ['get', '/metrics', 'catalog.products.view_stats'],
            'view' => ['get', '/1', 'catalog.products.view'],
            'create' => ['post', '', 'catalog.products.create'],
            'update' => ['post', '/1', 'catalog.products.update'],
            'delete' => ['delete', '/1', 'catalog.products.delete'],
            'restore' => ['post', '/1/restore', 'catalog.products.restore'],
            'force' => ['delete', '/1/force', 'catalog.products.force_delete'],
        ];
    }

    #[DataProvider('actions')]
    public function test_permission_is_enforced(string $method, string $suffix, string $permission): void
    {
        $product = Product::factory()->create();
        $url = self::BASE.str_replace('/1', "/{$product->id}", $suffix);
        $body = $this->payload($product->category, ['slug' => 'perm-check']);

        $this->as($this->staffWith(['dashboard.overview.view']))->json($method, $url, $body)->assertForbidden();

        $this->app['auth']->forgetGuards();
        $this->flushHeaders()->json($method, $url, $body)->assertUnauthorized();

        $this->assertNotSame(403, $this->as($this->staffWith([$permission]))->json($method, $url, $body)->status());
    }

    public function test_list_query_count_is_constant(): void
    {
        $admin = $this->superAdmin();
        $category = Category::factory()->create();

        Product::factory()->count(5)->for($category)->create();
        $this->as($admin)->getJson(self::BASE);
        [, $few] = $this->countQueries(fn () => $this->as($admin)->getJson(self::BASE.'?per_page=100')->assertOk());

        Product::factory()->count(25)->for(Category::factory())->create();
        [$response, $many] = $this->countQueries(fn () => $this->as($admin)->getJson(self::BASE.'?per_page=100')->assertOk());

        $this->assertCount(30, $response->json('data'));
        $this->assertSame($few, $many);
    }

    public function test_create_and_update_write_audit_rows(): void
    {
        $admin = $this->superAdmin();
        $id = $this->as($admin)->postJson(self::BASE, $this->payload())->assertCreated()->json('data.id');
        $product = Product::find($id);

        $this->as($admin)->postJson(self::BASE."/{$id}", $this->payload($product->category, ['slug' => 'vitamin-c-serum', 'price' => '350.00']))->assertOk();

        $this->assertDatabaseHas('audit_logs', ['auditable_type' => $product->getMorphClass(), 'auditable_id' => $id, 'event' => 'created', 'actor_id' => $admin->id]);
        $this->assertDatabaseHas('audit_logs', ['auditable_type' => $product->getMorphClass(), 'auditable_id' => $id, 'event' => 'updated', 'actor_id' => $admin->id]);
    }

    public function test_unknown_product_is_404(): void
    {
        $this->as($this->superAdmin())->getJson(self::BASE.'/9999')->assertNotFound();
    }

    public function test_sku_collision_is_reported_on_sku_not_slug(): void
    {
        $admin = $this->superAdmin();
        $this->as($admin)->postJson(self::BASE, $this->payload())->assertCreated();
        DB::table('number_sequences')->where('key', 'product_sku')->update(['next_value' => 1]);

        $this->as($admin)->postJson(self::BASE, $this->payload(null, ['slug' => 'another-product']))
            ->assertStatus(422)->assertJsonValidationErrors(['sku'])->assertJsonMissingValidationErrors(['slug']);
    }
}
