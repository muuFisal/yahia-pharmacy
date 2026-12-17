import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen } from '@testing-library/react'
import type { ReactElement } from 'react'
import { renderWithProviders } from '../test/renderWithProviders'
import { useWhatsApp } from './useWhatsApp'
import arCommon from '../locales/ar/common.json'

function Probe(): ReactElement {
  const { open, phone } = useWhatsApp()
  return (
    <button onClick={() => open('hello & bye')} data-phone={phone ?? ''}>
      go
    </button>
  )
}

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllEnvs()
  vi.resetModules()
})

describe('useWhatsApp', () => {
  it('open_without_phone_shows_toast', async () => {
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null)
    renderWithProviders(<Probe />)
    fireEvent.click(screen.getByRole('button'))
    expect(openSpy).not.toHaveBeenCalled()
    expect(await screen.findByText(arCommon.whatsapp.notConfigured)).toBeTruthy()
  })

  it('prefers_orders_phone_over_social', () => {
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null)
    renderWithProviders(<Probe />, {
      settings: { ordersWhatsappPhone: '01011111111', socialLinks: { whatsapp: '01022222222' } },
    })
    fireEvent.click(screen.getByRole('button'))
    expect(openSpy).toHaveBeenCalledWith(
      'https://wa.me/201011111111?text=' + encodeURIComponent('hello & bye'),
      '_blank',
      'noopener,noreferrer',
    )
  })

  it('uses_social_whatsapp_when_it_is_a_phone', () => {
    renderWithProviders(<Probe />, { settings: { socialLinks: { whatsapp: '01022222222' } } })
    expect(screen.getByRole('button').dataset.phone).toBe('201022222222')
  })

  it('ignores_social_whatsapp_when_it_is_a_channel_url', () => {
    renderWithProviders(<Probe />, {
      settings: { socialLinks: { whatsapp: 'https://whatsapp.com/channel/0029Va1234567890abc' } },
    })
    expect(screen.getByRole('button').dataset.phone).toBe('')
  })

  it('channel_url_with_digits_and_no_other_source_toasts_and_does_not_open', async () => {
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null)
    renderWithProviders(<Probe />, {
      settings: { socialLinks: { whatsapp: 'https://whatsapp.com/channel/0029Va1234567890abc' } },
    })
    fireEvent.click(screen.getByRole('button'))
    expect(openSpy).not.toHaveBeenCalled()
    expect(await screen.findByText(arCommon.whatsapp.notConfigured)).toBeTruthy()
  })

  it('malformed_social_value_renders_without_throwing', () => {
    renderWithProviders(<Probe />, { settings: { socialLinks: { whatsapp: 'https://wa.me/%E0%A4%A' } } })
    expect(screen.getByRole('button').dataset.phone).toBe('')
  })

  it('extracts_phone_from_social_wa_me_url', () => {
    renderWithProviders(<Probe />, {
      settings: { socialLinks: { whatsapp: 'https://wa.me/201012345678?text=Hello%20there' } },
    })
    expect(screen.getByRole('button').dataset.phone).toBe('201012345678')
  })

  it('falls_back_to_env', async () => {
    vi.stubEnv('VITE_WHATSAPP_PHONE', '01012345678')
    vi.resetModules()
    const { env } = await import('../lib/env')
    expect(env.WHATSAPP_PHONE).toBe('01012345678')
    const { renderWithProviders: render } = await import('../test/renderWithProviders')
    const { useWhatsApp: hook } = await import('./useWhatsApp')
    const Fresh = (): ReactElement => <span data-testid="p">{hook().phone}</span>
    render(<Fresh />)
    expect(screen.getByTestId('p').textContent).toBe('201012345678')
  })
})
