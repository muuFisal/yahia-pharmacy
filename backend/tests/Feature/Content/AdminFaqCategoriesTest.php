<?php

namespace Tests\Feature\Content;

use App\Models\Admin;
use App\Models\AuditLog;
use App\Models\Faq;
use App\Models\FaqCategory;
use App\Models\Permission;
use App\Models\Role;
use Illuminate\Support\Facades\DB;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\Concerns\ActsAsStaff;
use Tests\TestCase;

class AdminFaqCategoriesTest extends TestCase
{
    use ActsAsStaff;

    private const BASE = '/api/v1/admin/content/faq-categories';

    protected function setUp(): void
    {
        parent::setUp();
        $this->seedRoles();
    }

    private function staffWith(array $permissions): Admin
    {
        $admin = Admin::factory()->create();
        $role = Role::create(['name' => 'faqc-'.uniqid(), 'display_name' => ['ar' => 'أسئلة', 'en' => 'Faq'], 'is_system' => false, 'is_super_admin' => false]);
        $role->permissions()->sync(Permission::whereIn('name', $permissions)->pluck('id')->all());
        $admin->roles()->attach($role->id);
        $admin->forgetPermissionCache();

        return $admin;
    }

    /** @return array<string, mixed> */
    private function payload(array $overrides = []): array
    {
        return array_replace(['name' => ['ar' => 'الدفع', 'en' => 'Payment'], 'is_active' => true], $overrides);
    }

    private function category(array $attrs = []): FaqCategory
    {
        return FaqCategory::create(array_replace(['name' => ['ar' => 'تصنيف', 'en' => 'Category'], 'sort_order' => 0], $attrs));
    }

    private function faq(?FaqCategory $category, array $attrs = []): Faq
    {
        return Faq::create(array_replace([
            'faq_category_id' => $category?->id,
            'question' => ['ar' => 'سؤال', 'en' => 'Question'],
            'answer' => ['ar' => 'إجابة', 'en' => 'Answer'],
        ], $attrs));
    }

    public function test_crud_round_trip_with_counts(): void
    {
        $admin = $this->superAdmin();

        $created = $this->as($admin)->postJson(self::BASE, $this->payload())->assertCreated()
            ->assertJsonPath('data.translations.name.en', 'Payment')
            ->assertJsonPath('data.faqs_count', 0)
            ->assertJsonPath('data.sort_order', 1);
        $id = $created->json('data.id');

        $this->faq(FaqCategory::find($id));
        $this->faq(FaqCategory::find($id))->delete();

        $this->as($admin)->getJson(self::BASE."/{$id}")->assertOk()->assertJsonPath('data.faqs_count', 1);
        $this->as($admin)->putJson(self::BASE."/{$id}", $this->payload(['name' => ['ar' => 'جديد', 'en' => 'New'], 'is_active' => false]))
            ->assertOk()->assertJsonPath('data.translations.name.ar', 'جديد')->assertJsonPath('data.is_active', false)->assertJsonPath('data.faqs_count', 1);
        $this->as($admin)->getJson(self::BASE.'?is_active=0')->assertJsonPath('pagination.total', 1);
        $this->as($admin)->getJson(self::BASE.'?search=New')->assertJsonPath('pagination.total', 1);
        $this->as($admin)->getJson(self::BASE.'?search=nEW')->assertJsonPath('pagination.total', 1);
    }

    public function test_name_is_required_in_the_default_locale(): void
    {
        $this->as($this->superAdmin())->postJson(self::BASE, $this->payload(['name' => ['en' => 'Only']]))
            ->assertStatus(422)->assertJsonValidationErrors(['name']);
    }

    public function test_category_with_faqs_cannot_be_deleted(): void
    {
        $admin = $this->superAdmin();
        $category = $this->category();
        $faq = $this->faq($category);

        $this->as($admin)->deleteJson(self::BASE."/{$category->id}")->assertStatus(422)
            ->assertJsonPath('errors.category.0', __('content.faq_category_has_faqs'));
        $this->assertNull($category->fresh()->deleted_at);

        $faq->delete();
        $this->as($admin)->deleteJson(self::BASE."/{$category->id}")->assertOk();
    }

    public function test_force_delete_requires_trash_and_no_faqs(): void
    {
        $admin = $this->superAdmin();
        $category = $this->category();
        $this->faq($category);

        $this->as($admin)->deleteJson(self::BASE."/{$category->id}/force")->assertStatus(422);

        $empty = $this->category();
        $empty->delete();
        $this->as($admin)->getJson(self::BASE.'?status=trashed')->assertJsonPath('pagination.total', 1);
        $this->as($admin)->postJson(self::BASE."/{$empty->id}/restore")->assertOk()->assertJsonPath('data.deleted_at', null);
        $empty->refresh()->delete();
        $this->as($admin)->deleteJson(self::BASE."/{$empty->id}/force")->assertOk();
        $this->assertDatabaseMissing('faq_categories', ['id' => $empty->id]);
    }

    public function test_reorder_sets_positions_in_one_query_batch(): void
    {
        $admin = $this->superAdmin();
        $a = $this->category(['sort_order' => 1]);
        $b = $this->category(['sort_order' => 2]);
        $c = $this->category(['sort_order' => 3]);

        $this->countQueries(function () use ($admin, $a, $b, $c): void {
            $this->as($admin)->postJson(self::BASE.'/reorder', ['ids' => [$c->id, $a->id, $b->id]])->assertOk();
        });

        $this->assertSame([1, 2, 3], [$c->fresh()->sort_order, $a->fresh()->sort_order, $b->fresh()->sort_order]);

        // Fixed query count regardless of how many ids are reordered, with a single CASE UPDATE.
        $many = collect(range(1, 12))->map(fn () => $this->category())->pluck('id')->all();
        $all = FaqCategory::query()->orderBy('id')->pluck('id')->all();
        DB::flushQueryLog();
        DB::enableQueryLog();
        $this->as($admin)->postJson(self::BASE.'/reorder', ['ids' => array_reverse($all)])->assertOk();
        $log = collect(DB::getQueryLog());
        DB::disableQueryLog();

        $updates = $log->filter(fn (array $q): bool => str_contains(strtolower($q['query']), 'update faq_categories set'));
        $this->assertCount(1, $updates);
        $this->assertStringContainsString('CASE id', $updates->first()['query']);
        foreach (array_reverse($all) as $index => $id) {
            $this->assertSame($index + 1, $this->categoryOrder($id));
        }
    }

    public function test_reorder_bumps_updated_at_and_writes_one_audit_entry(): void
    {
        $admin = $this->superAdmin();
        $a = $this->category(['sort_order' => 1]);
        $b = $this->category(['sort_order' => 2]);
        DB::table('faq_categories')->update(['updated_at' => '2020-01-01 00:00:00']);

        $this->as($admin)->postJson(self::BASE.'/reorder', ['ids' => [$b->id, $a->id]])->assertOk();

        $this->assertSame(0, FaqCategory::query()->where('updated_at', '<', now()->subDay())->count());
        $logs = AuditLog::query()->where('event', 'reordered')->get();
        $this->assertCount(1, $logs);
        $this->assertSame([$b->id, $a->id], $logs->first()->new_values['ids']);
    }

    private function categoryOrder(int $id): int
    {
        return (int) FaqCategory::find($id)->sort_order;
    }

    public function test_reorder_must_include_every_active_category(): void
    {
        $admin = $this->superAdmin();
        $a = $this->category();
        $b = $this->category();
        $c = $this->category();

        $this->as($admin)->postJson(self::BASE.'/reorder', ['ids' => [$b->id, $a->id]])->assertStatus(422)->assertJsonValidationErrors(['ids']);
        $this->as($admin)->postJson(self::BASE.'/reorder', ['ids' => [$c->id, $b->id, $a->id]])->assertOk();
        $this->assertSame(1, $c->fresh()->sort_order);
    }

    public function test_reorder_rejects_trashed_missing_and_duplicate_ids(): void
    {
        $admin = $this->superAdmin();
        $a = $this->category();
        $gone = $this->category();
        $gone->delete();

        $this->as($admin)->postJson(self::BASE.'/reorder', ['ids' => [$a->id, $gone->id]])->assertStatus(422)->assertJsonValidationErrors(['ids']);
        $this->as($admin)->postJson(self::BASE.'/reorder', ['ids' => [$a->id, 99999]])->assertStatus(422);
        $this->as($admin)->postJson(self::BASE.'/reorder', ['ids' => [$a->id, $a->id]])->assertStatus(422);
        $this->as($admin)->postJson(self::BASE.'/reorder', ['ids' => []])->assertStatus(422);
    }

    /** @return array<string, array{0: string, 1: string, 2: string}> */
    public static function actions(): array
    {
        return [
            'list' => ['get', '', 'content.faq_categories.list'],
            'view' => ['get', '/1', 'content.faq_categories.view'],
            'create' => ['post', '', 'content.faq_categories.create'],
            'update' => ['put', '/1', 'content.faq_categories.update'],
            'reorder' => ['post', '/reorder', 'content.faq_categories.update'],
            'delete' => ['delete', '/1', 'content.faq_categories.delete'],
            'restore' => ['post', '/1/restore', 'content.faq_categories.restore'],
            'force' => ['delete', '/1/force', 'content.faq_categories.force_delete'],
        ];
    }

    #[DataProvider('actions')]
    public function test_permission_is_enforced(string $method, string $suffix, string $permission): void
    {
        $category = $this->category();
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
            $this->faq($this->category());
        }
        $this->as($admin)->getJson(self::BASE);
        [, $few] = $this->countQueries(fn () => $this->as($admin)->getJson(self::BASE.'?per_page=100')->assertOk());

        foreach (range(1, 20) as $i) {
            $this->faq($this->category());
        }
        [$response, $many] = $this->countQueries(fn () => $this->as($admin)->getJson(self::BASE.'?per_page=100')->assertOk());

        $this->assertCount(24, $response->json('data'));
        $this->assertSame($few, $many);
    }

    public function test_update_writes_an_audit_row(): void
    {
        $admin = $this->superAdmin();
        $category = $this->category();

        $this->as($admin)->putJson(self::BASE."/{$category->id}", $this->payload())->assertOk();

        $this->assertDatabaseHas('audit_logs', ['auditable_type' => $category->getMorphClass(), 'auditable_id' => $category->id, 'event' => 'updated', 'actor_id' => $admin->id]);
    }

    public function test_unknown_category_is_404(): void
    {
        $this->as($this->superAdmin())->getJson(self::BASE.'/9999')->assertNotFound();
    }
}
