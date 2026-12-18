<?php

namespace Tests\Feature\Content;

use App\Models\Page;
use Database\Seeders\PageSeeder;
use Tests\TestCase;

class StorefrontPagesTest extends TestCase
{
    private function page(array $attrs = []): Page
    {
        return Page::create(array_replace([
            'slug' => 'p-'.uniqid(),
            'title' => ['ar' => 'عنوان', 'en' => 'Title'],
            'content' => ['ar' => '<p>محتوى</p>', 'en' => '<p>content</p>'],
            'meta_title' => ['ar' => 'م', 'en' => 'm'],
            'is_published' => true,
        ], $attrs));
    }

    public function test_published_page_in_ar_and_en_with_display_strings_only(): void
    {
        $this->page(['slug' => 'faq-info']);

        $en = $this->withHeaders(['Accept-Language' => 'en'])->getJson('/api/v1/storefront/pages/faq-info')->assertOk()
            ->assertJsonPath('data.title_display', 'Title')
            ->assertJsonPath('data.content_display', '<p>content</p>')
            ->assertJsonPath('data.meta_title_display', 'm')
            ->assertJsonPath('data.path', '/pages/faq-info');
        $this->assertSame(['slug', 'title_display', 'content_display', 'meta_title_display', 'meta_description_display', 'og_image_url', 'path', 'updated_at'], array_keys($en->json('data')));

        $this->withHeaders(['Accept-Language' => 'ar'])->getJson('/api/v1/storefront/pages/faq-info')->assertOk()
            ->assertJsonPath('data.title_display', 'عنوان')
            ->assertJsonPath('data.meta_description_display', '');
    }

    public function test_missing_locale_falls_back_to_the_default_locale(): void
    {
        $this->page(['slug' => 'only-ar', 'title' => ['ar' => 'عربي'], 'content' => ['ar' => '<p>ع</p>']]);

        $this->withHeaders(['Accept-Language' => 'en'])->getJson('/api/v1/storefront/pages/only-ar')->assertOk()
            ->assertJsonPath('data.title_display', 'عربي');
    }

    public function test_unpublished_and_trashed_pages_are_404(): void
    {
        $this->page(['slug' => 'draft', 'is_published' => false]);
        $this->page(['slug' => 'gone'])->delete();

        $this->getJson('/api/v1/storefront/pages/draft')->assertNotFound();
        $this->getJson('/api/v1/storefront/pages/gone')->assertNotFound();
        $this->getJson('/api/v1/storefront/pages/missing')->assertNotFound();
        $this->getJson('/api/v1/storefront/pages/Bad_Slug')->assertNotFound();
    }

    public function test_links_list_only_published_pages_in_order_with_paths(): void
    {
        $this->page(['slug' => 'privacy-policy', 'sort_order' => 2, 'is_system' => true]);
        $this->page(['slug' => 'about', 'sort_order' => 1, 'is_system' => true]);
        $this->page(['slug' => 'return-policy', 'sort_order' => 3, 'is_system' => true]);
        $this->page(['slug' => 'custom', 'sort_order' => 4]);
        $this->page(['slug' => 'draft', 'sort_order' => 0, 'is_published' => false]);
        $this->page(['slug' => 'trashed', 'sort_order' => 0])->delete();

        $response = $this->getJson('/api/v1/storefront/pages')->assertOk();

        $this->assertSame(['about', 'privacy-policy', 'return-policy', 'custom'], array_column($response->json('data'), 'slug'));
        $this->assertSame(['/about', '/privacy', '/returns', '/pages/custom'], array_column($response->json('data'), 'path'));
        $this->assertSame(['slug', 'title_display', 'path'], array_keys($response->json('data.0')));
    }

    public function test_seeder_publishes_system_pages_and_is_idempotent(): void
    {
        $this->seed(PageSeeder::class);
        $this->seed(PageSeeder::class);

        $this->assertSame(5, Page::withTrashed()->count());
        $this->assertSame(['about', 'privacy-policy', 'return-policy'], array_column($this->getJson('/api/v1/storefront/pages')->json('data'), 'slug'));
        $this->getJson('/api/v1/storefront/pages/terms-of-use')->assertNotFound();
        $this->getJson('/api/v1/storefront/pages/old-offers')->assertNotFound();
    }
}
