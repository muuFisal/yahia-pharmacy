<?php

namespace Tests\Feature\Catalog;

use App\Enums\DosageForm;
use App\Enums\TargetGroup;
use App\Models\Category;
use App\Models\Product;
use App\Models\ProductImage;
use Tests\Concerns\ActsAsStaff;
use Tests\TestCase;

class StorefrontProductsTest extends TestCase
{
    use ActsAsStaff;

    private const LIST = '/api/v1/storefront/products';

    private const FACETS = '/api/v1/storefront/catalog/facets';

    /** @return list<string> */
    private function slugs(string $query = ''): array
    {
        return collect($this->getJson(self::LIST.$query)->assertOk()->json('data'))->pluck('slug')->all();
    }

    private function product(array $attributes = [], ?Category $category = null): Product
    {
        return Product::factory()->for($category ?? Category::factory()->create())->create($attributes);
    }

    public function test_card_shape_money_strings_and_badge(): void
    {
        $category = Category::factory()->create(['slug' => 'skin', 'name' => ['ar' => 'بشرة', 'en' => 'Skin']]);
        $this->product(['slug' => 'offer', 'price' => '340.00', 'compare_at_price' => '480.00', 'is_best_seller' => true, 'image' => 'https://images.unsplash.com/a'], $category);
        $this->product(['slug' => 'best', 'price' => '125', 'is_best_seller' => true], $category);
        $this->product(['slug' => 'fresh', 'price' => '10.5', 'is_new' => true], $category);
        $this->product(['slug' => 'plain', 'price' => '99.99'], $category);

        $response = $this->withHeaders(['Accept-Language' => 'en'])->getJson(self::LIST)->assertOk();
        $rows = collect($response->json('data'))->keyBy('slug');

        $this->assertSame(
            ['id', 'slug', 'sku', 'name_display', 'brand_display', 'image_url', 'price', 'compare_at_price', 'discount_percent', 'is_offer', 'badge', 'in_stock', 'requires_prescription', 'category', 'path'],
            array_keys($rows['offer']),
        );
        $this->assertSame('340.00', $rows['offer']['price']);
        $this->assertSame('480.00', $rows['offer']['compare_at_price']);
        $this->assertSame(29, $rows['offer']['discount_percent']);
        $this->assertTrue($rows['offer']['is_offer']);
        $this->assertSame('discount', $rows['offer']['badge']);
        $this->assertSame('https://images.unsplash.com/a', $rows['offer']['image_url']);
        $this->assertSame(['slug' => 'skin', 'name_display' => 'Skin'], $rows['offer']['category']);
        $this->assertSame('/products/offer', $rows['offer']['path']);

        $this->assertSame('125.00', $rows['best']['price']);
        $this->assertNull($rows['best']['compare_at_price']);
        $this->assertNull($rows['best']['discount_percent']);
        $this->assertFalse($rows['best']['is_offer']);
        $this->assertSame('best_seller', $rows['best']['badge']);
        $this->assertSame('10.50', $rows['fresh']['price']);
        $this->assertSame('new', $rows['fresh']['badge']);
        $this->assertNull($rows['plain']['badge']);
        $this->assertIsString($rows['plain']['price']);

        // The response carries money as JSON strings, never numbers.
        $this->assertStringContainsString('"price":"99.99"', $response->getContent());
    }

    public function test_paginated_envelope(): void
    {
        $category = Category::factory()->create();
        Product::factory()->count(14)->for($category)->create();

        $this->getJson(self::LIST)->assertOk()
            ->assertJsonCount(12, 'data')
            ->assertJsonPath('pagination.total', 14)
            ->assertJsonPath('pagination.per_page', 12)
            ->assertJsonPath('pagination.current_page', 1)
            ->assertJsonPath('pagination.last_page', 2);
        $this->getJson(self::LIST.'?page=2')->assertJsonCount(2, 'data')->assertJsonPath('pagination.current_page', 2);
    }

    public function test_filters_alone_and_combined(): void
    {
        $skin = Category::factory()->create(['slug' => 'skin']);
        $meds = Category::factory()->create(['slug' => 'meds']);
        $this->product(['slug' => 'cream', 'dosage_form' => DosageForm::CreamOintment, 'target_group' => TargetGroup::Everyone, 'price' => '100.00', 'name' => ['ar' => 'كريم مرطب', 'en' => 'Moisturizer'], 'active_ingredient' => ['ar' => 'سيراميد', 'en' => 'Ceramide']], $skin);
        $this->product(['slug' => 'syrup', 'dosage_form' => DosageForm::SyrupLiquid, 'target_group' => TargetGroup::Children, 'price' => '50.00', 'name' => ['ar' => 'شراب كحة', 'en' => 'Cough Syrup']], $meds);
        $this->product(['slug' => 'rx', 'dosage_form' => DosageForm::TabletsCapsules, 'target_group' => TargetGroup::Adults, 'price' => '200.00', 'requires_prescription' => true, 'name' => ['ar' => 'مضاد حيوي', 'en' => 'Antibiotic']], $meds);
        $this->product(['slug' => 'deal', 'dosage_form' => DosageForm::CreamOintment, 'target_group' => TargetGroup::Women, 'price' => '300.00', 'compare_at_price' => '400.00', 'name' => ['ar' => 'عرض', 'en' => 'Deal']], $skin);
        $this->product(['slug' => 'fake-deal', 'price' => '300.00', 'compare_at_price' => '300.00'], $skin);

        $this->assertEqualsCanonicalizing(['cream', 'deal', 'fake-deal'], $this->slugs('?category=skin'));
        $this->assertEqualsCanonicalizing(['syrup', 'rx'], $this->slugs('?category=meds'));
        $this->assertSame([], $this->slugs('?category=unknown'));
        $this->assertEqualsCanonicalizing(['cream', 'deal'], $this->slugs('?dosage_form[]=cream_ointment'));
        $this->assertEqualsCanonicalizing(['cream', 'deal', 'syrup'], $this->slugs('?dosage_form[]=cream_ointment&dosage_form[]=syrup_liquid'));
        $this->assertEqualsCanonicalizing(['syrup'], $this->slugs('?target_group[]=children'));
        $this->assertEqualsCanonicalizing(['syrup', 'rx'], $this->slugs('?target_group[]=children&target_group[]=adults'));
        $this->assertSame(['rx'], $this->slugs('?prescription=rx'));
        $this->assertEqualsCanonicalizing(['cream', 'syrup', 'deal', 'fake-deal'], $this->slugs('?prescription=otc'));
        // Only compare_at_price > price counts as an offer.
        $this->assertSame(['deal'], $this->slugs('?offers=1'));
        $this->assertEqualsCanonicalizing(['cream', 'syrup', 'rx', 'deal', 'fake-deal'], $this->slugs('?offers=0'));
        $this->assertEqualsCanonicalizing(['syrup', 'cream'], $this->slugs('?max_price=100'));
        $this->assertEqualsCanonicalizing(['rx', 'deal', 'fake-deal'], $this->slugs('?min_price=200'));
        $this->assertEqualsCanonicalizing(['cream', 'rx'], $this->slugs('?min_price=100&max_price=200'));
        $this->assertSame(['cream'], $this->slugs('?search=Moisturizer'));
        $this->assertSame(['cream'], $this->slugs('?search='.urlencode('مرطب')));
        $this->assertSame(['cream'], $this->slugs('?search=Ceramide'));
        $this->assertSame(['cream'], $this->slugs('?search=moist'));
        $this->assertSame(['deal'], $this->slugs('?category=skin&dosage_form[]=cream_ointment&offers=1&min_price=250&search=Deal'));
        $this->assertSame([], $this->slugs('?category=meds&dosage_form[]=cream_ointment'));
    }

    public function test_each_sort_order(): void
    {
        $category = Category::factory()->create();
        $this->product(['slug' => 'a-plain', 'price' => '300.00'], $category);
        $this->product(['slug' => 'b-best', 'price' => '100.00', 'is_best_seller' => true], $category);
        $this->product(['slug' => 'c-small-deal', 'price' => '90.00', 'compare_at_price' => '100.00'], $category);
        $this->product(['slug' => 'd-big-deal', 'price' => '50.00', 'compare_at_price' => '100.00'], $category);
        $this->product(['slug' => 'e-best-new', 'price' => '200.00', 'is_best_seller' => true], $category);

        $this->assertSame(['e-best-new', 'b-best', 'd-big-deal', 'c-small-deal', 'a-plain'], $this->slugs(), 'default is best sellers, newest first');
        $this->assertSame(['e-best-new', 'b-best', 'd-big-deal', 'c-small-deal', 'a-plain'], $this->slugs('?sort=best_sellers'));
        $this->assertSame(['e-best-new', 'd-big-deal', 'c-small-deal', 'b-best', 'a-plain'], $this->slugs('?sort=newest'));
        $this->assertSame(['d-big-deal', 'c-small-deal', 'b-best', 'e-best-new', 'a-plain'], $this->slugs('?sort=price_asc'));
        $this->assertSame(['a-plain', 'e-best-new', 'b-best', 'c-small-deal', 'd-big-deal'], $this->slugs('?sort=price_desc'));
        // Offers first by percentage, then non-offers by id desc.
        $this->assertSame(['d-big-deal', 'c-small-deal', 'e-best-new', 'b-best', 'a-plain'], $this->slugs('?sort=discount'));
    }

    public function test_discount_sort_ignores_an_inverted_compare_price(): void
    {
        $category = Category::factory()->create();
        $this->product(['slug' => 'real', 'price' => '90.00', 'compare_at_price' => '100.00'], $category);
        $this->product(['slug' => 'bogus', 'price' => '100.00', 'compare_at_price' => '10000.00'], $category);
        // compare_at below price (legacy bad data written outside the API) is not an offer.
        $this->product(['slug' => 'inverted', 'price' => '100.00', 'compare_at_price' => '50.00'], $category);

        $this->assertSame(['bogus', 'real', 'inverted'], $this->slugs('?sort=discount&per_page=12'));
        $this->assertSame(['bogus', 'real'], $this->slugs('?offers=1&sort=discount'));

        // The inverted "before" price is never exposed, so the UI cannot strike through a lower price.
        $rows = collect($this->getJson(self::LIST.'?per_page=12')->json('data'))->keyBy('slug');
        $this->assertNull($rows['inverted']['compare_at_price']);
        $this->assertFalse($rows['inverted']['is_offer']);
        $this->assertNull($this->getJson(self::LIST.'/inverted')->json('data.compare_at_price'));
        $this->assertSame('100.00', $this->getJson(self::LIST.'/real')->json('data.compare_at_price'));
    }

    public function test_filter_validation_and_like_escaping(): void
    {
        $category = Category::factory()->create();
        $this->product(['slug' => 'percent', 'name' => ['ar' => 'خصم 50%', 'en' => '50% Off']], $category);
        $this->product(['slug' => 'under', 'name' => ['ar' => 'أ_ب', 'en' => 'a_b']], $category);
        $this->product(['slug' => 'other', 'name' => ['ar' => 'شيء', 'en' => 'Something']], $category);

        $this->getJson(self::LIST.'?sort=bogus')->assertStatus(422)->assertJsonValidationErrors(['sort']);
        $this->getJson(self::LIST.'?dosage_form[]=bogus')->assertStatus(422)->assertJsonValidationErrors(['dosage_form.0']);
        $this->getJson(self::LIST.'?target_group[]=bogus')->assertStatus(422)->assertJsonValidationErrors(['target_group.0']);
        $this->getJson(self::LIST.'?dosage_form=cream_ointment')->assertStatus(422)->assertJsonValidationErrors(['dosage_form']);
        $this->getJson(self::LIST.'?prescription=maybe')->assertStatus(422)->assertJsonValidationErrors(['prescription']);
        $this->getJson(self::LIST.'?min_price=200&max_price=100')->assertStatus(422)->assertJsonValidationErrors(['max_price']);
        $this->getJson(self::LIST.'?min_price=-1')->assertStatus(422)->assertJsonValidationErrors(['min_price']);
        $this->getJson(self::LIST.'?min_price=abc')->assertStatus(422)->assertJsonValidationErrors(['min_price']);
        $this->getJson(self::LIST.'?search='.str_repeat('a', 101))->assertStatus(422)->assertJsonValidationErrors(['search']);
        $this->getJson(self::LIST.'?page=0')->assertStatus(422);
        $this->getJson(self::LIST.'?per_page=0')->assertStatus(422);
        $this->getJson(self::LIST.'?category[]=x')->assertStatus(422);

        $this->assertSame(['percent'], $this->slugs('?search='.urlencode('%')));
        $this->assertSame(['under'], $this->slugs('?search='.urlencode('_')));
        $this->assertSame(['percent'], $this->slugs('?search='.urlencode('50%')));
        $this->assertSame([], $this->slugs('?search='.urlencode('\\')));
        $this->assertSame([], $this->slugs('?category=does-not-exist'));
        $this->getJson(self::LIST.'?category=Bad_Slug!')->assertOk()->assertJsonPath('pagination.total', 0);
    }

    public function test_per_page_is_capped_at_48(): void
    {
        $category = Category::factory()->create();
        Product::factory()->count(50)->for($category)->create();

        $this->getJson(self::LIST.'?per_page=500')->assertOk()
            ->assertJsonCount(48, 'data')->assertJsonPath('pagination.per_page', 48)->assertJsonPath('pagination.total', 50);
        $this->getJson(self::LIST.'?per_page=5')->assertJsonCount(5, 'data');
    }

    public function test_hidden_products_never_leak(): void
    {
        $live = Category::factory()->create(['slug' => 'live']);
        $inactiveCategory = Category::factory()->inactive()->create(['slug' => 'inactive-cat']);
        $trashedCategory = Category::factory()->create(['slug' => 'trashed-cat']);

        $this->product(['slug' => 'visible', 'price' => '10.00', 'compare_at_price' => '20.00', 'name' => ['ar' => 'ظاهر', 'en' => 'Needle']], $live);
        $this->product(['slug' => 'related-ok'], $live);
        $this->product(['slug' => 'inactive-product', 'is_active' => false, 'price' => '1.00', 'compare_at_price' => '5.00', 'name' => ['ar' => 'x', 'en' => 'Needle hidden']], $live);
        $this->product(['slug' => 'trashed-product', 'price' => '1.00', 'compare_at_price' => '5.00', 'name' => ['ar' => 'x', 'en' => 'Needle trashed']], $live)->delete();
        $this->product(['slug' => 'in-inactive-category', 'price' => '1.00', 'compare_at_price' => '5.00', 'name' => ['ar' => 'x', 'en' => 'Needle inactive cat']], $inactiveCategory);
        // Live, active product whose category is soft-deleted.
        $this->product(['slug' => 'in-trashed-category', 'price' => '1.00', 'compare_at_price' => '5.00', 'name' => ['ar' => 'x', 'en' => 'Needle trashed cat']], $trashedCategory);
        $trashedCategory->delete();

        $hidden = ['inactive-product', 'trashed-product', 'in-inactive-category', 'in-trashed-category'];

        // List, search, offers and category filter.
        $this->assertEqualsCanonicalizing(['visible', 'related-ok'], $this->slugs());
        $this->assertSame(['visible'], $this->slugs('?search=Needle'));
        $this->assertSame(['visible'], $this->slugs('?offers=1&sort=discount'));
        $this->assertSame([], $this->slugs('?category=inactive-cat'));
        $this->assertSame([], $this->slugs('?category=trashed-cat'));
        $this->getJson(self::LIST)->assertJsonPath('pagination.total', 2);

        // Details and related.
        foreach ($hidden as $slug) {
            $this->getJson(self::LIST."/{$slug}")->assertNotFound();
        }
        $this->getJson(self::LIST.'/visible')->assertOk()->assertJsonCount(1, 'data.related')->assertJsonPath('data.related.0.slug', 'related-ok');
        $this->getJson(self::LIST.'/unknown-slug')->assertNotFound();
        $this->getJson(self::LIST.'/Bad_Slug')->assertNotFound();

        // Facets only see visible prices (hidden ones are 1.00).
        $this->getJson(self::FACETS)->assertOk()->assertJsonPath('data.price.min', '10.00');

        // Category counts.
        $counts = collect($this->getJson('/api/v1/storefront/categories')->assertOk()->json('data'))->pluck('products_count', 'slug')->all();
        $this->assertSame(['live' => 2], $counts);
    }

    public function test_details_with_gallery_and_related(): void
    {
        $category = Category::factory()->create(['slug' => 'skin', 'name' => ['ar' => 'بشرة', 'en' => 'Skin']]);
        $other = Category::factory()->create();
        $main = $this->product([
            'slug' => 'main', 'dosage_form' => DosageForm::CreamOintment, 'target_group' => TargetGroup::Infants,
            'description' => ['ar' => "سطر\nثان", 'en' => "Line\nTwo"],
            'active_ingredient' => ['ar' => 'مادة', 'en' => 'Ingredient'],
            'price' => '120.00', 'compare_at_price' => '150.00',
        ], $category);
        ProductImage::query()->create(['product_id' => $main->id, 'path' => 'https://images.unsplash.com/b', 'sort_order' => 2]);
        ProductImage::query()->create(['product_id' => $main->id, 'path' => 'https://images.unsplash.com/a', 'sort_order' => 1]);

        $this->product(['slug' => 'rel-normal-old'], $category);
        $this->product(['slug' => 'rel-best', 'is_best_seller' => true], $category);
        $this->product(['slug' => 'rel-normal-new'], $category);
        $this->product(['slug' => 'rel-normal-newer'], $category);
        $this->product(['slug' => 'rel-over-limit'], $category);
        $this->product(['slug' => 'other-category'], $other);

        $response = $this->withHeaders(['Accept-Language' => 'en'])->getJson(self::LIST.'/main')->assertOk()
            ->assertJsonPath('data.slug', 'main')
            ->assertJsonPath('data.description_display', "Line\nTwo")
            ->assertJsonPath('data.active_ingredient_display', 'Ingredient')
            ->assertJsonPath('data.dosage_form.value', 'cream_ointment')
            ->assertJsonPath('data.dosage_form.label', DosageForm::CreamOintment->label('en'))
            ->assertJsonPath('data.target_group.value', 'infants')
            ->assertJsonPath('data.target_group.label', TargetGroup::Infants->label('en'))
            ->assertJsonPath('data.price', '120.00')
            ->assertJsonPath('data.category.name_display', 'Skin')
            ->assertJsonCount(2, 'data.gallery')
            ->assertJsonPath('data.gallery.0.url', 'https://images.unsplash.com/a')
            ->assertJsonPath('data.gallery.1.url', 'https://images.unsplash.com/b')
            ->assertJsonCount(4, 'data.related');

        $related = collect($response->json('data.related'))->pluck('slug')->all();
        $this->assertSame('rel-best', $related[0], 'best sellers first');
        $this->assertNotContains('main', $related);
        $this->assertNotContains('other-category', $related);
        $this->assertArrayHasKey('badge', $response->json('data.related.0'));
        $this->assertArrayNotHasKey('related', $response->json('data.related.0'));

        $this->withHeaders(['Accept-Language' => 'ar'])->getJson(self::LIST.'/main')->assertJsonPath('data.description_display', "سطر\nثان");
    }

    public function test_facets_min_max_are_strings_or_null(): void
    {
        $this->getJson(self::FACETS)->assertOk()->assertJsonPath('data.price.min', null)->assertJsonPath('data.price.max', null);

        $category = Category::factory()->create();
        $this->product(['price' => '45.50'], $category);
        $this->product(['price' => '1250'], $category);
        $this->product(['price' => '3.00', 'is_active' => false], $category);

        $response = $this->getJson(self::FACETS)->assertOk()
            ->assertJsonPath('data.price.min', '45.50')
            ->assertJsonPath('data.price.max', '1250.00');
        $this->assertStringContainsString('"min":"45.50"', $response->getContent());
    }

    /** Two categories with different products, plus hidden rows that must never count. */
    private function facetCatalog(): void
    {
        $skin = Category::factory()->create(['slug' => 'skin']);
        $kids = Category::factory()->create(['slug' => 'kids']);
        $hidden = Category::factory()->create(['slug' => 'hidden', 'is_active' => false]);
        $this->product(['price' => '40.00', 'dosage_form' => DosageForm::CreamOintment, 'target_group' => TargetGroup::Women, 'requires_prescription' => false], $skin);
        $this->product(['price' => '90.50', 'compare_at_price' => '120.00', 'dosage_form' => DosageForm::CreamOintment, 'target_group' => TargetGroup::Everyone, 'requires_prescription' => false], $skin);
        $this->product(['price' => '15.00', 'dosage_form' => DosageForm::SyrupLiquid, 'target_group' => TargetGroup::Children, 'requires_prescription' => true], $kids);
        // Hidden: an inactive product in skin and any product of an inactive category.
        $this->product(['price' => '1.00', 'dosage_form' => DosageForm::TabletsCapsules, 'target_group' => TargetGroup::Adults, 'requires_prescription' => true, 'is_active' => false], $skin);
        $this->product(['price' => '999.00', 'dosage_form' => DosageForm::Supplements, 'target_group' => TargetGroup::Adults], $hidden);
    }

    public function test_facets_are_scoped_to_the_category_and_ignore_hidden_products(): void
    {
        $this->facetCatalog();

        $this->getJson(self::FACETS.'?category=skin')->assertOk()
            ->assertJsonPath('data.price', ['min' => '40.00', 'max' => '90.50'])
            ->assertJsonPath('data.dosage_forms', [DosageForm::CreamOintment->value])
            // Enum order, not insertion order.
            ->assertJsonPath('data.target_groups', [TargetGroup::Everyone->value, TargetGroup::Women->value])
            ->assertJsonPath('data.prescription', ['otc'])
            ->assertJsonPath('data.offers', true);

        $this->getJson(self::FACETS.'?category=kids')->assertOk()
            ->assertJsonPath('data.dosage_forms', [DosageForm::SyrupLiquid->value])
            ->assertJsonPath('data.prescription', ['rx'])
            ->assertJsonPath('data.offers', false);

        $all = $this->getJson(self::FACETS)->assertOk()->json('data');
        $this->assertSame(['min' => '15.00', 'max' => '90.50'], $all['price']);
        $this->assertNotContains(DosageForm::TabletsCapsules->value, $all['dosage_forms']);
        $this->assertNotContains(DosageForm::Supplements->value, $all['dosage_forms']);
        $this->assertSame(['otc', 'rx'], $all['prescription']);
    }

    public function test_no_offered_facet_option_yields_an_empty_product_list(): void
    {
        $this->facetCatalog();

        foreach (['', 'skin', 'kids'] as $category) {
            $scope = $category === '' ? '' : 'category='.$category.'&';
            $facets = $this->getJson(self::FACETS.($category === '' ? '' : '?category='.$category))->assertOk()->json('data');
            $queries = [];
            foreach ($facets['dosage_forms'] as $form) {
                $queries[] = 'dosage_form[]='.$form;
            }
            foreach ($facets['target_groups'] as $group) {
                $queries[] = 'target_group[]='.$group;
            }
            foreach ($facets['prescription'] as $kind) {
                $queries[] = 'prescription='.$kind;
            }
            if ($facets['offers']) {
                $queries[] = 'offers=1';
            }
            $queries[] = 'min_price='.$facets['price']['min'].'&max_price='.$facets['price']['max'];
            $this->assertNotEmpty($queries);
            foreach ($queries as $query) {
                $this->assertNotSame([], $this->slugs('?'.$scope.$query), "empty list for [{$category}] {$query}");
            }
        }
    }

    public function test_facets_for_an_unknown_category_offer_nothing_and_a_bad_scope_is_rejected(): void
    {
        $this->facetCatalog();

        $this->getJson(self::FACETS.'?category=nope')->assertOk()
            ->assertJsonPath('data.price', ['min' => null, 'max' => null])
            ->assertJsonPath('data.dosage_forms', [])
            ->assertJsonPath('data.target_groups', [])
            ->assertJsonPath('data.prescription', [])
            ->assertJsonPath('data.offers', false);
        // The inactive category is not a scope either: nothing of it leaks.
        $this->getJson(self::FACETS.'?category=hidden')->assertOk()->assertJsonPath('data.dosage_forms', []);
        $this->getJson(self::FACETS.'?category='.str_repeat('a', 121))->assertStatus(422);
        $this->getJson(self::FACETS.'?category[]=skin')->assertStatus(422);
    }

    public function test_facets_query_count_is_constant(): void
    {
        $this->facetCatalog();
        $this->getJson(self::FACETS.'?category=skin');
        [, $few] = $this->countQueries(fn () => $this->getJson(self::FACETS.'?category=skin')->assertOk());

        $skin = Category::query()->where('slug', 'skin')->firstOrFail();
        Product::factory()->count(30)->for($skin)->create(['dosage_form' => DosageForm::SyrupLiquid]);
        [, $many] = $this->countQueries(fn () => $this->getJson(self::FACETS.'?category=skin')->assertOk());

        $this->assertSame($few, $many);
        // One aggregate row + one DISTINCT per enum column.
        $this->assertLessThanOrEqual(3, $many);
    }

    public function test_list_query_count_is_constant(): void
    {
        Product::factory()->count(14)->for(Category::factory())->create();
        $this->getJson(self::LIST);
        [, $few] = $this->countQueries(fn () => $this->getJson(self::LIST.'?per_page=12')->assertOk());

        foreach (range(1, 40) as $i) {
            Product::factory()->for(Category::factory())->create();
        }
        [$response, $many] = $this->countQueries(fn () => $this->getJson(self::LIST.'?per_page=48')->assertOk());

        $this->assertCount(48, $response->json('data'));
        $this->assertSame($few, $many);
        // count + page + eager categories; the language lookup is cached (Language::getActiveCodes()).
        $this->assertLessThanOrEqual(3, $many);
    }

    public function test_details_query_count_is_constant(): void
    {
        $category = Category::factory()->create();
        $main = $this->product(['slug' => 'main'], $category);
        Product::factory()->count(2)->for($category)->create();
        ProductImage::query()->create(['product_id' => $main->id, 'path' => 'https://x.test/1', 'sort_order' => 1]);
        $this->getJson(self::LIST.'/main');
        [, $few] = $this->countQueries(fn () => $this->getJson(self::LIST.'/main')->assertOk());

        Product::factory()->count(10)->for($category)->create();
        foreach (range(2, 6) as $i) {
            ProductImage::query()->create(['product_id' => $main->id, 'path' => "https://x.test/{$i}", 'sort_order' => $i]);
        }
        [, $many] = $this->countQueries(fn () => $this->getJson(self::LIST.'/main')->assertOk());

        $this->assertSame($few, $many);
    }
}
