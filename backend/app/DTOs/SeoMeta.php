<?php

namespace App\DTOs;

final readonly class SeoMeta
{
    /** @param  array<string, mixed>|null  $jsonLd */
    public function __construct(
        public string $title,
        public string $description,
        public string $canonical,
        public ?string $image,
        public string $type = 'website',
        public bool $noindex = false,
        public int $status = 200,
        public ?array $jsonLd = null,
    ) {}
}
