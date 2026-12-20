<?php

namespace Tests\Unit;

use App\Support\EgyptianPhone;
use InvalidArgumentException;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

class EgyptianPhoneTest extends TestCase
{
    /** @return array<string, array{string}> */
    public static function validSpellings(): array
    {
        return [
            'local' => ['01012345678'],
            'plus' => ['+201012345678'],
            'double zero' => ['00201012345678'],
            'bare' => ['1012345678'],
            'spaces' => [' 010 1234 5678 '],
            'dashes' => ['+20-10-1234-5678'],
        ];
    }

    #[DataProvider('validSpellings')]
    public function test_every_spelling_resolves_to_the_same_e164(string $input): void
    {
        $this->assertTrue(EgyptianPhone::isValid($input));
        $this->assertSame('+201012345678', EgyptianPhone::toE164($input));
    }

    public function test_all_mobile_prefixes_are_accepted(): void
    {
        foreach (['010', '011', '012', '015'] as $prefix) {
            $this->assertSame('+20'.substr($prefix, 1).'12345678', EgyptianPhone::toE164($prefix.'12345678'));
        }
    }

    /** @return array<string, array{string}> */
    public static function invalidNumbers(): array
    {
        return [
            'landline' => ['0223456789'],
            'nine digits' => ['010123456'],
            '011 too long' => ['0111234567890'],
            '011 too short' => ['011123456'],
            'prefix 013' => ['01312345678'],
            'letters' => ['0101234abcd'],
            'empty' => [''],
            'foreign' => ['+441012345678'],
        ];
    }

    #[DataProvider('invalidNumbers')]
    public function test_invalid_numbers_are_rejected(string $input): void
    {
        $this->assertFalse(EgyptianPhone::isValid($input));
        $this->expectException(InvalidArgumentException::class);
        EgyptianPhone::toE164($input);
    }
}
