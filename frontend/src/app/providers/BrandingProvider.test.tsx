import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import i18n from '@/lib/i18n'
import type { StorefrontSettings } from '@/app/context'
import type { StorefrontSettingsResponse } from '@/features/website/settings/storefrontSettings.types'
import { mapStorefrontSettings } from '@/features/website/settings/storefrontSettings.mapper'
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

  it('paints_from_a_fresh_cache_and_still_revalidates_in_the_background', async () => {
    seedCache({ brandName: 'Cached Pharma' }, HOUR)
    apiReturns({ identity: { brand_name_display: 'Cached Pharma' } })
    const onPendingChange = vi.fn()
    render(
      <LanguageProvider>
        <ThemeProvider>
          <BrandingProvider onPendingChange={onPendingChange}>
            <BrandProbe />
          </BrandingProvider>
        </ThemeProvider>
      </LanguageProvider>,
    )
    // The cached copy paints on the first render; the revalidation never blocks it.
    expect(screen.getByTestId('brand')).toHaveTextContent('Cached Pharma')
    expect(onPendingChange).not.toHaveBeenCalledWith(true)
    await waitFor(() => expect(getMock).toHaveBeenCalledTimes(1))
    expect(getMock.mock.calls[0][1].headers['Accept-Language']).toBe('ar')
    expect(screen.getByTestId('brand')).toHaveTextContent('Cached Pharma')
  })

  it('a_changed_payload_replaces_the_fresh_cached_copy', async () => {
    seedCache({ brandName: 'Old Pharma' }, HOUR)
    apiReturns({ identity: { brand_name_display: 'Renamed Pharma' } })
    renderBranding()
    expect(screen.getByTestId('brand')).toHaveTextContent('Old Pharma')
    await waitFor(() => expect(screen.getByTestId('brand')).toHaveTextContent('Renamed Pharma'))
    expect(JSON.parse(localStorage.getItem(settingsKey('ar')) ?? '{}').brandName).toBe('Renamed Pharma')
  })

  it('a_failed_revalidation_keeps_the_cached_copy', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    seedCache({ brandName: 'Cached Pharma' }, HOUR)
    getMock.mockRejectedValue(new Error('network down'))
    renderBranding()
    await waitFor(() => expect(getMock).toHaveBeenCalledTimes(1))
    await act(async () => {})
    expect(screen.getByTestId('brand')).toHaveTextContent('Cached Pharma')
    expect(JSON.parse(localStorage.getItem(settingsKey('ar')) ?? '{}').brandName).toBe('Cached Pharma')
  })

  it('a_late_background_revalidation_never_overwrites_a_newer_refresh', async () => {
    seedCache({ brandName: 'Cached Pharma' }, HOUR)
    let releaseMount: (() => void) | null = null
    const body = (name: string) => ({ data: { status: true, message: '', data: { identity: { brand_name_display: name } } } })
    getMock
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            releaseMount = () => resolve(body('Before save'))
          }),
      )
      .mockImplementationOnce(() => Promise.resolve(body('After save')))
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
    await act(async () => {
      fireEvent.click(screen.getByText('refresh'))
    })
    await waitFor(() => expect(screen.getByTestId('brand')).toHaveTextContent('After save'))
    await act(async () => {
      releaseMount?.()
    })
    expect(screen.getByTestId('brand')).toHaveTextContent('After save')
    expect(JSON.parse(localStorage.getItem(settingsKey('ar')) ?? '{}').brandName).toBe('After save')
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

  it('paints_the_cached_copy_of_the_new_language_and_revalidates_it', async () => {
    seedCache({ brandName: 'Cached AR' }, HOUR, 'ar')
    seedCache({ brandName: 'Cached EN' }, HOUR, 'en')
    getMock.mockImplementation((_url: string, config?: { headers?: Record<string, string> }) =>
      Promise.resolve({
        data: {
          status: true,
          message: '',
          data: { identity: { brand_name_display: config?.headers?.['Accept-Language'] === 'en' ? 'Cached EN' : 'Cached AR' } },
        },
      }),
    )
    renderBranding()
    expect(screen.getByTestId('brand')).toHaveTextContent('Cached AR')
    await act(async () => {
      fireEvent.click(screen.getByText('to-en'))
    })
    expect(screen.getByTestId('brand')).toHaveTextContent('Cached EN')
    await waitFor(() => expect(getMock).toHaveBeenCalledTimes(2))
    expect(getMock.mock.calls[1][1].headers['Accept-Language']).toBe('en')
  })

  it('refreshSettings_drops_the_cache_and_applies_the_new_values', async () => {
    seedCache({ brandName: 'Old Pharma' }, HOUR)
    getMock
      .mockResolvedValueOnce({ data: { success: true, message: '', data: { identity: { brand_name_display: 'Old Pharma' } } } })
      .mockResolvedValue({ data: { success: true, message: '', data: { identity: { brand_name_display: 'New Pharma' } } } })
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
    await waitFor(() => expect(getMock).toHaveBeenCalledTimes(1))
    expect(screen.getByTestId('brand')).toHaveTextContent('Old Pharma')
    await act(async () => {
      fireEvent.click(screen.getByText('refresh'))
    })
    await waitFor(() => expect(screen.getByTestId('brand')).toHaveTextContent('New Pharma'))
    expect(getMock).toHaveBeenCalledTimes(2)
  })

  it('refreshSettings_drops_the_other_language_in_memory_copy_so_a_switch_never_shows_pre_save_values', async () => {
    let releaseAr: (() => void) | null = null
    let arCalls = 0
    getMock.mockImplementation((_url: string, config?: { headers?: Record<string, string> }) => {
      const lng = config?.headers?.['Accept-Language']
      const body = (name: string) => ({ data: { status: true, message: '', data: { identity: { brand_name_display: name } } } })
      if (lng === 'en') return Promise.resolve(body('EN saved'))
      arCalls += 1
      if (arCalls === 1) return Promise.resolve(body('AR before save'))
      return new Promise((resolve) => {
        releaseAr = () => resolve(body('AR after save'))
      })
    })
    function Controls() {
      const { refreshSettings } = useBranding()
      const { setLanguage } = useLanguage()
      return (
        <>
          <button onClick={() => void refreshSettings()}>refresh</button>
          <button onClick={() => setLanguage('ar')}>to-ar</button>
        </>
      )
    }
    render(
      <LanguageProvider>
        <ThemeProvider>
          <BrandingProvider onPendingChange={() => {}}>
            <BrandProbe />
            <Controls />
          </BrandingProvider>
        </ThemeProvider>
      </LanguageProvider>,
    )
    await waitFor(() => expect(screen.getByTestId('brand')).toHaveTextContent('AR before save'))
    await act(async () => {
      fireEvent.click(screen.getByText('to-en'))
    })
    await waitFor(() => expect(screen.getByTestId('brand')).toHaveTextContent('EN saved'))
    await act(async () => {
      fireEvent.click(screen.getByText('refresh'))
    })
    await act(async () => {
      fireEvent.click(screen.getByText('to-ar'))
    })
    expect(screen.getByTestId('brand')).not.toHaveTextContent('AR before save')
    await act(async () => {
      releaseAr?.()
    })
    await waitFor(() => expect(screen.getByTestId('brand')).toHaveTextContent('AR after save'))
  })
  it('renders_settings_from_the_network_when_storage_reads_and_writes_throw', async () => {
    const blocked = (): never => {
      throw new DOMException('blocked', 'SecurityError')
    }
    const getItem = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(blocked)
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(blocked)
    try {
      apiReturns({ identity: { brand_name_display: 'Network Pharma' } })
      renderBranding()
      await waitFor(() => expect(screen.getByTestId('brand')).toHaveTextContent('Network Pharma'))
    } finally {
      getItem.mockRestore()
      setItem.mockRestore()
    }
  })

  it('an_unchanged_revalidation_keeps_the_same_settings_reference', async () => {
    const payload: StorefrontSettingsResponse = { identity: { brand_name_display: 'Cached Pharma' } }
    seedCache(mapStorefrontSettings(payload), HOUR)
    apiReturns(payload)
    const seen: Array<StorefrontSettings | null> = []
    function SettingsProbe() {
      const { settings } = useBranding()
      seen.push(settings)
      return null
    }
    render(
      <LanguageProvider>
        <ThemeProvider>
          <BrandingProvider onPendingChange={() => {}}>
            <SettingsProbe />
          </BrandingProvider>
        </ThemeProvider>
      </LanguageProvider>,
    )
    await waitFor(() => expect(getMock).toHaveBeenCalledTimes(1))
    await act(async () => {})
    expect(new Set(seen).size).toBe(1)
  })
})
