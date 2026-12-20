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

class AdminFaqsTest extends TestCase
{
    use ActsAsStaff;

    private const BASE = '/api/v1/admin/content/faqs';

    protected function setUp(): void
    {
        parent::setUp();
        $this->seedRoles();
    }

    private function staffWith(array $permissions): Admin
    {
        $admin = Admin::factory()->create();
        $role = Role::create(['name' => 'faq-'.uniqid(), 'display_name' => ['ar' => 'أسئلة', 'en' => 'Faq'], 'is_system' => false, 'is_super_admin' => false]);
        $role->permissions()->sync(Permission::whereIn('name', $permissions)->pluck('id')->all());
        $admin->roles()->attach($role->id);
        $admin->forgetPermissionCache();

        return $admin;
    }

    private function category(array $attrs = []): FaqCategory
    {
        return FaqCategory::create(array_replace(['name' => ['ar' => 'تصنيف', 'en' => 'Category']], $attrs));
    }

    private function faq(?FaqCategory $category = null, array $attrs = []): Faq
    {
        return Faq::create(array_replace([
            'faq_category_id' => $category?->id,
            'question' => ['ar' => 'سؤال', 'en' => 'Question'],
            'answer' => ['ar' => 'إجابة', 'en' => 'Answer'],
        ], $attrs));
    }

    /** @return array<string, mixed> */
    private function payload(array $overrides = []): array
    {
        return array_replace([
            'question' => ['ar' => 'كم مدة التوصيل؟', 'en' => 'How long is delivery?'],
            'answer' => ['ar' => "ساعتان.\nأو أقل.", 'en' => "Two hours.\nOr less."],
            'is_active' => true,
        ], $overrides);
    }

    public function test_crud_round_trip_keeps_line_breaks(): void
    {
        $admin = $this->superAdmin();
        $category = $this->category();

        $created = $this->as($admin)->postJson(self::BASE, $this->payload(['faq_category_id' => $category->id]))->assertCreated()
            ->assertJsonPath('data.translations.answer.en', "Two hours.\nOr less.")
            ->assertJsonPath('data.faq_category_id', $category->id)
            ->assertJsonPath('data.category_name', 'Category');
        $id = $created->json('data.id');

        $this->as($admin)->getJson(self::BASE."/{$id}")->assertOk()->assertJsonPath('data.translations.question.ar', 'كم مدة التوصيل؟');
        $this->as($admin)->putJson(self::BASE."/{$id}", $this->payload(['faq_category_id' => null, 'is_active' => false]))
            ->assertOk()->assertJsonPath('data.faq_category_id', null)->assertJsonPath('data.is_active', false);
        $this->as($admin)->getJson(self::BASE)->assertJsonPath('pagination.total', 1);
        $this->as($admin)->deleteJson(self::BASE."/{$id}")->assertOk();
        $this->as($admin)->getJson(self::BASE)->assertJsonPath('pagination.total', 0);
        $this->as($admin)->getJson(self::BASE.'?status=trashed')->assertJsonPath('pagination.total', 1);
        $this->as($admin)->postJson(self::BASE."/{$id}/restore")->assertOk();
        $this->as($admin)->deleteJson(self::BASE."/{$id}/force")->assertStatus(422);
        $this->as($admin)->deleteJson(self::BASE."/{$id}")->assertOk();
        $this->as($admin)->deleteJson(self::BASE."/{$id}/force")->assertOk();
        $this->assertDatabaseMissing('faqs', ['id' => $id]);
    }

    public function test_answer_rejects_html(): void
    {
        $admin = $this->superAdmin();

        $this->as($admin)->postJson(self::BASE, $this->payload(['answer' => ['ar' => '<script>alert(1)</script>', 'en' => 'ok']]))
            ->assertStatus(422)->assertJsonValidationErrors(['answer.ar']);
        $this->as($admin)->postJson(self::BASE, $this->payload(['question' => ['ar' => 'x <b>bold</b>', 'en' => 'ok']]))
            ->assertStatus(422)->assertJsonValidationErrors(['question.ar']);
        $this->as($admin)->postJson(self::BASE, $this->payload(['answer' => ['ar' => 'السعر أقل من 50', 'en' => 'a < b']]))->assertCreated();
    }

    public function test_length_limits_and_required_default_locale(): void
    {
        $admin = $this->superAdmin();

        $this->as($admin)->postJson(self::BASE, $this->payload(['question' => ['ar' => str_repeat('a', 301)]]))->assertStatus(422)->assertJsonValidationErrors(['question.ar']);
        $this->as($admin)->postJson(self::BASE, $this->payload(['answer' => ['ar' => str_repeat('a', 5001)]]))->assertStatus(422)->assertJsonValidationErrors(['answer.ar']);
        $this->as($admin)->postJson(self::BASE, $this->payload(['answer' => ['en' => 'only en']]))->assertStatus(422)->assertJsonValidationErrors(['answer']);
    }

    public function test_category_must_exist_and_not_be_trashed(): void
    {
        $admin = $this->superAdmin();
        $gone = $this->category();
        $gone->delete();

        $this->as($admin)->postJson(self::BASE, $this->payload(['faq_category_id' => $gone->id]))->assertStatus(422)->assertJsonValidationErrors(['faq_category_id']);
        $this->as($admin)->postJson(self::BASE, $this->payload(['faq_category_id' => 99999]))->assertStatus(422);
    }

    public function test_list_filters(): void
    {
        $admin = $this->superAdmin();
        $one = $this->category();
        $this->faq($one, ['question' => ['ar' => 'توصيل', 'en' => 'Delivery time']]);
        $this->faq($one, ['question' => ['ar' => 'دفع', 'en' => 'Payment'], 'is_active' => false]);
        $this->faq(null, ['question' => ['ar' => 'عام', 'en' => 'General']]);

        $this->as($admin)->getJson(self::BASE."?faq_category_id={$one->id}")->assertJsonPath('pagination.total', 2);
        $this->as($admin)->getJson(self::BASE.'?faq_category_id=none')->assertJsonPath('pagination.total', 1)->assertJsonPath('data.0.faq_category_id', null);
        $this->as($admin)->getJson(self::BASE.'?faq_category_id=abc')->assertStatus(422)->assertJsonValidationErrors(['faq_category_id']);
        $this->as($admin)->getJson(self::BASE.'?faq_category_id=99999')->assertStatus(422);
        $this->as($admin)->getJson(self::BASE.'?search=Deliv')->assertJsonPath('pagination.total', 1);
        $this->as($admin)->getJson(self::BASE.'?search=dELIV')->assertJsonPath('pagination.total', 1);
        $this->as($admin)->getJson(self::BASE.'?search=دفع')->assertJsonPath('pagination.total', 1);
        $this->as($admin)->getJson(self::BASE.'?is_active=0')->assertJsonPath('pagination.total', 1);
        $this->as($admin)->getJson(self::BASE.'?search=%')->assertJsonPath('pagination.total', 0);
    }

    public function test_reorder_sets_positions_with_a_single_case_update(): void
    {
        $admin = $this->superAdmin();
        $category = $this->category();
        $faqs = collect(range(1, 8))->map(fn () => $this->faq($category))->pluck('id')->all();
        $new = array_reverse($faqs);

        DB::flushQueryLog();
        DB::enableQueryLog();
        $this->as($admin)->postJson(self::BASE.'/reorder', ['ids' => $new])->assertOk();
        $log = collect(DB::getQueryLog());
        DB::disableQueryLog();

        $updates = $log->filter(fn (array $q): bool => str_contains(strtolower($q['query']), 'update faqs set'));
        $this->assertCount(1, $updates);
        $this->assertStringContainsString('CASE id', $updates->first()['query']);

        foreach ($new as $index => $id) {
            $this->assertSame($index + 1, Faq::find($id)->sort_order);
        }
    }

    public function test_reorder_bumps_updated_at_and_writes_one_audit_entry(): void
    {
        $admin = $this->superAdmin();
        $category = $this->category();
        $faqs = collect(range(1, 3))->map(fn () => $this->faq($category))->pluck('id')->all();
        DB::table('faqs')->whereIn('id', $faqs)->update(['updated_at' => '2020-01-01 00:00:00']);
        $new = array_reverse($faqs);

        $this->as($admin)->postJson(self::BASE.'/reorder', ['ids' => $new])->assertOk();

        $this->assertSame(0, Faq::query()->whereIn('id', $faqs)->where('updated_at', '<', now()->subDay())->count());
        $logs = AuditLog::query()->where('event', 'reordered')->get();
        $this->assertCount(1, $logs);
        $this->assertSame($new, $logs->first()->new_values['ids']);
    }

    public function test_reorder_rejects_mixed_categories_and_trashed_ids(): void
    {
        $admin = $this->superAdmin();
        $one = $this->category();
        $two = $this->category();
        $a = $this->faq($one);
        $b = $this->faq($two);
        $loose = $this->faq(null);
        $trashed = $this->faq($one);
        $trashed->delete();

        $this->as($admin)->postJson(self::BASE.'/reorder', ['ids' => [$a->id, $b->id]])->assertStatus(422)->assertJsonValidationErrors(['ids']);
        $this->as($admin)->postJson(self::BASE.'/reorder', ['ids' => [$a->id, $loose->id]])->assertStatus(422);
        $this->as($admin)->postJson(self::BASE.'/reorder', ['ids' => [$a->id, $trashed->id]])->assertStatus(422);
        $this->as($admin)->postJson(self::BASE.'/reorder', ['ids' => [$a->id, 99999]])->assertStatus(422);
        $this->assertSame(0, $a->fresh()->sort_order);

        $second = $this->faq(null);
        $this->as($admin)->postJson(self::BASE.'/reorder', ['ids' => [$second->id, $loose->id]])->assertOk();
        $this->assertSame(1, $second->fresh()->sort_order);
        $this->assertSame(2, $loose->fresh()->sort_order);
    }

    public function test_reorder_must_cover_the_whole_group(): void
    {
        $admin = $this->superAdmin();
        $one = $this->category();
        $a = $this->faq($one);
        $b = $this->faq($one);
        $c = $this->faq($one);
        $x = $this->faq(null);
        $y = $this->faq(null);

        $this->as($admin)->postJson(self::BASE.'/reorder', ['ids' => [$b->id, $a->id]])->assertStatus(422)->assertJsonValidationErrors(['ids']);
        $this->as($admin)->postJson(self::BASE.'/reorder', ['ids' => [$x->id]])->assertStatus(422)->assertJsonValidationErrors(['ids']);
        $this->assertSame(0, $a->fresh()->sort_order);

        $this->as($admin)->postJson(self::BASE.'/reorder', ['ids' => [$c->id, $b->id, $a->id]])->assertOk();
        $this->as($admin)->postJson(self::BASE.'/reorder', ['ids' => [$y->id, $x->id]])->assertOk();
        $this->assertSame(1, $c->fresh()->sort_order);
        $this->assertSame(1, $y->fresh()->sort_order);
    }

    /** @return array<string, array{0: string, 1: string, 2: string}> */
    public static function actions(): array
    {
        return [
            'list' => ['get', '', 'content.faqs.list'],
            'view' => ['get', '/1', 'content.faqs.view'],
            'create' => ['post', '', 'content.faqs.create'],
            'update' => ['put', '/1', 'content.faqs.update'],
            'reorder' => ['post', '/reorder', 'content.faqs.update'],
            'delete' => ['delete', '/1', 'content.faqs.delete'],
            'restore' => ['post', '/1/restore', 'content.faqs.restore'],
            'force' => ['delete', '/1/force', 'content.faqs.force_delete'],
        ];
    }

    #[DataProvider('actions')]
    public function test_permission_is_enforced(string $method, string $suffix, string $permission): void
    {
        $faq = $this->faq();
        $url = self::BASE.str_replace('/1', "/{$faq->id}", $suffix);
        $body = $this->payload() + ['ids' => [$faq->id]];

        $this->as($this->staffWith(['dashboard.overview.view']))->json($method, $url, $body)->assertForbidden();

        $this->app['auth']->forgetGuards();
        $this->flushHeaders()->json($method, $url, $body)->assertUnauthorized();

        $this->assertNotSame(403, $this->as($this->staffWith([$permission]))->json($method, $url, $body)->status());
    }

    public function test_list_query_count_is_constant(): void
    {
        $admin = $this->superAdmin();
        $category = $this->category();

        foreach (range(1, 4) as $i) {
            $this->faq($category);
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
        $faq = $this->faq();

        $this->as($admin)->putJson(self::BASE."/{$faq->id}", $this->payload(['sort_order' => 4]))->assertOk();

        $this->assertDatabaseHas('audit_logs', ['auditable_type' => $faq->getMorphClass(), 'auditable_id' => $faq->id, 'event' => 'updated', 'actor_id' => $admin->id]);
    }

    public function test_unknown_faq_is_404_and_trashed_cannot_be_updated(): void
    {
        $admin = $this->superAdmin();
        $faq = $this->faq();
        $faq->delete();

        $this->as($admin)->getJson(self::BASE.'/9999')->assertNotFound();
        $this->as($admin)->putJson(self::BASE."/{$faq->id}", $this->payload())->assertNotFound();
    }
}
