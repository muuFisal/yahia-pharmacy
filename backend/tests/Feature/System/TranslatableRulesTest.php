<?php

namespace Tests\Feature\System;

use App\Traits\HasDynamicTranslations;
use Illuminate\Support\Facades\Validator;
use Tests\TestCase;

class TranslatableRulesTest extends TestCase
{
    use HasDynamicTranslations {
        translatableRules as public rules;
    }

    private function validate(array $data, bool $required = true, int $max = 10): \Illuminate\Validation\Validator
    {
        return Validator::make($data, $this->rules('name', $required, $max));
    }

    public function test_valid_translations_pass_and_keep_both_locales(): void
    {
        $v = $this->validate(['name' => ['ar' => 'دواء', 'en' => 'Drug']]);

        $this->assertTrue($v->passes());
        $this->assertSame(['ar' => 'دواء', 'en' => 'Drug'], $v->validated()['name']);
    }

    public function test_unknown_locale_key_fails(): void
    {
        $this->assertTrue($this->validate(['name' => ['ar' => 'x', 'de' => 'y']])->fails());
    }

    public function test_inactive_locale_key_fails(): void
    {
        $this->assertTrue($this->validate(['name' => ['ar' => 'x', 'fr' => 'y']])->fails());
    }

    public function test_missing_default_locale_fails_when_required(): void
    {
        $this->assertTrue($this->validate(['name' => ['en' => 'Drug']])->fails());
    }

    public function test_empty_default_locale_fails_when_required(): void
    {
        $this->assertTrue($this->validate(['name' => ['ar' => '', 'en' => 'Drug']])->fails());
        $this->assertTrue($this->validate(['name' => ['ar' => '   ']])->fails());
    }

    public function test_non_array_value_fails(): void
    {
        $this->assertTrue($this->validate(['name' => 'plain'])->fails());
    }

    public function test_optional_missing_or_empty_passes(): void
    {
        $this->assertTrue($this->validate([], false)->passes());
        $this->assertTrue($this->validate(['name' => []], false)->passes());
    }

    public function test_max_length_is_enforced_per_locale(): void
    {
        $this->assertTrue($this->validate(['name' => ['ar' => 'ok', 'en' => str_repeat('a', 11)]])->fails());
        $this->assertTrue($this->validate(['name' => ['ar' => str_repeat('a', 10)]])->passes());
    }
}
