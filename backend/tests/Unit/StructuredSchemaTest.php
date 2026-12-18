<?php

namespace Tests\Unit;

use App\Settings\StructuredSchema;
use LogicException;
use Tests\TestCase;

class StructuredSchemaTest extends TestCase
{
    public function test_a_nested_list_spec_is_rejected_for_rules_and_normalisation(): void
    {
        $schema = ['items' => ['list', 3, ['children' => ['list', 2, ['name' => ['s', 10]]]]]];

        try {
            StructuredSchema::rules('hero', $schema);
            $this->fail('rules() accepted a nested list');
        } catch (LogicException) {
            $this->addToAssertionCount(1);
        }

        $this->expectException(LogicException::class);
        StructuredSchema::normalize($schema, ['items' => [['children' => []]]]);
    }

    public function test_a_flat_list_still_works(): void
    {
        $schema = ['items' => ['list', 3, ['name' => ['s', 10]]]];

        $this->assertSame([['name' => 'a']], StructuredSchema::normalize($schema, ['items' => [['name' => ' a ']]])['items']);
    }
}
