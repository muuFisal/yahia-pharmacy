<?php

namespace Tests\Feature\System;

use App\Models\Language;
use Tests\TestCase;

class LocaleNegotiationTest extends TestCase
{
    /** The test client sends en-us by default; an empty header means a client that states no preference. */
    private const NO_LOCALE = ['Accept-Language' => ''];

    public function test_default_locale_is_arabic(): void
    {
        $this->getJson('/api/v1/health', self::NO_LOCALE)->assertJsonPath('message', __('api.health_ok', [], 'ar'));
    }

    public function test_x_locale_header_wins(): void
    {
        $this->getJson('/api/v1/health', ['X-Locale' => 'en', 'Accept-Language' => 'ar'])
            ->assertJsonPath('message', __('api.health_ok', [], 'en'));
    }

    public function test_accept_language_with_region_is_parsed(): void
    {
        $this->getJson('/api/v1/health', ['Accept-Language' => 'en-US,en;q=0.9'])
            ->assertJsonPath('message', __('api.health_ok', [], 'en'));
    }

    public function test_inactive_locale_falls_back_to_default(): void
    {
        $this->getJson('/api/v1/health', ['X-Locale' => 'fr'] + self::NO_LOCALE)
            ->assertJsonPath('message', __('api.health_ok', [], 'ar'));
    }

    public function test_changing_default_language_applies_on_next_request(): void
    {
        $this->getJson('/api/v1/health', self::NO_LOCALE)->assertJsonPath('message', __('api.health_ok', [], 'ar'));

        Language::where('code', 'ar')->firstOrFail()->update(['is_default' => false]);
        Language::where('code', 'en')->firstOrFail()->update(['is_default' => true]);

        $this->getJson('/api/v1/health', self::NO_LOCALE)->assertJsonPath('message', __('api.health_ok', [], 'en'));
    }

    public function test_languages_endpoint_lists_only_active_ordered(): void
    {
        $response = $this->getJson('/api/v1/system/languages')->assertOk();

        $this->assertSame(['ar', 'en'], array_column($response->json('data'), 'code'));
        $response->assertJsonPath('data.0.direction', 'rtl')->assertJsonPath('data.0.is_default', true)
            ->assertJsonPath('data.0.og_locale', 'ar_EG')->assertJsonPath('data.1.og_locale', 'en_US');
    }

    public function test_empty_x_locale_does_not_override_accept_language(): void
    {
        $this->getJson('/api/v1/health', ['X-Locale' => '', 'Accept-Language' => 'en'])
            ->assertJsonPath('message', __('api.health_ok', [], 'en'));
    }

    public function test_accept_language_picks_first_active_candidate_by_weight(): void
    {
        $this->getJson('/api/v1/health', ['Accept-Language' => 'fr,en;q=0.9'])
            ->assertJsonPath('message', __('api.health_ok', [], 'en'));

        $this->getJson('/api/v1/health', ['Accept-Language' => 'en;q=0.4,ar;q=0.8,fr'])
            ->assertJsonPath('message', __('api.health_ok', [], 'ar'));
    }

    public function test_unsupported_x_locale_falls_through_to_a_valid_accept_language(): void
    {
        $this->getJson('/api/v1/health', ['X-Locale' => 'fr', 'Accept-Language' => 'en'])
            ->assertJsonPath('message', __('api.health_ok', [], 'en'));
        // Neither source has an active locale: the default wins.
        $this->getJson('/api/v1/health', ['X-Locale' => 'fr', 'Accept-Language' => 'de'])
            ->assertJsonPath('message', __('api.health_ok', [], 'ar'));
    }
}
