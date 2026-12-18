import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import i18n from '@/lib/i18n'
import type { StorefrontSettings } from '@/app/context'
import type { StorefrontSettingsResponse } from '@/features/website/settings/storefrontSettings.types'
import { useBranding } from '@/hooks/useBranding'
import { useLanguage } from '@/hooks/useLanguage'
import { LanguageProvider } from './LanguageProvider'
import { ThemeProvider } from './ThemeProvider'
import { BrandingProvider } from './BrandingProvider'
import { settingsKey, timestampKey } from './settingsCache'

const { getMock } = vi.hoisted(() => ({ getMock: vi.fn() }))

vi.mock('@/lib/api', async (importOriginal) => {
  const original = await importOriginal<typeof import('@/lib/api')>()
  return { ...original, apiClient: { get: getMock } }
})
vi.mock('@/lib/env', () => ({
  env: { API_BASE_URL: 'http://api.test', WHATSAPP_PHONE: '' },
  default: { API_BASE_URL: 'http://api.test', WHATSAPP_PHONE: '' },
}))

const HOUR = 60 * 60 * 1000

function BrandProbe() {
  const { brandName } = useBranding()
  const { setLanguage } = useLanguage()
  return (
    <>
      <p data-testid="brand">{brandName}</p>
      <button onClick={() => setLanguage('en')}>to-en</button>
    </>
  )
}

function renderBranding() {
  return render(
    <LanguageProvider>
      <ThemeProvider>
        <BrandingProvider onPendingChange={() => {}}>
          <BrandProbe />
        </BrandingProvider>
      </ThemeProvider>
    </LanguageProvider>,
  )
}

function apiReturns(data: StorefrontSettingsResponse) {
  getMock.mockResolvedValue({ data: { success: true, message: '', data } })
}

function seedCache(settings: StorefrontSettings, ageMs: number, language = 'ar') {
  localStorage.setItem(settingsKey(language), JSON.stringify(settings))
  localStorage.setItem(timestampKey(language), String(Date.now() - ageMs))
}

describe('BrandingProvider', () => {
  beforeEach(async () => {
    getMock.mockReset()
    localStorage.clear()
    document.documentElement.removeAttribute('style')
    await i18n.changeLanguage('ar')
  })

  it('applies_settings_colors_to_css_vars', async () => {
    apiReturns({ identity: { brand_name_display: 'Test Pharma', colors: { light: { primary: '#112233' } } } })
    renderBranding()
    await waitFor(() =>
      expect(document.documentElement.style.getPropertyValue('--color-primary')).toBe('#112233'),
    )
    expect(document.documentElement.style.getPropertyValue('--primary-rgb')).toBe('17, 34, 51')
  })

  it('uses_cache_within_ttl_without_fetch', async () => {
    seedCache({ brandName: 'Cached Pharma' }, HOUR)
    renderBranding()
    await waitFor(() => expect(screen.getByTestId('brand')).toHaveTextContent('Cached Pharma'))
    expect(getMock).not.toHaveBeenCalled()
    expect(screen.getByTestId('brand')).toHaveTextContent('Cached Pharma')
  })

  it('refetches_after_ttl', async () => {
    seedCache({ brandName: 'Old Pharma' }, 25 * HOUR)
    apiReturns({ identity: { brand_name_display: 'Fresh Pharma' } })
    renderBranding()
    await waitFor(() => expect(screen.getByTestId('brand')).toHaveTextContent('Fresh Pharma'))
    expect(getMock).toHaveBeenCalledTimes(1)
  })

  it('survives_api_failure_with_defaults', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    getMock.mockRejectedValue(new Error('network down'))
    renderBranding()
    await waitFor(() => expect(getMock).toHaveBeenCalled())
    expect(screen.getByTestId('brand')).toHaveTextContent(i18n.t('common:brand.name'))
  })

  it('without_api_brand_name_follows_the_current_language_and_is_not_persisted', async () => {
    getMock.mockRejectedValue(new Error('network down'))
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    renderBranding()
    expect(screen.getByTestId('brand')).toHaveTextContent(i18n.t('common:brand.name', { lng: 'ar' }))

    await act(async () => {
      fireEvent.click(screen.getByText('to-en'))
    })

    await waitFor(() =>
      expect(screen.getByTestId('brand')).toHaveTextContent(i18n.t('common:brand.name', { lng: 'en' })),
    )
    expect(screen.getByTestId('brand')).not.toHaveTextContent(i18n.t('common:brand.name', { lng: 'ar' }))
    expect(localStorage.getItem('brandName')).toBeNull()
  })

  it('stale_persisted_brand_name_is_ignored', () => {
    localStorage.setItem('brandName', 'Stale Name')
    renderBranding()
    expect(screen.getByTestId('brand')).toHaveTextContent(i18n.t('common:brand.name', { lng: 'ar' }))
  })

  it('refetches_in_the_new_language_and_keeps_one_cache_entry_per_language', async () => {
    getMock.mockImplementation((_url: string, config?: { headers?: Record<string, string> }) =>
      Promise.resolve({
        data: {
          status: true,
          message: '',
          data: { identity: { brand_name_display: config?.headers?.['Accept-Language'] === 'en' ? 'Yahia Pharmacy' : 'صيدلية يحيى' } },
        },
      }),
    )
    renderBranding()
    await waitFor(() => expect(screen.getByTestId('brand')).toHaveTextContent('صيدلية يحيى'))
    expect(getMock).toHaveBeenCalledTimes(1)

    await act(async () => {
      fireEvent.click(screen.getByText('to-en'))
    })
    await waitFor(() => expect(screen.getByTestId('brand')).toHaveTextContent('Yahia Pharmacy'))
    expect(getMock).toHaveBeenCalledTimes(2)
    expect(getMock.mock.calls[1][1].headers['Accept-Language']).toBe('en')
    expect(JSON.parse(localStorage.getItem(settingsKey('ar')) ?? '{}').brandName).toBe('صيدلية يحيى')
    expect(JSON.parse(localStorage.getItem(settingsKey('en')) ?? '{}').brandName).toBe('Yahia Pharmacy')
  })

  it('uses_the_cached_copy_of_the_new_language_without_fetching', async () => {
    seedCache({ brandName: 'Cached AR' }, HOUR, 'ar')
    seedCache({ brandName: 'Cached EN' }, HOUR, 'en')
    renderBranding()
    expect(screen.getByTestId('brand')).toHaveTextContent('Cached AR')
    await act(async () => {
      fireEvent.click(screen.getByText('to-en'))
    })
    await waitFor(() => expect(screen.getByTestId('brand')).toHaveTextContent('Cached EN'))
    expect(getMock).not.toHaveBeenCalled()
  })

  it('refreshSettings_drops_the_cache_and_applies_the_new_values', async () => {
    seedCache({ brandName: 'Old Pharma' }, HOUR)
    apiReturns({ identity: { brand_name_display: 'New Pharma' } })
    function Refresher() {
      const { refreshSettings } = useBranding()
      return <button onClick={() => void refreshSettings()}>refresh</button>
    }
    render(
      <LanguageProvider>
        <ThemeProvider>
          <BrandingProvider onPendingChange={() => {}}>
            <BrandProbe />
            <Refresher />
          </BrandingProvider>
        </ThemeProvider>
      </LanguageProvider>,
    )
    expect(screen.getByTestId('brand')).toHaveTextContent('Old Pharma')
    expect(getMock).not.toHaveBeenCalled()
    await act(async () => {
      fireEvent.click(screen.getByText('refresh'))
    })
    await waitFor(() => expect(screen.getByTestId('brand')).toHaveTextContent('New Pharma'))
    expect(getMock).toHaveBeenCalledTimes(1)
  })
})
