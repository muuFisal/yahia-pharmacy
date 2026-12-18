<?php

namespace Tests\Feature\Content;

use App\Models\Faq;
use App\Models\FaqCategory;
use Database\Seeders\FaqSeeder;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class StorefrontFaqsTest extends TestCase
{
    private const URL = '/api/v1/storefront/faqs';

    private function category(string $en, array $attrs = []): FaqCategory
    {
        return FaqCategory::create(array_replace(['name' => ['ar' => $en.'-ar', 'en' => $en]], $attrs));
    }

    private function faq(?FaqCategory $category, string $q, array $attrs = []): Faq
    {
        return Faq::create(array_replace([
            'faq_category_id' => $category?->id,
            'question' => ['ar' => $q.'-ar', 'en' => $q],
            'answer' => ['ar' => $q.' جواب', 'en' => $q.' answer'],
        ], $attrs));
    }

    public function test_groups_are_ordered_with_uncategorized_last(): void
    {
        $second = $this->category('Second', ['sort_order' => 2]);
        $first = $this->category('First', ['sort_order' => 1]);
        $this->faq($second, 'S1');
        $this->faq($first, 'F2', ['sort_order' => 2]);
        $this->faq($first, 'F1', ['sort_order' => 1]);
        $this->faq(null, 'General');

        $response = $this->withHeaders(['Accept-Language' => 'en'])->getJson(self::URL)->assertOk();

        $this->assertSame([$first->id, $second->id, null], array_column($response->json('data'), 'id'));
        $this->assertSame(['First', 'Second', null], array_column($response->json('data'), 'name_display'));
        $this->assertSame(['F1', 'F2'], array_column($response->json('data.0.faqs'), 'question_display'));
        $this->assertSame(['id', 'question_display', 'answer_display'], array_keys($response->json('data.0.faqs.0')));
        $this->assertSame(['id', 'name_display', 'faqs'], array_keys($response->json('data.0')));
    }

    public function test_inactive_trashed_and_empty_groups_are_excluded(): void
    {
        $live = $this->category('Live');
        $inactive = $this->category('Inactive', ['is_active' => false]);
        $trashed = $this->category('Trashed');
        $empty = $this->category('Empty');
        $allHidden = $this->category('AllHidden');
        $this->faq($live, 'Visible');
        $this->faq($live, 'Off', ['is_active' => false]);
        $this->faq($live, 'Gone')->delete();
        $this->faq($inactive, 'InInactive');
        $this->faq($trashed, 'InTrashed');
        $trashed->delete();
        $this->faq($allHidden, 'Hidden', ['is_active' => false]);
        $this->faq(null, 'LooseOff', ['is_active' => false]);

        $response = $this->withHeaders(['Accept-Language' => 'en'])->getJson(self::URL)->assertOk();

        $this->assertCount(1, $response->json('data'));
        $this->assertSame($live->id, $response->json('data.0.id'));
        $this->assertSame(['Visible'], array_column($response->json('data.0.faqs'), 'question_display'));
        $this->assertNotNull($empty);
    }

    public function test_locale_display_with_default_fallback(): void
    {
        $category = $this->category('Cat');
        $this->faq($category, 'Q');
        $this->faq($category, 'OnlyAr', ['question' => ['ar' => 'عربي فقط'], 'answer' => ['ar' => 'جواب عربي']]);

        $en = $this->withHeaders(['Accept-Language' => 'en'])->getJson(self::URL)->assertOk();
        $this->assertSame('Cat', $en->json('data.0.name_display'));
        $this->assertSame(['Q', 'عربي فقط'], array_column($en->json('data.0.faqs'), 'question_display'));

        $ar = $this->withHeaders(['Accept-Language' => 'ar'])->getJson(self::URL)->assertOk();
        $this->assertSame('Cat-ar', $ar->json('data.0.name_display'));
        $this->assertSame('Q جواب', $ar->json('data.0.faqs.0.answer_display'));
    }

    public function test_empty_when_nothing_is_published(): void
    {
        $this->getJson(self::URL)->assertOk()->assertJsonPath('data', []);
    }

    public function test_public_query_count_is_constant(): void
    {
        foreach (range(1, 3) as $i) {
            $this->faq($this->category("C{$i}"), "Q{$i}");
        }
        $this->faq(null, 'Loose');
        $this->getJson(self::URL);

        DB::flushQueryLog();
        DB::enableQueryLog();
        $this->getJson(self::URL)->assertOk();
        $few = count(DB::getQueryLog());

        foreach (range(1, 15) as $i) {
            $category = $this->category("M{$i}");
            $this->faq($category, "MQ{$i}a");
            $this->faq($category, "MQ{$i}b");
        }
        DB::flushQueryLog();
        $response = $this->getJson(self::URL)->assertOk();
        $many = count(DB::getQueryLog());
        DB::disableQueryLog();

        $this->assertCount(19, $response->json('data'));
        $this->assertSame(2, $few);
        $this->assertSame(2, $many);
    }

    public function test_seeder_is_idempotent_and_matches_the_public_contract(): void
    {
        $this->seed(FaqSeeder::class);
        $this->seed(FaqSeeder::class);

        $this->assertSame(5, FaqCategory::count());
        $this->assertSame(1, Faq::onlyTrashed()->count());

        $data = $this->withHeaders(['Accept-Language' => 'en'])->getJson(self::URL)->assertOk()->json('data');
        $this->assertCount(5, $data);
        $this->assertNull(end($data)['id']);
        $this->assertCount(2, end($data)['faqs']);
        $this->assertSame('Ordering & delivery', $data[0]['name_display']);
    }
}
