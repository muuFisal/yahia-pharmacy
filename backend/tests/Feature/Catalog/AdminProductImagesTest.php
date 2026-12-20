<?php

namespace Tests\Feature\Catalog;

use App\Models\Admin;
use App\Models\Permission;
use App\Models\Product;
use App\Models\ProductImage;
use App\Models\Role;
use App\Services\Seo\SitemapService;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Storage;
use Tests\Concerns\ActsAsStaff;
use Tests\TestCase;

class AdminProductImagesTest extends TestCase
{
    use ActsAsStaff;

    private const BASE = '/api/v1/admin/catalog/products';

    protected function setUp(): void
    {
        parent::setUp();
        $this->seedRoles();
        Storage::fake('public');
    }

    /** @return array<int, UploadedFile> */
    private function files(int $count): array
    {
        return array_map(fn (int $i): UploadedFile => UploadedFile::fake()->image("g{$i}.png", 200, 200), range(1, $count));
    }

    public function test_upload_several_images_in_order(): void
    {
        $admin = $this->superAdmin();
        $product = Product::factory()->create();

        $response = $this->as($admin)->post(self::BASE."/{$product->id}/images", ['images' => $this->files(3)], ['Accept' => 'application/json'])
            ->assertCreated()->assertJsonCount(3, 'data')->assertJsonPath('message', __('catalog.gallery_images_uploaded'));

        $this->assertSame([1, 2, 3], array_column($response->json('data'), 'sort_order'));
        foreach ($response->json('data') as $row) {
            $this->assertArrayHasKey('url', $row);
        }
        foreach (ProductImage::all() as $image) {
            $this->assertStringStartsWith('products/', $image->path);
            Storage::disk('public')->assertExists($image->path);
        }

        // A second upload appends after the existing ones.
        $second = $this->as($admin)->post(self::BASE."/{$product->id}/images", ['images' => $this->files(2)], ['Accept' => 'application/json'])->assertCreated();
        $this->assertSame([4, 5], array_column($second->json('data'), 'sort_order'));

        $this->as($admin)->getJson(self::BASE."/{$product->id}")->assertJsonCount(5, 'data.gallery');
    }

    public function test_gallery_limit_is_eight(): void
    {
        $admin = $this->superAdmin();
        $product = Product::factory()->create();

        $this->as($admin)->post(self::BASE."/{$product->id}/images", ['images' => $this->files(6)], ['Accept' => 'application/json'])->assertCreated();
        $this->as($admin)->post(self::BASE."/{$product->id}/images", ['images' => $this->files(3)], ['Accept' => 'application/json'])
            ->assertStatus(422)->assertJsonPath('errors.images.0', __('catalog.gallery_limit'));
        $this->assertSame(6, ProductImage::count());
        $this->assertCount(6, Storage::disk('public')->allFiles('products'));

        $this->as($admin)->post(self::BASE."/{$product->id}/images", ['images' => $this->files(2)], ['Accept' => 'application/json'])->assertCreated();
        $this->assertSame(8, ProductImage::count());

        // More than 8 in a single request is rejected by validation too.
        $other = Product::factory()->create();
        $this->as($admin)->post(self::BASE."/{$other->id}/images", ['images' => $this->files(9)], ['Accept' => 'application/json'])->assertStatus(422);
    }

    public function test_upload_rejects_non_images_and_empty_requests(): void
    {
        $admin = $this->superAdmin();
        $product = Product::factory()->create();
        $headers = ['Accept' => 'application/json'];

        $this->as($admin)->post(self::BASE."/{$product->id}/images", ['images' => [UploadedFile::fake()->create('x.pdf', 10, 'application/pdf')]], $headers)
            ->assertStatus(422)->assertJsonValidationErrors(['images.0']);
        $this->as($admin)->post(self::BASE."/{$product->id}/images", [], $headers)->assertStatus(422)->assertJsonValidationErrors(['images']);
        $this->as($admin)->post(self::BASE.'/9999/images', ['images' => $this->files(1)], $headers)->assertNotFound();
    }

    public function test_delete_removes_the_row_and_file(): void
    {
        $admin = $this->superAdmin();
        $product = Product::factory()->create();
        $this->as($admin)->post(self::BASE."/{$product->id}/images", ['images' => $this->files(2)], ['Accept' => 'application/json'])->assertCreated();
        $image = ProductImage::query()->orderBy('id')->first();

        $this->as($admin)->deleteJson(self::BASE."/{$product->id}/images/{$image->id}")->assertOk();

        $this->assertDatabaseMissing('product_images', ['id' => $image->id]);
        Storage::disk('public')->assertMissing($image->path);
        $this->assertSame(1, ProductImage::count());
    }

    public function test_cannot_delete_another_products_image(): void
    {
        $admin = $this->superAdmin();
        $mine = Product::factory()->create();
        $theirs = Product::factory()->create();
        $this->as($admin)->post(self::BASE."/{$theirs->id}/images", ['images' => $this->files(1)], ['Accept' => 'application/json'])->assertCreated();
        $image = ProductImage::query()->firstOrFail();

        $this->as($admin)->deleteJson(self::BASE."/{$mine->id}/images/{$image->id}")->assertNotFound();

        $this->assertDatabaseHas('product_images', ['id' => $image->id]);
        Storage::disk('public')->assertExists($image->path);
    }

    public function test_reorder_requires_exact_id_set(): void
    {
        $admin = $this->superAdmin();
        $product = Product::factory()->create();
        $other = Product::factory()->create();
        $this->as($admin)->post(self::BASE."/{$product->id}/images", ['images' => $this->files(3)], ['Accept' => 'application/json'])->assertCreated();
        $this->as($admin)->post(self::BASE."/{$other->id}/images", ['images' => $this->files(1)], ['Accept' => 'application/json'])->assertCreated();
        [$a, $b, $c] = ProductImage::query()->where('product_id', $product->id)->orderBy('id')->pluck('id')->all();
        $foreign = ProductImage::query()->where('product_id', $other->id)->value('id');
        $url = self::BASE."/{$product->id}/images/reorder";

        $this->as($admin)->postJson($url, ['ids' => [$c, $a, $b]])->assertOk();
        $this->assertSame([$c, $a, $b], ProductImage::query()->where('product_id', $product->id)->orderBy('sort_order')->pluck('id')->all());

        $this->as($admin)->postJson($url, ['ids' => [$a, $b]])->assertStatus(422);
        $this->as($admin)->postJson($url, ['ids' => [$a, $b, $c, $foreign]])->assertStatus(422);
        $this->as($admin)->postJson($url, ['ids' => [$a, $b, $foreign]])->assertStatus(422);
        $this->as($admin)->postJson($url, ['ids' => [$a, $a, $b]])->assertStatus(422);
        $this->as($admin)->postJson($url, ['ids' => []])->assertStatus(422);
        $this->assertSame([$c, $a, $b], ProductImage::query()->where('product_id', $product->id)->orderBy('sort_order')->pluck('id')->all());
    }

    public function test_gallery_routes_require_the_update_permission(): void
    {
        $product = Product::factory()->create();
        $role = Role::create(['name' => 'viewer-'.uniqid(), 'display_name' => ['ar' => 'م', 'en' => 'V'], 'is_system' => false, 'is_super_admin' => false]);
        $role->permissions()->sync(Permission::whereIn('name', ['catalog.products.view', 'catalog.products.list'])->pluck('id')->all());
        $viewer = Admin::factory()->create();
        $viewer->roles()->attach($role->id);
        $viewer->forgetPermissionCache();

        $this->as($viewer)->post(self::BASE."/{$product->id}/images", ['images' => $this->files(1)], ['Accept' => 'application/json'])->assertForbidden();
        $this->as($viewer)->postJson(self::BASE."/{$product->id}/images/reorder", ['ids' => [1]])->assertForbidden();
        $this->as($viewer)->deleteJson(self::BASE."/{$product->id}/images/1")->assertForbidden();

        $this->app['auth']->forgetGuards();
        $this->flushHeaders()->deleteJson(self::BASE."/{$product->id}/images/1")->assertUnauthorized();
    }

    public function test_gallery_changes_touch_the_product_and_clear_the_sitemap_cache(): void
    {
        $admin = $this->superAdmin();
        $product = Product::factory()->create();
        $stale = fn () => Product::whereKey($product->id)->update(['updated_at' => now()->subDay()]);
        $version = fn () => Cache::get(SitemapService::VERSION_KEY);

        $stale();
        $before = $version();
        $this->as($admin)->post(self::BASE."/{$product->id}/images", ['images' => $this->files(2)], ['Accept' => 'application/json'])->assertCreated();
        $this->assertTrue($product->fresh()->updated_at->gt(now()->subHour()), 'touched (midnight-safe: the stale stamp is a day old)');
        $this->assertNotSame($before, $version());

        $ids = ProductImage::query()->where('product_id', $product->id)->orderBy('id')->pluck('id')->all();

        $stale();
        $before = $version();
        $this->as($admin)->postJson(self::BASE."/{$product->id}/images/reorder", ['ids' => array_reverse($ids)])->assertOk();
        $this->assertTrue($product->fresh()->updated_at->gt(now()->subHour()), 'touched (midnight-safe: the stale stamp is a day old)');
        $this->assertNotSame($before, $version());

        $stale();
        $before = $version();
        $this->as($admin)->deleteJson(self::BASE."/{$product->id}/images/{$ids[0]}")->assertOk();
        $this->assertTrue($product->fresh()->updated_at->gt(now()->subHour()), 'touched (midnight-safe: the stale stamp is a day old)');
        $this->assertNotSame($before, $version());
    }
}
