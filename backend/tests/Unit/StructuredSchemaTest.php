<?php

namespace Tests\Unit;

use App\Settings\StructuredSchema;
use LogicException;
use Tests\TestCase;

class StructuredSchemaTest extends TestCase
{
    public function test_a_third_list_level_is_rejected_for_rules_and_normalisation(): void
    {
        $schema = ['items' => ['list', 3, ['children' => ['list', 2, ['leaves' => ['list', 2, ['name' => ['s', 10]]]]]]]];

        try {
            StructuredSchema::rules('hero', $schema);
            $this->fail('rules() accepted a third list level');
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

    public function test_a_bounded_second_list_level_validates_normalises_and_resolves(): void
    {
        $schema = ['items' => ['list', 4, ['title' => ['t', 40], 'links' => ['list', 2, ['name' => ['s', 10], 'size' => ['int', 4, 24]]]]]];

        $rules = StructuredSchema::rules('footer', $schema);
        $this->assertContains('max:2', $rules['footer.items.*.links']);
        $this->assertArrayHasKey('footer.items.*.links.*.name', $rules);
        $this->assertArrayHasKey('footer.items.*.links.*.size', $rules);

        $normalized = StructuredSchema::normalize($schema, ['items' => [
            ['title' => ['ar' => ' عنوان '], 'links' => [['name' => ' a ', 'size' => '8', 'evil' => 'x'], ['name' => '']]],
        ]]);
        $this->assertSame([['name' => 'a', 'size' => 8]], $normalized['items'][0]['links']);
        $this->assertSame(['ar' => 'عنوان'], $normalized['items'][0]['title']);

        $resolved = StructuredSchema::resolve($schema, $normalized, 'en');
        $this->assertSame('عنوان', $resolved['items'][0]['title']);
        $this->assertSame([['name' => 'a', 'size' => 8]], $resolved['items'][0]['links']);
    }
}
