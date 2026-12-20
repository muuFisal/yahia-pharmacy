<?php

namespace Tests\Feature\Catalog;

use App\Models\Admin;
use App\Models\Category;
use App\Models\Product;
use App\Services\Catalog\ProductService;
use App\Utils\ImageManager;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Tests\Concerns\ActsAsStaff;
use Tests\TestCase;

/**
 * The check-then-write races in the catalog: a category is soft/force-deleted while a product is being
 * created under it, and an offer pair is validated against a product row another request is changing.
 * Both sides lock the category row and the product row, so the checks run on serialized, current data.
 */
class CatalogWriteLockingTest extends TestCase
{
    use ActsAsStaff;

    private const PRODUCTS = '/api/v1/admin/catalog/products';

    private const CATEGORIES = '/api/v1/admin/catalog/categories';

    protected function setUp(): void
    {
        parent::setUp();
        $this->seedRoles();
        Storage::fake('public');
    }

    /** @return list<string> */
    private function captureSql(callable $action): array
    {
        $sql = [];
        DB::listen(function ($query) use (&$sql): void {
            $sql[] = strtolower($query->sql);
        });
        $action();

        return $sql;
    }

    /** @return array<string, mixed> */
    private function payload(Category $category, array $overrides = []): array
    {
        return array_replace([
            'slug' => 'zinc-tabs',
            'category_id' => $category->id,
            'name' => ['ar' => 'زنك', 'en' => 'Zinc'],
            'price' => '100.00',
            'dosage_form' => 'cream_ointment',
            'target_group' => 'everyone',
            'is_active' => true,
        ], $overrides);
    }

    public function test_category_soft_delete_locks_the_category_row_before_the_product_check(): void
    {
        $category = Category::factory()->create();
        $admin = $this->superAdmin();

        $sql = $this->captureSql(fn () => $this->as($admin)->deleteJson(self::CATEGORIES."/{$category->id}")->assertOk());

        $lock = $this->firstIndex($sql, fn (string $q) => str_contains($q, 'from `categories`') && str_contains($q, 'for update'));
        $check = $this->firstIndex($sql, fn (string $q) => str_contains($q, 'from `products`'));
        $this->assertNotNull($lock, 'category row must be locked FOR UPDATE');
        $this->assertNotNull($check);
        $this->assertLessThan($check, $lock);
    }

    public function test_category_force_delete_locks_the_category_row(): void
    {
        $category = Category::factory()->create();
        $category->delete();

        $sql = $this->captureSql(fn () => $this->as($this->superAdmin())->deleteJson(self::CATEGORIES."/{$category->id}/force")->assertOk());

        $this->assertNotNull($this->firstIndex($sql, fn (string $q) => str_contains($q, 'from `categories`') && str_contains($q, 'for update')));
    }

    public function test_product_create_and_update_lock_the_target_category_row(): void
    {
        $category = Category::factory()->create();
        $admin = $this->superAdmin();

        $sql = $this->captureSql(fn () => $this->as($admin)->postJson(self::PRODUCTS, $this->payload($category))->assertCreated());
        $this->assertNotNull($this->firstIndex($sql, fn (string $q) => str_contains($q, 'from `categories`') && (str_contains($q, 'for update') || str_contains($q, 'lock in share mode') || str_contains($q, 'for share'))));

        $other = Category::factory()->create();
        $id = Product::query()->value('id');
        $sql = $this->captureSql(fn () => $this->as($admin)->postJson(self::PRODUCTS."/{$id}", $this->payload($other))->assertOk());
        $this->assertNotNull($this->firstIndex($sql, fn (string $q) => str_contains($q, 'from `categories`') && (str_contains($q, 'for update') || str_contains($q, 'lock in share mode') || str_contains($q, 'for share'))));
    }

    public function test_product_restore_locks_the_category_row_before_restoring(): void
    {
        $product = Product::factory()->create();
        $product->delete();

        $sql = $this->captureSql(fn () => $this->as($this->superAdmin())->postJson(self::PRODUCTS."/{$product->id}/restore")->assertOk());

        $lock = $this->firstIndex($sql, fn (string $q) => str_contains($q, 'from `categories`') && str_contains($q, 'for update'));
        $restore = $this->firstIndex($sql, fn (string $q) => str_starts_with($q, 'update `products`') && str_contains($q, '`deleted_at` = ?'));
        $this->assertNotNull($lock, 'category row must be locked FOR UPDATE');
        $this->assertNotNull($restore);
        $this->assertLessThan($restore, $lock);
    }

    public function test_product_write_refuses_a_category_trashed_after_validation(): void
    {
        $category = Category::factory()->create();
        $category->delete(); // a concurrent delete that committed after the FormRequest ran
        $actor = Admin::factory()->create();

        try {
            app(ProductService::class)->create($this->payload($category), $actor);
            $this->fail('A product must not be created under a trashed category.');
        } catch (ValidationException $e) {
            $this->assertArrayHasKey('category_id', $e->errors());
        }
        $this->assertSame(0, Product::withTrashed()->count());

        $product = Product::factory()->create(['category_id' => Category::factory()->create()->id]);
        try {
            app(ProductService::class)->update($product->id, ['category_id' => $category->id], $actor);
            $this->fail('A product must not move under a trashed category.');
        } catch (ValidationException $e) {
            $this->assertArrayHasKey('category_id', $e->errors());
        }
        $this->assertNotSame($category->id, $product->refresh()->category_id);
    }

    public function test_offer_pair_is_checked_inside_the_transaction_against_the_locked_row(): void
    {
        $product = Product::factory()->create(['price' => '100.00', 'compare_at_price' => '150.00']);

        $sql = $this->captureSql(fn () => $this->as($this->superAdmin())->postJson(self::PRODUCTS."/{$product->id}", $this->payload(Category::findOrFail($product->category_id), ['slug' => $product->slug, 'price' => '120.00', 'compare_at_price' => '150.00']))->assertOk());

        $this->assertNotNull($this->firstIndex($sql, fn (string $q) => str_contains($q, 'from `products`') && str_contains($q, 'for update')), 'product row must be locked');
    }

    public function test_sku_is_issued_after_the_image_upload(): void
    {
        $category = Category::factory()->create();
        $sequenceQueriesAtUpload = null;
        $sql = [];
        DB::listen(function ($query) use (&$sql): void {
            $sql[] = strtolower($query->sql);
        });
        $this->app->instance(ImageManager::class, new class($sql, $sequenceQueriesAtUpload) extends ImageManager
        {
            /** @param  list<string>  $sql */
            public function __construct(private array &$sql, private ?int &$seen) {}

            public function upload(string $directory, UploadedFile $file): string
            {
                $this->seen = count(array_filter($this->sql, fn (string $q) => str_contains($q, 'number_sequences')));

                return parent::upload($directory, $file);
            }
        });

        $this->as($this->superAdmin())->post(self::PRODUCTS, $this->payload($category) + ['image' => UploadedFile::fake()->image('p.jpg')], ['Accept' => 'application/json'])
            ->assertCreated()->assertJsonPath('data.sku', 'P-000001');

        $this->assertSame(0, $sequenceQueriesAtUpload, 'the sequence row must not be touched (or locked) while the file uploads');
    }

    /** @param  list<string>  $sql */
    private function firstIndex(array $sql, callable $match): ?int
    {
        foreach ($sql as $index => $query) {
            if ($match($query)) {
                return $index;
            }
        }

        return null;
    }
}
