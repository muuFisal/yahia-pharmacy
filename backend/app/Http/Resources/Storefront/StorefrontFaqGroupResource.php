<?php

namespace App\Http\Resources\Storefront;

use App\Models\Faq;
use App\Models\FaqCategory;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** Wraps one group array from FaqService::storefrontGroups(). */
class StorefrontFaqGroupResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        /** @var array{id: int|null, name: FaqCategory|null, faqs: list<Faq>} $group */
        $group = $this->resource;

        return [
            'id' => $group['id'],
            'name_display' => $group['name']?->display('name'),
            'faqs' => array_map(fn (Faq $faq): array => [
                'id' => $faq->id,
                'question_display' => $faq->display('question'),
                'answer_display' => $faq->display('answer'),
            ], $group['faqs']),
        ];
    }
}
