<?php

namespace App\Services\Content;

use App\Models\Admin;
use App\Models\Language;
use App\Models\Page;
use App\Repositories\Content\PageRepository;
use App\Services\Seo\SitemapService;
use App\Support\HtmlSanitizer;
use App\Utils\ImageManager;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\UploadedFile;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Throwable;

class PageService
{
    public const IMAGE_DIRECTORY = 'pages';

    public function __construct(private readonly PageRepository $pages, private readonly ImageManager $images) {}

    /** @param  array<string, mixed>  $filters */
    public function list(array $filters, int $perPage): LengthAwarePaginator
    {
        return $this->pages->paginate($filters, min(max($perPage, 1), 100));
    }

    public function find(int $id): Page
    {
        return $this->pages->findWithTrashed($id) ?? throw new ModelNotFoundException;
    }

    /**
     * @param  array<string, mixed>  $data  slug, title, content?, meta_title?, meta_description?, og_image?, is_published?, sort_order?
     *
     * @throws ValidationException
     */
    public function create(array $data, Admin $actor): Page
    {
        $attributes = [
            'slug' => $data['slug'],
            'title' => $this->cleanMap($data['title']),
            'content' => $this->cleanContent($data['content'] ?? []),
            'meta_title' => $this->cleanMap($data['meta_title'] ?? []),
            'meta_description' => $this->cleanMap($data['meta_description'] ?? []),
            'is_published' => (bool) ($data['is_published'] ?? false),
            'is_system' => in_array($data['slug'], Page::SYSTEM_SLUGS, true),
            'sort_order' => (int) ($data['sort_order'] ?? 0),
            'updated_by' => $actor->getKey(),
        ];

        $this->assertPublishable($attributes['is_published'], $attributes['content']);

        $uploaded = null;

        try {
            $page = DB::transaction(function () use ($attributes, $data, &$uploaded): Page {
                if (($data['og_image'] ?? null) instanceof UploadedFile) {
                    $uploaded = $this->images->upload(self::IMAGE_DIRECTORY, $data['og_image']);
                    $attributes['og_image'] = $uploaded;
                }

                return $this->pages->create($attributes);
            });
        } catch (Throwable $e) {
            $this->images->delete($uploaded);

            throw $this->translateConflict($e);
        }

        // Outside the try: a cache failure must never delete the image of a committed page.
        SitemapService::clearCache();

        return $page;
    }

    /**
     * @param  array<string, mixed>  $data
     *
     * @throws ValidationException
     */
    public function update(int $id, array $data, Admin $actor): Page
    {
        $page = $this->findActive($id);

        if ($this->isSystem($page) && isset($data['slug']) && $data['slug'] !== $page->slug) {
            throw ValidationException::withMessages(['slug' => [__('content.system_page_slug_locked')]]);
        }

        $attributes = ['updated_by' => $actor->getKey()];

        if (! $this->isSystem($page) && isset($data['slug'])) {
            $attributes['slug'] = $data['slug'];
            $attributes['is_system'] = in_array($data['slug'], Page::SYSTEM_SLUGS, true);
        }

        foreach (['title', 'meta_title', 'meta_description'] as $key) {
            if (array_key_exists($key, $data)) {
                $attributes[$key] = $this->cleanMap((array) $data[$key]);
            }
        }

        if (array_key_exists('content', $data)) {
            $attributes['content'] = $this->cleanContent((array) $data['content']);
        }

        foreach (['is_published' => 'bool', 'sort_order' => 'int'] as $key => $type) {
            if (array_key_exists($key, $data)) {
                $attributes[$key] = $type === 'bool' ? (bool) $data[$key] : (int) $data[$key];
            }
        }

        $finalContent = $attributes['content'] ?? $page->getTranslations('content');
        $this->assertPublishable($attributes['is_published'] ?? $page->is_published, $finalContent);

        $uploaded = null;
        $stale = null;

        try {
            DB::transaction(function () use ($page, &$attributes, $data, &$uploaded, &$stale): void {
                if (($data['og_image'] ?? null) instanceof UploadedFile) {
                    $uploaded = $this->images->upload(self::IMAGE_DIRECTORY, $data['og_image']);
                    $attributes['og_image'] = $uploaded;
                    $stale = $page->og_image;
                } elseif (filter_var($data['og_image_remove'] ?? false, FILTER_VALIDATE_BOOLEAN) && $page->og_image !== null) {
                    $attributes['og_image'] = null;
                    $stale = $page->og_image;
                }

                $this->pages->update($page, $attributes);
            });
        } catch (Throwable $e) {
            $this->images->delete($uploaded);

            throw $this->translateConflict($e);
        }

        SitemapService::clearCache();

        // The old file goes only after the commit, so a rollback never loses the current image.
        $this->images->delete($stale);

        return $page->refresh();
    }

    /** @throws ValidationException */
    public function delete(int $id): void
    {
        $page = $this->findActive($id);
        $this->assertNotSystem($page);

        $page->delete();
        SitemapService::clearCache();
    }

    public function restore(int $id): Page
    {
        $page = $this->find($id);

        if (! $page->trashed()) {
            throw new ModelNotFoundException;
        }

        $page->restore();
        SitemapService::clearCache();

        return $page->refresh();
    }

    /** @throws ValidationException */
    public function forceDelete(int $id): void
    {
        $page = $this->find($id);
        $this->assertNotSystem($page);

        if (! $page->trashed()) {
            throw ValidationException::withMessages(['page' => [__('content.page_not_trashed')]]);
        }

        $ogImage = $page->og_image;
        DB::transaction(fn () => $page->forceDelete());
        SitemapService::clearCache();
        $this->images->delete($ogImage);
    }

    /** @return Collection<int, Page> */
    public function publishedLinks(): Collection
    {
        return $this->pages->published();
    }

    /** @return Collection<int, Page> */
    public function publishedForSitemap(): Collection
    {
        return $this->pages->publishedForSitemap();
    }

    public function findPublishedBySlug(string $slug): Page
    {
        return $this->pages->findPublishedBySlug($slug) ?? throw new ModelNotFoundException;
    }

    /** A page is a system page by flag or by owning one of the reserved slugs (e.g. created by an admin before the seeder ran). */
    private function isSystem(Page $page): bool
    {
        return $page->is_system || in_array($page->slug, Page::SYSTEM_SLUGS, true);
    }

    /** A concurrent write can win the unique index after validation passed: report it as a slug error. */
    private function translateConflict(Throwable $e): Throwable
    {
        return $e instanceof UniqueConstraintViolationException
            ? ValidationException::withMessages(['slug' => [__('validation.unique', ['attribute' => 'slug'])]])
            : $e;
    }

    private function findActive(int $id): Page
    {
        $page = $this->find($id);

        if ($page->trashed()) {
            throw new ModelNotFoundException;
        }

        return $page;
    }

    /** @throws ValidationException */
    private function assertNotSystem(Page $page): void
    {
        if ($this->isSystem($page)) {
            throw ValidationException::withMessages(['page' => [__('content.system_page_locked')]]);
        }
    }

    /**
     * @param  array<string, string>  $content
     *
     * @throws ValidationException
     */
    private function assertPublishable(bool $published, array $content): void
    {
        if ($published && trim((string) ($content[Language::getDefaultCode()] ?? '')) === '') {
            throw ValidationException::withMessages(['content' => [__('content.content_required_for_published')]]);
        }
    }

    /**
     * @param  array<string, mixed>  $map
     * @return array<string, string>
     */
    private function cleanContent(array $map): array
    {
        $clean = [];

        foreach ($this->cleanMap($map) as $code => $html) {
            $sanitized = trim(HtmlSanitizer::clean($html));

            if ($sanitized !== '') {
                $clean[$code] = $sanitized;
            }
        }

        return $clean;
    }

    /**
     * @param  array<string, mixed>  $map
     * @return array<string, string>
     */
    private function cleanMap(array $map): array
    {
        $clean = [];

        foreach ($map as $code => $text) {
            if (is_string($text) && trim($text) !== '') {
                $clean[(string) $code] = trim($text);
            }
        }

        return $clean;
    }
}
