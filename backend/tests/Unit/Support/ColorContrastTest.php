<?php

namespace Tests\Unit\Support;

use App\Support\ColorContrast;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

class ColorContrastTest extends TestCase
{
    /** Same fixtures as frontend/src/theme/contrast.test.ts. */
    public static function fixtures(): array
    {
        return [
            'live light primary' => ['#C8262E', '#FFFFFF'],
            'live dark primary' => ['#F0525B', '#020617'],
            'neutral light primary' => ['#475569', '#FFFFFF'],
            'neutral dark primary' => ['#CBD5E1', '#020617'],
            'white' => ['#FFFFFF', '#020617'],
            'black' => ['#000000', '#FFFFFF'],
            'lowercase input' => ['#c8262e', '#FFFFFF'],
            'unusual light error' => ['#FFB3B3', '#020617'],
            'default light error' => ['#DC2626', '#FFFFFF'],
            'default dark error' => ['#F87171', '#020617'],
        ];
    }

    #[DataProvider('fixtures')]
    public function test_on_color_is_the_candidate_with_the_higher_wcag_contrast(string $background, string $expected): void
    {
        $this->assertSame($expected, ColorContrast::onColor($background));
    }

    public function test_contrast_ratio_matches_wcag(): void
    {
        $this->assertEqualsWithDelta(21.0, ColorContrast::ratio('#000000', '#FFFFFF'), 0.001);
        $this->assertEqualsWithDelta(1.0, ColorContrast::ratio('#F0525B', '#F0525B'), 0.001);
    }
}
