<?php

namespace Tests\Feature\System;

use App\Enums\Concerns\HasLocalizedEnum;
use Tests\TestCase;

enum TestStatus: string
{
    use HasLocalizedEnum;

    case Active = 'active';
    case Archived = 'archived';
}

class EnumEndpointTest extends TestCase
{
    public function test_unknown_enum_returns_404(): void
    {
        $this->getJson('/api/v1/system/enums/nope')
            ->assertNotFound()
            ->assertJsonPath('status', false);
    }

    public function test_registered_enum_returns_value_label_options(): void
    {
        config(['system_enums.enums.test_status' => TestStatus::class]);

        $this->getJson('/api/v1/system/enums/test_status')
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.value', 'active')
            ->assertJsonStructure(['data' => [['value', 'label']]]);
    }

    public function test_catalog_enums_return_localized_labels(): void
    {
        $expected = [
            'dosage_forms' => [6, 'tablets_capsules', 'أقراص وكبسولات', 'Tablets & capsules'],
            'target_groups' => [5, 'infants', 'الرضّع', 'Infants'],
            'product_sorts' => [5, 'price_asc', 'السعر: من الأقل للأعلى', 'Price: low to high'],
        ];

        foreach ($expected as $name => [$count, $value, $ar, $en]) {
            foreach (['ar' => $ar, 'en' => $en] as $locale => $label) {
                $response = $this->withHeader('Accept-Language', $locale)
                    ->getJson("/api/v1/system/enums/{$name}")
                    ->assertOk()
                    ->assertJsonCount($count, 'data');

                $option = collect($response->json('data'))->firstWhere('value', $value);
                $this->assertSame($label, $option['label'], "{$name} {$locale}");
            }
        }
    }
}
