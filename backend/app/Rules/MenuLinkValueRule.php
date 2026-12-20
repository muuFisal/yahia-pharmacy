<?php

namespace App\Rules;

use App\Repositories\Catalog\CategoryRepository;
use App\Repositories\Content\PageRepository;
use App\Settings\MenuLink;
use Closure;
use Illuminate\Contracts\Validation\DataAwareRule;
use Illuminate\Contracts\Validation\ValidationRule;

/**
 * Validates the `value` of a menu link against its sibling `type` (same list item): see MenuLink.
 * An invalid or missing type also fails here, so a link is never stored with an unchecked value.
 *
 * Page and category targets of the whole request are looked up once (one whereIn per repository) on the first
 * link validated, so the query count stays constant whatever the number of links.
 */
class MenuLinkValueRule implements DataAwareRule, ValidationRule
{
    /** @var array<string, mixed> */
    private array $data = [];

    /** @var array<string, true>|null */
    private ?array $livePages = null;

    /** @var array<string, true>|null */
    private ?array $liveCategories = null;

    /** @param  array<string, mixed>  $data */
    public function setData(array $data): static
    {
        // The validator hands the same data before every attribute: keep the prefetch unless the data changed.
        if ($data !== $this->data) {
            $this->data = $data;
            $this->livePages = null;
            $this->liveCategories = null;
        }

        return $this;
    }

    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        if (! is_string($value)) {
            return;
        }

        $type = data_get($this->data, preg_replace('/\.value$/', '.type', $attribute));

        match ($type) {
            'route' => $this->validateRoute($value, $fail),
            'page' => $this->validatePage($value, $fail),
            'url' => $this->validateUrl($value, $fail),
            default => $fail('settings.invalid_link_type')->translate(),
        };
    }

    private function validateRoute(string $value, Closure $fail): void
    {
        if (in_array($value, MenuLink::ROUTES, true)) {
            return;
        }

        $slug = MenuLink::categorySlug($value);
        if ($slug === null || ! isset($this->prefetch()['categories'][$slug])) {
            $fail('settings.invalid_link_route')->translate();
        }
    }

    private function validatePage(string $value, Closure $fail): void
    {
        if (! isset($this->prefetch()['pages'][$value])) {
            $fail('settings.invalid_link_page')->translate();
        }
    }

    private function validateUrl(string $value, Closure $fail): void
    {
        if (mb_strlen($value) > MenuLink::URL_MAX || preg_match(MenuLink::HTTPS_URL, $value) !== 1 || filter_var($value, FILTER_VALIDATE_URL) === false) {
            $fail('settings.invalid_link_url')->translate(['max' => MenuLink::URL_MAX]);
        }
    }

    /** @return array{pages: array<string, true>, categories: array<string, true>} */
    private function prefetch(): array
    {
        if ($this->livePages === null || $this->liveCategories === null) {
            $targets = MenuLink::targets($this->data);
            $this->livePages = array_fill_keys(app(PageRepository::class)->publishedSlugs($targets['pages']), true);
            $this->liveCategories = array_fill_keys(app(CategoryRepository::class)->activeSlugs($targets['categories']), true);
        }

        return ['pages' => $this->livePages, 'categories' => $this->liveCategories];
    }
}
