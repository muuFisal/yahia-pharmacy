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
}
